"""Build a compact, correctly oriented GLB from the owner's Corolla.
Run: blender -b -t 4 -P tools/prepare-corolla.py -- assets/toyota_corolla.glb assets/packed/G_COROLLA.bin
"""
import bpy, sys, math, gzip, os
from mathutils import Matrix, Vector
src,dst=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert meshes
def bounds(objects):
    pts=[o.matrix_world @ Vector(v) for o in objects for v in o.bound_box]
    return Vector([min(v[i] for v in pts) for i in range(3)]),Vector([max(v[i] for v in pts) for i in range(3)])
mn,mx=bounds(meshes);center=(mn+mx)/2;size=mx-mn
axis=0 if size.x>size.y else 1
steering=[o for o in meshes if any('stwheel' in (m.name or '').lower() for m in o.data.materials if m)]
assert steering,'Steering wheel must identify the front half.'
lo,hi=bounds(steering);steer=(lo+hi)/2
sign=1 if steer[axis]>center[axis] else -1
angle=math.atan2(sign if axis==1 else 0,sign if axis==0 else 0)
rotation=Matrix.Rotation(-math.pi/2-angle,4,'Z')
scale=4.63/size[axis]
transform=Matrix.Scale(scale,4)@rotation
print('SOURCE bounds',list(mn),list(mx),'steering',list(steer),'front axis/sign',axis,sign,flush=True)
for o in meshes:
    matrix=o.matrix_world.copy();o.parent=None;o.matrix_world=transform@matrix
bpy.context.view_layer.update()
mn,mx=bounds(meshes);center=(mn+mx)/2
shift=Matrix.Translation(Vector((-center.x,-center.y,-mn.z)))
for o in meshes:o.matrix_world=shift@o.matrix_world
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:o.select_set(True)
bpy.context.view_layer.objects.active=meshes[0]
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
def triangles(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)
before=sum(triangles(o) for o in meshes)
for o in meshes:
    count=triangles(o)
    if count<330:continue
    # Keep all small details, decimate the dense smooth body/trim.
    bpy.context.view_layer.objects.active=o
    mod=o.modifiers.new('Mobile LOD','DECIMATE')
    mod.ratio=max(.135,min(.75,210/count))
    bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:o.select_set(True)
bpy.context.view_layer.objects.active=meshes[0]
bpy.ops.object.join()
car=bpy.context.object;car.name='Toyota Corolla body and interior'
after=triangles(car);mn,mx=bounds([car]);print('OPTIMIZED triangles',before,after,'bounds',list(mn),list(mx),flush=True)
assert 0<after<before*.35
assert abs((mx.y-mn.y)-4.63)<.08 and abs(mn.z)<.02
tmp=dst+'.glb';bpy.ops.export_scene.gltf(filepath=tmp,export_format='GLB',use_selection=True,export_texcoords=False,export_normals=True,export_tangents=False,export_animations=False)
with open(tmp,'rb') as f,open(dst,'wb') as out:
    out.write(gzip.compress(f.read(),compresslevel=9,mtime=0))
print('PACKED bytes',os.path.getsize(dst),flush=True)
