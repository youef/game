"""Normalize the licensed Hilux model; preserve original geometry and textures.
Usage: blender -b -P tools/prepare-hilux.py -- INPUT.glb OUTPUT.glb
"""
import bpy,sys,math
from mathutils import Vector,Matrix
src,dst=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
def bounds():
    pts=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box]
    return Vector([min(p[i] for p in pts) for i in range(3)]),Vector([max(p[i] for p in pts) for i in range(3)])
for o in meshes:
    m=o.matrix_world.copy();o.parent=None;o.matrix_world=Matrix.Rotation(math.pi,4,'Z')@m
bpy.context.view_layer.update()
mn,mx=bounds();c=(mn+mx)/2
transform=Matrix.Scale(5.26/(mx.y-mn.y),4)@Matrix.Translation(Vector((-c.x,-c.y,-mn.z)))
for o in meshes:o.matrix_world=transform@o.matrix_world
bpy.context.view_layer.update()
for o in list(bpy.context.scene.objects):
    if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
# Export keeps original material images embedded. No changes to its body style.
bpy.ops.export_scene.gltf(filepath=dst,export_format='GLB',export_apply=True)
print('Bounds',bounds(),'Meshes',len(meshes))
