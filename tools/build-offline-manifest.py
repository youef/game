"""Generate verified deployed manifests and optional checked-in snapshot mirrors."""
import argparse,hashlib,json,pathlib,os,re
p=argparse.ArgumentParser();p.add_argument('root',type=pathlib.Path);p.add_argument('--build-id');p.add_argument('--snapshot',action='store_true');args=p.parse_args();root=args.root.resolve()
excluded={'assets/toyota_corolla.glb','assets/characters/Luffy_Rigged.glb','assets/portraits/luffy.png','assets/offline-manifest.json'}
worker=(root/'sw.js').read_text(encoding='utf8');match=re.search(r"const BUILD_HINT='([a-f0-9]{20,40})';",worker)
if not match:raise SystemExit('Missing offline worker catalog hint')
hint=match.group(1);build=args.build_id or os.environ.get('GITHUB_SHA') or hint
if not re.fullmatch(r'[a-f0-9]{20,40}',build):raise SystemExit('Invalid offline deployment build identifier')
files=[]
for name in ('index.html','world.html','sw.js','manifest.webmanifest','assets','vendor'):
 a=root/name
 if a.is_file():files.append(a)
 elif a.is_dir():files.extend(x for x in a.rglob('*') if x.is_file())
records=[]
for path in sorted(files,key=lambda x:x.relative_to(root).as_posix()):
 name=path.relative_to(root).as_posix()
 if name.startswith('assets/qafar-redesign-ui-kit/') and not (re.fullmatch(r'assets/qafar-redesign-ui-kit/(?:buttons|panels|icons-gold|icons-teal|hud|garage|identity|colors)/[^/]+\.png',name,re.I) or re.fullmatch(r'assets/qafar-redesign-ui-kit/v2/(?:buttons|panels|garage|hud|icons|identity)/[^/]+\.png',name,re.I) or name in {'assets/qafar-redesign-ui-kit/colors/colors.css','assets/qafar-redesign-ui-kit/v2/identity/colors.css'}):continue
 if name.startswith('assets/qafar-redesign-ui-kit-v3-realistic/') and not (re.fullmatch(r'assets/qafar-redesign-ui-kit-v3-realistic/(?:buttons|panels|garage|hud|icons|identity)/[^/]+\.png',name,re.I) or name=='assets/qafar-redesign-ui-kit-v3-realistic/identity/colors.css'):continue
 if name.startswith('assets/qafar-voice-gaps/') and not (name.startswith('assets/qafar-voice-gaps/recordings/') and name.endswith('.wav') or name=='assets/qafar-voice-gaps/voice-gaps-manifest.json'):continue
 if (re.match(r'^assets/qafar-sfx(?:-real)?/',name,re.I) and not re.fullmatch(r'assets/qafar-sfx(?:-real)?/(?:patrol|footsteps|jump|breathing|drift)/[^/]+\.wav',name,re.I)):continue
 if re.search(r'^assets/(?:mughamarat-albar-ui-kit|qafar-loading-pack|qafar-logo|qafar-sfx-real|qafar-sfx|qafar-ui-kit)/.*\.zip(?:\.part\d+)?$',name,re.I) or name in excluded or name.startswith(('assets/offline-manifests/','assets/qafar-truck/','assets/qafar-redesign/')) or (name.startswith('assets/qafar-voices/') and not name.startswith('assets/qafar-voices/recordings/') and name not in {'assets/qafar-voices/voice-manifest.json','assets/qafar-voices/02-recording-list.csv','assets/qafar-voices/03-dynamic-segments.csv'}):continue
 data=path.read_bytes();git=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
 records.append({'path':name,'bytes':len(data),'gitSha1':git,'sha256':hashlib.sha256(data).hexdigest()})
# SHA-1 Git object IDs establish the same deterministic version as the public-tree fallback; downloads prefer SHA-256.
version_records=[{k:x[k] for k in ('path','bytes','gitSha1')} for x in records]
encoded=json.dumps(version_records,separators=(',',':'),ensure_ascii=False).encode()
m={'schema':1,'source':'repo-snapshot' if args.snapshot else 'deploy','build':build,'version':hashlib.sha256(encoded).hexdigest()[:20],'bytes':sum(x['bytes'] for x in records),'files':records}
manifest=json.dumps(m,separators=(',',':'),ensure_ascii=False)+'\n'
for file in {root/'offline-manifest.json',root/'assets/offline-manifest.json',root/'assets/offline-manifests'/f'{build}.json',root/'assets/offline-manifests'/f'{hint}.json'}:
 file.parent.mkdir(parents=True,exist_ok=True);file.write_text(manifest,encoding='utf8')
print(f"Verified offline manifest: {len(records)} files, {m['bytes']:,} bytes, version {m['version']}, source {m['source']}")
