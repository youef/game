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
    iris=material("Warm brown iris",(.18,.095,.038))
    hairlight=material("Hair highlights",(.085,.048,.026))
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
    loft(body,[(.43,.195,.135,0),(.46,.19,.13,0),(.51,.145,.105,0),(.53,.135,.10,0)],trim)
    cone(body,(0,0,.545),.08,.075,.10,skinmat)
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
    # A continuous sculpted face with cheek, brow, socket and nose volumes.
    profile=[(.002,.055,.075,-.018),(.028,.086,.103,-.018),(.055,.105,.119,-.014),
      (.095,.119,.129,-.008),(.14,.136,.134,-.002),(.19,.144,.137,.002),
      (.23,.143,.136,.006),(.27,.134,.127,.009),(.30,.108,.107,.011),(.325,.045,.060,.012)]
    def dimensions(z):
        z=max(profile[0][0],min(profile[-1][0],z))
        i=next((k for k in range(len(profile)-1) if z<=profile[k+1][0]),len(profile)-2)
        p,q=profile[i],profile[i+1];lo=profile[max(0,i-1)];hi=profile[min(len(profile)-1,i+2)]
        t=(z-p[0])/(q[0]-p[0]);d=q[0]-p[0]
        return tuple((2*t**3-3*t*t+1)*p[c]+(t**3-2*t*t+t)*d*(q[c]-lo[c])/(q[0]-lo[0])
          +(-2*t**3+3*t*t)*q[c]+(t**3-t*t)*d*(hi[c]-p[c])/(hi[0]-p[0]) for c in (1,2,3))
    def gauss(x,z,cx,cz,wx,wz):
        return math.exp(-((x-cx)/wx)**2-((z-cz)/wz)**2)
    def sculpt(x,z):
        v=-.030*gauss(x,z,0,.166,.023,.052)-.023*gauss(x,z,0,.132,.032,.019)
        v-=.009*gauss(x,z,0,.084,.058,.024)+.008*gauss(x,z,0,.042,.056,.021)
        for sign in (-1,1):
            v+=.011*gauss(x,z,sign*.062,.184,.041,.024)
            v-=.012*gauss(x,z,sign*.083,.143,.042,.029)
            v-=.009*gauss(x,z,sign*.063,.218,.052,.017)
        return v
    def facepoint(z,a):
        rx,ry,cy=dimensions(z);x=rx*math.sin(a);f=max(0,math.cos(a))
        return (x,cy-ry*math.cos(a)+sculpt(x,z)*f**3,z)
    def front(x,z):
        rx,ry,cy=dimensions(z);c=math.sqrt(max(0,1-(x/rx)**2))
        return cy-ry*c+sculpt(x,z)*c**3
    vv=[];ff=[];ns=96;nr=64
    for j in range(nr):
        z=.002+(.325-.002)*j/(nr-1)
        for i in range(ns):vv.append(facepoint(z,math.tau*i/ns))
    for j in range(nr-1):
        for i in range(ns):
            a=j*ns+i;b=j*ns+(i+1)%ns;ff.append((a,b,b+ns,a+ns))
    me=bpy.data.meshes.new("Sculpted face");me.from_pydata(vv,[],ff);me.update()
    face=bpy.data.objects.new("Sculpted face",me);bpy.context.scene.collection.objects.link(face)
    face.parent=head;me.materials.append(skinmat)
    for p in me.polygons:p.use_smooth=True
    def strand(parent,points,radius,mat):
        vv=[];ff=[];sides=6
        for i,p in enumerate(points):
            tangent=Vector(points[min(i+1,len(points)-1)])-Vector(points[max(0,i-1)])
            tangent.normalize();u=tangent.cross(Vector((0,1,0)))
            if u.length<.01:u=tangent.cross(Vector((1,0,0)))
            u.normalize();v=tangent.cross(u).normalized()
            r=radius*(.32+.68*math.sin(math.pi*i/(len(points)-1))**.5)
            for k in range(sides):
                vv.append(Vector(p)+r*(u*math.cos(math.tau*k/sides)+v*math.sin(math.tau*k/sides)))
        for i in range(len(points)-1):
            for k in range(sides):
                a=i*sides+k;b=i*sides+(k+1)%sides;ff.append((a,b,b+sides,a+sides))
        m=bpy.data.meshes.new("Fine detail");m.from_pydata(vv,[],ff);m.update()
        o=bpy.data.objects.new("Fine detail",m);bpy.context.scene.collection.objects.link(o);o.parent=parent;m.materials.append(mat)
        for p in m.polygons:p.use_smooth=True
    for sign in (-1,1):
        sphere(head,(sign*.139,.006,.153),(.026,.032,.048),skinmat)
        sphere(head,(sign*.155,-.011,.155),(.010,.017,.027),lip)
        cx=sign*.060;cz=.184
        # Almond-shaped sclera, with upper and lower lid contours.
        ev=[];ef=[]
        for row in range(9):
            v=row/8
            for k in range(25):
                t=k/24;x=cx+(t-.5)*.075
                arc=math.sin(math.pi*t)**.8
                z=cz+(v-.5)*.029*arc+sign*(x-cx)*.05
                y=front(x,z)-.003-.009*arc*math.sin(math.pi*v)
                ev.append((x,y,z))
        for row in range(8):
            for k in range(24):
                n=row*25+k;ef.append((n,n+1,n+26,n+25))
        em=bpy.data.meshes.new("Eye surface");em.from_pydata(ev,[],ef);em.update()
        eo=bpy.data.objects.new("Eye surface",em);bpy.context.scene.collection.objects.link(eo);eo.parent=head;em.materials.append(white)
        for p in em.polygons:p.use_smooth=True
        ey=front(cx,cz)-.014
        sphere(head,(cx,ey,cz),(.013,.006,.014),iris)
        sphere(head,(cx,ey-.005,cz),(.006,.003,.008),eye)
        sphere(head,(cx-.004,ey-.008,cz+.005),(.0025,.0015,.0025),white)
        for upper in (-1,1):
            pts=[]
            for k in range(17):
                t=k/16;x=cx+(t-.5)*.078
                z=cz+upper*.015*math.sin(math.pi*t)**.8+sign*(x-cx)*.05
                pts.append((x,front(x,z)-.004,z))
            strand(head,pts,.0035,skinmat)
        pts=[]
        for k in range(17):
            t=k/16;x=cx+(t-.5)*.084;z=.216+.009*math.sin(math.pi*t)-sign*(x-cx)*.07
            pts.append((x,front(x,z)-.003,z))
        strand(head,pts,.006,hair)
        x=sign*.019
        sphere(head,(x,front(x,.126)-.002,.126),(.008,.004,.005),lip)
    for upper in (-1,1):
        pts=[]
        for k in range(17):
            t=k/16;x=(t-.5)*.075
            z=.082+upper*.005*math.sin(math.pi*t)+(.002*math.cos(t*math.tau) if upper==1 else 0)
            pts.append((x,front(x,z)-.003,z))
        strand(head,pts,.0035,lip)
    # Hair follows the scalp and leaves an irregular hairline.
    hv=[];hf=[]
    for j in range(17):
        u=j/16
        for i in range(64):
            a=math.tau*i/64
            hairline=.19+.078*math.cos(a)+.005*math.sin(3*a)
            z=hairline+(.325-hairline)*u
            x,y,_=facepoint(z,a)
            hv.append((x+math.sin(a)*.004,y-math.cos(a)*.004,z+.003))
    for j in range(16):
        for i in range(64):
            a=j*64+i;b=j*64+(i+1)%64;hf.append((a,b,b+64,a+64))
    hm=bpy.data.meshes.new("Scalp");hm.from_pydata(hv,[],hf);hm.update()
    ho=bpy.data.objects.new("Hair",hm);bpy.context.scene.collection.objects.link(ho);ho.parent=head;hm.materials.append(hair)
    for p in hm.polygons:p.use_smooth=True
    for i in range(32):
        a=math.tau*i/32;pts=[]
        for j in range(9):
            t=j/8;angle=a+.22*t
            low=.19+.078*math.cos(angle)+.005*math.sin(3*angle)
            z=low+(.322-low)*t
            x,y,_=facepoint(z,angle)
            pts.append((x+math.sin(angle)*.005,y-math.cos(angle)*.005,z+.004))
        strand(head,pts,.0018,hairlight)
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
bpy.ops.wm.save_as_mainfile(filepath=str(work/"DesertCharacters-Face.blend"))
