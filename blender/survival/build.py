"""Run with blender -b -P blender/survival/build.py from the checkout."""
import bpy, math, random
from mathutils import Vector
from pathlib import Path
random.seed(17)
root=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
def material(name,color,metal=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 b=m.node_tree.nodes.get("Principled BSDF");b.inputs['Base Color'].default_value=(*color,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=.68 if not metal else .37
 return m
wood=[material('Oiled cedar '+str(i),(.245+i*.023,.116+i*.012,.052+i*.007)) for i in range(4)]
beam=material('Charred timber',(.11,.062,.039));iron=material('Forged steel',(.145,.185,.19),.76);brass=material('Brass bolts',(.56,.33,.105),.7);stone=material('Granite',(.29,.33,.32));leaf=material('Pine needles',(.065,.22,.125));berry=material('Wild berry',(.55,.06,.035));cloth=material('Waxed teal canvas',(.09,.30,.28))
# Bake the cedar tint into each grain map so the web export matches Blender.
size=128
grain=[]
for j in range(size):
 for i in range(size):
  u=2*math.pi*i/size;v=2*math.pi*j/size
  warp=.85*math.sin(v)+.23*math.sin(3*v+2*u)
  grain.append(.84+.09*math.sin(14*u+warp)+.04*math.sin(37*u+2*warp)+random.uniform(-.024,.024))
for m in wood+[beam]:
 image=bpy.data.images.new(m.name+' grain',width=size,height=size)
 pixels=[]
 for shade in grain:
  pixels.extend([1.055*(channel*shade)**(1/2.4)-.055 for channel in m.diffuse_color[:3]]+[1.0])
 image.pixels.foreach_set(pixels);image.pack()
 texture=m.node_tree.nodes.new('ShaderNodeTexImage');texture.image=image
 m.node_tree.links.new(texture.outputs['Color'],m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
def finish(o,m):
 o.data.materials.append(m);return o
def box(x,y,z,w,d,h,m,tilt=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z));o=bpy.context.object;o.dimensions=(w,d,h);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler.y=tilt
 mod=o.modifiers.new('Softened edges','BEVEL');mod.width=min(.023,w*.1,d*.1,h*.1);mod.segments=2;bpy.ops.object.modifier_apply(modifier=mod.name)
 return finish(o,m)
def cone(x,y,z,r,t,h,m,n=12):
 bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=t,depth=h,location=(x,y,z));return finish(bpy.context.object,m)
def rock(x,y,z,scale,m):
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1,location=(x,y,z));o=bpy.context.object;o.scale=scale;o.rotation_euler.z=random.random()*6;return finish(o,m)
def plank(x,y,z,w,d,h):return box(x,y,z,w,d,h,random.choice(wood))
def wall(kind):
 for x in [-1.91,1.91]:box(x,0,1.5,.18,.21,3,beam)
 for i in range(14):
  x=(i-6.5)*.268
  if kind=='door' and abs(x)<.70:
   plank(x,0,2.67,.26,.14,.61);continue
  if kind=='window' and abs(x)<1:
   plank(x,0,.54,.26,.14,1.08);plank(x,0,2.69,.26,.14,.62);continue
  plank(x,0,1.5,.26,.14,2.95)
 box(0,0,2.94,4,.23,.12,beam)
 if kind=='window':
  for z in [1.08,2.37]:box(0,0,z,2.28,.26,.13,beam)
  for x in [-1.07,0,1.07]:box(x,0,1.72,.09,.18,1.29,beam)
  box(0,0,1.74,2.2,.13,.07,beam)
 if kind=='wall':
  for x in [-.92,.92]:box(x,-.095,1.5,.14,.08,3.24,beam,(-1 if x<0 else 1)*.54)
def make(k):
 if k in ('wall','window','door'):wall(k)
 elif k=='fence':
  for x in [-1.9,1.9]:box(x,0,1.3,.20,.24,2.6,beam)
  for i in range(13):plank((i-6)*.30,0,1.25,.27,.13,2.5)
  for z in [.55,1.95]:box(0,.10,z,4,.13,.15,beam)
 elif k=='gate':
  wall('door')
 elif k=='farm':
  soil=material('Rich soil',(.11,.052,.022))
  box(0,0,.12,3.8,3.8,.24,soil)
  for x in [-1.95,1.95]:plank(x,0,.16,.10,4,.32)
  for y in [-1.95,1.95]:plank(0,y,.16,4,.10,.32)
 elif k=='pool':
  tile=material('Pool tile',(.16,.43,.50))
  box(0,0,.04,4,4,.08,tile)
  for x in [-1.9,1.9]:box(x,0,.65,.20,4,1.3,tile)
  for y in [-1.9,1.9]:box(0,y,.65,4,.20,1.3,tile)
  for i in range(4):box(0,-1.45+i*.33,.15+i*.15,1.3,.35,.3+i*.3,tile)
 elif k=='paving':
  for x in range(4):
   for y in range(4):box(x-1.5,y-1.5,.06,.97,.97,.12,stone)
 elif k=='pergola':
  for x in [-1.85,1.85]:
   for y in [-1.85,1.85]:box(x,y,1.5,.2,.2,3,beam)
  for i in range(9):plank((i-4)*.48,0,3.06,.15,4.2,.18)
  for y in [-1.85,1.85]:box(0,y,2.94,4.2,.2,.2,beam)
 elif k=='leaf':
  for i in range(5):plank(.134+i*.268,0,1.13,.262,.09,2.26)
  for z in [.38,1.84]:box(.66,-.06,z,1.31,.06,.082,iron)
  rock(1.16,-.13,1.03,(.064,.065,.064),brass)
 elif k=='landing':
  for side in [-1,1]:
   for i in range(4):plank(side*(.86+(i+.5)*.285),0,-.075,.279,3.99,.15)
   box(side*1.88,0,-.18,.17,4,.2,beam)
   box(side*.89,0,-.18,.12,4,.2,beam)
  for i in range(2):plank(0,1.64+i*.24,-.075,1.72,.237,.15)
 elif k in ('floor','roof'):
  for i in range(12):plank((i-5.5)/3,0,-.075,.327,3.99,.15)
  for y in [-1.84,0,1.84]:box(0,y,-.23,4,.20,.25,beam)
  if k=='floor':
   for x in [-1.76,1.76]:
    for y in [-1.76,1.76]:box(x,y,-.59,.32,.33,1.08,beam)
 elif k=='stairs':
  for i in range(14):plank(0,-2+(i+.5)*4/14,(i+1)*3/14-.07,1.53,.305,.14)
  for x in [-.64,.64]:
   o=box(x,0,1.35,.14,4.96,.18,beam);o.rotation_euler.x=math.atan2(3,4)
  for i in [0,4,8,13]:box(-.72,-2+(i+.5)*4/14,(i+1)*3/14+.42,.09,.09,.86,beam)
  o=box(-.72,0,2.45,.12,4.97,.105,wood[2]);o.rotation_euler.x=math.atan2(3,4)
 elif k=='bench':
  for x in [-.75,.75]:
   for y in [-.36,.36]:box(x,y,.48,.16,.16,.96,beam)
  for i in range(4):plank(0,(i-1.5)*.23,.99,1.9,.223,.15)
  box(-.48,.15,1.14,.34,.23,.2,iron)
 elif k=='tree':
  # Desert acacia with a forked trunk and an uneven umbrella crown.
  bark=material('Acacia bark',(.16,.092,.052))
  foliage=[material('Acacia olive '+str(i),c) for i,c in enumerate([(.10,.16,.061),(.147,.215,.077),(.17,.25,.083),(.21,.282,.10)])]
  rng=random.Random(71)
  def branch(start,end,r0,r1):
   u,v=Vector(start),Vector(end);axis=v-u
   o=cone(*((u+v)/2),r0,r1,axis.length,bark,9)
   o.rotation_euler=axis.to_track_quat('Z','Y').to_euler()
  bend=(.13,-.06,1.45)
  branch((0,0,0),bend,.245,.165)
  for i in range(7):
   a=i*2.399;r=1.05+.22*(i%3)
   fork=(math.cos(a)*.65,math.sin(a)*.65,2.18+rng.uniform(-.2,.2))
   branch(bend,fork,.14,.079)
   for side in [-1,1]:
    angle=a+side*.31;h=2.85+rng.uniform(-.16,.38);x=r*math.cos(angle);y=r*math.sin(angle)
    branch(fork,(x,y,h),.079,.032)
    for j in range(4):
     az=j*1.57+a;rad=.28+j*.065
     rock(x+rad*math.cos(az),y+rad*math.sin(az),h+.065*j,(.67+rng.random()*.23,.54+rng.random()*.18,.26+rng.random()*.16),foliage[(i+j)%4])
  rock(.06,.02,3.38,(1.02,.92,.43),foliage[2])
 elif k=='ore':
  slate=[material('Ironstone '+str(i),tone) for i,tone in enumerate([(.17,.18,.16),(.23,.23,.20),(.32,.29,.235),(.37,.32,.24)])]
  for i in range(11):
   a=i*2.4;r=.25*math.sqrt(i);x=math.cos(a)*r;y=math.sin(a)*r
   o=rock(x,y,.24,(.52,.44,.28+.56/(1+r)),slate[i%4])
   if i%2==0:
    vein=rock(x+.12,y-.11,.49,(.17,.075,.20),brass);vein.rotation_euler.y=.64
 elif k=='bush':
  for i in range(12):
   a=i*2.4;r=.18*math.sqrt(i);x=math.cos(a)*r;y=math.sin(a)*r
   rock(x,y,.37,(.37,.34,.31),leaf);rock(x,y,.64,(.072,.069,.08),berry)
 elif k=='spring':
  cone(0,0,.18,.92,.87,.16,cloth,28)
  for i in range(12):rock(math.sin(i*.524)*.95,math.cos(i*.524)*.95,.18,(.25,.21,.18),stone)
 else:
  cone(0,0,.29,.041,.034,.58,wood[2]);cone(0,0,.13,.046,.045,.17,beam);cone(0,0,.50,.048,.046,.10,brass)
  if k=='axe':o=box(.09,0,.56,.24,.08,.18,iron,-.16)
  if k=='pick':
   for s in [-1,1]:box(s*.11,0,.57,.28,.065,.069,iron,s*.27)
  if k=='hammer':box(0,0,.56,.32,.11,.13,iron)
  if k=='mallet':box(0,0,.56,.38,.19,.20,wood[2])
  if k=='sickle':
   for i in range(8):box(.15*math.sin(i*.32),0,.56+.11*(1-math.cos(i*.32)),.087,.029,.035,iron,-i*.32)
  if k=='shovel':rock(0,0,.61,(.14,.035,.18),iron)
  if k=='saw':
   box(.12,0,.59,.34,.033,.11,iron)
   for i in range(8):box(i*.04-.02,0,.525,.036,.028,.036,iron,.7)
keys='fence gate farm pool paving pergola floor wall window door leaf stairs roof landing bench tree ore bush spring axe pick hammer mallet sickle shovel saw'.split()
for j,k in enumerate(keys):
 bpy.ops.object.select_all(action='DESELECT');before=set(bpy.context.scene.objects);make(k);parts=list(set(bpy.context.scene.objects)-before)
 for o in parts:o.select_set(True)
 bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();o=bpy.context.object;bpy.ops.object.origin_set(type='ORIGIN_CURSOR');bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);o.name=k
 o['module']=k;o['grid_m']=4
 bpy.ops.export_scene.gltf(filepath=str(root/'assets/survival'/f'{k}.glb'),use_selection=True,export_format='GLB')
 o.location=((j%5)*5,(j//5)*5,0)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/survival/FieldKit.blend'),compress=True)
