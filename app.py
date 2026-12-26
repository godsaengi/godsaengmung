import json, os, uuid, sys
from pathlib import Path
import psycopg
from psycopg.types.json import Jsonb
from psycopg import sql
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import HTMLResponse, FileResponse
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field
from typing import Literal

root=Path(__file__).resolve().parent
private=root.parent/'.pg-local'
remote=os.getenv('DATABASE_URL')
hostname=os.getenv('RENDER_EXTERNAL_HOSTNAME') or os.getenv('APP_HOST')
if remote and not hostname:
    raise RuntimeError('APP_HOST required for external database mode')
def connect(db='godsaengmung',admin=False):
    if remote:
        return psycopg.connect(remote,connect_timeout=8)
    user='mung_owner' if admin else 'mung_web'
    password=(private/('password' if admin else 'web-password')).read_text().strip()
    return psycopg.connect(host='127.0.0.1',port=55433,dbname=db,user=user,password=password,connect_timeout=4)

def setup():
    if remote:
        seed()
        return
    import secrets
    path=private/'web-password'
    if not path.exists(): path.write_text(secrets.token_urlsafe(32))
    with connect('postgres',True) as c:
        c.autocommit=True
        if not c.execute("SELECT 1 FROM pg_database WHERE datname='godsaengmung'").fetchone():
            c.execute('CREATE DATABASE godsaengmung')
        if not c.execute("SELECT 1 FROM pg_roles WHERE rolname='mung_web'").fetchone():
            c.execute(sql.SQL('CREATE ROLE mung_web LOGIN PASSWORD {}').format(sql.Literal(path.read_text())))
    seed()

def seed():
    with connect(admin=True) as c:
        c.execute((root/'schema.sql').read_text('utf8'))
        for i,q in enumerate(json.loads((root/'questions.json').read_text('utf8'))):
            c.execute('INSERT INTO questions VALUES (%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT(id) DO NOTHING',
               (i,q['topic'],q['q'],Jsonb(q['options']),q['answer'],q['explain'],q['take'],q.get('date')))
        if not remote:
            c.execute('GRANT SELECT ON questions TO mung_web; GRANT SELECT,INSERT ON learners TO mung_web; GRANT SELECT,INSERT,DELETE ON attempts TO mung_web; GRANT SELECT,INSERT,UPDATE,DELETE ON progress TO mung_web')
        print(c.execute('SELECT topic,count(*) FROM questions GROUP BY topic').fetchall())

app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
app.add_middleware(TrustedHostMiddleware,allowed_hosts=[hostname,'127.0.0.1','localhost'] if remote else ['127.0.0.1','localhost','testserver'])
@app.get('/health')
def health():
    with connect() as c:
        return {'questions':c.execute('SELECT count(*) FROM questions').fetchone()[0]}
def identity(req):
    try:return uuid.UUID(req.cookies.get('mung_id',''))
    except ValueError:return uuid.uuid4()

@app.get('/')
def home(req:Request):
    uid=identity(req)
    with connect() as c:
        rows=c.execute('SELECT id,topic,prompt,options,answer,explanation,takeaway,daily_date FROM questions ORDER BY id').fetchall()
        data=[]
        for i,t,q,o,a,e,k,d in rows:
            if i!=len(data):raise HTTPException(503,'Question ID gap')
            data.append(dict(topic=t,q=q,options=o,answer=a,explain=e,take=k,date=str(d) if d else None))
        saved=c.execute('SELECT snapshot FROM progress WHERE learner_id=%s',(uid,)).fetchone()
    h=(root/'index.html').read_text('utf8')
    start=h.index('const questions=')
    end=h.index('const $=',start)
    def safe(x):return json.dumps(x,ensure_ascii=False).replace('<',r'\u003c')
    h=h[:start]+'const questions='+safe(data)+';\n'+h[end:]
    h=h.replace("if(mode==='challenge')render();",('state='+safe(saved[0])+';' if saved else '')+"if(mode==='challenge')render();")
    h=h.replace('</body>','<script src="/sync.js"></script></body>')
    r=HTMLResponse(h,headers={'Cache-Control':'no-store'})
    r.set_cookie('mung_id',str(uid),httponly=True,samesite='strict',secure=bool(remote),max_age=31536000)
    return r

@app.get('/{asset}')
def asset(asset:str):
    if asset not in ('scroll.js','scroll.css','sync.js'):raise HTTPException(404)
    return FileResponse(root/asset)

class Attempt(BaseModel):
    id:uuid.UUID
    questionId:int=Field(ge=0,le=2147483647)
    choice:int=Field(ge=0,le=3)
    mode:Literal['free','daily','challenge','wrong']

@app.post('/api/answer')
def answer(req:Request,a:Attempt|None=None):
    origin='https://'+hostname if remote else str(req.base_url).rstrip('/')
    if req.headers.get('origin')!=origin or not req.cookies.get('mung_id'):
        raise HTTPException(403)
    uid=identity(req)
    with connect() as c:
        c.execute('INSERT INTO learners VALUES (%s) ON CONFLICT DO NOTHING',(uid,))
        c.execute('SELECT pg_advisory_xact_lock(%s)',(uid.int % (2**63),))
        if a is None:
            if req.headers.get('x-reset')!='yes':raise HTTPException(400)
            c.execute('DELETE FROM attempts WHERE learner_id=%s',(uid,))
            c.execute('DELETE FROM progress WHERE learner_id=%s',(uid,))
            return {'reset':True}
        row=c.execute('SELECT answer,jsonb_array_length(options) FROM questions WHERE id=%s',(a.questionId,)).fetchone()
        if not row or a.choice>=row[1]:raise HTTPException(422)
        correct=row[0]==a.choice
        day=c.execute("""INSERT INTO attempts(id,learner_id,question_id,choice,correct,mode) VALUES(%s,%s,%s,%s,%s,%s)
          ON CONFLICT DO NOTHING RETURNING (answered_at AT TIME ZONE 'Asia/Seoul')::date""",(a.id,uid,a.questionId,a.choice,correct,a.mode)).fetchone()
        if day:
            old=c.execute('SELECT snapshot FROM progress WHERE learner_id=%s',(uid,)).fetchone()
            s=old[0] if old else {'answers':{},'days':[]}
            v=s['answers'].setdefault(str(a.questionId),{'choice':a.choice,'wrong':not correct})
            if not correct or a.mode=='wrong':v['wrong']=not correct
            s['days']=sorted(set(s['days']+[str(day[0])]))
            c.execute('INSERT INTO progress(learner_id,snapshot) VALUES (%s,%s) ON CONFLICT(learner_id) DO UPDATE SET snapshot=excluded.snapshot,updated_at=now()',(uid,Jsonb(s)))
        return {'correct':correct}

if __name__=='__main__':
    setup()
    if '--setup' not in sys.argv:
        import uvicorn
        uvicorn.run(app,host='0.0.0.0' if remote else '127.0.0.1',port=int(os.getenv('PORT','8765')))
