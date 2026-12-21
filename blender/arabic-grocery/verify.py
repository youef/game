import bpy, os
from mathutils import Vector
root=os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=os.path.join(root,'ArabicGrocery.glb'))
bpy.context.view_layer.update()
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
names=[o.name for o in meshes]
assert len(meshes)>150, len(meshes)
assert any('Arabic lettering | store' in n for n in names)
assert any('Arabic package label | rice' in n for n in names)
assert not any('Preview ground' in n for n in names)
pts=[o.matrix_world @ Vector(v) for o in meshes for v in o.bound_box]
extent=[max(p[i] for p in pts)-min(p[i] for p in pts) for i in range(3)]
assert 7<extent[0]<10 and 7<extent[1]<10 and 2<extent[2]<4, extent
print('VERIFIED',len(meshes),'meshes; dimensions',extent,'images',len(bpy.data.images))
