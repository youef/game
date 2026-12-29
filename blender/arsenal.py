import bpy, math
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'assets'/'arsenal'
root.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
def material(name,rgb):
 m=bpy.data.materials.new(name)
 m.diffuse_color=(*rgb,1);m.metallic=.54;m.roughness=.31
 return m
body=material('Skin',(.04,.36,.41))
dark=material('Carbon',(.023,.033,.051))
gold=material('Trim',(.96,.45,.06))
glass=material('Lens',(.02,.58,.87))
def box(x,y,z,w,d,h,m=dark,angle=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y))
 o=bpy.context.object;o.dimensions=(w,h,d)
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.rotation_euler.x=angle
 mod=o.modifiers.new('Chamfer','BEVEL');mod.width=min(w,d,h)*.18;mod.segments=2
 bpy.ops.object.modifier_apply(modifier=mod.name);o.data.materials.append(m)
def tube(y,z,r,h,m):
 bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=h,location=(0,-z,y),rotation=(math.pi/2,0,0))
 bpy.context.object.data.materials.append(m)
def export(name):
 for obj in bpy.context.scene.objects:obj.select_set(not obj.get('finished'))
 if len(bpy.context.selected_objects)>1:bpy.ops.object.join()
 o=bpy.context.object;o.name=name
 bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 bpy.ops.export_scene.gltf(filepath=str(root/(name+'.glb')),use_selection=True)
 bpy.ops.object.select_all(action='DESELECT')
 o['finished']=True
 o.location.x=len(bpy.context.scene.objects)*.55
for i,length in enumerate([.55,.91,.71]):
 box(0,0,0,.055,.20,.074,dark,.18)
 box(0,.11,.12,.102,.13,.49,body)
 box(0,.18,.11,.07,.025,.42)
 box(0,.08,-.22,.085,.105,.22,body)
 box(0,.07,-.335,.09,.15,.036)
 box(0,-.014,.16,.07,.175,.09,dark,-.13)
 tube(.113,length/2,.032,length,dark)
 tube(.113,length-.04,.047,.09,gold)
 tube(.113,length+.008,.031,.012,dark)
 for side in [-1,1]:
  box(side*.052,.115,.31,.03,.11,.23+i*.055,body)
  for n in range(5):box(side*.069,.12,.23+n*.036,.008,.062,.014,gold,.32)
 if i==1:box(0,.157,.52,.085,.048,.37,body)
 if i==2:
  tube(.04,.43,.043,.49,body)
  tube(.04,.68,.045,.035,dark)
 export(['pulse','falcon','storm'][i])
for i in range(3):
 box(0,.205,.09,.055,.04,.095)
 tube(.25,.09,.04,.105+i*.07,dark)
 tube(.25,.14+i*.035,.046,.024,gold)
 tube(.25,.155+i*.035,.036,.012,glass)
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
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).with_suffix('.blend')),compress=True)
