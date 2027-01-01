"""Generate the exact deploy-time runtime manifest (no source models, raw legacy duplicates or tests)."""
import argparse,hashlib,json,pathlib,os,re
p=argparse.ArgumentParser();p.add_argument('root',type=pathlib.Path);p.add_argument('--build-id');args=p.parse_args();root=args.root.resolve()
excluded={'assets/toyota_corolla.glb','assets/characters/Luffy_Rigged.glb','assets/portraits/luffy.png','assets/offline-manifest.json'}
# The deployment commit ID is independent of the content-manifest digest, so the
# unique manifest URL and the worker's own checksum do not form a hash cycle.
worker=root/'sw.js';worker_text=worker.read_text(encoding='utf8')
build=args.build_id or os.environ.get('GITHUB_SHA') or hashlib.sha256((root/'index.html').read_bytes()+(root/'world.html').read_bytes()+re.sub(r"const BUILD_HINT='[^']*';","const BUILD_HINT='__QAFAR_OFFLINE_BUILD__';",worker_text).encode()).hexdigest()[:20]
if not re.fullmatch(r'[a-f0-9]{20,40}',build):raise SystemExit('Invalid offline deployment build identifier')
updated,n=re.subn(r"const BUILD_HINT='[^']*';",f"const BUILD_HINT='{build}';",worker_text,count=1)
if n!=1:raise SystemExit('Missing build hint in offline service worker')
worker.write_text(updated,encoding='utf8')
files=[]
for name in ('index.html','world.html','sw.js','manifest.webmanifest','assets','vendor'):
 a=root/name
 if a.is_file():files.append(a)
 elif a.is_dir():files.extend(x for x in a.rglob('*') if x.is_file())
records=[]
for path in sorted(files,key=lambda x:x.relative_to(root).as_posix()):
 name=path.relative_to(root).as_posix()
 if name in excluded or name.startswith('assets/offline-manifests/'):continue
 data=path.read_bytes();records.append({'path':name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
encoded=json.dumps(records,separators=(',',':'),ensure_ascii=False).encode()
m={'schema':1,'build':build,'version':hashlib.sha256(encoded).hexdigest()[:20],'bytes':sum(x['bytes'] for x in records),'files':records}
manifest=json.dumps(m,separators=(',',':'),ensure_ascii=False)+'\n'
for file in [root/'offline-manifest.json',root/'assets/offline-manifest.json',root/'assets/offline-manifests'/f'{build}.json']:
 file.parent.mkdir(parents=True,exist_ok=True);file.write_text(manifest,encoding='utf8')
print(f"Verified offline manifest: {len(records)} files, {m['bytes']:,} bytes, version {m['version']}")
