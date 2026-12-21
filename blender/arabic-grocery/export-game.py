import bpy, os
root=os.path.dirname(os.path.abspath(__file__))
scene=bpy.context.scene
preview=bpy.data.collections.get('Preview studio | excluded from GLB')
bpy.context.view_layer.update()
keep=[o for o in scene.objects if o.type=='MESH' and not (preview and o.name in preview.objects)
      and o.name not in {'Material2.005','Material2.070','Material2.072'}]
worlds={o.name:o.matrix_world.copy() for o in keep}
for obj in keep:
    obj.parent=None
    obj.matrix_world=worlds[obj.name]
for obj in list(scene.objects):
    if obj not in keep: bpy.data.objects.remove(obj,do_unlink=True)
bpy.context.view_layer.update()
meshes=keep
# Cover the source's mirrored promotional artwork on the rear wall.
plaster=bpy.data.materials.new('Grocery | warm interior plaster')
plaster.diffuse_color=(.68,.59,.43,1)
plaster.use_nodes=True
plaster.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.68,.59,.43,1)
bpy.ops.mesh.primitive_cube_add(size=1,location=(-.098,3.71,.90))
panel=bpy.context.object
panel.name='Grocery rear plaster panel'
panel.dimensions=(7.75,.04,1.78)
bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
panel.data.materials.append(plaster)
meshes.append(panel)
for obj in meshes:
    obj.data.calc_loop_triangles()
    count=len(obj.data.loop_triangles)
    if count>1500:
        if obj.data.users>1: obj.data=obj.data.copy()
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        mod=obj.modifiers.new('Game detail','DECIMATE')
        mod.ratio=min(.28,12000/count)
        bpy.ops.object.modifier_apply(modifier=mod.name)
# Batch static geometry by material to reduce draw calls.
groups={}
for obj in meshes:
    mat=obj.data.materials[0] if len(obj.data.materials) else None
    groups.setdefault(mat.name if mat else '',[]).append(obj)
for name,group in groups.items():
    if len(group)<2: continue
    bpy.ops.object.select_all(action='DESELECT')
    for obj in group: obj.select_set(True)
    bpy.context.view_layer.objects.active=group[0]
    bpy.ops.object.join()
    group[0].name='Grocery | '+name
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(root,'..','..','assets','models','arabic-grocery.glb'),
                          export_format='GLB',use_selection=True,export_cameras=False,export_lights=False)
