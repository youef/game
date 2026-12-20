import bpy
from pathlib import Path
from mathutils import Vector

folder=Path(__file__).resolve().parent
objects=list(bpy.data.collections["Stone markers"].objects)
base=bpy.data.objects["Marker stone 1"].location.z-.12
origin=Vector((88,-46,base))
old=[o.location.copy() for o in objects]
bpy.ops.object.select_all(action="DESELECT")
try:
    for o in objects:
        o.location-=origin
        o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.export_scene.gltf(filepath=str(folder/"stone-marker.glb"),export_format="GLB",use_selection=True)
finally:
    for o,p in zip(objects,old): o.location=p
