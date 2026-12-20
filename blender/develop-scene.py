import bpy, random, math
from mathutils import Vector
from pathlib import Path

work=Path(__file__).resolve().parent
r=random.Random(71)
def mat(name,color):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.use_nodes=True
    m.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=(*color,1)
    return m
bark=mat("Acacia bark",(.22,.13,.065))
leaf=[mat("Acacia foliage "+str(i),c) for i,c in enumerate(((.22,.30,.10),(.32,.38,.15),(.40,.43,.19)))]
parts=[]
def branch(a,b,ra,rb):
    a,b=Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cone_add(vertices=7,radius1=ra,radius2=rb,depth=(b-a).length,location=(a+b)/2)
    o=bpy.context.object
    o.rotation_euler=(b-a).to_track_quat("Z","Y").to_euler()
    o.data.materials.append(bark); parts.append(o)
def crown(p,scale):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=p)
    o=bpy.context.object
    for v in o.data.vertices: v.co *= r.uniform(.84,1.13)
    o.scale=scale
    o.data.materials.append(r.choice(leaf)); parts.append(o)
branch((0,0,0),(.14,0,1.8),.25,.17)
branch((.14,0,1.8),(-.13,.08,3.1),.17,.11)
for i in range(8):
    angle=i*math.tau/8+r.uniform(-.2,.2)
    dx,dy=math.cos(angle),math.sin(angle)
    reach=r.uniform(1.3,2.1)
    joint=(dx*reach*.55,dy*reach*.55,r.uniform(2.8,3.3))
    tip=(dx*reach,dy*reach,r.uniform(3.6,4.1))
    branch((.05,0,r.uniform(1.7,2.7)),joint,.10,.067)
    branch(joint,tip,.067,.025)
    crown(tip,(r.uniform(.85,1.25),r.uniform(.8,1.2),r.uniform(.35,.55)))
crown((0,0,4.1),(1.3,1.2,.5))
bpy.ops.object.select_all(action="DESELECT")
for o in parts:o.select_set(True)
bpy.context.view_layer.objects.active=parts[0]
bpy.ops.object.join()
tree=bpy.context.object
tree.name="Desert acacia"
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.export_scene.gltf(filepath=str(work/"acacia.glb"),export_format="GLB",use_selection=True)
col=bpy.data.collections.new("Acacia trees")
bpy.context.scene.collection.children.link(col)
for c in list(tree.users_collection):c.objects.unlink(tree)
col.objects.link(tree)
terrain=bpy.data.objects["Terrain from game"]
def height(x,z):
    fx=max(0,min(320,(x+640)/4)); fz=max(0,min(320,(z+640)/4))
    i=min(int(fx),319);j=min(int(fz),319);u=fx-i;v=fz-j
    vs=terrain.data.vertices
    h=lambda a,b:vs[b*321+a].co.z
    return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v
for n,(x,z) in enumerate(((105,53),(21,157),(-141,191),(-282,-160),(344,-20))):
    o=tree if n==0 else tree.copy()
    if n:col.objects.link(o)
    o.location=(x,-z,height(x,z)-.08)
    o.rotation_euler.z=n*1.3
    s=1 if n==0 else .85+(n%3)*.12
    o.scale=(s,s,s)
# Add editable sand variation to the Blender material.
m=terrain.data.materials[0]
nodes=m.node_tree.nodes
links=m.node_tree.links
noise=nodes.new("ShaderNodeTexNoise");noise.inputs["Scale"].default_value=.035
noise.inputs["Detail"].default_value=4
coord=nodes.new("ShaderNodeTexCoord")
links.new(coord.outputs["Object"],noise.inputs["Vector"])
ramp=nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color=(.36,.24,.12,1)
ramp.color_ramp.elements[1].color=(.70,.52,.29,1)
links.new(noise.outputs["Fac"],ramp.inputs[0])
links.new(ramp.outputs["Color"],nodes.get("Principled BSDF").inputs["Base Color"])
bpy.ops.object.select_all(action="DESELECT")
tree.select_set(True)
bpy.context.view_layer.objects.active=tree
for area in bpy.context.screen.areas:
    if area.type=="VIEW_3D":
        space=area.spaces.active
        space.shading.color_type="MATERIAL"
        space.region_3d.view_location=Vector(tree.location)+Vector((-5,0,1))
        space.region_3d.view_distance=28
        space.region_3d.view_rotation=(Vector((1,-1,.75))).to_track_quat("Z","Y")
bpy.ops.wm.save_as_mainfile(filepath=str(work/"DesertWorld-v2.blend"))
