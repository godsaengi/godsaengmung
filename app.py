import json, os, uuid, sys, sqlite3
from datetime import datetime
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, FileResponse
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field
from typing import Literal
from zoneinfo import ZoneInfo

root=Path(__file__).resolve().parent
data_dir=Path(os.getenv('DATA_DIR',str(root/'data')))
data_dir.mkdir(parents=True,exist_ok=True)
db_path=data_dir/'godsaengmung.sqlite3'
hostname=os.getenv('RENDER_EXTERNAL_HOSTNAME') or os.getenv('APP_HOST')
def connect():
    c=sqlite3.connect(db_path,timeout=15)
    c.row_factory=sqlite3.Row
    c.execute('PRAGMA foreign_keys=ON')
    c.execute('PRAGMA busy_timeout=15000')
    return c

def setup():
    with connect() as c:
        c.executescript((root/'schema.sql').read_text('utf8'))
        for i,q in enumerate(json.loads((root/'questions.json').read_text('utf8'))):
            c.execute('INSERT OR IGNORE INTO questions(id,topic,prompt,options,answer,explanation,takeaway,daily_date) VALUES(?,?,?,?,?,?,?,?)',
              (i,q['topic'],q['q'],json.dumps(q['options'],ensure_ascii=False),q['answer'],q['explain'],q['take'],q.get('date')))
        count=c.execute('SELECT count(*) FROM questions').fetchone()[0]
        if count!=19: raise RuntimeError(f'Expected 19 questions, found {count}')

app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
app.add_middleware(TrustedHostMiddleware,allowed_hosts=[hostname,'127.0.0.1','localhost','testserver'] if hostname else ['127.0.0.1','localhost','testserver'])
@app.on_event('startup')
def initialize_database():
    setup()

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
            data.append(dict(topic=t,q=q,options=json.loads(o),answer=a,explain=e,take=k,date=str(d) if d else None))
        saved=c.execute('SELECT snapshot FROM progress WHERE learner_id=?',(str(uid),)).fetchone()
    h=(root/'index.html').read_text('utf8')
    start=h.index('const questions=')
    end=h.index('const $=',start)
    def safe(x):return json.dumps(x,ensure_ascii=False).replace('<',r'\u003c')
    # SQLite stores JSON text. Decode once so the page receives an object.
    progress=json.loads(saved['snapshot']) if saved else None
    h=(h[:start]+'const questions='+safe(data)+';\n'
       +'const serverProgress='+safe(progress)+';\n'+h[end:])
    h=h.replace('</body>','<script src="/sync.js"></script></body>')
    r=HTMLResponse(h,headers={'Cache-Control':'no-store'})
    r.set_cookie('mung_id',str(uid),httponly=True,samesite='strict',secure=bool(hostname),max_age=31536000)
    return r

@app.get('/{asset}')
def asset(asset:str):
    if asset not in ('scroll.js','scroll.css','sync.js','account.js','meadow.svg','manifest.webmanifest','install.js','puppy.js','mung-192.png','mung-512.png'):raise HTTPException(404)
    return FileResponse(root/asset)

class Attempt(BaseModel):
    id:uuid.UUID
    questionId:int=Field(ge=0,le=2147483647)
    choice:int=Field(ge=0,le=3)
    mode:Literal['free','daily','challenge','wrong']

@app.post('/api/answer')
def answer(req:Request,a:Attempt|None=None):
    origin='https://'+hostname if hostname else str(req.base_url).rstrip('/')
    if req.headers.get('origin')!=origin or not req.cookies.get('mung_id'):
        raise HTTPException(403)
    uid=identity(req)
    with connect() as c:
        c.execute('INSERT OR IGNORE INTO learners(id) VALUES(?)',(str(uid),))
        if a is None:
            if req.headers.get('x-reset')!='yes':raise HTTPException(400)
            c.execute('DELETE FROM attempts WHERE learner_id=?',(str(uid),))
            c.execute('DELETE FROM progress WHERE learner_id=?',(str(uid),))
            return {'reset':True}
        row=c.execute('SELECT answer,json_array_length(options) AS n FROM questions WHERE id=?',(a.questionId,)).fetchone()
        if not row or a.choice>=row['n']:raise HTTPException(422)
        correct=row['answer']==a.choice
        try:
            c.execute('INSERT INTO attempts(id,learner_id,question_id,choice,correct,mode) VALUES(?,?,?,?,?,?)',
              (str(a.id),str(uid),a.questionId,a.choice,int(correct),a.mode))
        except sqlite3.IntegrityError:
            return {'correct':correct}
        old=c.execute('SELECT snapshot FROM progress WHERE learner_id=?',(str(uid),)).fetchone()
        state=json.loads(old['snapshot']) if old else {'answers':{},'days':[]}
        v=state['answers'].setdefault(str(a.questionId),{'choice':a.choice,'wrong':not correct})
        if not correct or a.mode=='wrong':v['wrong']=not correct
        day=datetime.now(ZoneInfo('Asia/Seoul')).date().isoformat()
        state['days']=sorted(set(state['days']+[day]))
        c.execute('INSERT INTO progress(learner_id,snapshot,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(learner_id) DO UPDATE SET snapshot=excluded.snapshot,updated_at=excluded.updated_at',
          (str(uid),json.dumps(state,ensure_ascii=False)))
        return {'correct':correct}

if __name__=='__main__':
    setup()
    if '--setup' not in sys.argv:
        import uvicorn
        uvicorn.run(app,host='0.0.0.0' if hostname else '127.0.0.1',port=int(os.getenv('PORT','8765')))
