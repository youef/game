#!/usr/bin/env python3
"""Bundle only the verified runtime catalog; no source ZIPs, user credentials or repository history."""
import argparse, hashlib, json, re, shutil, subprocess, pathlib

def sha(b): return hashlib.sha256(b).hexdigest()
def entry(path, data):
    return {'path':path,'bytes':len(data),'gitSha1':hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest(),'sha256':sha(data)}
def replace_once(s, before, after):
    if s.count(before)!=1: raise ValueError('Native integration source changed: '+before[:120])
    return s.replace(before,after,1)

def patch_index(text):
    text=replace_once(text,"if('serviceWorker'in navigator && isSecureContext && navigator.onLine)","const nativeBundle=new URLSearchParams(location.search).get('native')==='1';\nif(!nativeBundle&&'serviceWorker'in navigator && isSecureContext && navigator.onLine)")
    return replace_once(text,"const offline=source.searchParams.get('offline')==='1'||navigator.onLine===false;", "const offline=!nativeBundle&&(source.searchParams.get('offline')==='1'||navigator.onLine===false);")

def patch_offline(text):
    text=replace_once(text,"active=params.get('offline')==='1',prefix=", "active=params.get('offline')==='1',nativeBundle=params.get('native')==='1',prefix=")
    text=replace_once(text,"u.search='';u.hash='';if(mode==='offline')", "u.search='';u.hash='';if(nativeBundle)u.searchParams.set('native','1');if(mode==='offline')")
    text=replace_once(text,"async function refresh(check=navigator.onLine&&!active){\n  try{", "async function refresh(check=navigator.onLine&&!active){\n  try{if(nativeBundle){const r=await fetch('./offline-manifest.json',{cache:'no-store'});if(!r.ok)throw Error('integrity');const m=await r.json();const pack={version:m.version,bytes:m.bytes,files:m.files.length};state={ready:pack,candidate:pack};paint();return;}")
    text=replace_once(text,"if(navigator.onLine)button(actions,t('تحقق من الحزمة والتحديثات','Check pack and updates')", "if(navigator.onLine&&!nativeBundle)button(actions,t('تحقق من الحزمة والتحديثات','Check pack and updates')")
    text=replace_once(text,"const help=document.createElement('small');help.textContent=t(", "const help=document.createElement('small');help.textContent=nativeBundle?t('كل ملفات العالم مضمنة في تطبيق قفار. لا تحتاج تنزيلًا إضافيًا، واللعب الجماعي والحسابات تتطلب اتصالًا.','All world files are included in the QAFAR app. There is no additional pack download. Online accounts and multiplayer require internet.'):t(")
    text=replace_once(text,"else worker().catch(()=>{});", "else if(!nativeBundle)worker().catch(()=>{});")
    return text

def stage(src, dest, report, icon_path=None):
    src=src.resolve(); dest=dest.resolve()
    manifest=json.loads((src/'offline-manifest.json').read_text())
    if manifest.get('schema')!=1 or not isinstance(manifest.get('files'),list): raise ValueError('Invalid catalog')
    if not manifest['files']: raise ValueError('Empty catalog')
    records=manifest['files']; names=set()
    if dest.exists(): shutil.rmtree(dest)
    dest.mkdir(parents=True)
    for r in records:
        rel=pathlib.PurePosixPath(r['path'])
        if str(rel)!=r['path'] or rel.is_absolute() or '..' in rel.parts or any(part.startswith('.') for part in rel.parts) or str(rel) in names: raise ValueError('Unsafe/duplicate catalog path '+str(rel))
        names.add(str(rel)); f=(src/rel).resolve()
        if not f.is_relative_to(src) or not f.is_file(): raise ValueError('Missing or unsafe: '+str(rel))
        data=f.read_bytes()
        if entry(str(rel),data)!=r: raise ValueError('Source catalog integrity failure: '+str(rel))
        target=dest/rel; target.parent.mkdir(parents=True,exist_ok=True); target.write_bytes(data)
    if manifest['bytes']!=sum(x['bytes'] for x in records): raise ValueError('Invalid catalog size')
    for required in ['index.html','world.html','assets/offline-mode.js','assets/qafar-icon-512.png','assets/qafar-intro.mp4','sw.js']:
        if required not in names: raise ValueError('Missing required runtime '+required)
    changes={'index.html':patch_index,'assets/offline-mode.js':patch_offline}
    for filename,fn in changes.items():
        f=dest/filename; f.write_text(fn(f.read_text(encoding='utf8')),encoding='utf8')
    derived=[entry(r['path'],(dest/r['path']).read_bytes()) if r['path'] in changes else r for r in records]
    version=sha(json.dumps([{k:r[k] for k in ('path','bytes','gitSha1')} for r in derived],ensure_ascii=False,separators=(',',':')).encode())[:20]
    new={**manifest,'source':'native-bundle','version':version,'bytes':sum(r['bytes'] for r in derived),'files':derived}
    encoded=json.dumps(new,ensure_ascii=False,separators=(',',':'))+'\n'
    for mirror in ('offline-manifest.json','assets/offline-manifest.json',f'assets/offline-manifests/{manifest["build"]}.json'):
        f=dest/mirror; f.parent.mkdir(parents=True,exist_ok=True); f.write_text(encoded,encoding='utf8')
    for r in derived:
        if entry(r['path'],(dest/r['path']).read_bytes())!=r: raise ValueError('Staging verification failed '+r['path'])
    if icon_path:
        icon_path.parent.mkdir(parents=True,exist_ok=True)
        subprocess.run(['sips','-z','1024','1024',str(dest/'assets/qafar-icon-512.png'),'--out',str(icon_path)],check=True)
    metadata={'sourceVersion':manifest['version'],'sourceBuild':manifest['build'],'nativeVersion':version,'files':len(derived),'bytes':new['bytes'],'nativeOnlyPatches':sorted(changes),'wavFiles':sum(r['path'].lower().endswith('.wav') for r in derived)}
    if report: report.write_text(json.dumps(metadata,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(metadata,ensure_ascii=False,indent=2))

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('source',type=pathlib.Path); p.add_argument('destination',type=pathlib.Path); p.add_argument('--report',type=pathlib.Path); p.add_argument('--icon',type=pathlib.Path); a=p.parse_args(); stage(a.source,a.destination,a.report,a.icon)
