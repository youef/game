import bpy,os
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
path=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','assets','models','arabic-grocery.glb')
bpy.ops.import_scene.gltf(filepath=path)
bpy.context.view_layer.update()
pts=[o.matrix_world @ Vector(v) for o in bpy.context.scene.objects if o.type=='MESH' for v in o.bound_box]
bounds=[(min(p[i] for p in pts),max(p[i] for p in pts)) for i in range(3)]
assert -4.2<bounds[0][0]<-3.9 and 3.8<bounds[0][1]<4.2, bounds
assert -4.5<bounds[1][0]<-4.2 and 3.6<bounds[1][1]<3.9, bounds
assert -.1<bounds[2][0]<.1 and 2.9<bounds[2][1]<3.1, bounds
print('GAME BOUNDS',bounds)
