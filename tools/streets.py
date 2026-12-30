"""Run blender -b -t 3 -P tools/streets.py from the game root."""
import bpy, math, numpy as np
from pathlib import Path
from math import pi, cos, sin
bpy.ops.wm.read_factory_settings(use_empty=True)
folder=Path('assets/streets').resolve()
folder.mkdir(exist_ok=True)
# Tileable stone and packed aggregate: depression, granular relief, dust drift.
n=512
y,x=np.mgrid[:n,:n]
rng=np.random.default_rng(73)
def noise(k):
    a=rng.random((k,k))
    i,j=x*k//n,y*k//n
    u,v=x*k/n-i,y*k/n-j
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    return ((1-u)*a[j,i]+u*a[j,(i+1)%k])*(1-v)+((1-u)*a[(j+1)%k,i]+u*a[(j+1)%k,(i+1)%k])*v
def image(name,data):
    im=bpy.data.images.new(name,n,n,alpha=False)
    im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_set(np.dstack([*data,np.ones_like(x)]).clip(0,1).astype('f').ravel())
    im.filepath_raw=str(folder/(name+'.png'))
    im.file_format='PNG';im.save();im.pack()
base=noise(5)*.47+noise(12)*.31+noise(28)*.14+noise(73)*.08
grain=noise(512)*.56+noise(252)*.28+noise(105)*.16
image('aggregate',[(base-.5)*1.56+.5,grain,noise(8)*.62+noise(32)*.25+noise(91)*.13])
row=y//64
a=(x+64*(row%2))%128;b=y%64
joint=np.minimum.reduce([a,127-a,b,63-b])
tile=rng.random((8,4))[row,((x+64*(row%2))//128)%4]
tone=.46+.15*tile+.18*base+.17*(grain-.5)
tone+=np.where(joint<1,-.33,np.where(joint<3,np.where((a<3)|(b<3),.093,-.12),0))
image('limestone',[tone+.065,tone+.012,tone-.054])

def mat(name,rgb,rough=.67,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    return m
gold=mat('Ochre',(.94,.49,.043))
black=mat('Graphite',(.028,.032,.038))
iron=mat('Iron',(.135,.15,.16),.39,.58)
slot=mat('Recess',(.009,.012,.014))
stud=mat('Amber',(.95,.63,.09),.31)
stone=mat('Stone',(.44,.406,.335))
parts=[]
def piece(m,x,z,h,w,d,t,bevel=0,round=False,angle=0):
    if round:bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.5,depth=1)
    else:bpy.ops.mesh.primitive_cube_add(size=1)
    ob=bpy.context.object;ob.dimensions=(w,d,t)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    ob.location=(x,-z,h);ob.rotation_euler.z=angle;ob.data.materials.append(m)
    if bevel:
        mod=ob.modifiers.new('Chamfer','BEVEL');mod.width=bevel;mod.segments=1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    parts.append(ob)
def module(name,offset):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join()
    obj=parts[0];obj.name=name
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    obj.location.x=offset;parts.clear()
# Heights measured from the common city datum. Local +Z faces the lane.
for i in range(2):
    piece(black if i==0 else gold,i-.5,-.152,.159,.994,.316,.248,.022)
    piece(stone,i-.5,-.431,.25,.996,.239,.066,.009)
module('Kerb',0)
piece(gold,0,0,.004,.596,.59,.014,.006)
for i in range(5):
    for j in range(5):piece(stud,(i-2)*.112,(j-2)*.112,.014,.052,.052,.013)
module('Tactile',2)
piece(iron,0,0,.004,.78,.34,.016,.007)
piece(slot,0,0,.014,.71,.28,.007)
for i in range(12):piece(iron,(i-5.5)*.059,0,.019,.026,.28,.01)
module('Drain',3)
piece(slot,0,0,.004,.84,.84,.016,round=True)
piece(iron,0,0,.013,.797,.797,.014,.004,True)
piece(slot,0,0,.021,.695,.695,.004,round=True)
piece(iron,0,0,.024,.659,.659,.006,round=True)
for i in range(24):
    a=2*pi*i/24
    piece(iron,.242*cos(a),-.242*sin(a),.03,.125,.022,.008,angle=a+.3)
module('Cover',4)
piece(iron,0,0,.011,.12,.105,.028,.012)
for s in [-1,1]:piece(stud,0,.046*s,.016,.09,.012,.013)
module('Marker',5)
bpy.ops.export_scene.gltf(filepath=str(folder/'street.glb'),export_format='GLB')
bpy.ops.wm.save_as_mainfile(filepath=str(folder.parents[2]/'StreetKit.blend'))
