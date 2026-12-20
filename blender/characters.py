import bpy, math
from pathlib import Path
from mathutils import Vector
work=Path(__file__).resolve().parent
def material(name,c):
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(*c,1)
    p.inputs["Roughness"].default_value=.78
    return m
def build(name,cloth,accent,skin,variant):
    bpy.ops.object.select_all(action="SELECT");bpy.ops.object.delete(use_global=False)
    fabric=material(name+" fabric",cloth);trim=material("Woven trim",accent)
    skinmat=material("Skin",skin);dark=material("Leather",(.12,.075,.045))
    hair=material("Hair",(.055,.032,.022));eye=material("Eyes",(.045,.032,.025))
    def joint(label,parent,pos):
        o=bpy.data.objects.new(label,None);bpy.context.scene.collection.objects.link(o)
        o.parent=parent;o.location=pos;o.empty_display_size=.08
        return o
    def finish(o,parent,pos,scale,mat):
        o.parent=parent;o.location=pos;o.scale=scale;o.data.materials.append(mat)
        return o
    def sphere(parent,pos,scale,mat):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10)
        return finish(bpy.context.object,parent,pos,scale,mat)
    def box(parent,pos,scale,mat):
        bpy.ops.mesh.primitive_cube_add()
        o=finish(bpy.context.object,parent,pos,scale,mat)
        mod=o.modifiers.new("Rounded edges","BEVEL");mod.width=.18;mod.segments=3
        return o
    def cone(parent,pos,r1,r2,depth,mat):
        bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=r1,radius2=r2,depth=depth)
        return finish(bpy.context.object,parent,pos,(1,1,1),mat)
    root=joint("Root",None,(0,0,0))
    body=joint("Body",root,(0,0,.94))
    cone(body,(0,0,.25),.22,.25,.53,fabric)
    cone(body,(0,0,.02),.225,.225,.07,dark)
    cone(body,(0,0,.48),.24,.20,.13,trim)
    box(body,(0,.22,.23),(.18,.11,.24),dark)
    box(body,(0,.29,.29),(.15,.06,.13),trim)
    head=joint("Head",body,(0,0,.57))
    sphere(head,(0,-.01,.17),(.16,.15,.20),skinmat)
    sphere(head,(0,.035,.26),(.17,.15,.14),hair)
    for x in (-.065,.065):
        sphere(head,(x,-.145,.19),(.029,.018,.033),eye)
    if variant:
        sphere(head,(0,.10,.12),(.17,.11,.24),hair)
        cone(head,(0,0,.32),.18,.13,.10,trim)
    else:
        cone(head,(0,0,.33),.20,.15,.11,trim)
        sphere(head,(0,.015,.39),(.15,.14,.07),trim)
    for side,sign in (("L",1),("R",-1)):
        arm=joint("Arm."+side,body,(sign*.245,0,.43))
        sphere(arm,(0,0,-.04),(.105,.105,.12),fabric)
        cone(arm,(0,0,-.20),.073,.083,.30,fabric)
        fore=joint("Forearm."+side,arm,(0,0,-.35))
        cone(fore,(0,0,-.15),.057,.072,.29,fabric)
        cone(fore,(0,0,-.27),.061,.061,.05,trim)
        hand=joint("Hand."+side,fore,(0,0,-.30))
        sphere(hand,(0,0,-.055),(.055,.049,.085),skinmat)
        thigh=joint("Thigh."+side,root,(sign*.115,0,.92))
        cone(thigh,(0,0,-.215),.087,.105,.43,fabric)
        shin=joint("Shin."+side,thigh,(0,0,-.43))
        sphere(shin,(0,0,0),(.084,.083,.09),fabric)
        cone(shin,(0,0,-.22),.058,.08,.42,fabric)
        foot=joint("Foot."+side,shin,(0,0,-.42))
        box(foot,(0,-.055,-.035),(.075,.145,.069),dark)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=str(work/(name+".glb")),export_format="GLB",use_selection=True,export_apply=True)
    return list(bpy.context.scene.objects)
build("Salem",(.06,.32,.32),(.78,.51,.19),(.55,.31,.17),False)
build("Maha",(.23,.22,.43),(.80,.58,.29),(.62,.37,.22),True)
bpy.ops.object.select_all(action="SELECT");bpy.ops.object.delete(use_global=False)
for name,x in (("Salem",-1.2),("Maha",1.2)):
    bpy.ops.import_scene.gltf(filepath=str(work/(name+".glb")))
    for o in bpy.context.selected_objects:
        if o.parent is None:o.location.x+=x
for a in bpy.context.screen.areas:
    if a.type=="VIEW_3D":
        a.spaces.active.shading.color_type="MATERIAL"
        a.spaces.active.region_3d.view_location=(0,0,1)
        a.spaces.active.region_3d.view_distance=5
        a.spaces.active.region_3d.view_rotation=Vector((0,-1,.35)).to_track_quat("Z","Y")
bpy.ops.wm.save_as_mainfile(filepath=str(work/"DesertCharacters.blend"))
