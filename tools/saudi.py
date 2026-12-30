"""Run blender -b -t 3 -P tools/saudi.py from the game root.
The Blender file retains the armature and displacement shape keys for editing.
"""
import bpy, json, math, struct
from math import sin, cos, pi, tau
from pathlib import Path
import numpy as np
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
folder = Path('assets/characters/wardrobe').resolve()
src = (folder / 'summit.glb').read_bytes()
rig = json.loads(src[20:20+struct.unpack_from('<I',src,12)[0]])
bones = [rig['nodes'][i] for i in rig['skins'][0]['joints']]
arm = bpy.data.armatures.new('Frontier')
avatar = bpy.data.objects.new('Explorer',arm)
bpy.context.collection.objects.link(avatar)
bpy.context.view_layer.objects.active=avatar
bpy.ops.object.mode_set(mode='EDIT')
for i,bone in enumerate(bones):
    b=arm.edit_bones.new(bone['name'])
    parent=next((p for p in bones if i in p.get('children',[])),None)
    x,y,z=bone['translation']
    b.head=Vector((x,-z,y))
    if parent:
        b.parent=arm.edit_bones[parent['name']]
        b.head+=b.parent.head
    b.tail=b.head+Vector((0,0,.05))
bpy.ops.object.mode_set(mode='OBJECT')

def material(name,colour,roughness=.82):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*colour,1)
    bs.inputs['Roughness'].default_value=roughness
    return mat

def textile():
    # Red and cream jacquard, small stepped diamonds and two selvedge bands.
    n=512
    y,x=np.mgrid[:n,:n]
    a,b=((x+y)*1.5)%64,((x-y)*1.5)%64
    teeth=((a//4+b//4)%2)==0
    ink=((a<29)&(b<29))|((a>36)&(b>36)&teeth)|((abs(a-30)<3)|(abs(b-30)<3))
    edge=np.minimum(x,n-x-1)
    ink=np.where(edge<47,(edge<4)|((edge>9)&(edge<31)&(abs(edge-20)+abs(y%24-12)<12))|((edge>35)&(edge<39)),ink)
    weave=.955+.025*np.cos(x*pi)+.02*np.cos(y*pi)
    rgb=np.where(ink[:,:,None],[.58,.018,.063],[.98,.929,.862])*weave[:,:,None]
    image=bpy.data.images.new('Najdi weave',n,n,alpha=False)
    image.pixels.foreach_set(np.dstack([rgb,np.ones_like(x)]).astype('f').ravel())
    image.pack()
    m=material('Shemagh',(1,1,1))
    tex=m.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image=image
    m.node_tree.links.new(tex.outputs[0],m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    return m

def point(p):
    x,y,z=p
    return Vector((x,-z,y))*.001

def smooth(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)

class Cloth:
    def __init__(self,mat):
        self.mat=mat
        self.v=[]; self.f=[]; self.uv=[]; self.shade=[]; self.weights=[]; self.motion=[]
    def grid(self,n,m,fn,reverse=False):
        base=len(self.v)
        for j in range(m+1):
            for i in range(n+1):
                p,uv,w,colour,*deltas=fn(i/n,j/m,j)
                self.v.append(point(p));self.uv.append(uv);self.weights.append(w)
                self.shade.append((colour,)*3+(1,))
                self.motion.append(deltas)
                if j and i:
                    k=base+j*(n+1)+i
                    face=(k-n-2,k-n-1,k,k-1)
                    self.f.append(face[::-1] if reverse else face)
    def finish(self):
        mesh=bpy.data.meshes.new(self.mat.name)
        mesh.from_pydata(self.v,[],self.f)
        mesh.materials.append(self.mat)
        mesh.polygons.foreach_set('use_smooth',[True]*len(self.f))
        uv=mesh.uv_layers.new()
        for loop in mesh.loops:uv.data[loop.index].uv=self.uv[loop.vertex_index]
        col=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
        col.data.foreach_set('color',np.array(self.shade,dtype='f').ravel())
        obj=bpy.data.objects.new(mesh.name,mesh);bpy.context.collection.objects.link(obj)
        obj.parent=avatar
        obj.modifiers.new('Rig','ARMATURE').object=avatar
        groups={b['name']:obj.vertex_groups.new(name=b['name']) for b in bones}
        for i,weights in enumerate(self.weights):
            for k,w in weights.items():
                if w>0:groups[k].add([i],w,'REPLACE')
        if any(self.motion):
            obj.shape_key_add(name='Basis')
            for j,name in enumerate(['Crosswind','Wake','Flutter']):
                key=obj.shape_key_add(name=name)
                key.slider_min=-1
                for i,delta in enumerate(self.motion):
                    if delta:key.data[i].co+=point(delta[j])
        return obj

body={'Body':1}
head={'Head':1}
def loft(cloth,rows,w,n=32):
    def sample(u,v,i):
        y,rx,rz,cx,cz,c=rows[i]
        a=tau*(u-.5)
        return (cx+rx*sin(a),y,cz+rz*cos(a)),(u,v),w,c
    cloth.grid(n,len(rows)-1,sample)

def robe():
    cloth=Cloth(material('Dye',(1,1,1)))
    # Narrow hem binding, pleated skirt, waist, shoulder slope and collar.
    rows=[(150,249,185,0,.68),(154,250,185,0,.94),(160,250,185,0,.83),
          (164,249,185,0,1),(205,244,181,0,1),(265,241,174,0,1),
          (330,235,166,-2,1),(405,232,158,-3,1),(446,230,156,1,1),(470,227,155,3,1),
          (490,225,155,4,1),(515,223,154,6,1),(547,221,152,5,1),(590,218,149,3,1),(675,210,144,0,1),
          (735,207,141,0,1),(812,201,139,0,1),(875,194,137,1,1),
          (920,186,131,2,1),(978,176,124,6,1),(1030,168,117,10,1),
          (1100,164,115,10,1),(1170,174,122,8,1),(1230,190,130,10,1),
          (1280,202,131,10,1),(1330,215,119,4,1),(1365,222,104,-5,.97),
          (1394,185,93,-9,.95),(1413,124,83,-10,.83),(1420,88,79,-9,.63)]
    def sample(u,v,j):
        y,w,d,cz,shade=rows[j];a=tau*(u-.5)
        sx,sz=sin(a),cos(a)
        fold=sin(13*a+.0014*y)+.5*sin(19*a-.003*y)+.4*cos(24*a+.002*y)
        loosen=smooth((1180-y)/875)
        f=(3+7*loosen)*fold*smooth((1440-y)/230)
        x=(w+f)*sx;z=cz+(d+f)*sz
        if y>=930:weights=body
        else:
            leg=smooth((930-y)/177)
            # The front follows the kneecap. Spread the bend up the back
            # and down the calf so the fabric does not fold into the joint.
            back=smooth(.38-.70*sz)
            shin=smooth((630+120*back-y)/(280+255*back))
            # Keep each ankle within its own side of the hem on long strides.
            left=smooth(.5+sx*(.72+.56*smooth((910-y)/370)))
            # The rear panel hangs from the waist instead of tracing the
            # back of a raised knee. Blend back to the ankles at the hem.
            drape=back*smooth((920-y)/260)*(.16+.57*smooth((y-150)/410))
            leg*=1-drape
            shin*=1-drape
            weights={'Thigh_L':(leg-shin)*left,'Thigh_R':(leg-shin)*(1-left),
                     'Shin_L':shin*left,'Shin_R':shin*(1-left),'Body':1-leg}
        loose=loosen*loosen
        return ((x,y+loose*4*sin(5*a),z),(u*3,y/430),weights,
                shade*(.89+.085*fold), (loose*39,loose*5*sx,0),
                (loose*7*sx,loose*(12-12*sz),-loose*43),
                (loosen*8*cos(5*a+y*.008),loose*10*sin(a*4),loosen*13*sin(6*a-y*.006)))
    cloth.grid(64,len(rows)-1,sample)
    loft(cloth,[(1408,94,86,0,-10,.56),(1413,96,86,0,-10,.83),(1418,93,84,0,-10,1),
                (1455,86,82,0,-10,1),(1459,87,83,0,-10,.75),(1461,82,80,0,-10,.97),(1450,65,64,0,-10,.6)],body,40)
    for s,side in [(-1,'_R'),(1,'_L')]:
        rows=[(833,43,42,279,31,.74),(836,45,44,279,31,1),(838,45,44,279,30,.6),
              (840,45,44,279,30,.98),(871,46,45,274,25,1),(873,46,45,274,25,.6),(875,46,45,274,25,.96),
              (879,46,45,274,25,.59),(884,52,51,274,24,.82),(903,56,56,273,21,1),
              (927,52,55,272,17,.85),(967,60,60,267,7,1),(1025,61,61,260,-4,1),
              (1053,64,65,256,-6,.83),(1077,62,62,254,-9,1),(1100,64,65,250,-8,.92),
              (1150,68,68,242,-7,1),(1230,74,79,226,-4,1),(1300,80,92,209,-2,1),
              (1348,78,88,200,-4,.9),(1370,70,77,194,-6,1),(1394,53,56,181,-9,1),
              (1408,28,28,166,-16,.97),(1410,1,1,155,-14,.92)]
        def sleeve(u,v,j):
            y,w,d,cx,cz,c=rows[j];a=tau*u
            b=smooth((y-1280)/136)*(.58-.39*s*sin(a))
            h=smooth((1150-y)/160)
            f=(sin(6*a+y*.012)*3+sin(3*a-y*.06)*2)*smooth((1400-y)/190)
            if y<884:f=0
            return ((s*cx+(w+f)*sin(a),y+f,cz+(d+f)*cos(a)),(u,y/450),
                    {'Body':b,'Arm'+side:1-b-h,'Forearm'+side:h},c*(.94+f*.018))
        cloth.grid(24,len(rows)-1,sleeve)
    return cloth

def tailoring(cloth):
    # Follow the chest curvature with the covered placket and breast pocket.
    def front(x,y):
        profile=[(1100,164,125),(1170,174,130),(1230,190,140),(1280,202,141),
                 (1330,215,123),(1365,222,99),(1394,185,84),(1413,124,76),(1465,86,75)]
        for (h,w,z),(k,r,d) in zip(profile,profile[1:]):
            if y<=k:
                t=(y-h)/(k-h)
                return (z+(d-z)*t)*math.sqrt(max(.01,1-(x/(w+(r-w)*t))**2))
    def band(x1,x2,y1,y2,depth,c,pocket=False):
        def row(u,v,j):
            x=x1+(x2-x1)*u
            y=y1+(y2-y1)*v
            if pocket:y-=13*(1-v)*(1-abs(2*u-1))
            return (x,y,front(x,y)+depth),(x/400,y/400),body,c
        cloth.grid(5,14 if y2-y1>150 else 6,row)
    band(-19,19,1138,1459,6,.48)
    band(-17,17,1140,1459,7,.99)
    band(-15,-13,1141,1459,8,.72)
    band(44,130,1170,1293,7,.56,True)
    band(46,128,1173,1292,8,.96,True)
    band(44,130,1279,1294,10,.73)
    band(44,130,1282,1294,11,1)
    for y in [1160,1220,1280,1340,1398,1438]:
        z=front(0,y)+9
        loft(cloth,[(y-5,1,1,0,z,.34),(y-4,5,3,0,z,.51),(y,5.8,4,0,z,.9),(y+4,4,3,0,z,1),(y+5,1,1,0,z,1)],body,12)
    # Cuffs under the hem close the gap to the shoes on a long stride.
    for s,k in [(-1,'_R'),(1,'_L')]:
        loft(cloth,[(118,40,44,s*139,0,.58),(205,44,48,s*136,0,.65),(330,50,55,s*133,-6,.56)],{'Shin'+k:1},16)

weave=textile()
border=material('Selvedge',(1,.985,.93))
braid=material('Agal',(.012,.011,.015),.62)
def headdress(style):
    scarf,trim,cord=Cloth(weave),Cloth(border),Cloth(braid)
    # Crown with a centre peak and folded, cream edge framing the face.
    def crown(u,v,j):
        a=(u-.5)*tau
        r=cos(v*pi*.5)
        y=1634+91*sin(v*pi*.5)-26*r*abs(sin(a))-6*r*cos(6*a)
        return ((105*r*sin(a),y,7+123*r*cos(a)),(.5+.33*r*sin(a),.5+.39*r*cos(a)),head,.94)
    scarf.grid(48,10,crown)
    def edge(u,v,j):
        a=(u-.5)*tau
        return (((104+3*v)*sin(a),1618+19*v-26*abs(sin(a))-6*cos(6*a),7+(124+2*v)*cos(a)),
                (u,v),head,.8+.2*v)
    trim.grid(48,3,edge)
    for lift in [0,17]:
        def torus(u,v,j):
            a=tau*u;b=tau*v;d=10+.42*cos(92*a-3*b)
            return (((106-lift*.17+d*cos(b))*sin(a),1649+lift+7*cos(a)+d*sin(b),
                     7+(122-lift*.2+d*cos(b))*cos(a)),(u,v),head,.83+.15*sin(b)+.04*sin(a*58))
        cord.grid(88,8,torus)
    def weights(y):
        h=smooth((y-1375)/175)
        return {'Head':h,'Body':1-h}
    # A pleated triangular fall, anchored under the agal.
    def back(u,v,j):
        a=(u-.5)*pi*1.12
        t=smooth(v*2.85)
        w=104+59*t-99*v**3
        y=1641-43*abs(sin(a))-v*(577-135*abs(sin(a)))
        fold=sin(12*a+4*v)+.58*cos(17*a-5*v)
        z=6-(126+13*t+7*fold)*cos(a)*(1-t)-(147+fold*9+28*v)*t
        x=w*sin(a)
        return ((x,y,z),(u,v*1.54),weights(y),.87+.09*fold,
                (v*v*115,12*v*v*sin(a),-14*v*v),
                (v*v*8*sin(a),v*v*67,-v*v*148),
                (v*13*cos(a+8*v),v*v*26*sin(4*a),v*27*sin(4*a+7*v)))
    scarf.grid(40,24,back,True)
    # Fold a broad band over the opposite shoulder or close around the neck.
    if style in ('sheikh','knight'):
        high=style=='knight'
        def wrap(u,v,j):
            a=(u-.5)*pi*1.21
            f=cos(4*pi*v+u*3)
            x=(157 if high else 222)*sin(a)
            y=(1468 if high else 1330)+v*(75 if high else 107)
            y+=(-46 if high else -110)*cos(a)+(15 if high else 88)*sin(a)
            # Roll the ends down and behind the shoulder.
            end=smooth((abs(a)-.88)/.95)
            x*=1-.42*end
            y-=end*(65 if high else 107)
            z=(162 if high else 213)*cos(a)+6*f+10*sin(pi*v)
            return ((x,y,z),(u,v*.26),weights(y),.84+.09*f,
                    (4,0,0),(0,3,4),(0,2*f,3*f))
        scarf.grid(48,12,wrap)
        def piping(u,v,j):
            p,uv,w,c,*d=wrap(u,v*(.21 if high else .42),j)
            return ((p[0]*1.02,p[1]-1,p[2]*1.02),uv,w,c,*d)
        trim.grid(48,6,piping)
    for s in [-1,1]:
        # Continuous fold over the shoulder beneath the overlapping tails.
        def shoulder(u,v,j):
            tucked=style in ('daily','cobra','swords') or (style=='falcon' and s>0)
            a=.86+u*1.62
            drop=smooth(v)
            if tucked:a+=.52*drop
            roll=sin(6*pi*u-2*v)
            y=1611-v*(303-94*sin(pi*u))
            x=sin(a)*(99+72*drop+roll*(3+5*v))
            if style=='cobra':
                x+=sin(a)*(71*sin(pi*v)**.7+25*(1-v))
                y+=44*sin(pi*v)
            if style=='daily':
                x-=29*drop
            if tucked and style!='cobra':y+=54*drop
            z=2+cos(a)*(116+104*drop)
            return ((s*x,y,z),(u*.43,v*.68),weights(y),.82+.08*roll,
                    (v*v*8,0,0),(s*v*v*9,0,0),(s*v*4*roll,0,0))
        scarf.grid(24,14,shoulder,s>0)
        # Turned-back ends fan over the temples, leaving the chest open.
        if style in ('cobra','swords') or (style=='falcon' and s<0):
            def turn(u,v,j):
                a=pi*.5*v
                roll=sin(3*pi*u+v*2)
                reach={'cobra':182,'swords':148,'falcon':195}[style]
                x=sin(a)*(reach+6*roll-23*u-28*v**5)
                y=1633+81*cos(a)-181*v**4-22*u+5*roll
                z=103-190*u-55*v+9*roll
                if style=='falcon':y+=34*sin(2*a)
                return ((s*x,y,z),(u*.45,v*.62),head,.88+.08*roll)
            scarf.grid(20,18,turn,s<0)
        if style in ('daily','cobra') or (style=='knight' and s<0) or (style=='falcon' and s>0):
            continue
        # Draped front tails. The inside edge rolls outward to a contrasting hem.
        def tail(u,v,j):
            t=smooth((v-.22)/.31)
            a=.61+u*2.05
            y=1646-22*sin(a)-v*(542+42*s-136*abs(2*u-1))
            fold=cos(4*pi*u+v*3)+.55*sin(8*pi*u-4*v)
            x=(1-t)*(109+16*v+4*fold)*sin(a)+t*(130+(u-.5)*(120-42*v)+10*sin(4*v))
            z=(1-t)*(8+126*cos(a))+t*(163+11*fold-88*(u-.22)**2+v*16)
            # Hold the inside fold away from the ears and the cheek.
            x+=30*sin(pi*min(1,v*2.4))*(1-u)**2
            if style in ('swords','royal','sheikh','knight','falcon'):
                spread={'swords':110,'royal':199,'sheikh':166,'knight':152,'falcon':132}[style]
                center={'swords':223,'royal':168,'sheikh':143,'knight':153,'falcon':158}[style]
                x+=t*(center-130+(u-.5)*(spread-120+40*v))
                y+=t*(abs(2*u-1)*42-55)*v
                if style=='swords':
                    z-=t*(46+25*u)
                    if s<0:
                        z-=t*177
                if style=='royal':
                    x+=t*20*v
                    z-=t*60*u
                if style=='knight':
                    x-=t*42*v
            k=v*v
            return ((s*x,y,z),(u*.49,v*1.38),weights(y),.87+.105*fold,
                    (k*52,k*10*s,k*15*s),(s*k*38,k*26,k*22),(s*15*v*sin(6*v),k*12*cos(5*u),k*16*sin(3*u+5*v)))
        scarf.grid(24,28,tail,s>0)
        def hem(u,v,j):
            p,uv,w,c,*d=tail(.037*u,v,j)
            return ((p[0]-s*1.6,p[1],p[2]+2),uv,w,c,*d)
        trim.grid(2,28,hem,s>0)
    return scarf,trim,cord

def save(file,parts):
    bpy.ops.object.select_all(action='DESELECT')
    avatar.select_set(True)
    for obj in parts:obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(folder/file),export_format='GLB',use_selection=True,
        export_morph=True,export_morph_normal=False,export_vertex_color='ACTIVE',export_all_vertex_colors=True)

thobe=robe()
tailoring(thobe)
save('thobe.glb',[thobe.finish()])
for style in ['classic','cobra','sheikh','knight','daily','swords','falcon','royal']:
    parts=[part.finish() for part in headdress(style)]
    save('shemagh'+('' if style=='classic' else '-'+style)+'.glb',parts)
    for part in parts:
        part.name=style+' '+part.data.materials[0].name
        part.hide_set(style!='classic')
        part.hide_render=style!='classic'
bpy.ops.wm.save_as_mainfile(filepath=str(folder.parents[3]/'SaudiCollection.blend'))
