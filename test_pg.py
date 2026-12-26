import json
import os
import tempfile
import uuid
from pathlib import Path

# Keep this smoke check isolated from the app's normal local database.
_test_data = tempfile.TemporaryDirectory(prefix='godsaengmung-sqlite-test-', ignore_cleanup_errors=True)
os.environ['DATA_DIR'] = _test_data.name
from fastapi.testclient import TestClient
from app import app, connect

questions = json.loads(Path('questions.json').read_text(encoding='utf8'))
with TestClient(app) as client:
    assert client.get('/health').json() == {'questions': 19}
    assert '/sync.js' in client.get('/').text
    client.headers['origin'] = 'http://testserver'
    q = questions[0]
    wrong = (q['answer'] + 1) % len(q['options'])
    first = {'id': str(uuid.uuid4()), 'questionId': 0, 'choice': wrong, 'mode': 'daily'}
    assert client.post('/api/answer', json=first).json() == {'correct': False}
    assert client.post('/api/answer', json=first).json() == {'correct': False}
    second = {'id': str(uuid.uuid4()), 'questionId': 0, 'choice': q['answer'], 'mode': 'wrong'}
    assert client.post('/api/answer', json=second).json() == {'correct': True}
    with connect() as c:
        assert c.execute('SELECT count(*) FROM questions').fetchone()[0] == 19
        assert c.execute('SELECT count(*) FROM attempts').fetchone()[0] == 2
        saved = json.loads(c.execute('SELECT snapshot FROM progress').fetchone()[0])
        assert saved['answers']['0']['wrong'] is False
    c.close()
    reset = client.post('/api/answer', json=None, headers={'x-reset': 'yes'})
    assert reset.status_code == 200 and reset.json() == {'reset': True}
print('PASS: 19 seeded questions, answer grading, duplicate prevention, progress update and reset')
_test_data.cleanup()
