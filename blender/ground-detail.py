import bpy, random, math, json
from pathlib import Path
from mathutils import Vector
work=Path(__file__).resolve().parent
r=random.Random(108)
def material(name,c):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*c,1)
    m.use_nodes=True
    m.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=(*c,1)
    m.use_backface_culling=False
    return m
materials=[material("Dry grass",(.53,.40,.17)),material("Olive grass",(.31,.34,.12)),material("Fresh shoots",(.38,.42,.17))]
verts=[];faces=[];indices=[]
for k in range(7):
    a=r.random()*math.tau
    cx=math.cos(a)*r.uniform(0,1.3);cy=math.sin(a)*r.uniform(0,1.3)
    for j in range(15):
        a=r.random()*math.tau
        dx,dy=math.cos(a),math.sin(a)
        x=cx+dx*r.uniform(0,.12);y=cy+dy*r.uniform(0,.12)
        h=r.uniform(.20,.55);bend=r.uniform(.10,.32);w=r.uniform(.018,.038)
        n=len(verts)
        verts.extend(((x-dy*w,y+dx*w,0),(x+dy*w,y-dx*w,0),
            (x+dx*bend*.4-dy*w*.65,y+dy*bend*.4+dx*w*.65,h*.63),
            (x+dx*bend*.4+dy*w*.65,y+dy*bend*.4-dx*w*.65,h*.63),
            (x+dx*bend,y+dy*bend,h)))
        faces.extend(((n,n+1,n+3,n+2),(n+2,n+3,n+4)))
        mi=r.randrange(3);indices.extend((mi,mi))
mesh=bpy.data.meshes.new("Desert grass blades")
mesh.from_pydata(verts,[],faces);mesh.update()
grass=bpy.data.objects.new("Desert ground cover",mesh)
bpy.context.scene.collection.objects.link(grass)
for m in materials:mesh.materials.append(m)
for p,i in zip(mesh.polygons,indices):p.material_index=i
rockmat=material("Weathered sandstone",(.39,.27,.15))
parts=[grass]
for k in range(4):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1,location=(r.uniform(-1.3,1.3),r.uniform(-1.3,1.3),.06))
    o=bpy.context.object
    o.scale=(r.uniform(.12,.34),r.uniform(.12,.30),r.uniform(.10,.22))
    o.data.materials.append(rockmat);parts.append(o)
bpy.ops.object.select_all(action="DESELECT")
for o in parts:o.select_set(True)
bpy.context.view_layer.objects.active=grass
bpy.ops.object.join()
grass=bpy.context.object
grass.name="Desert ground cover"
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.export_scene.gltf(filepath=str(work/"ground-cover.glb"),export_format="GLB",use_selection=True)
col=bpy.data.collections.new("Desert ground cover")
bpy.context.scene.collection.children.link(col)
for c in list(grass.users_collection):c.objects.unlink(grass)
col.objects.link(grass)
terrain=bpy.data.objects["Terrain from game"]
vs=terrain.data.vertices
def height(x,z):
    fx=max(0,min(320,(x+640)/4));fz=max(0,min(320,(z+640)/4))
    i=min(int(fx),319);j=min(int(fz),319);u=fx-i;v=fz-j
    h=lambda a,b:vs[b*321+a].co.z
    return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v
sites=[]
for cx,cz in ((105,53),(21,157),(-141,191),(-282,-160),(344,-20)):
    for k in range(24):
        a=r.random()*math.tau;d=r.uniform(5,35)
        x=cx+math.cos(a)*d;z=cz+math.sin(a)*d
        h=height(x,z)
        if h<-.25:continue
        rot=r.random()*math.tau;s=r.uniform(.65,1.25)
        sites.append([x,z,rot,s])
        o=grass if len(sites)==1 else grass.copy()
        if len(sites)!=1:col.objects.link(o)
        else:
            for c in list(o.users_collection):
                if c!=col:c.objects.unlink(o)
        o.location=(x,-z,h-.08);o.rotation_euler.z=rot;o.scale=(s,s,s)
(work/"ground-sites.json").write_text(json.dumps(sites),encoding="utf8")
bpy.ops.object.select_all(action="DESELECT")
grass.select_set(True);bpy.context.view_layer.objects.active=grass
for area in bpy.context.screen.areas:
    if area.type=="VIEW_3D":
        area.spaces.active.region_3d.view_location=(105,-53,height(105,53)+.6)
        area.spaces.active.region_3d.view_distance=14
bpy.ops.wm.save_as_mainfile(filepath=str(work/"DesertWorld-v3.blend"))
