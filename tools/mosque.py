import bpy, math, os
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
V=[]; F=[]; M=[]
iv,rose,red,brass,blue,light,rug,wood,amber,dark=range(10)
def face(m,*ps):
 i=len(V);V.extend((x,-z,y) for x,y,z in ps);F.append(tuple(range(i,len(V))));M.append(m)
def join(m,a,b):
 for i in range(len(a)):face(m,a[i-1],a[i],b[i],b[i-1])
def solid(m,a,b):
 join(m,a,b);face(m,*a[::-1]);face(m,*b)
def box(m,x,y,z,w,h,d):
 def row(t):return [(x+i*w/2,t,z+j*d/2) for i,j in [(-1,-1),(-1,1),(1,1),(1,-1)]]
 solid(m,row(y-h/2),row(y+h/2))
def circle(x,y,z,r,n):
 return [(x+r*cos(i*2*pi/n),y,z-r*sin(i*2*pi/n)) for i in range(n)]
def drum(m,x,y,z,r,h,t=None,n=12):
 solid(m,circle(x,y,z,r,n),circle(x,y+h,z,r if t==None else t,n))
def arch(x,y,z,r,w,d,side=False,colors=(red,amber),rise=None):
 def p(i,j,k):
  a=i*pi/24;u=(r+j)*cos(a);v=y+((rise or r)+j)*sin(a)
  return (x+k,v,z+u) if side else (x+u,v,z+k)
 for i in range(24):
  def row(k):return [p(i,0,k),p(i,w,k),p(i+1,w,k),p(i+1,0,k)]
  solid(colors[i%2],row(-d/2),row(d/2))
def window(x,z,side=False):
 def panel(m,u,y,w,h):
  box(m,x if side else x+u,y,z+u if side else z,(.45 if m==light else .42) if side else w,h,w if side else (.45 if m==light else .42))
 panel(wood,2*0,2.65,1.65,3.2)
 for a in [-1,1]:
  for b in range(3):panel(light,a*.36,1.7+b*.92,.62,.82)
 arch(x,4.25,z,.81,.13,.47,side,(rose,iv))
 arch(x,4.25,z,.001,.79,.43,side,(amber,light))
# nave and entry
box(rug,0,.025,0,31,.05,22)
for i in range(-7,8):
 z=i*1.45
 for t,m,w in [(0,dark,.13),(-.09,brass,.028),(.09,brass,.028)]:
  box(m,0,.054,z+t,31,.005,w)
 for j in range(-15,16):
  face(amber,(j-.12,.059,z),(j,.059,z+.06),(j+.12,.059,z),(j,.059,z-.06))
box(iv,0,4,-11,31,8,.36)
box(iv,0,6,11,3,4,.36)
for s in [-1,1]:
 box(iv,s*8.5,4,11,14,8,.36)
 box(iv,s*15.5,4,0,.36,8,22)
 for j in range(-3,4):window(s*15.5,j*2.8,True)
 for j in [4.5,7,13]:window(s*j,11)
 for j in range(6):box(rose,s*8.5,.6+j*1.14,11.19,14,.38,.035)
 for j in range(19):drum(iv,s*(.8+j*.8),8,11,.31,.76,.035,4)
 for x in [s*5.6,s*12.8]:
  for z in [-5.6,5.6]:
   for y,r,h,t,m in [(0,.71,.52,.71,rose),(.52,.66,.23,.45,brass),(.75,.44,2.75,.39,iv),(3.5,.43,.4,.75,brass),(3.9,.76,.36,.76,rose)]:
    drum(m,x,y,z,r,h,t)
  arch(x,4.2,0,5.35,.42,.6,True,rise=3.24)
 for z in [-5.6,5.6]:
  arch(9.2*s,4.2,z,3.37,.39,.58,rise=3.27)
  arch(9.2*s,4.2,z,3.25,.1,.62,colors=(brass,brass),rise=3.15)
 box(iv,s*3.55,2.3,12.7,.5,4.6,.5)
 drum(brass,s*3.55,0,12.7,.48,.48)
box(iv,0,6.17,12,8,3.66,2.35)
box(rose,0,8,12,8.3,.18,2.55)
for z in [-5.6,5.6]:arch(0,4.2,z,5.35,.42,.62,rise=3.24)
for y in [7.56,7.9]:box(rose,0,y,11.25,31.5,.17,.34)
# mihrab
for s in [-1,1]:
 box(blue,s*1.52,1.8,-10.65,.34,3.6,.4)
 drum(brass,s*1.24,0,-10.38,.15,3.5)
 for i in range(8):box(iv,s*1.52,.2+i*.44,-10.43,.18,.18,.05)
 for x in [4,7,10,13]:window(x*s,-11)
box(wood,0,1.8,-10.76,2.65,3.6,.2)
arch(0,3.55,-10.65,1.32,.36,.44,colors=(blue,iv))
arch(0,3.55,-10.67,.001,1.32,.34,colors=(amber,brass))
for j in range(6):box(wood,2.8,.14*(j+1),-8.7-j*.32,1.32,.28*(j+1),.32)
def lamp(x,y,z,r):
 drum(blue,x,y-.17,z,r*.3,.17,r)
 drum(light,x,y,z,r,r*1.55,r)
 drum(blue,x,y+r*1.55,z,r,.15,r*.48)
 for a in range(6):drum(dark,x+r*cos(a*pi/3),y,z+r*sin(a*pi/3),.023,r*1.55,n=5)
for x,r,b in [(0,5.6,7),(-9.2,3.6,4.6),(9.2,3.6,4.6)]:
 for s in [-1,1]:box(iv,x,7.92,s*(11+r)/2,2*r,.3,11-r)
 for j in range(48):
  def point(k,i,outer=False):
   a=k*pi/24;v=i*pi/24
   radius=(r+(.12 if outer else 0))*cos(v)
   return (x+radius*cos(a),8+b*sin(v),radius*sin(a))
  def corner(k):
   a=k*pi/24;t=r/max(abs(cos(a)),abs(sin(a)))
   return (x+t*cos(a),8,t*sin(a))
  face(iv,point(j,0),point(j+1,0),corner(j+1),corner(j))
  for i in range(12):
   for o in [False,True]:
    m=(iv if j%4 else rose) if o else (amber if j%2 else rose)
    face(m,point(j,i,o),point(j+1,i,o),point(j+1,i+1,o),point(j,i+1,o))
  if j%2==0:
   a=j*pi/24
   lamp(x+r*.86*cos(a),7.93,r*.86*sin(a),.14)
 drum(red,x,8+b,0,.68,.52,.25)
 drum(brass,x,8+b+.52,0,.115,1.48,.025)
 arch(x,10+b,0,.22,.07,.085,colors=(brass,brass))
 drum(brass,x,6.45,0,.045,b+1.5)
 lamp(x,5.42,0,.64)
 for rad,y in [(1.22,6.43),(2.25,7.25)]:
  join(brass,circle(x,y,0,rad,24),circle(x,y+.14,0,rad,24))
  for j in range(12):
   a=j*pi/6;lamp(x+rad*cos(a),y-.34,rad*sin(a),.185)
   if j%3==0:box(brass,x+rad*cos(a)/2,y,rad*sin(a)/2,abs(rad*cos(a))+.055,.07,abs(rad*sin(a))+.055)
for s in [-1,1]:
 box(iv,s*14.25,7.92,0,2.9,.3,22)
 x=s*10;z=11
 for y,r,h,t,m in [(0,1.68,10,1.59,iv),(10,1.59,1,1.16,rose),(11,1.16,6,1,iv),(17,1,4,.64,iv),(21,.64,1.4,.12,brass),(22.4,.08,.72,.04,dark)]:
  drum(m,x,y,z,r,h,t,8)
 for y,r in [(11,1.84),(15.6,1.54),(19.65,1)]:
  drum(iv,x,y,z,r*.66,.78,r,8)
  drum(rose,x,y+.78,z,r,.66,n=8)
  drum(brass,x,y+1.44,z,r,.11,n=8)
  for j in range(8):
   a=j*pi/4
   drum(iv,x+r*cos(a),y+.8,z+r*sin(a),.11,1,.06,6)
 for y,r,h in [(5,1.56,5),(13,1.07,1.87),(17.23,.86,2.31)]:
  for j in range(8):
   a=j*pi/4;drum(red,x+r*cos(a),y,z+r*sin(a),r*.13,h,r*.065,6)
 arch(x,23.25,z,.19,.052,.09,colors=(brass,brass))
# Plan estimated from the supplied aerial views, in facade-local axes.
# Keep the approach to the main doors open between the two end piers.
grass,leaf,shade=10,11,12
boundary=[(-4,15),(-13,15),(-20,10),(-22,-7),(-15,-20),(5,-22),(17,-16),(22,4),(12,22),(4,15)]
blocks=[]
def strip(a,b,width,y,h,m):
 x,z=a;u,v=b;length=math.hypot(u-x,v-z)
 dx=(v-z)*width/(2*length);dz=(x-u)*width/(2*length)
 def layer(t):return [(x-dx,t,z-dz),(u-dx,t,v-dz),(u+dx,t,v+dz),(x+dx,t,z+dz)]
 solid(m,layer(y),layer(y+h))
def slab(points,m,y):
 for a,b in zip(points,points[1:]):face(m,(0,y,0),(a[0],y,a[1]),(b[0],y,b[1]))
slab(boundary+[boundary[0]],iv,.008)
garden=[(4.8,14.6),(15.8,14.1),(11.9,21.1)]
face(grass,*[(x,.035,z) for x,z in garden])
for a,b in zip(garden,garden[1:]+garden[:1]):
 strip(a,b,.23,.04,.13,rose)
 for j in range(22):
  f=j/22
  drum(leaf if j%3 else shade,a[0]*(1-f)+b[0]*f,.14,a[1]*(1-f)+b[1]*f,.28,.34,.22,7)
# Low ancillary wings with parapets and inset roof lights.
for x,z,w,d in [(-8,-15,9,5),(2,-15.6,8,7),(10.7,-14.4,6,4.4),(17.85,2.8,3.8,9),(-17.55,-1,3.3,10)]:
 blocks.append([x,z,w,d])
 box(iv,x,2,z,w,4,d)
 box(rose,x,3.95,z,w+.25,.23,d+.25)
 box(iv,x,4.13,z,w+.14,.13,d+.14)
 box(blue,x,4.23,z,w*.69,.12,d*.72)
 box(iv,x,4.32,z,w*.53,.15,d*.57)
 for s in [-1,1]:
  box(wood,x,1.52,z+s*d/2,1.37,3,.1)
  box(rose,x,3.14,z+s*d/2,1.85,.23,.65)
  for j in [-1,1]:
   box(blue,x+s*w/2,2,z+j*d*.28,.1,1.6,1.15)
   box(rose,x+s*w/2,1.17,z+j*d*.28,.32,.15,1.35)
for x,z in [(-18,-10),(-16,-13),(-14.6,-16),(-12,11.9),(-15,11.7),(15,-12),(17,-9),(18,-6)]:
 blocks.append([x,z,.52,.52])
 drum(wood,x,0,z,.29,3.6,.17)
 for k in range(7):
  a=k*2.4;r=1.15 if k else 0
  u=x+r*cos(a);v=z+r*sin(a);h=3.1+.6*cos(3*a)
  drum(shade,u,h-1,v,.45,1,1.23,9)
  drum(leaf,u,h,v,1.23,1.5,.31,9)
for a,b in zip(boundary,boundary[1:]):
 for m,y,h,w in [(rose,0,.25,.44),(iv,.25,.83,.32),(rose,1.08,.1,.4),(iv,1.18,.1,.48)]:
  strip(a,b,w,y,h,m)
def pier(x,z,h):
 box(iv,x,h/2,z,.54,h,.54)
 for y,m,w in [(.16,rose,.64),(h-.27,rose,.62),(h,iv,.72)]:
  box(m,x,y,z,w,.15,w)
 drum(brass,x,h+.07,z,.23,.39,.035,8)
for a,b in zip(boundary,boundary[1:]):
 count=math.ceil(math.dist(a,b)/4)
 for j in range(count):
  t=j/count
  pier(a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t,2.85 if a==boundary[0] and not j else 1.55)
pier(4,15,2.85)
for s in [-1,1]:
 lamp(s*4,2.05,14.64,.18)
 # recessed cornices, reveals and ribs
 for h,w in [(.28,.32),(6.78,.12),(7.26,.24),(8,.19)]:
  box(rose,s*15.5,h,0,.59,w,22.5)
  box(iv,s*15.5,h+.17,0,.7,.08,22.6)
 for j in range(7):
  box(rose,s*15.71,3.5,(j-3)*2.8+1.4,.18,6.5,.16)
 for i in range(12):
  a=s*(4.62+i*.89)
  arch(a,6.65,11.28,.34,.1,.16,colors=(iv,iv))
  box(rose,a,6.36,11.24,.63,.6,.1)
 for j in range(7):
  box(rose,s*3.54,.63+j*.51,12.7,.56,.12,.56)
for x,r,b in [(0,5.6,7),(-9.2,3.6,4.6),(9.2,3.6,4.6)]:
 for i in range(24):
  def rib(k,a):
   rad=(r+.17)*cos(k*pi/24)
   return (x+rad*cos(a),8+(b+.045)*sin(k*pi/24),rad*sin(a))
  a=i*pi/12
  for k in range(12):face(red,rib(k,a),rib(k,a+.024),rib(k+1,a+.024),rib(k+1,a))
# Mashrabiya grille over front glazing
for x in [-13,-7,-4.5,4.5,7,13]:
 for s in [-1,1]:
  for i in range(-3,15):
   y=1.1+i*.24
   lo=max(-.78,1.1-y);hi=min(.78,4.22-y)
   if hi>lo:face(wood,(x+s*lo,y+lo,11.24),(x+s*hi,y+hi,11.24),(x+s*hi,y+hi+.034,11.24),(x+s*lo,y+lo+.034,11.24))
mesh=bpy.data.meshes.new("Arar")
mesh.from_pydata(V,[],F)
obj=bpy.data.objects.new("Prince Abdullah Mosque",mesh)
bpy.context.collection.objects.link(obj)
import json
obj["sitePlan"]=json.dumps([boundary,blocks])
for c in "ffe6b6 e49670 87382b c69237 203361 fff7d6 962733 512819 f4b344 24182a 829448 4c793c 29472c".split():
 mat=bpy.data.materials.new(c)
 mat.diffuse_color=[(v/255)**2.2 for v in bytes.fromhex(c)]+[1]
 mesh.materials.append(mat)
mesh.polygons.foreach_set("material_index",M)
# Metric box projection and tileable limestone with recessed joints
import numpy as np
uv=mesh.uv_layers.new()
for f in mesh.polygons:
 axis=max(range(3),key=lambda i:abs(f.normal[i]))
 for li in f.loop_indices:
  p=V[mesh.loops[li].vertex_index]
  uv.data[li].uv=(p[1 if axis==0 else 0]/4,p[1 if axis==2 else 2]/4)
N=512
y,x=np.mgrid[:N,:N]
rng=np.random.default_rng(42)
def noise(w,h):
 grid=rng.normal(size=(h,w))
 u=x*w/N;v=y*h/N;i=u.astype(int);j=v.astype(int)
 return sum(grid[(j+b)%h,(i+a)%w]*abs(1-a-u+i)*abs(1-b-v+j) for a in [0,1] for b in [0,1])
u=(x+64*((y//64)%2))%512
grain=noise(12,42)*.034+noise(51,122)*.027+rng.normal(size=x.shape)*.034
tone=rng.uniform(.80,.97,(8,4))[y//64,u//128]
# joints coincide with the block boundaries
joint=np.minimum(64-abs(u%128-64),32-abs(y%64-32))
height=np.minimum(joint/3,1)+grain*.45
dx,dy=[(np.roll(height,1,i)-np.roll(height,-1,i))*.48 for i in [1,0]]
def image(name,rgb):
 im=bpy.data.images.new(name,N,N,alpha=False)
 im.colorspace_settings.name='Non-Color'
 im.pixels.foreach_set(np.stack([*rgb,np.ones_like(x)],-1).astype('f').ravel())
 im.pack()
 return im
c=np.clip(tone+grain-.29*np.exp(-joint),.23,1)
normal=image('Chisel',(dx+.5,dy+.5,np.sqrt(np.maximum(0,1-dx*dx*4-dy*dy*4))*.5+.5))
for idx in (iv,rose):
 mat=mesh.materials[idx];mat.use_nodes=True
 nodes=mat.node_tree.nodes;link=mat.node_tree.links.new
 shader=nodes.get('Principled BSDF')
 shader.inputs['Roughness'].default_value=.81
 tex=nodes.new('ShaderNodeTexImage')
 tint=(1,.93,.82) if idx==iv else (.88,.60,.48)
 tex.image=image('Travertine '+mat.name,[c*v for v in tint])
 tex.image.colorspace_settings.name='sRGB'
 link(tex.outputs[0],shader.inputs['Base Color'])
 bump=nodes.new('ShaderNodeTexImage');bump.image=normal
 norm=nodes.new('ShaderNodeNormalMap')
 link(bump.outputs[0],norm.inputs[1]);link(norm.outputs[0],shader.inputs['Normal'])
bpy.ops.wm.save_as_mainfile(filepath="/workspace/ArarMosque.blend")
bpy.ops.export_scene.gltf(filepath=os.path.abspath("assets/arar-mosque.glb"),export_format="GLB",export_extras=True)
