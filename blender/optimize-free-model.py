import bpy
import sys
import os
from mathutils import Vector, Matrix

src, dst, size = sys.argv[sys.argv.index("--") + 1:]
size = float(size)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
if not meshes:
    raise RuntimeError("No meshes in " + src)
for obj in meshes:
    world = obj.matrix_world.copy()
    obj.parent = None
    obj.matrix_world = world
bpy.ops.object.select_all(action="DESELECT")
for obj in meshes:
    obj.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
corners = [Vector(v) for v in obj.bound_box]
lo = Vector(tuple(min(v[i] for v in corners) for i in range(3)))
hi = Vector(tuple(max(v[i] for v in corners) for i in range(3)))
extent = hi - lo
scale = size / max(extent)
center = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
obj.data.transform(Matrix.Scale(scale, 4) @ Matrix.Translation(-center))
obj.data.calc_loop_triangles()
triangles = len(obj.data.loop_triangles)
if triangles > 45000:
    mod = obj.modifiers.new("Browser detail", "DECIMATE")
    mod.ratio = 45000 / triangles
    bpy.ops.object.modifier_apply(modifier=mod.name)
for image in bpy.data.images:
    if image.type != "IMAGE" or not image.size[0] or not image.size[1]:
        continue
    w, h = image.size
    factor = min(1, 768 / max(w, h))
    if factor < 1:
        image.scale(max(1, int(w * factor)), max(1, int(h * factor)))
bpy.ops.object.select_all(action="DESELECT")
obj.select_set(True)
bpy.context.view_layer.objects.active = obj
os.makedirs(os.path.dirname(dst), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", use_selection=True,
                          export_image_format="AUTO", export_materials="EXPORT")
print("EXPORTED", dst, os.path.getsize(dst), flush=True)
