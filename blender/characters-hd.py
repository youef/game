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
    white=material("Eye whites",(.78,.73,.63))
    lip=material("Lip tone",(.32,.13,.09))
    stitch=material("Stitching",(.62,.43,.23))
    def loft(parent,rings,mat,segments=24):
        verts=[];faces=[]
        for z,rx,ry,cy in rings:
            for i in range(segments):
                a=i*math.tau/segments
                verts.append((rx*math.cos(a),cy+ry*math.sin(a),z))
        for j in range(len(rings)-1):
            for i in range(segments):
                k=j*segments+i;next=j*segments+(i+1)%segments
                faces.append((k,next,next+segments,k+segments))
        faces.extend((tuple(reversed(range(segments))),tuple((len(rings)-1)*segments+i for i in range(segments))))
        mesh=bpy.data.meshes.new("Tailored surface");mesh.from_pydata(verts,[],faces);mesh.update()
        o=bpy.data.objects.new("Tailored surface",mesh);bpy.context.scene.collection.objects.link(o)
        o.parent=parent;o.data.materials.append(mat)
        for p in mesh.polygons:p.use_smooth=True
        return o
    def joint(label,parent,pos):
        o=bpy.data.objects.new(label,None);bpy.context.scene.collection.objects.link(o)
        o.parent=parent;o.location=pos;o.empty_display_size=.08
        return o
    def finish(o,parent,pos,scale,mat):
        o.parent=parent;o.location=pos;o.scale=scale;o.data.materials.append(mat)
        return o
    def sphere(parent,pos,scale,mat):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10)
        o=finish(bpy.context.object,parent,pos,scale,mat)
        for p in o.data.polygons:p.use_smooth=True
        return o
    def box(parent,pos,scale,mat):
        bpy.ops.mesh.primitive_cube_add()
        o=finish(bpy.context.object,parent,pos,scale,mat)
        mod=o.modifiers.new("Rounded edges","BEVEL");mod.width=.18;mod.segments=3
        return o
    def cone(parent,pos,r1,r2,depth,mat):
        bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=r1,radius2=r2,depth=depth)
        o=finish(bpy.context.object,parent,pos,(1,1,1),mat)
        for p in o.data.polygons:
            if len(p.vertices)==4:p.use_smooth=True
        return o
    def line(parent,a,b,radius,mat):
        a,b=Vector(a),Vector(b)
        o=cone(parent,(a+b)/2,radius,radius,(b-a).length,mat)
        o.rotation_euler=(b-a).to_track_quat("Z","Y").to_euler()
        return o
    root=joint("Root",None,(0,0,0))
    body=joint("Body",root,(0,0,.94))
    loft(body,[(-.08,.235,.16,0),(-.04,.24,.16,0),(.15,.19,.135,0),(.34,.245,.15,0),(.43,.255,.14,0),(.49,.16,.12,0)],fabric)
    cone(body,(0,0,.02),.225,.225,.07,dark)
    cone(body,(0,0,.48),.24,.20,.13,trim)
    line(body,(0,-.158,-.04),(0,-.145,.40),.009,trim)
    for z in (.04,.16,.28,.39):
        sphere(body,(.025,-.155,z),(.016,.012,.016),stitch)
    for x in (-.13,.13):
        box(body,(x,-.137,.21),(.075,.026,.09),fabric)
        box(body,(x,-.163,.27),(.079,.022,.027),trim)
        line(body,(x,-.115,.44),(x*.9,-.15,.29),.018,dark)
        line(body,(x,.10,.44),(x,.22,.32),.018,dark)
    if variant:
        scarf=box(body,(.10,.13,.29),(.065,.035,.24),trim)
        scarf.rotation_euler.y=.25
    box(body,(0,.22,.23),(.18,.11,.24),dark)
    box(body,(0,.29,.29),(.15,.06,.13),trim)
    head=joint("Head",body,(0,0,.57))
    loft(head,[(.005,.075,.09,-.015),(.045,.105,.12,-.018),(.12,.14,.135,-.012),(.21,.151,.14,0),(.28,.14,.13,.01),(.32,.08,.09,.01)],skinmat)
    sphere(head,(0,.065,.235),(.154,.105,.14),hair)
    for x in (-.145,.145):
        sphere(head,(x,0,.16),(.032,.035,.056),skinmat)
    for x in (-.064,.064):
        sphere(head,(x,-.133,.185),(.045,.018,.028),white)
        sphere(head,(x,-.149,.185),(.018,.012,.024),eye)
        brow=sphere(head,(x,-.137,.231),(.051,.015,.012),hair)
        brow.rotation_euler.y= -.12 if x<0 else .12
    sphere(head,(0,-.148,.15),(.027,.038,.041),skinmat)
    sphere(head,(0,-.135,.088),(.044,.012,.009),lip)
    if variant:
        sphere(head,(0,.115,.12),(.16,.095,.22),hair)
        loft(head,[(.28,.163,.15,.01),(.31,.17,.16,.01),(.37,.13,.13,.01)],trim)
    else:
        loft(head,[(.28,.19,.18,0),(.30,.20,.19,0),(.32,.155,.15,0),(.38,.14,.14,.01),(.40,.09,.10,.01)],trim)
        cone(head,(0,0,.326),.156,.153,.025,dark)
    for side,sign in (("L",1),("R",-1)):
        arm=joint("Arm."+side,body,(sign*.245,0,.43))
        sphere(arm,(0,0,-.04),(.105,.105,.12),fabric)
        cone(arm,(0,0,-.20),.073,.083,.30,fabric)
        fore=joint("Forearm."+side,arm,(0,0,-.35))
        cone(fore,(0,0,-.15),.057,.072,.29,fabric)
        cone(fore,(0,0,-.27),.061,.061,.05,trim)
        hand=joint("Hand."+side,fore,(0,0,-.30))
        sphere(hand,(0,0,-.055),(.055,.049,.085),skinmat)
        for n in range(3):
            sphere(hand,((n-1)*.026,-.016,-.105),(.014,.023,.046),skinmat)
        sphere(hand,(-sign*.045,-.025,-.055),(.024,.027,.047),skinmat)
        thigh=joint("Thigh."+side,root,(sign*.115,0,.92))
        cone(thigh,(0,0,-.215),.087,.105,.43,fabric)
        shin=joint("Shin."+side,thigh,(0,0,-.43))
        sphere(shin,(0,0,0),(.084,.083,.09),fabric)
        cone(shin,(0,0,-.22),.058,.08,.42,fabric)
        foot=joint("Foot."+side,shin,(0,0,-.42))
        box(foot,(0,-.055,-.035),(.075,.145,.069),dark)
        cone(foot,(0,0,.065),.072,.069,.14,dark)
        for y in (-.10,-.065,-.03):
            line(foot,(-.047,y,.027),(.047,y,.027),.008,stitch)
    groups={}
    for o in list(bpy.context.scene.objects):
        if o.type=="MESH" and o.parent and o.data.materials:
            key=(o.parent.name,o.data.materials[0].name)
            groups.setdefault(key,[]).append(o)
    for objects in groups.values():
        for o in objects:
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True);bpy.context.view_layer.objects.active=o
            for mod in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
        if len(objects)>1:
            bpy.ops.object.select_all(action="DESELECT")
            for o in objects:o.select_set(True)
            bpy.context.view_layer.objects.active=objects[0]
            bpy.ops.object.join()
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
bpy.ops.wm.save_as_mainfile(filepath=str(work/"DesertCharacters-HD.blend"))
