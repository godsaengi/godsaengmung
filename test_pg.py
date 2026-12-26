from app import app,connect,uuid
from fastapi.testclient import TestClient
with TestClient(app) as client:
    h=client.get('/')
    assert 'ETag' in h.text and '/sync.js' in h.text
    uid=uuid.UUID(client.cookies['mung_id'])
    client.headers['origin']='http://testserver'
    def post(n,mode='daily'):
        a=dict(id=str(uuid.uuid4()),questionId=18,choice=n,mode=mode)
        r=client.post('/api/answer',json=a)
        assert client.post('/api/answer',json=a).status_code==r.status_code
        return r
    try:
        assert post(3).status_code==422
        assert post(0).json()=={'correct':False}
        assert post(1,'wrong').json()=={'correct':True}
        with connect() as c:
            assert c.execute('SELECT count(*) FROM questions').fetchone()[0]==19
            assert c.execute('SELECT count(*) FROM attempts WHERE learner_id=%s',(uid,)).fetchone()[0]==2
            assert c.execute('SELECT snapshot FROM progress WHERE learner_id=%s',(uid,)).fetchone()[0]['answers']['18']=={'choice':0,'wrong':False}
        assert client.post('/api/answer',headers={'x-reset':'yes'}).json()['reset']
        print('PASS 19 questions, grading, retry, duplicate prevention, reset')
    finally:
        with connect(admin=True) as c:c.execute('DELETE FROM learners WHERE id=%s',(uid,))
