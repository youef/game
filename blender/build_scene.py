import bpy
import math
import random
import struct
from pathlib import Path
from mathutils import Vector

work = Path(__file__).resolve().parent
project = Path("F:/testweb")
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c
def material(name, color):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    m.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (*color, 1)
    return m
terrain_col = collection("Terrain")
heights = struct.unpack("<" + "f" * (321*321), (work/"heights.bin").read_bytes())
def height(x,z):
    fx=max(0,min(320,(x+640)/4)); fz=max(0,min(320,(z+640)/4))
    i=min(int(fx),319); j=min(int(fz),319)
    u=fx-i; v=fz-j
    return (heights[j*321+i]*(1-u)+heights[j*321+i+1]*u)*(1-v)+(heights[(j+1)*321+i]*(1-u)+heights[(j+1)*321+i+1]*u)*v
verts=[(-640+i*4,640-j*4,heights[j*321+i]) for j in range(321) for i in range(321)]
faces=[(j*321+i,(j+1)*321+i,(j+1)*321+i+1,j*321+i+1) for j in range(320) for i in range(320)]
mesh=bpy.data.meshes.new("Game height grid")
mesh.from_pydata(verts,[],faces)
mesh.update()
terrain=bpy.data.objects.new("Terrain from game",mesh)
terrain_col.objects.link(terrain)
terrain.data.materials.append(material("Sand",(.57,.42,.23)))
for p in mesh.polygons: p.use_smooth=True
library=collection("Source assets")
def import_asset(path, dest, offset=None):
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects=list(bpy.context.selected_objects)
    for obj in objects:
        for c in list(obj.users_collection): c.objects.unlink(obj)
        dest.objects.link(obj)
    if offset:
        for obj in objects:
            if obj.parent is None: obj.location += Vector(offset)
    return objects
camp=collection("Camp")
import_asset(project/"assets/camps/Desert_Majlis.glb",camp,(-2.8,-170,height(-2.8,170)))
for filename in ("Rayan_Rigged.glb","Noor_Rigged.glb","Az_Rigged.glb"):
    sub=bpy.data.collections.new(filename.removesuffix(".glb"))
    library.children.link(sub)
    import_asset(project/"assets/characters"/filename,sub)
library.hide_viewport=True
library.hide_render=True
props=collection("Stone markers")
rng=random.Random(42)
colors=[material("Sandstone "+str(i),c) for i,c in enumerate(((.34,.23,.14),(.44,.31,.19),(.52,.37,.23)))]
stones=[]
for i,(z,scale) in enumerate(((.12,(.65,.48,.18)),(.37,(.47,.38,.16)),(.58,(.34,.28,.14)),(.77,(.23,.20,.12)),(.92,(.13,.13,.09)))):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1, location=(0,0,z))
    obj=bpy.context.object
    obj.name="Marker stone "+str(i+1)
    for c in list(obj.users_collection): c.objects.unlink(obj)
    props.objects.link(obj)
    for v in obj.data.vertices: v.co *= rng.uniform(.87,1.12)
    obj.scale=scale
    obj.rotation_euler.z=rng.uniform(-.3,.3)
    obj.data.materials.append(colors[i%3])
    stones.append(obj)
bpy.ops.object.select_all(action="DESELECT")
for obj in stones: obj.select_set(True)
bpy.context.view_layer.objects.active=stones[0]
bpy.ops.export_scene.gltf(filepath=str(work/"stone-marker.glb"),export_format="GLB",use_selection=True)
# Place the editable source near the starting area.
for obj in stones:
    x,z=88,46
    obj.location += Vector((x,-z,height(x,z)))
for area in bpy.context.screen.areas:
    if area.type=="VIEW_3D":
        area.spaces.active.region_3d.view_location=(40,-70,0)
        area.spaces.active.region_3d.view_distance=1100
bpy.ops.wm.save_as_mainfile(filepath=str(work/"DesertWorld.blend"))
