import bpy, math, os, random
from mathutils import Vector

ROOT=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.join(ROOT,'..','..','assets','characters','Luffy_Rigged.glb')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
character=bpy.data.collections.new('Luffy | character')
scene.collection.children.link(character)
studio=bpy.data.collections.new('Studio | preview')
scene.collection.children.link(studio)
objects=[]
bone='Body'

def mat(name,c,rough=.65,metal=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    return m
skin=mat('Warm skin',(.79,.40,.20))
blush=mat('Cheek warmth',(.70,.25,.15))
scar=mat('Healed scars',(.47,.15,.09))
hair=mat('Ink black hair',(.012,.015,.025),.38)
hairHi=mat('Hair glints',(.033,.044,.065),.4)
red=mat('Scarlet vest',(.66,.018,.028),.7)
redEdge=mat('Vest piping',(.30,.008,.013),.7)
blue=mat('Indigo denim',(.025,.20,.51),.75)
denimHi=mat('Denim seams',(.09,.35,.65),.73)
cuff=mat('Rolled denim cuffs',(.48,.65,.76),.8)
gold=mat('Brass buttons',(.83,.51,.10),.3,.55)
straw=mat('Woven straw',(.74,.48,.16),.82)
strawHi=mat('Straw fibers',(.91,.66,.26),.85)
strawLo=mat('Straw weave shadows',(.43,.25,.07),.9)
sole=mat('Sandal leather',(.23,.105,.035),.8)
strap=mat('Sandal straps',(.54,.22,.055),.7)
white=mat('Eye whites',(.95,.92,.81),.35)
iris=mat('Dark brown iris',(.10,.046,.018),.26)
mouth=mat('Mouth interior',(.095,.012,.018),.75)
tongue=mat('Tongue',(.72,.12,.14),.65)
teeth=mat('Teeth',(.98,.90,.73),.45)
sash=mat('Golden waist sash',(.90,.55,.06),.7)

def finish(o,name,m):
    o.name=name
    for c in list(o.users_collection):c.objects.unlink(o)
    character.objects.link(o)
    o.data.materials.append(m)
    o['joint']=bone
    objects.append(o)
    if o.type=='MESH':
        for p in o.data.polygons:p.use_smooth=True
    return o

def ell(name,loc,scale,m,rot=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=loc)
    o=bpy.context.object;o.scale=scale
    if rot:o.rotation_euler=rot
    return finish(o,name,m)

def mesh(name,vs,fs,m):
    data=bpy.data.meshes.new(name);data.from_pydata(vs,[],fs);data.update()
    o=bpy.data.objects.new(name,data);character.objects.link(o)
    return finish(o,name,m)

def rings(name,profile,m,n=48):
    vs=[];fs=[]
    for z,rx,ry,cy in profile:
        for i in range(n):
            a=math.tau*i/n;vs.append((rx*math.sin(a),cy-ry*math.cos(a),z))
    for j in range(len(profile)-1):
        for i in range(n):
            k=j*n+i;l=j*n+(i+1)%n;fs.append((k,l,l+n,k+n))
    fs.extend((tuple(reversed(range(n))),tuple((len(profile)-1)*n+i for i in range(n))))
    return mesh(name,vs,fs,m)

def tube_data(points,radii,sides=10,aspect=1):
    pts=[Vector(p) for p in points];vs=[];fs=[]
    for j,p in enumerate(pts):
        tangent=(pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]).normalized()
        ref=Vector((0,1,0)) if abs(tangent.y)<.85 else Vector((1,0,0))
        u=tangent.cross(ref).normalized();v=tangent.cross(u).normalized()
        for i in range(sides):
            a=math.tau*i/sides
            vs.append(tuple(p+radii[j]*(u*math.cos(a)+v*math.sin(a)*aspect)))
    for j in range(len(pts)-1):
        for i in range(sides):
            k=j*sides+i;l=j*sides+(i+1)%sides;fs.append((k,l,l+sides,k+sides))
    fs.extend((tuple(reversed(range(sides))),tuple((len(pts)-1)*sides+i for i in range(sides))))
    return vs,fs

def smooth_path(points,radii,steps=5):
    pp=[Vector(p) for p in points];out=[];rr=[]
    for i in range(len(pp)-1):
        p0,p1,p2,p3=pp[max(0,i-1)],pp[i],pp[i+1],pp[min(len(pp)-1,i+2)]
        for j in range(steps):
            t=j/steps
            q=.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t)
            out.append(tuple(q));rr.append(radii[i]*(1-t)+radii[i+1]*t)
    out.append(tuple(pp[-1]));rr.append(radii[-1])
    return out,rr

def tube(name,points,radii,m,sides=10,aspect=1):
    p,r=smooth_path(points,radii)
    v,f=tube_data(p,r,sides,aspect)
    return mesh(name,v,f,m)

# Body and open sleeveless vest.
rings('Torso',[(1.39,.19,.12,0),(1.48,.22,.135,0),(1.67,.20,.13,0),
    (1.86,.27,.155,0),(1.99,.29,.14,0),(2.045,.22,.12,0),(2.07,.10,.09,0)],skin)
ell('Neck',(0,0,2.095),(.095,.095,.15),skin)
vs=[];fs=[];N=64
for j in range(9):
    t=j/8
    for i in range(N+1):
        a=.48+(math.tau-.96)*i/N
        top=2.035-.19*abs(math.sin(a))**14
        z=1.44+t*(top-1.44)
        rx=.222+.076*t+.008*math.sin(t*math.pi)
        ry=.144+.018*t
        vs.append((rx*math.sin(a),-ry*math.cos(a),z))
for j in range(8):
    for i in range(N):
        k=j*(N+1)+i;fs.append((k,k+1,k+N+2,k+N+1))
vest=mesh('Open red vest',vs,fs,red)
sol=vest.modifiers.new('Cloth thickness','SOLIDIFY');sol.thickness=.012
bpy.context.view_layer.objects.active=vest
bpy.ops.object.modifier_apply(modifier=sol.name)
for side in (-1,1):
    pts=[]
    for j in range(5):
        t=j/4;a=side*.48
        pts.append(((.222+.076*t)*math.sin(a),-(.144+.018*t)*math.cos(a)-.006,1.44+t*.595))
    tube('Vest edge seam',pts,[.009]*5,redEdge)
    # Shoulder straps bridge the arm openings.
    tube('Vest shoulder',[(side*.19,-.12,1.99),(side*.22,0,2.055),(side*.19,.12,1.99)],
         [.052,.057,.052],red,12,.42)
for z in (1.56,1.70,1.84):
    ell('Brass button',(.135,-.147,z),(.024,.013,.024),gold)
def surface_y(x,z,profile):
    for (z0,rx0,ry0,cy0),(z1,rx1,ry1,cy1) in zip(profile,profile[1:]):
        if z0<=z<=z1:
            t=(z-z0)/(z1-z0)
            rx=rx0+(rx1-rx0)*t;ry=ry0+(ry1-ry0)*t;cy=cy0+(cy1-cy0)*t
            return cy-ry*math.sqrt(max(0,1-(x/rx)**2))
    raise ValueError(z)

torso_profile=[(1.39,.19,.12,0),(1.48,.22,.135,0),(1.67,.20,.13,0),
    (1.86,.27,.155,0),(1.99,.29,.14,0),(2.045,.22,.12,0),(2.07,.10,.09,0)]
for direction in (-1,1):
    vs=[];fs=[]
    for i in range(25):
        t=i/24;x=direction*(.105-.21*t);z=1.91-.23*t
        width=.003+.008*math.sin(math.pi*t)
        for dx in (-width,width):
            xx=x+dx;vs.append((xx,surface_y(xx,z,torso_profile)-.004,z))
        if i:fs.append((2*i-2,2*i-1,2*i+1,2*i))
    mesh('Chest scar',vs,fs,scar)
rings('Waist sash',[(1.405,.225,.15,0),(1.44,.235,.156,0),(1.50,.223,.15,0)],sash)
ell('Sash knot',(.21,-.045,1.45),(.065,.062,.07),sash)
tube('Sash end',[(.22,-.05,1.44),(.28,-.07,1.30),(.29,-.04,1.15)],[.056,.05,.025],sash,12,.36)

# Head, facial features and distinctive straw hat.
bone='Head'
face_profile=[(2.13,.11,.13,-.025),(2.17,.22,.22,-.025),(2.24,.31,.27,-.018),
    (2.34,.37,.31,-.005),(2.47,.385,.32,0),(2.59,.36,.30,.012),
    (2.68,.27,.24,.015),(2.72,.10,.11,.015)]
rings('Face',face_profile,skin)
for side in (-1,1):
    ell('Ear',(side*.372,0,2.36),(.083,.06,.112),skin)
    ell('Ear inner',(side*.405,-.047,2.36),(.034,.018,.063),blush)
    ell('Eye white',(side*.155,-.302,2.47),(.114,.047,.155),white,(0,side*.07,side*.08))
    ell('Iris',(side*.15,-.343,2.465),(.055,.027,.096),iris)
    ell('Pupil',(side*.15,-.365,2.465),(.033,.015,.071),hair)
    ell('Eye sparkle',(side*.15-.015,-.381,2.505),(.015,.008,.022),white)
    tube('Eyebrow',[(side*.065,-.312,2.63),(side*.16,-.323,2.665),(side*.265,-.28,2.625)],
         [.012,.023,.012],hair)
ell('Nose bridge',(0,-.314,2.37),(.050,.052,.082),skin)
ell('Nose tip',(0,-.362,2.335),(.056,.049,.043),skin)
def smile_patch(name,extent,bounds,offset,material):
    vs=[];fs=[]
    for i in range(33):
        u=-1+2*i/32;x=extent*u;lo,hi=bounds(u)
        for j in range(5):
            z=lo+(hi-lo)*j/4
            vs.append((x,surface_y(x,z,face_profile)-offset,z))
        if i:
            for j in range(4):
                k=(i-1)*5+j;fs.append((k,k+5,k+6,k+1))
    mesh(name,vs,fs,material)
smile_patch('Smile',.20,lambda u:(2.18+.115*u*u,2.255+.040*u*u),.008,mouth)
smile_patch('Smile teeth',.177,lambda u:(2.231+.052*u*u,2.251+.034*u*u),.012,teeth)
smile_patch('Tongue',.082,lambda u:(2.185+.018*u*u,2.202+.001*u*u),.012,tongue)
tube('Under-eye scar',[(.105,-.318,2.335),(.20,-.302,2.327),(.285,-.258,2.34)],
     [.007,.010,.006],scar)
for x,y,z in ((.16,-.313,2.33),(.225,-.29,2.33)):
    tube('Scar stitch',[(x-.012,y-.003,z-.023),(x+.009,y-.003,z+.023)],[.006,.006],scar)
ell('Hair crown',(0,.035,2.59),(.397,.335,.20),hair)
ell('Back hair',(0,.19,2.43),(.37,.22,.28),hair)
rng=random.Random(8)
for i in range(17):
    a=math.tau*i/17
    x=.33*math.sin(a);y=.02-.27*math.cos(a)
    z=2.59+rng.uniform(-.025,.025)
    front=math.cos(a)>.35
    endz=2.53-rng.uniform(.02,.10) if front else 2.34-rng.uniform(0,.10)
    tube('Sculpted hair lock',[(x*.72,y*.72,z+.09),(x,y,z+.015),
        (x*1.13+.025,y*1.1,endz)], [.082,.075,.006],hair,10,.72)
for x in (-.25,-.13,0,.13,.25):
    tube('Fringe',[(x-.04,-.245,2.67),(x,-.317,2.61),(x+.045,-.32,2.54)],
         [.067,.060,.004],hair,10,.60)
    tube('Hair highlight',[(x-.03,-.284,2.665),(x+.003,-.326,2.62),(x+.023,-.331,2.59)],
         [.004,.006,.002],hairHi,6)

# Hat brim is gently curved and its woven pattern is actual geometry.
rings('Straw brim',[(2.72,.42,.38,0),(2.70,.63,.57,0),(2.73,.75,.68,0),
    (2.76,.75,.68,0),(2.79,.62,.56,0),(2.80,.39,.36,0)],straw,72)
rings('Hat crown',[(2.765,.43,.40,0),(2.81,.43,.40,0),(2.96,.39,.37,0),
    (3.035,.30,.28,0),(3.065,.13,.12,0),(3.068,.02,.02,0)],straw,64)
rings('Red hat band',[(2.785,.441,.412,0),(2.805,.442,.412,0),
    (2.864,.428,.404,0),(2.877,.421,.398,0)],red,64)
def weave(name,paths,material,radius):
    vs=[];fs=[]
    for path in paths:
        v,f=tube_data(path,[radius]*len(path),5)
        offset=len(vs);vs.extend(v);fs.extend(tuple(k+offset for k in face) for face in f)
    mesh(name,vs,fs,material)
paths=[]
for j in range(16):
    r=.43+j*.020
    paths.append([(r*math.sin(a),-r*.906*math.cos(a),2.798-(r-.43)*.13+.002*math.sin(32*a+j*math.pi))
                  for a in [math.tau*i/96 for i in range(97)]])
weave('Concentric straw weave',paths,strawHi,.003)
paths=[]
for i in range(72):
    a=math.tau*i/72
    paths.append([(r*math.sin(a+.018*math.sin(j*math.pi/2)),-r*.906*math.cos(a+.018*math.sin(j*math.pi/2)),
                   2.80-(r-.43)*.13) for j,r in enumerate((.44,.49,.54,.59,.64,.69,.74))])
weave('Radial straw weave',paths,strawLo,.0025)
paths=[]
for j in range(8):
    z=2.885+j*.019;r=.422-(z-2.885)*.50
    paths.append([(r*math.sin(a),-r*.93*math.cos(a),z+.002*math.sin(a*28+j*math.pi))
                  for a in [math.tau*i/80 for i in range(81)]])
weave('Crown weave',paths,strawHi,.003)

# Arms and hands, with individually shaped fingers.
for side,tag in ((1,'L'),(-1,'R')):
    bone='Arm.'+tag
    shoulder=(side*.275,0,1.98);elbow=(side*.435,.015,1.65);wrist=(side*.51,-.045,1.36)
    tube('Upper arm', [shoulder,(side*.36,0,1.85),elbow],[.095,.088,.067],skin,16)
    ell('Shoulder',shoulder,(.097,.095,.104),skin)
    bone='Forearm.'+tag
    tube('Forearm',[elbow,(side*.48,-.015,1.53),wrist],[.068,.076,.046],skin,16)
    bone='Hand.'+tag
    ell('Palm',(side*.515,-.055,1.29),(.061,.045,.10),skin)
    for i in range(4):
        x=side*(.474+i*.026)
        tube('Finger',[(x,-.063,1.27),(x+side*.008,-.076,1.21),
             (x+side*.006,-.094,1.19+abs(i-1)*.009)],[.016,.015,.010],skin,8)
    tube('Thumb',[(side*.465,-.052,1.31),(side*.445,-.09,1.27),(side*.461,-.106,1.245)],
         [.022,.019,.013],skin,10)

# Denim shorts, rolled cuffs, slim legs and sandals.
bone='Body'
ell('Shorts seat',(0,.005,1.36),(.23,.15,.18),blue)
for side,tag in ((1,'L'),(-1,'R')):
    bone='Thigh.'+tag
    hip=(side*.13,0,1.36);knee=(side*.19,-.015,.77);ankle=(side*.23,0,.22)
    tube('Thigh',[hip,(side*.17,0,1.08),knee],[.104,.089,.064],skin,16)
    tube('Short leg',[(side*.13,0,1.39),(side*.15,0,1.24),(side*.17,0,1.10)],
         [.138,.14,.13],blue,24)
    tube('Rolled cuff',[(side*.166,0,1.15),(side*.174,0,1.065)],[.137,.134],cuff,24)
    tube('Denim seam',[(side*.26,-.065,1.37),(side*.28,-.07,1.23),(side*.29,-.06,1.15)],
         [.007,.007,.007],denimHi,8)
    bone='Shin.'+tag
    ell('Knee',knee,(.068,.071,.075),skin)
    tube('Calf',[knee,(side*.21,.02,.55),ankle],[.063,.079,.045],skin,16)
    bone='Foot.'+tag
    ell('Ankle',ankle,(.052,.057,.085),skin)
    ell('Sandal sole',(side*.23,-.095,.065),(.115,.255,.047),sole)
    ell('Foot',(side*.23,-.09,.132),(.083,.186,.067),skin)
    for i in range(5):
        ell('Toe',(side*(.163+i*.033),-.242+abs(i-1)*.008,.123),
            (.021,.041,.029),skin)
    for s in (-1,1):
        tube('Sandal strap',[(side*.23+s*.102,-.07,.09),(side*.23+s*.052,-.15,.19),
             (side*.23,-.205,.16)],[.022,.024,.018],strap,10,.65)

# Join by joint and material, then bind rigid pieces to an editable armature.
groups={}
for o in objects:
    groups.setdefault((o['joint'],o.data.materials[0].name),[]).append(o)
parts=[]
for (joint,material),items in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in items:o.select_set(True)
    bpy.context.view_layer.objects.active=items[0]
    if len(items)>1:bpy.ops.object.join()
    o=items[0];o.name=joint+' | '+material;parts.append((o,joint))
bpy.ops.object.select_all(action='DESELECT')
arm=bpy.data.armatures.new('Luffy skeleton')
rig=bpy.data.objects.new('Luffy | pose rig',arm);character.objects.link(rig)
bpy.context.view_layer.objects.active=rig;rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
def joint(name,head,tail,parent=None):
    b=arm.edit_bones.new(name);b.head=head;b.tail=tail
    if parent:b.parent=arm.edit_bones[parent]
    b.align_roll(Vector((0,-1,0)))
    return b
joint('Root',(0,0,0),(0,0,.20))
joint('Body',(0,0,1.40),(0,0,2.05),'Root')
joint('Head',(0,0,2.08),(0,0,2.72),'Body')
for side,tag in ((1,'L'),(-1,'R')):
    joint('Arm.'+tag,(side*.275,0,1.98),(side*.435,.015,1.65),'Body')
    joint('Forearm.'+tag,(side*.435,.015,1.65),(side*.51,-.045,1.36),'Arm.'+tag)
    joint('Hand.'+tag,(side*.51,-.045,1.36),(side*.515,-.07,1.19),'Forearm.'+tag)
    joint('Thigh.'+tag,(side*.13,0,1.36),(side*.19,-.015,.77),'Root')
    joint('Shin.'+tag,(side*.19,-.015,.77),(side*.23,0,.22),'Thigh.'+tag)
    joint('Foot.'+tag,(side*.23,0,.22),(side*.23,-.25,.09),'Shin.'+tag)
bpy.ops.object.mode_set(mode='OBJECT')
for o,jointname in parts:
    group=o.vertex_groups.new(name=jointname)
    group.add(list(range(len(o.data.vertices))),1,'REPLACE')
    mod=o.modifiers.new('Pose rig','ARMATURE');mod.object=rig
    o.parent=rig
rig.show_in_front=True

# Studio is kept out of the game export.
def studio_move(o):
    for c in list(o.users_collection):c.objects.unlink(o)
    studio.objects.link(o)
    return o
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,.012))
floor=studio_move(bpy.context.object);floor.name='Studio floor'
floor.data.materials.append(mat('Studio teal',(.055,.15,.17),.9))
def aim(o,point):
    o.rotation_euler=(Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()
for loc,power,size,color in [((3,-5,6),850,4,(1,.78,.58)),((-4,-3,4),650,4,(.60,.78,1)),
                            ((1,3,5),1100,3,(1,.62,.34))]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=studio_move(bpy.context.object);o.data.energy=power;o.data.shape='DISK';o.data.size=size
    o.data.color=color;aim(o,(0,0,1.5))
bpy.ops.object.camera_add(location=(3.3,-7.3,3.45))
cam=studio_move(bpy.context.object);cam.name='Portrait camera';aim(cam,(0,0,1.53))
cam.data.type='ORTHO';cam.data.ortho_scale=3.85;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True
scene.render.resolution_x=900;scene.render.resolution_y=1100;scene.render.resolution_percentage=100
scene.world.color=(.22,.22,.22)
scene.view_settings.view_transform='AgX'
scene.render.filepath=os.path.join(ROOT,'Luffy-preview.png')
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True);bpy.context.view_layer.objects.active=rig
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.overlay.show_overlays=False
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'Luffy.blend'))
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
for o,j in parts:o.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',use_selection=True,
    export_animations=False,export_skins=True,export_cameras=False,export_lights=False)
bpy.ops.render.render(write_still=True)
