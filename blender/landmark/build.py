import bpy, math, os
from mathutils import Vector
from math import sin,cos,pi
root=os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version=0
def material(name,c,metal=0,rough=.5,emit=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=emit
 return m
stone=material('Sandstone',(.65,.49,.29))
ivory=material('Ivory ceramic',(.88,.79,.59),.12)
gold=material('Brushed bronze',(.63,.36,.11),.65,.29)
blue=material('Blue glass',(.018,.15,.25),.58,.21)
navy=material('Deep enamel',(.015,.055,.12),.5,.26)
light=material('Turquoise lighting',(.015,.65,.56),.2,.3,2)
paving=material('Paving',(.32,.26,.19))
green=material('Palm foliage',(.07,.21,.085))
wood=material('Palm trunk',(.27,.14,.055))
parts=[]
def mesh(name,v,f,m):
 d=bpy.data.meshes.new(name);d.from_pydata(v,[],f);d.update()
 o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.data.materials.append(m);parts.append(o);return o
def cylinder(name,r,depth,z,m,n=64,x=0,y=0):
 bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=depth,location=(x,y,z))
 o=bpy.context.object;o.name=name;o.data.materials.append(m);parts.append(o);return o
def tube(name,pts,r,m):
 v=[];f=[]
 for i,p in enumerate(pts):
  t=(Vector(pts[min(i+1,len(pts)-1)])-Vector(pts[max(i-1,0)])).normalized()
  u=t.cross(Vector((0,0,1)) if abs(t.z)<.9 else Vector((1,0,0))).normalized();w=t.cross(u)
  for j in range(8):v.append(tuple(Vector(p)+r*(u*cos(j*pi/4)+w*sin(j*pi/4))))
  if i:
   for j in range(8):
    a=(i-1)*8+j;b=(i-1)*8+(j+1)%8;f.append((a,b,b+8,a+8))
 return mesh(name,v,f,m)
def ring(r,z,rad,m):
 tube('Circular trim',[(r*cos(a*2*pi/96),r*sin(a*2*pi/96),z) for a in range(97)],rad,m)
# Broad accessible plaza and stepped foundation
cylinder('Plaza foundation',25,.8,-.25,stone)
cylinder('Paved plaza',24.6,.16,.2,paving)
for r in (9,13,19,24):ring(r,.31,.065,ivory)
for j in range(48):
 a=j*2*pi/48
 tube('Paving joint',[(13*cos(a),13*sin(a),.31),(24*cos(a),24*sin(a),.31)],.026,gold)
for r,z,d,m in [(8,.42,.3,ivory),(7.3,.68,.25,stone),(6.7,.92,.25,ivory),(6,1.18,.3,navy)]:
 cylinder('Tower steps',r,d,z,m)
# Hourglass tower with individually colored diamond cladding
def radius(t):return 3.05+2.9*(abs(2*t-1)**1.7)
v=[];f=[]
for j in range(25):
 t=j/24;r=radius(t)-.06
 for i in range(96):v.append((r*cos(i*2*pi/96),r*sin(i*2*pi/96),1.3+32*t))
 if j:
  for i in range(96):
   a=(j-1)*96+i;b=(j-1)*96+(i+1)%96;f.append((a,b,b+96,a+96))
mesh('Continuous glazed shell',v,f,blue)
levels=12;segments=24
for j in range(levels):
 for i in range(segments):
  def point(t,a):
   r=radius(t);return (r*cos(a),r*sin(a),1.3+32*t)
  t=j/levels;u=(j+1)/levels;a=(i+.5*(j%2))*2*pi/segments;step=2*pi/segments
  mid=(t+u)/2
  v=[point(t,a),point(mid,a+step/2),point(u,a+step/2),point(mid,a-step/2)]
  mesh('Diamond panel',v,[(0,1,2),(0,2,3)],(ivory,gold,ivory,blue)[(i+j*2)%4] if j>1 else navy if i%2 else ivory)
  if i==0 and j%3==0:ring(radius(t)+.035,1.3+32*t,.075,gold)
# Glazed observation crown
for z,r,d,m in [(33.3,6.1,.4,gold),(33.8,6.3,.55,ivory),(36,6.9,4,blue),(38.1,7.15,.35,ivory),(38.5,7.25,.3,gold),(38.8,6.8,.3,navy)]:
 cylinder('Observation crown',r,d,z,m)
for i in range(32):
 a=i*2*pi/32
 tube('Window mullion',[(6.92*cos(a),6.92*sin(a),34),(6.92*cos(a),6.92*sin(a),38)],.065,gold)
ring(6.1,33.5,.13,light);ring(7.1,38.4,.10,light)
cylinder('Roof mast',.11,4,40.8,gold,16)
# Open radial pergola arches around plaza
for i in range(12):
 a=i*2*pi/12
 pts=[]
 for k in range(25):
  t=k/24;b=a+(t-.5)*.38
  pts.append((21*cos(b),21*sin(b),.3+3.8*sin(pi*t)))
 tube('Stone arcade',pts,.28,ivory)
 if i%2==0:
  x,y=16*cos(a),16*sin(a)
  cylinder('Planter',1.55,.45,.52,stone,32,x,y)
  tube('Palm trunk',[(x,y,.7),(x+.15,y,2.8),(x+.3,y,4.6)],.19,wood)
  for k in range(9):
   b=k*2*pi/9;v=[]
   for n in range(9):
    t=n/8;xx=x+.3+2.1*t*cos(b);yy=y+2.1*t*sin(b);zz=4.6+1.1*sin(pi*t)-.65*t
    w=.29*sin(pi*t)
    v.extend([(xx-w*sin(b),yy+w*cos(b),zz),(xx+w*sin(b),yy-w*cos(b),zz)])
   mesh('Palm frond',v,[(2*n,2*n+1,2*n+3,2*n+2) for n in range(8)],green)
 for r in (11,23):
  x,y=r*cos(a),r*sin(a)
  cylinder('Light base',.24,.22,.42,gold,16,x,y)
  cylinder('Light bollard',.105,.85,.85,navy,12,x,y)
  cylinder('Lantern',.14,.18,1.3,light,12,x,y)
# Consolidate by material for efficient game rendering
groups={}
for o in parts:groups.setdefault(o.data.materials[0],[]).append(o)
for m,obs in groups.items():
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join()
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 obs[0].name='Landmark | '+m.name
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'Landmark.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(root,'..','..','assets','GatheringLandmark.glb'),export_format='GLB',export_yup=True)
