"""blender -b -t 2 -P blender/island/gorge.py from repository root.
Metric assets. Positive Y on screen, +Z faces the plunge pool after glTF export.
"""
import bpy, math, random
from pathlib import Path
from math import sin,cos,pi
R=random.Random(510)
rand=R.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
verts=[]; faces=[]; colors=[]
def shade(c,v):return (*[max(0,min(1,a*v)) for a in c],1.)
def point(x,y,z):
    verts.append((x,-z,y))
    return len(verts)-1
def face(indices,c):
    faces.append(indices);colors.append(c)
def finish(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    attr=mesh.color_attributes.new(name='Col',type='BYTE_COLOR',domain='CORNER')
    for poly,c in zip(mesh.polygons,colors):
        for j in poly.loop_indices:attr.data[j].color=c
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    verts.clear();faces.clear();colors.clear()
stone=(.112,.126,.119); moss=(.106,.202,.050)
def pillar(x,z,base,h,r,depth,n=9):
    # Jointed weathered rock with a consistent broken profile up its length
    rim=[(2*pi*i/n+rand(-.11,.11),rand(.83,1.14)) for i in range(n)]
    sides=[rand(.73,1.14) for _ in rim]
    dx=rand(-.22,.22)*r
    v=rand(.75,1.32)
    for j,(t,w) in enumerate([(0,1.2),(.26,1.05),(.29,1.12),(.57,.96),(.6,1.03),(.9,.93),(.95,.87),(1,.67)]):
        ring=[point(x+dx*t+cos(a)*r*w*s,base+h*t+rand(-.035,.035)*h,z+depth*sin(a)*s*w) for a,s in rim]
        if j:
            for i in range(n):
                c=moss if j==7 or (j==5 and R.random()<.22) else stone
                face((prev[i-1],ring[i-1],ring[i],prev[i]),shade(c,v*sides[i]*(.55+.45*t)*(.64 if j in (2,4) else 1)))
        prev=ring
    face(ring[::-1],shade(moss,v))
def fronds(x,y,z,size,num):
    for i in range(num):
        a=i*2.4;dx,dz=cos(a),sin(a)
        l=size*rand(.6,1.24);color=R.choice([(.032,.188,.07),(.118,.33,.063),(.24,.39,.065)])
        def pt(t,w=0,droop=0):
            return point(x+l*(dx*t-dz*w),y+l*(sin(2.74*t)*.54+.17*t-droop),z+l*(dz*t+dx*w))
        for k in range(6):
            t=k/6
            b=pt(t);tip=pt(t+.165)
            for s in (-1,1):
                w=s*(.024+.105*sin((t+.08)*pi))
                e=pt(t+.12,w,.04);f=pt(t+.22,w*.8,.05)
                face([b,e,f,tip] if s<0 else [tip,f,e,b],shade(color,(.73+.34*t)*(1+.16*s)))
def vine(x,y,z,h):
    for i in range(14):
        t=i/14;u=x+.28*sin(t*7);v=y-h*t
        a=point(u-.075,v,z);b=point(u+.075,v,z)
        if i:face([oldA,oldB,b,a],shade(moss,.55))
        oldA,oldB=a,b
        side=(-1)**i*rand(.28,.77)
        face([a,point(u+side,v-.18,z+.21),point(u+side*.8,v-.91,z+.36),b],shade(moss,rand(.76,1.55)))
for s in [-1,1]:
    for i in range(21):
        x=s*(15+i%7*5+rand(-1,1))
        z=-6+(i//7)*7.4+rand(-1,1)
        h=rand(45,83)-(i//7)*9
        r=rand(3.1,5.6)
        pillar(x,z,-5,h,r,r)
        fronds(x,h-5,z,rand(1.6,4),10)
        if i>=7:
            for j in range(4):vine(x+rand(-2,2),h-7,z+r*.92,rand(5,22))
    for i in range(14):
        pillar(s*rand(11,31),rand(8,13),-4,rand(5,16),rand(2,4),rand(2,5))
for i in range(7):pillar(i*4-12,-4,-6,rand(49,55),4,3)
finish('Gorge')
fronds(0,0,0,1,11);finish('BirdNestFern')
pillar(0,0,-.25,1.16,1,.75,8);finish('MossBoulder')
out=Path.cwd()/'assets/island/gorge.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_yup=True)
