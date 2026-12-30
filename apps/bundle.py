"""Prepare a self-contained offline page from the tested web release."""
import base64
import re
import struct
from pathlib import Path
root = Path(__file__).resolve().parent
web = root.parent
out = root / 'build'
assets = out / 'assets'
assets.mkdir(parents=True, exist_ok=True)
read = lambda p: (web / p).read_text(encoding='utf8')
def uri(filename,mime):
    return 'data:' + mime + ';base64,' + base64.b64encode((web / filename).read_bytes().replace(b'\r\n',b'\n') if filename.endswith('.svg') else (web / filename).read_bytes()).decode('ascii')

css = read('scroll.css').replace('meadow.svg',uri('meadow.svg','image/svg+xml'))
css += '\n#account{min-height:44px} .brand{white-space:nowrap} @media(max-width:359px){.brand img{display:inline}}'
html = read('index.html')
html = re.sub('<link rel="manifest".*?>|<script defer .*?</script>', '', html)
html = re.sub('<link rel="stylesheet".*?>',lambda _: '<style>'+css+'</style>',html)
html = html.replace('./mung-192.png',uri('mung-192.png','image/png'))
html = re.sub(r'<button id="install".*?</button>|<dialog id="installDialog".*?</dialog>', '', html, flags=re.S)
html = html.replace('<script src="scroll.js?v=app2"></script>', '<script>'+read('scroll.js')+'</script>')
html = re.sub(r"function challengeUrl\(index\).*?async function copyText", r"function challengeUrl(index){return 'https://godsaengi.github.io/godsaengmung/?q='+index}async function copyText",html)
html = re.sub(r"if\(!/\^https\?.*?;return\}const index=queue", 'const index=queue',html)
html = html.replace('try{if(navigator.share)', 'try{if(window.MungApp){MungApp.share(index);return}if(navigator.share)')
html = html.replace("const blob=await imageBlob(),u=", """const blob=await imageBlob();
if(window.MungApp){
  const reader=new FileReader();
  reader.onload=()=>MungApp.saveCard(reader.result.split(',')[1]);
  reader.readAsDataURL(blob);return;
}
const u=""")
html = re.sub(r'row.onclick=\(\)=>\{.*?\n       list.append\(row\);', "row.onclick=()=>openPractice(a.questionId);\n       list.append(row);", html,flags=re.S)
html = html.replace('이 브라우저','이 앱').replace('브라우저의 저장','앱의 저장')
html = html.replace('새로고침하면 다시 로그인해야 해요.', '앱을 다시 실행하면 로그인해 주세요.')
html = html.replace('이 창에서','이 앱에서').replace('주소창에서 복사해줘.','다시 시도해 줘.')
extra = """
if(window.MungApp){
  $('igHeader').onclick = e=>{e.preventDefault();MungApp.instagram();};
  window.mungBack = () => {
    const dialog=document.querySelector('dialog[open]');
    if(dialog){dialog.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
      if(!dialog.querySelector('#accountSubmit:disabled'))dialog.close();return true;}
    if(window.scrollY>100){window.scrollTo({top:0,behavior:'instant'});return true;}
    return false;
  };
}
"""
for code in (read('puppy.js'),read('account.js'),extra):
    html=html.replace('</body>', '<script>\n'+code+'\n</script></body>')
for required in ('MungApp.share(index)', 'MungApp.saveCard', 'const serverProgress=null;', 'function openPractice', 'crypto.subtle', 'https://godsaengi.github.io/godsaengmung/?q='):
    assert required in html, required
assert 'if(!/^https?' not in html and '<script src=' not in html and 'install.js' not in html
(assets/'index.html').write_text(html, encoding='utf8')
icon = (web/'mung-192.png').read_bytes()
(out/'mung.ico').write_bytes(struct.pack('<HHHBBBBHHII',0,1,1,192,192,0,0,1,32,len(icon),22)+icon)
drawable = out/'res/drawable-nodpi'
drawable.mkdir(parents=True, exist_ok=True)
(drawable/'mung.png').write_bytes((web/'mung-512.png').read_bytes())
print('Offline bundle:',len(html),'characters')
