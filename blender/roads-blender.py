import bpy, math, struct, zlib
import numpy as np
from pathlib import Path
out=Path(__file__).resolve().parent
N=512
rng=np.random.default_rng(104)
freq=np.fft.fftfreq(N)
fx,fy=np.meshgrid(freq,freq)
f2=fx*fx+fy*fy
def noise(scale):
    a=rng.normal(size=(N,N))
    b=np.fft.ifft2(np.fft.fft2(a)*np.exp(-f2*scale*scale*2*np.pi*np.pi)).real
    return (b-b.mean())/(b.std()+1e-9)
grain=noise(.65);aggregate=noise(1.8);patch=noise(9);wear=noise(35)
height=.45*grain+.48*aggregate+.07*patch
value=np.clip(46+grain*6+aggregate*5+patch*2+wear*1.5,24,78)
albedo=np.stack((value*.94,value*.99,value*1.06),axis=-1)
rough=np.clip(.57+aggregate*.045+patch*.035+wear*.025,.38,.78)*255
dx=(np.roll(height,-1,axis=1)-np.roll(height,1,axis=1))*.18
dy=(np.roll(height,-1,axis=0)-np.roll(height,1,axis=0))*.18
normal=np.stack((-dx,dy,np.ones_like(dx)),axis=-1)
normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
normal=(normal*.5+.5)*255
def png(name,array):
    a=np.clip(array,0,255).astype(np.uint8)
    if a.ndim==2:a=np.repeat(a[:,:,None],3,axis=2)
    def chunk(t,d):return struct.pack(">I",len(d))+t+d+struct.pack(">I",zlib.crc32(t+d)&0xffffffff)
    raw=b"".join(b"\0"+row.tobytes() for row in a)
    (out/name).write_bytes(b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",N,N,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(raw,9))+chunk(b"IEND",b""))
png("asphalt-color.png",albedo);png("asphalt-rough.png",rough);png("asphalt-normal.png",normal)
bpy.ops.object.select_all(action="SELECT");bpy.ops.object.delete(use_global=False)
def mat(name,c,roughness):
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF");p.inputs["Base Color"].default_value=(*c,1);p.inputs["Roughness"].default_value=roughness
    return m
asphalt=mat("Asphalt | polished aggregate",(.045,.052,.06),.57)
nodes=asphalt.node_tree.nodes;links=asphalt.node_tree.links;p=nodes.get("Principled BSDF")
for name,slot in (("asphalt-color.png","Base Color"),("asphalt-rough.png","Roughness"),("asphalt-normal.png","Normal")):
    img=bpy.data.images.load(str(out/name));img.pack()
    if slot!="Base Color":img.colorspace_settings.name="Non-Color"
    tex=nodes.new("ShaderNodeTexImage");tex.image=img
    if slot=="Normal":
        n=nodes.new("ShaderNodeNormalMap");n.inputs["Strength"].default_value=.65
        links.new(tex.outputs["Color"],n.inputs["Color"]);links.new(n.outputs["Normal"],p.inputs[slot])
    else:links.new(tex.outputs["Color"],p.inputs[slot])
white=mat("Reflective road paint",(.84,.82,.72),.34)
yellow=mat("Amber road paint",(.85,.58,.10),.32)
def mesh(name,verts,faces,material,uv=None):
    m=bpy.data.meshes.new(name);m.from_pydata(verts,[],faces);m.update()
    o=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(o);m.materials.append(material)
    if uv:
        layer=m.uv_layers.new()
        for poly in m.polygons:
            for li in poly.loop_indices:layer.data[li].uv=uv[m.loops[li].vertex_index]
    return o
def point(s,offset,lift=0):
    x=8*math.sin(s/23);y=s-40
    dx=8/23*math.cos(s/23);length=math.hypot(dx,1)
    return (x+offset/length,y-offset*dx/length,.08*(1-abs(offset)/7)+lift)
v=[];uv=[];f=[]
for i in range(81):
    for off in (-7,0,7):
        v.append(point(i,off));uv.append(((off+7)/4,i/4))
    if i:
        k=i*3
        f.extend(((k-3,k-2,k+1,k),(k-2,k-1,k+2,k+1)))
road=mesh("Road surface",v,f,asphalt,uv)
def stripe(offset,width,start,end,material):
    v=[];f=[]
    steps=max(1,math.ceil(end-start))
    for i in range(steps+1):
        s=start+(end-start)*i/steps
        v.extend((point(s,offset-width/2,.012),point(s,offset+width/2,.012)))
        if i:f.append((2*i-2,2*i-1,2*i+1,2*i))
    mesh("Road marking",v,f,material)
for off in (-6.4,6.4):stripe(off,.16,0,80,white)
for off in (-.17,.17):stripe(off,.13,0,80,yellow)
for off in (-3.25,3.25):
    for s in range(0,77,7):stripe(off,.13,s,s+3,white)
for a in bpy.context.screen.areas:
    if a.type=="VIEW_3D":
        a.spaces.active.shading.color_type="MATERIAL"
        a.spaces.active.region_3d.view_location=(0,0,0)
        a.spaces.active.region_3d.view_distance=37
        a.spaces.active.region_3d.view_rotation=__import__("mathutils").Vector((1,-1,1.2)).to_track_quat("Z","Y")
bpy.ops.object.select_all(action="DESELECT");road.select_set(True);bpy.context.view_layer.objects.active=road
bpy.ops.wm.save_as_mainfile(filepath=str(out/"RoadMaterials.blend"))
