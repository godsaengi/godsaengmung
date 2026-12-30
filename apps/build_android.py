import os, secrets, subprocess, zipfile, sys
from pathlib import Path
root=Path(__file__).resolve().parent
os.chdir(root)
sdk=Path(os.environ.get('ANDROID_HOME',Path.home()/'AppData/Local/Android/Sdk'))
bt=sdk/'build-tools/36.0.0'
android=sdk/'platforms/android-36/android.jar'
build=root/'build'
keys=Path(os.environ.get('MUNG_SIGNING_DIR',Path.home()/'.godsaengmung'/'signing'))
if root.parent in keys.resolve().parents or keys.resolve() == root.parent:
    raise RuntimeError('Keep the signing directory outside the repository.')
keys.mkdir(exist_ok=True,parents=True)
def run(*args):
    subprocess.run(list(map(str,args)),check=True)
run(sys.executable,'bundle.py')
for folder in ['classes','dex']: (build/folder).mkdir(exist_ok=True)
run(bt/'aapt2.exe','compile','--dir','build/res','-o','build/resources.zip')
run(bt/'aapt2.exe','link','-o','build/base.apk','--manifest','AndroidManifest.xml','-I',android,'-A','build/assets','build/resources.zip')
run('javac','-encoding','UTF-8','-source','8','-target','8','-bootclasspath',str(android)+os.pathsep+str(bt/'core-lambda-stubs.jar'),'-d','build/classes','MainActivity.java')
run('java','-cp',bt/'lib/d8.jar','com.android.tools.r8.D8','--min-api','26','--lib',android,'--output','build/dex',*sorted((build/'classes').rglob('*.class')))
with zipfile.ZipFile(build/'base.apk','a') as z: z.write(build/'dex/classes.dex','classes.dex',zipfile.ZIP_DEFLATED)
run(bt/'zipalign.exe','-f','4','build/base.apk','build/aligned.apk')
store=keys/'mung.p12'
pw=keys/'mung.password'
if not store.exists() and not pw.exists():
    pw.write_text(secrets.token_urlsafe(40),encoding='ascii')
    run('keytool','-genkeypair','-alias','mung','-dname','CN=Godsaengmung App','-keyalg','RSA','-keysize','3072','-validity','10000','-storetype','PKCS12','-keystore',store,'-storepass:file',pw)
apk=build/'Godsaengmung-1.0.apk'
signer=bt/'lib/apksigner.jar'
run('java','-jar',signer,'sign','--ks',store,'--ks-pass','file:'+str(pw),'--ks-key-alias','mung','--out',apk,'build/aligned.apk')
run('java','-jar',signer,'verify','--verbose',apk)
run(bt/'zipalign.exe','-c','4',apk)
with zipfile.ZipFile(apk) as z:
    assert z.testzip() is None
    assert z.read('assets/index.html')==(build/'assets/index.html').read_bytes()
    assert 'classes.dex' in z.namelist()
print(apk, apk.stat().st_size)
