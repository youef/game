"""Closed field glove. Origin is the handle centre. Axes in game metres:
+Y towards the thumb, +Z towards the knuckles, wrist at (-28,-6,-69) mm.
Built by arsenal.py. Mirror X for the support hand.
"""
import bpy
from math import sin, cos, pi, copysign
from mathutils import Vector

def glove(folder):
    verts, faces, colors = [], [], []
    hide, suede, rubber, piping, brass = '49352b', '855330', '1c2228', 'c58949', 'e2ad58'

    def face(indices, color):
        faces.append(indices)
        colors.append(tuple(((int(color[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,))

    def sweep(path, color, guide=(0,1,0), n=12, profile=.86):
        # Parallel cross-sections follow each phalanx including the curled tips.
        base = len(verts)
        pts = [Vector(p[:3]) for p in path]
        for i, (x,y,z,r,w) in enumerate(path):
            tangent = (pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
            u = tangent.cross(Vector(guide)).normalized()
            v = tangent.cross(u)
            for j in range(n):
                def shape(a): return copysign(abs(a)**profile,a)
                a = j*2*pi/n
                p = pts[i]+u*shape(cos(a))*r+v*shape(sin(a))*w
                verts.append((p.x*.001,-p.z*.001,p.y*.001))
                if i:
                    a = base+i*n+j
                    b = base+i*n+(j+1)%n
                    face([a-n,b-n,b,a],color)
        face(list(range(base+n-1,base-1,-1)),color)
        face(list(range(len(verts)-n,len(verts))),color)

    # Flared cuff, band and leather palm. Cuff overlaps the forearm at full flexion.
    sweep([(-28,-6,-99,31,33),(-28,-6,-95,36,37),(-28,-6,-65,37,38),
           (-26,-4,-51,33,39),(-22,-2,-43,29,42),(-24,0,-24,20,45),
           (-30,0,-5,13,47),(-30,0,12,12,44),(-27,0,19,7,40)],hide)
    for z,r,l,c in [(-83,38,12,rubber),(-92,39,1,piping),(-73,39,1,piping)]:
        sweep([(-28,-6,z-l,r-2,r),(-28,-6,z-l*.82,r,r+1),(-28,-6,z+l*.82,r,r+1),
               (-28,-6,z+l,r-2,r)],c,n=16)
    sweep([(-65,-6,-93,2,12),(-66,-6,-91,3,15),(-66,-6,-75,3,15),(-65,-6,-73,2,12)],suede)
    sweep([(-69,-6,-89,1,5),(-69,-6,-86,2,6),(-69,-6,-80,2,6),(-69,-6,-77,1,5)],brass)
    sweep([(-54,0,-53,3,25),(-49,0,-42,5,34),(-42,0,-10,5,37),(-41,0,1,4,30)],suede)
    # Same topology for the trigger-hand shape key. Keep the support fingers closed.
    start = len(verts)
    sweep([(-30,33,-10,10,11),(-30,33,9,13,11.6),(-30,34,22,12,11.3),
           (-29,35,33,11,11),(-26,36,44,10.8,10.7),(-21,37,52,10.4,10.6),
           (-14,38,56,10,10.2),(-6,39,57,9,9.8),(0,39,55,8.2,9),
           (4,39,52,5,6),(5,39,51,2,3)],hide)
    sweep([(-42,33,-8,3,7),(-42,33,4,5,9),(-42,34,17,6,9.8),(-41,35,26,4,8),
           (-40,35,32,2,6)],rubber)
    sweep([(-38,35,38,2,7),(-36,36,45,3,9),(-32,37,53,3,9),(-28,37,57,2,6)],suede)
    trigger=verts[start:]
    del verts[start:]
    while max(faces[-1])>=start:
        faces.pop()
        colors.pop()
    for j in range(4):
        y = (1.5-j)*22
        d = (1,2,0,-4)[j]
        sweep([(-30,y,-10,10,11),(-30,y,9,13,11.6),(-25,y,23+d,12,11.3),
               (-13,y,31+d,11,11),(4,y,33+d,10.8,10.7),(19,y,28+d,10.4,10.6),
               (27,y,17+d,10,10.2),(29,y,5+d,9,9.8),(27,y,-5+d,8.2,9),
               (25,y,-9+d,5,6),(24,y,-10+d,2,3)],hide)
        sweep([(-42,y,-8,3,7),(-42,y,4,5,9),(-39,y,17,6,9.8),(-33,y,25+d,4,8),
               (-28,y,29+d,2,6)],rubber)
        sweep([(-14,y,39+d,2,7),(-6,y,43+d,3,9),(6,y,43+d,3,9),(12,y,41+d,2,6)],suede)
        sweep([(-55,y*.78,-46,1,1),(-48,y*.91,-16,1,1)],piping,n=5)
    sweep([(-10,12,-55,13,17),(1,22,-43,15,18),(17,30,-33,14,15),
           (31,32,-22,13,14),(40,31,-9,12,13),(43,26,6,11,12),
           (42,20,16,10,11),(39,17,21,7,8),(37,16,23,3,4)],suede)
    sweep([(48,30,-9,4,8),(52,26,2,4,9),(51,21,13,3,8)],rubber)
    mesh=bpy.data.meshes.new('Leather')
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    attr=mesh.color_attributes.new(name='Leather',type='BYTE_COLOR',domain='CORNER')
    for f,c in zip(mesh.polygons,colors):
        f.use_smooth=True
        for i in f.loop_indices:attr.data[i].color=c
    m=bpy.data.materials.new('Saddle leather')
    m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Roughness'].default_value=.72
    attr=m.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Leather'
    m.node_tree.links.new(attr.outputs[0],b.inputs['Base Color'])
    mesh.materials.append(m)
    obj=bpy.data.objects.new('Field glove',mesh)
    bpy.context.collection.objects.link(obj)
    obj.shape_key_add(name='Basis')
    reach=obj.shape_key_add(name='Trigger')
    for i,p in enumerate(trigger):
        reach.data[start+i].co=p
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.export_scene.gltf(filepath=str(folder/'glove.glb'),use_selection=True)
    obj.location.x=-.4
