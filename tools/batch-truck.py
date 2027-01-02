"""Lossless static geometry batching for the user-supplied QAFAR GLB.
No user build script execution; preserves animated node transforms, all 26 clips, morphs, and the embedded flag PNG."""
import copy, json, struct, sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
src,dst=map(Path,sys.argv[1:3])
b=src.read_bytes(); n=struct.unpack_from('<I',b,12)[0]; j=json.loads(b[20:20+n]); off=20+n
blen,typ=struct.unpack_from('<II',b,off);data=b[off+8:off+8+blen]
oldv=j['bufferViews'];olda=j['accessors'];nodes=j['nodes'];meshes=j['meshes']
dtype={5123:np.dtype('<u2'),5125:np.dtype('<u4'),5126:np.dtype('<f4'),5121:np.dtype('u1'),5122:np.dtype('<i2')}
dims={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def read(i):
 a=olda[i];v=oldv[a['bufferView']];dt=dtype[a['componentType']];d=dims[a['type']];start=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',dt.itemsize*d)
 return np.ndarray((a['count'],d),dtype=dt,buffer=data,offset=start,strides=(stride,dt.itemsize)).copy()
def matrix(a):
 if 'matrix' in a:return np.array(a['matrix'],dtype=float).reshape(4,4).T
 t=np.eye(4);t[:3,:3]=Rotation.from_quat(a.get('rotation',[0,0,0,1])).as_matrix()@np.diag(a.get('scale',[1,1,1]));t[:3,3]=a.get('translation',[0,0,0]);return t
parent={c:i for i,a in enumerate(nodes) for c in a.get('children',[])}
animated={c['target']['node'] for a in j['animations'] for c in a['channels']}
groups={};remove=set()
# Only static, non-morph leaf meshes can be batched. Parent pivots and anchors remain.
for i,a in enumerate(nodes):
 if 'mesh' not in a or a.get('children') or i in animated or i not in parent:continue
 m=meshes[a['mesh']]
 if any('targets' in p or p.get('mode',4)!=4 for p in m['primitives']):continue
 if a.get('name','').startswith(('FlagCloth','SeatPoint','EyePoint','EntryPoint')):continue
 transform=matrix(a);normal=np.linalg.inv(transform[:3,:3]).T
 for p in m['primitives']:
  attrs={k:read(v) for k,v in p['attributes'].items()}
  attrs['POSITION']=(attrs['POSITION']@transform[:3,:3].T+transform[:3,3]).astype('<f4')
  norm=attrs['NORMAL']@normal.T;attrs['NORMAL']=(norm/np.maximum(1e-8,np.linalg.norm(norm,axis=1,keepdims=True))).astype('<f4')
  inds=read(p['indices']).reshape(-1).astype(np.uint32) if 'indices' in p else np.arange(len(attrs['POSITION']),dtype=np.uint32)
  if np.linalg.det(transform[:3,:3])<0:inds=inds.reshape(-1,3)[:,[0,2,1]].reshape(-1)
  groups.setdefault((parent[i],p.get('material',-1),tuple(sorted(attrs))),[]).append((attrs,inds))
 remove.add(i)
# Rebuild BIN with only referenced original views and new batched arrays.
out=bytearray();views=[];acc=[];viewmap={};accmap={}
def view(raw,target=None):
 while len(out)%4:out.append(0)
 d={'buffer':0,'byteOffset':len(out),'byteLength':len(raw)}
 if target:d['target']=target
 out.extend(raw);views.append(d);return len(views)-1
def original_view(i):
 if i not in viewmap:
  v=copy.deepcopy(oldv[i]);raw=data[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']];n=view(raw,v.get('target'))
  if 'byteStride' in v:views[n]['byteStride']=v['byteStride']
  viewmap[i]=n
 return viewmap[i]
def original_acc(i):
 if i not in accmap:
  a=copy.deepcopy(olda[i]);a['bufferView']=original_view(a['bufferView']);accmap[i]=len(acc);acc.append(a)
 return accmap[i]
def new_acc(ar,typ,target,component=5126,limits=False):
 ar=np.ascontiguousarray(ar);a={'bufferView':view(ar.tobytes(),target),'componentType':component,'count':len(ar),'type':typ}
 if limits:a.update(min=ar.min(axis=0).reshape(-1).tolist(),max=ar.max(axis=0).reshape(-1).tolist())
 acc.append(a);return len(acc)-1
newnodes=[];nodemap={};newmeshes=[]
for i,a0 in enumerate(nodes):
 if i in remove:continue
 a=copy.deepcopy(a0);a.pop('children',None)
 if 'mesh' in a:
  m=copy.deepcopy(meshes[a['mesh']])
  for p in m['primitives']:
   p['attributes']={k:original_acc(v) for k,v in p['attributes'].items()}
   if 'indices' in p:p['indices']=original_acc(p['indices'])
   if 'targets' in p:p['targets']=[{k:original_acc(v) for k,v in q.items()} for q in p['targets']]
  a['mesh']=len(newmeshes);newmeshes.append(m)
 nodemap[i]=len(newnodes);newnodes.append(a)
for i,a0 in enumerate(nodes):
 if i in remove:continue
 children=[nodemap[c] for c in a0.get('children',[]) if c in nodemap]
 if children:newnodes[nodemap[i]]['children']=children
for (owner,material,keys),parts in groups.items():
 a={k:np.concatenate([x[0][k] for x in parts]) for k in keys};offset=0;ind=[]
 for attrs,ix in parts:ind.append(ix+offset);offset+=len(attrs['POSITION'])
 ix=np.concatenate(ind)
 # Exact per-attribute identical vertices are welded; no approximation of shape, UV or normals.
 packed=np.concatenate([a[k] for k in keys],axis=1).astype('<f4')
 rec=packed.view(np.dtype((np.void,packed.dtype.itemsize*packed.shape[1]))).ravel()
 _,first,reverse=np.unique(rec,return_index=True,return_inverse=True)
 ix=reverse[ix].astype('<u2' if len(first)<65536 else '<u4')
 attr={}
 for k in keys:attr[k]=new_acc(a[k][first],f'VEC{a[k].shape[1]}',34962,limits=k=='POSITION')
 p={'attributes':attr,'indices':new_acc(ix.reshape(-1,1),'SCALAR',34963,5123 if ix.dtype.itemsize==2 else 5125)}
 if material>=0:p['material']=material
 name=nodes[owner].get('name','Batch')+'_'+(j['materials'][material].get('name','mat') if material>=0 else 'mat')
 meshid=len(newmeshes);newmeshes.append({'name':name,'primitives':[p]})
 idx=len(newnodes);newnodes.append({'name':name,'mesh':meshid});newnodes[nodemap[owner]].setdefault('children',[]).append(idx)
j['nodes']=newnodes;j['meshes']=newmeshes
for sc in j['scenes']:sc['nodes']=[nodemap[i] for i in sc['nodes']]
for animation in j['animations']:
 for sampler in animation['samplers']:
  sampler['input']=original_acc(sampler['input']);sampler['output']=original_acc(sampler['output'])
 for channel in animation['channels']:channel['target']['node']=nodemap[channel['target']['node']]
for image in j.get('images',[]):
 if 'bufferView' in image:image['bufferView']=original_view(image['bufferView'])
j['bufferViews']=views;j['accessors']=acc
while len(out)%4:out.append(0)
j['buffers']=[{'byteLength':len(out)}]
js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();js+=b' '*((-len(js))%4);dst.parent.mkdir(parents=True,exist_ok=True)
dst.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(out))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(out),0x004e4942)+out)
print('nodes',len(nodes),'→',len(newnodes),'meshes',len(meshes),'→',len(newmeshes),'clips',len(j['animations']),'bytes',len(b),'→',dst.stat().st_size)
