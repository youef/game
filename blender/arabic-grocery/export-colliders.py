import bpy, json, os
from mathutils import Vector
root=os.path.dirname(os.path.abspath(__file__))
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
step=.24
x0,y0=-3.75,-3.10
nx,ny=31,28
rows=[]
for j in range(ny):
    row=[]
    for i in range(nx):
        x,y=x0+(i+.5)*step,y0+(j+.5)*step
        hit,p,*_=bpy.context.scene.ray_cast(deps,Vector((x,y,1.50)),Vector((0,0,-1)),distance=1.40)
        row.append(bool(hit and p.z>.17))
    rows.append(row)
rects=[]
active={}
for j,row in enumerate(rows+[ [False]*nx ]):
    runs=[]
    i=0
    while i<nx:
        if not row[i]:
            i+=1
            continue
        start=i
        while i<nx and row[i]: i+=1
        runs.append((start,i))
    for key in list(active):
        if key not in runs:
            start,end=key
            first=active.pop(key)
            rects.append([round(x0+(start+end)*step/2,4),
                          round(-(y0+(first+j)*step/2),4),
                          round((end-start)*step,4),round((j-first)*step,4)])
    for key in runs:
        if key not in active: active[key]=j
out=os.path.join(root,'..','..','assets','models','arabic-grocery-colliders.json')
with open(out,'w',encoding='utf-8') as f: json.dump(rects,f,separators=(',',':'))
print('COLLIDERS',len(rects))
