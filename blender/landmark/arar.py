"""blender -b -P blender/landmark/arar.py. One metre per unit."""
import bpy
from math import pi,cos,sin
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
dark='181c24'; white='ede5d8'; gold='d49d46'; green='29463f'; lamp='fff1cb'
V=[];F=[];C=[]
def point(x,y,z):
 return (ox+x*cos(a)-y*sin(a),oy+x*sin(a)+y*cos(a),z)
def face(points,c):
 i=len(V);V.extend(points);F.append(list(range(i,len(V))));C.append(c)
def loft(rings,c):
 face(rings[0][::-1],c)
 for p,q in zip(rings,rings[1:]):
  for j in range(len(p)):face([p[j-1],p[j],q[j],q[j-1]],c)
 face(rings[-1],c)
def box(x,y,z,w,d,h,c,flare=1):
 loft([[point(x+i*w*s/2,y+j*d*s/2,z+k*h/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for k,s in [(-1,1),(1,flare)]],c)
def turn(x,y,profile,c,n=12):
 loft([[point(x+r*cos(i*2*pi/n),y+r*sin(i*2*pi/n),z) for i in range(n)] for z,r in profile],c)
def rod(p,q,r,c):
 v=Vector(q)-Vector(p);u=v.normalized().cross(Vector((0,1,0)));u.normalize();w=v.normalized().cross(u)
 loft([[point(*(Vector(t)+r*(cos(i*pi/3)*u+sin(i*pi/3)*w))) for i in range(6)] for t in (p,q)],c)
def finish(name):
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(V,[],F);mesh.update()
 colors=mesh.color_attributes.new(name='Stone',type='BYTE_COLOR',domain='CORNER')
 for m in mats:mesh.materials.append(m)
 for f,c in zip(mesh.polygons,C):
  f.material_index=1 if c==lamp else 2 if c==gold else 0
  for i in f.loop_indices:colors.data[i].color_srgb=tuple(int(c[k:k+2],16)/255 for k in (0,2,4))+(1,)
 obj=bpy.data.objects.new(name,mesh);scene.collection.objects.link(obj)
 V.clear();F.clear();C.clear()
mats=[]
for name in ['Arar stone','Arar light','Arar bronze']:
 m=bpy.data.materials.new(name);m.use_nodes=True
 b=m.node_tree.nodes.get('Principled BSDF')
 attr=m.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Stone'
 m.node_tree.links.new(attr.outputs[0],b.inputs['Base Color'])
 b.inputs['Roughness'].default_value=.31 if mats else .61
 if len(mats)==2:b.inputs['Metallic'].default_value=.55
 mats.append(m)
ox=oy=a=0
# Plaza, concentric risers and marble podium
turn(0,0,[(-.42,7.96),(.18,7.96)],'a86b57',128)
for i in range(88):
 a=i*pi/44
 box(0,-7.86,.1,.563,.25,.24,'f5bb1f' if i%2 else dark)
for i in range(4):
 r=4.35-i*.36
 turn(0,0,[(.18+i*.145,r),(.31+i*.145,r)],green if i%2 else '858479',64)
 turn(0,0,[(.31+i*.145,r+.02),(.325+i*.145,r+.02)],white,64)
a=0
box(0,0,4.8,2,2,8.1,'a8a6a0')
for i in range(4):
 a=i*pi/2
 for j in [-1,1]:
  box(j*.84,-.935,4.77,.36,.37,8,dark)
  for k in range(19):box(j*.84,-1.122,1.04+k*.393,.36,.008,.009,'585657')
  box(j*.74,-1.09,8.49,.44,.34,.41,white)
  box(j*.74,-1.09,8.27,.39,.31,.04,gold)
 box(0,-1.018,5.77,.92,.07,5.52,dark)
 for j in range(9):box(0,-1.063,3.37+j*.606,.86,.063,.601,white if j%3 else 'ddd7ce')
 box(0,-1.024,1.88,.74,.09,1.64,gold)
 box(0,-1.08,1.88,.68,.03,1.57,green if i%2 else '4a271b')
 box(0,-1.349,9.93,1.18,.06,1.22,gold)
 box(0,-1.39,9.93,1.12,.05,1.16,white)
 box(0,-1.424,9.93,1.04,.02,1.08,dark)
 box(0,-1.43,11.12,1.19,.36,.34,white,.76)
 for k in range(5):box(0,-1.332,9.18+.38*k,2.66,.009,.009,'524e49')
for z,w,h,c,f in [(8.83,2.29,.19,white,1),(8.98,2.56,.11,dark,1),(9.09,2.63,.11,white,1),(9.96,2.66,1.64,dark,1),(10.8,2.75,.1,'090b10',1),(11.28,2.66,.86,dark,1.14),(11.75,3.1,.1,white,1),(11.91,2.77,.22,dark,1),(12.05,3.13,.09,gold,1),(12.16,3.24,.14,white,1),(12.37,2.89,.3,white,.05)]:
 box(0,0,z,w,w,h,c,f)
finish('Arar')
for i in range(8):
 a=i*pi/4+pi/8;ox=6.69*sin(a);oy=-6.69*cos(a)
 turn(0,0,[(.18,.18),(.26,.18),(.33,.123),(.74,.081),(.84,.102),(.9,.052),(3.24,.033)],dark)
 for z,r in [(.32,.135),(.82,.114),(1.78,.08),(3.27,.069)]:
  turn(0,0,[(z-.05,r*.62),(z,r),(z+.05,r*.62)],gold)
 turn(0,0,[(3.3,.06),(3.5,.006)],gold)
 for j in [-1,1]:
  for h in [.34,.69]:
   p=(0,0,3.21-h)
   for k in range(1,9):
    t=k/8;q=(j*.74*t,0,3.21-h*(1-t)**2)
    rod(p,q,.019,dark);p=q
  for k in range(8):
   def arc(u):return (j*(.36+.1*cos(u)),0,2.90+.1*sin(u))
   rod(arc(k*pi/4),arc((k+1)*pi/4),.012,dark)
  turn(j*.74,0,[(2.96,.19),(3.04,.11),(3.09,.027),(3.23,.025)],dark)
  turn(j*.74,0,[(2.68,.025),(2.8,.133),(2.95,.17)],lamp)
  turn(j*.74,0,[(2.94,.18),(2.98,.19)],gold)
finish('Lanterns')
# Full standalone street and clock faces. Runtime substitutes the connected
# asphalt and four live Saudi time dials for these two preview meshes.
ox=oy=a=0
for i in range(4):
 a=i*pi/2
 box(0,-1.44,9.93,1.01,.01,1.04,white)
 for k in range(60):
  t=k*pi/30
  box(.45*sin(t),-1.451,9.93+.45*cos(t),.032 if k%5==0 else .009,.012,.036 if k%5==0 else .009,dark)
 for x,z in [(-.23,.14),(.34,.2)]:
  rod((0,-1.47,9.93),(x,-1.47,9.93+z),.018,dark)
finish('DisplayDial')
for i in range(128):
 a=i*pi/64
 def p(r,t,h):return (r*cos(t),r*sin(t),h)
 for r,R,h,c in [(7.93,16.5,0,'3d4045'),(16.45,18.5,.07,'b5a996')]+([(12,12.13,.018,white)] if i%4<2 else []):
  face([p(r,a,h),p(R,a,h),p(R,a+pi/64,h),p(r,a+pi/64,h)],c)
finish('DisplayRoad')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/landmark/Arar.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'assets/Arar.glb'))
