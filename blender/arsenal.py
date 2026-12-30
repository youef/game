import bpy, math, sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'assets'/'arsenal'
root.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
def material(name,rgb):
 m=bpy.data.materials.new(name)
 m.diffuse_color=(*rgb,1);m.metallic=.54;m.roughness=.31
 return m
walnut=material('Oiled walnut',(.39,.146,.048))
walnut.metallic=0;walnut.roughness=.4
steel=material('Machined steel',(.25,.30,.34))
steel.metallic=.86;steel.roughness=.23
body=material('Skin',(.04,.36,.41))
dark=material('Carbon',(.023,.033,.051))
gold=material('Trim',(.96,.45,.06))
glass=material('Lens',(.02,.58,.87))
def box(x,y,z,w,d,h,m=dark,angle=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y))
 o=bpy.context.object;o.dimensions=(w,h,d)
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.rotation_euler.x=angle
 mod=o.modifiers.new('Chamfer','BEVEL');mod.width=min(w,d,h)*.18;mod.segments=1 if min(w,d,h)<.022 else 2
 bpy.ops.object.modifier_apply(modifier=mod.name);o.data.materials.append(m)
def tube(y,z,r,h,m):
 bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=h,location=(0,-z,y),rotation=(math.pi/2,0,0))
 obj=bpy.context.object
 for poly in obj.data.polygons:poly.use_smooth=len(poly.vertices)==4
 obj.data.materials.append(m)
def rivet(x,y,z,r,m):
 bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=r,depth=.004,location=(x,-z,y),rotation=(0,math.pi/2,0))
 bpy.context.object.data.materials.append(m)
def grip(z,y):
 # Wood scales, ferrule and butt cap, pitched around the palm centre.
 box(0,y,z,.039,.136,.045,walnut,.14)
 for offset,m,w in [(-.066,dark,.012),(-.057,gold,.004),(.058,steel,.014)]:
  box(0,y+offset,z+offset*.14,.044,w,.049,m,.14)
def export(name):
 for obj in bpy.context.scene.objects:obj.select_set(not obj.get('finished'))
 if len(bpy.context.selected_objects)>1:bpy.ops.object.join()
 o=bpy.context.object;o.name=name
 bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 if '--grips' not in sys.argv or name not in ('ammo','bolt','spark'):
  bpy.ops.export_scene.gltf(filepath=str(root/(name+'.glb')),use_selection=True,export_texcoords=False)
 bpy.ops.object.select_all(action='DESELECT')
 o['finished']=True
 o.location.x=len(bpy.context.scene.objects)*.55
for i,length in enumerate([.55,.91,.71]):
 # Dimensions follow the palm sockets in assets/arsenal.js. +Z is the muzzle.
 support=[.245,.32,.285][i]
 front=[.354,.568,.443][i]
 grip(0,0)
 grip(support,0)
 # Contoured stock with rubber heel, lacquered walnut cheek piece and brass pins.
 box(0,.082,-.14,.051,.065,.193,walnut)
 box(0,.108,-.135,.056,.026,.169,dark)
 box(0,.066,-.221,.056,.099,.038,walnut,-.09)
 box(0,.065,-.244,.059,.106,.016,dark,-.09)
 box(0,.077,-.073,.055,.064,.009,gold)
 box(0,.103,.049,.068,.087,.218,body)
 box(0,.062,.041,.063,.018,.191,steel)
 box(0,.135,.049,.071,.017,.225,dark)
 # Magazine, trigger guard and curved lever.
 box(0,.004,.128,.048,.134 if i!=2 else .091,.066,dark,-.12)
 box(0,-.047 if i!=2 else -.037,.121,.052,.019,.07,steel,-.12)
 box(0,.014,.06,.014,.008,.086,steel)
 box(0,.032,.092,.014,.047,.009,steel)
 box(0,.041,.051,.014,.03,.009,gold,.32)
 tube(.11,(length+.1)/2,.019,length-.1,steel)
 tube(.11,length-.045,.029,.087,dark)
 tube(.11,length-.08,.031,.012,gold)
 tube(.11,length+.004,.024,.016,steel)
 tube(.11,length+.013,.016,.004,dark)
 box(0,.102,(front+.141)/2,.056,.074,front-.141,walnut if i==1 else body)
 box(0,.067,(front+.141)/2,.049,.02,front-.13,steel)
 box(0,.148,.121,.042,.012,.32,steel)
 for n in range(11):box(0,.158,-.024+n*.029,.046,.009,.017,dark)
 for side in [-1,1]:
  box(side*.034,.107,.07,.006,.026,.113,dark)
  box(side*.038,.109,.075,.004,.007,.078,steel)
  for n in range(3):box(side*.035,.091,-.037+n*.012,.004,.038,.005,gold,.41)
  for n in range(4+i*2):
   box(side*.028,.109,.182+n*.028,.006,.031,.014,dark,.25)
  for z in [-.19,-.107]:rivet(side*.026,.08,z,.0045,gold)
  for z in (.006,.129):
   rivet(side*.034,.084,z,.006,steel)
   rivet(side*.036,.084,z,.003,dark)
  box(side*.034,.077,.066,.003,.005,.067,gold)
  box(side*.029,.089,front-.019,.005,.053,.008,gold)
  box(side*.028,.102,front-.004,.006,.059,.01,steel)
 if i==1:
  tube(.11,.58,.026,.113,dark)
  tube(.11,.644,.023,.009,gold)
 if i==2:
  tube(.064,.511,.022,.272,steel)
  tube(.064,.635,.024,.018,gold)
  box(0,.126,.324,.059,.028,.232,walnut)
 export(['pulse','falcon','storm'][i])
for i in range(3):
 box(0,.174,.09,.042,.03,.082)
 tube(.211,.09,.032,.105+i*.07,dark)
 for side in [-1,1]:
  z=.09+side*(.04+i*.035)
  tube(.211,z,.038,.029,steel)
  tube(.211,z,.039,.004,dark)
  rivet(side*.034,.211,.09,.013,steel)
 box(0,.245,.09,.027,.017,.028,dark)
 tube(.211,.14+i*.035,.041,.011,gold)
 tube(.211,.147+i*.035,.041,.007,dark)
 tube(.211,.151+i*.035,.032,.004,glass)
 export('optic'+str(i))
for i in range(6):
 box((i-2.5)*.045,.09,0,.038,.16,.04,gold)
 box((i-2.5)*.045,.18,0,.03,.05,.03,glass)
box(0,.05,0,.32,.10,.15)
export('ammo')
tube(0,0,.021,.32,gold)
export('bolt')
for a in range(4):box(0,0,0,.032,.36,.032,gold,a*math.pi/4)
export('spark')
sys.path.insert(0,str(Path(__file__).parent))
from field_glove import glove
glove(root)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).with_suffix('.blend')),compress=True)
