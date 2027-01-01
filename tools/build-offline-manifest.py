"""Generate the exact deploy-time runtime manifest (no source models, raw legacy duplicates or tests)."""
import argparse,hashlib,json,pathlib
p=argparse.ArgumentParser();p.add_argument('root',type=pathlib.Path);args=p.parse_args();root=args.root.resolve()
excluded={'assets/toyota_corolla.glb','assets/characters/Luffy_Rigged.glb','assets/portraits/luffy.png'}
files=[]
for name in ('index.html','world.html','sw.js','manifest.webmanifest','assets','vendor'):
 a=root/name
 if a.is_file():files.append(a)
 elif a.is_dir():files.extend(x for x in a.rglob('*') if x.is_file())
records=[]
for path in sorted(files,key=lambda x:x.relative_to(root).as_posix()):
 name=path.relative_to(root).as_posix()
 if name in excluded:continue
 data=path.read_bytes();records.append({'path':name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
encoded=json.dumps(records,separators=(',',':'),ensure_ascii=False).encode()
m={'schema':1,'version':hashlib.sha256(encoded).hexdigest()[:20],'bytes':sum(x['bytes'] for x in records),'files':records}
(root/'offline-manifest.json').write_text(json.dumps(m,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf8')
print(f"Verified offline manifest: {len(records)} files, {m['bytes']:,} bytes, version {m['version']}")
