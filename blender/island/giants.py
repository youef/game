"""Build game-sized, skinned animals. blender -b -t 2 -P blender/island/giants.py"""
import bpy, math, random
from math import sin,cos,pi
from mathutils import Vector as V
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
out=Path.cwd()/'assets/island'
def xyz(p):return p[0],-p[2],p[1]
def mul(c,f):return tuple(min(1,max(0,t*f)) for t in c)
def mix(c,d,f):return tuple(x*(1-f)+y*f for x,y in zip(c,d))
def bone(name,pos,parent=None):bones[name]=(V(pos),parent)
def pt(p,c,b):
    pts.append(xyz(p));colors.append((*c,1));weights.append({b:1} if isinstance(b,str) else b);return len(pts)-1
def stitch(a,b):
    for j in range(len(a)):faces.append([a[j-1],a[j],b[j],b[j-1]])
def tube(path,c,b,n=12):
    # Rings normal to limb tangent
    first=None
    for k,(*pos,r) in enumerate(path):
        axis=(V(path[min(k+1,len(path)-1)][:3])-V(path[max(k-1,0)][:3])).normalized()
        u=axis.cross(V((1,0,0)) if abs(axis.x)<.85 else V((0,0,1))).normalized()
        v=axis.cross(u)
        ring=[pt(V(pos)+r*(u*cos(j*2*pi/n)+v*sin(j*2*pi/n)),mul(c,.87+.13*sin(j*2*pi/n)),b) for j in range(n)]
        if first is None:first=ring
        else:stitch(prev,ring)
        prev=ring
    faces.extend([first[::-1],ring])
def oval(center,r,c,b,n=14):
    for i in range(10):
        a=(i/9-.5)*3.13
        ring=[pt((center[0]+r[0]*cos(a)*cos(j*2*pi/n),center[1]+r[1]*cos(a)*sin(j*2*pi/n),center[2]+r[2]*sin(a)),c,b) for j in range(n)]
        if i:stitch(prev,ring)
        else:faces.append(ring[::-1])
        prev=ring
    faces.append(ring)
def spine(z):
    chain=[(-6,'tail3'),(-4.1,'tail2'),(-2.4,'tail1'),(-.95,'tail0'),(.15,'body'),(1.1,'body'),(1.92,'neck'),(2.8,'skull')]
    for (a,f),(d,g) in zip(chain,chain[1:]):
        if z<=d:
            t=max(0,(z-a)/(d-a))
            return {f:1-t,g:t} if f!=g else f
    return 'skull'
def loft(rows,joint=None,box=.91):
    # Smooth interpolated cross sections, dorsal camouflage and lighter ventral scales
    for i in range((len(rows)-1)*5+1):
        k=i//5;t=(i%5)/5
        a,b,c,d=[V(rows[min(len(rows)-1,max(0,j))]) for j in (k-1,k,k+1,k+2)]
        z,y,w,h=b+((c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)*.5
        ring=[]
        for j in range(40):
            q=2*pi*j/40;sy=sin(q);sx=cos(q)
            stripe=sin(6*z+sy*2.5+.45*sin(15*z)+.4*sin(q*5))
            f=min(1,max(0,(stripe-.31)*3.1))*min(1,max(0,(sy+.32)*2))
            tone=mix(mix(skin,mark,f),belly,min(1,max(0,(-sy-.43)*3.4)))
            if joint=='jaw':tone=mix(tone,belly,.45)
            rr=1+random.uniform(-.014,.014)
            ring.append(pt((math.copysign(abs(sx)**box,sx)*w*rr,y+math.copysign(abs(sy)**box,sy)*h*rr,z),mul(tone,random.uniform(.83,1.15)),joint or spine(z)))
        if i:stitch(prev,ring)
        else:faces.append(ring[::-1])
        prev=ring
    faces.append(ring)
def leg(s,front=False):
    q='fore' if front else 'leg';q+='L' if s>0 else 'R'
    x=s*(.71 if tri else .60);h=1.92 if tri else 2.94;z=1.53 if front else -.48
    k=(x*1.18,h*.56,z+(-.28 if front else .56))
    a=(x*1.14,.58,z+(.16 if front else -.34))
    top=(x,h,z)
    bone(q,top,'body');bone(q+'K',k,q);bone(q+'F',a,q+'K')
    r=.47 if tri else .63
    oval(top,(r*.86,r*1.23,r*.96),skin,q)
    tube([(*top,r*.81),(x*1.13,h*.79,z+(.02 if front else .29),r),(*k,r*.55)],skin,q,20)
    oval(k,(r*.58,r*.65,r*.58),skin,q+'K')
    tube([(*k,r*.55),(k[0],h*.45,z+(.02 if front else .22),r*.58),(*a,.22)],skin,q+'K',18)
    oval(a,(.23,.24,.24),skin,q+'F')
    foot=(a[0],.205,z+.13)
    tube([(*a,.202),(*foot,.218)],skin,q+'F')
    oval(foot,(.31,.207,.38),skin,q+'F')
    for j in range(-1,2):
        u=foot[0]+j*.21;v=z+(.39 if tri else .68)-.095*abs(j)
        tube([(u,.18,z+.19,.129),(u,.149,v-.1,.134),(u+j*.05,.1,v,.086)],skin,q+'F')
        tube([(u,.12,v-.06,.098),(u+j*.06,.107,v+.06,.081),(u+j*.08,.041,v+(.11 if tri else .24),.008)],ivory if tri else dark,q+'F')
def export(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(pts,[],faces);mesh.update()
    attr=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='POINT')
    for i,c in enumerate(colors):attr.data[i].color=c
    for p in mesh.polygons:p.use_smooth=True
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
    rig=bpy.data.armatures.new('skeleton');r=bpy.data.objects.new('Rig',rig)
    bpy.context.collection.objects.link(r);bpy.context.view_layer.objects.active=r
    bpy.ops.object.mode_set(mode='EDIT')
    for key,(v,parent) in bones.items():
        b=rig.edit_bones.new(key);b.head=xyz(v);b.tail=V(xyz(v))+V((0,0,.26))
        if parent:b.parent=rig.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    groups={key:o.vertex_groups.new(name=key) for key in bones}
    for i,W in enumerate(weights):
        for joint,f in W.items():
            if f>0:groups[joint].add([i],f,'REPLACE')
    o.parent=r;o.modifiers.new('Skin','ARMATURE').object=r
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_yup=True,export_animations=False)
ivory=(.78,.62,.35);dark=(.009,.006,.004);red=(.47,.066,.017)
for name in ['rex','spino','trike']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(92);pts=[];faces=[];colors=[];weights=[];bones={}
    tri=name=='trike';sail=name=='spino'
    skin,mark,belly={'rex':[(.32,.134,.045),(.058,.026,.013),(.56,.36,.16)],'spino':[(.045,.206,.185),(.009,.045,.069),(.36,.48,.32)],'trike':[(.20,.225,.062),(.072,.066,.024),(.45,.32,.13)]}[name]
    h=2.05 if tri else 3.15
    y=1.81 if tri else 3.78
    end=4.16 if tri else 5.55 if sail else 4.83
    bone('body',(0,h,0));bone('neck',(0,h,1.36),'body')
    bone('skull',(0,y,2.56),'neck');bone('jaw',(0,y-.08,3.03),'skull')
    for i,z in enumerate([-.85,-2.4,-4.1,-5.95]):bone('tail'+str(i),(0,h,z),'tail'+str(i-1) if i else 'body')
    rows=[(-5.1 if tri else -7.8,h-.51,.023,.025),(-3.6 if tri else -5.8,h-.64,.14,.41 if sail else .17),(-2.7,h-.26,.39,.59),(-1.5,h,.68,.81),(-.5,h,.89,1.04),(.61,h-.14,1 if tri else .91,1.15),(1.51,h-.06,.8,.96),(2.04,(y+h)/2,.58,.73),(2.66,y,.52,.61),(3.18,y+.17,.41,.37)]
    loft(rows)
    w=.65 if tri else .42 if sail else .64
    loft([(2.6,y+.16,.31,.38),(2.98,y+.24,w,.57),(3.43,y+.28,w*.95,.54),(end-.53,y+.21,w*.71,.36),(end-.18,y+.19,w*.63,.36),(end,y+.15,w*.16,.14)],'skull',.68)
    loft([(2.83,y-.22,w*.72,.19),(3.32,y-.32,w*.87,.25),(end-.39,y-.32,w*.6,.174),(end-.07,y-.25,w*.3,.116)],'jaw',.72)
    oval((0,y-.165,(3.17+end)*.5),(w*.62,.09,(end-3.17)*.5),(.29,.044,.039),'jaw')
    for s in [-1,1]:
        leg(s)
        if tri:leg(s,True)
        else:
            length=1.62 if sail else .86;x=s*.57
            tube([(x,2.97,1.66,.236),(x*1.34,2.94-length*.43,1.58,.151),(x*1.31,2.84-length*.67,1.79+.33*length,.105)],skin,'neck',15)
            for j in range(3 if sail else 2):
                u=x*1.3+.081*(j-.62)
                tube([(u,2.84-length*.67,1.79+.33*length,.061),(u,2.77-length*.67,2+.33*length,.044),(u,2.59-length*.67,2.05+.33*length,.005)],dark,'neck')
        # recessed sockets, gold irises and vertical pupils
        for f,sz,col in [(.97,.161,dark),(1.06,.103,(.98,.47,.018)),(1.16,.049,dark)]:
            oval((s*w*f,y+.421,3.36),(.085,sz,sz*(.54 if sz<.05 else 1.13)),col,'skull')
        oval((s*w*1.28,y+.46,3.405),(.018,.02,.019),ivory,'skull',8)
        tube([(s*w*.84,y+.58,3.02,.12),(s*w,y+.595,3.31,.157),(s*w*.87,y+.57,3.63,.068)],mark,'skull')
        oval((s*w*.657,y+.265,end-.28),(.049,.066,.108),dark,'skull')
        if tri:
            tube([(s*.44,y+.6,3.13,.205),(s*.48,y+.99,3.55,.148),(s*.57,y+1.34,4.03,.08),(s*.627,y+1.45,4.67,.006)],ivory,'skull',18)
        else:
            for i in range(17):
                f=i/17;z=3.37+(end-3.56)*f;x=s*w*(.79-.29*f)
                a=.12+.07*sin(i*1.6)**2
                tube([(x,y-.01,z,.053),(x*.97,y-a,z-.046,.002)],ivory,'skull',8)
                tube([(x*.92,y-.25,z+.043,.041),(x*.91,y-.146,z+.028,.002)],ivory,'jaw',8)
    if tri:
        # Flared neck shield with concentric eye-spots and a scalloped horn rim.
        oval((0,y+.52,2.7),(1.36,1.42,.27),mark,'skull',36)
        for j in range(21):
            a=pi*(j/20*1.3-.15);x=cos(a);v=sin(a)
            tube([(x*1.23,y+.52+1.28*v,2.73,.138),(x*1.5,y+.52+1.59*v,2.62,.009)],ivory,'skull')
            oval((x*1.14,y+.52+1.15*v,2.818),(.124,.145,.073),skin,'skull',8)
        for s in [-1,1]:
            for r,c,z in [(.39,red,2.89),(.28,ivory,2.92),(.18,mark,2.96)]:oval((s*.66,y+1.11,z),(r,r,.07),c,'skull')
        tube([(0,y+.46,3.85,.173),(0,y+1.04,4.15,.01)],ivory,'skull',16)
        tube([(0,y+.28,4,.24),(0,y+.06,4.22,.156),(0,y-.29,4.25,.01)],dark,'skull',16)
    if sail:
        for i in range(49):
            t=i/48;z=-2.9+t*4.59;b=spine(z)
            tip=h+.52+2.42*sin(pi*t)**.73+.082*sin(t*31)
            ring=[]
            for s,dy in [(-1,.17),(-1,.57),(-1,.9),(0,1),(1,.9),(1,.57),(1,.17)]:
                ring.append(pt((s*.092,h+(tip-h)*dy,z),mul(red if dy>.6 else skin,.51+.48*(i%3!=0)),b))
            if i:stitch(prev,ring)
            prev=ring
        oval((0,y+.673,3.64),(.083,.178,.41),red,'skull')
    for j in range(2 if sail else 3):
        for i in range(34):
            z=-4.75+i*.194
            if sail and z>-2.8:break
            k=next(k for k in range(1,len(rows)) if rows[k][0]>=z)
            a,d=V(rows[k-1]),V(rows[k]);_,cy,w,r=a.lerp(d,(z-a[0])/(d[0]-a[0]))
            u=(j-1)*.53
            oval((u*w,cy+r*(1-u*u)**.5,z),(.087,.13 if not j==1 else .19,.132),mark,spine(z),7)
    export(name)
