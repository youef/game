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
mesh=bpy.data.meshes.new("Arar")
mesh.from_pydata(V,[],F)
obj=bpy.data.objects.new("Prince Abdullah Mosque",mesh)
bpy.context.collection.objects.link(obj)
for c in "ffe6b6 e49670 87382b c69237 203361 fff7d6 962733 512819 f4b344 24182a".split():
 mat=bpy.data.materials.new(c)
 mat.diffuse_color=[(v/255)**2.2 for v in bytes.fromhex(c)]+[1]
 mesh.materials.append(mat)
mesh.polygons.foreach_set("material_index",M)
bpy.ops.wm.save_as_mainfile(filepath="/workspace/ArarMosque.blend")
bpy.ops.export_scene.gltf(filepath=os.path.abspath("assets/arar-mosque.glb"),export_format="GLB")
