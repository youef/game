"""blender -b -t 4 -P blender/survival/modern.py"""
import bpy, bmesh
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
def material(name,color,rough,metal=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    return m
face=material('Finish',(.78,.73,.65),.22)
trim=material('Champagne',(.65,.39,.14),.24,.82)
dark=material('Graphite',(.032,.043,.049),.38,.56)
glass=material('Smoked',(.08,.29,.35),.1,.46)
def box(x,y,z,w,h,d,m):
    # Coordinates in game space. Preserve local origin, notably the door hinge.
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y))
    o=bpy.context.object
    o.scale=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(m)
    bevel=o.modifiers.new('Edge','BEVEL')
    bevel.width=min(.014,min(w,h,d)*.18)
    bevel.segments=1
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    parts.append(o)
def panel(x,y,w,h):
    box(x,y,0,w,h,.17,face)
    for s in [-1,1]:
        box(x,y-h*.5+.08,s*.094,w,.13,.03,dark)
        box(x,y+h*.5-.10,s*.093,w,.026,.026,trim)
        if rib:
            for i in range(6):
                box(x-w*.38+i*w*.06,y,s*.099,.042,h-.28,.032,trim if i==5 else dark)
        else:
            box(x,y,s*.09,.018,h-.28,.022,trim)
            box(x,y+.18*h,s*.09,w,.017,.022,trim)
def build(k):
    if k in ('floor','roof','paving'):
        top=.12 if k=='paving' else 0
        depth={'floor':.32,'roof':.21,'paving':.12}[k]
        box(0,top-depth/2-.02,0,3.99,depth-.04,3.99,dark)
        n=4 if rib else 2
        for i in range(n):
            for j in range(2):
                box(-2+(i+.5)*4/n,top-.025,2*j-1,4/n-.012,.05,1.99,face)
        for s in [-1,1]:
            box(s*1.78,top-.003,0,.028,.01,4,trim)
            if not rib:box(0,top-.003,s*1.78,3.54,.01,.028,trim)
    elif k=='landing':
        for s in [-1,1]:
            box(s*1.43,-.09,0,1.14,.18,4,face)
            box(s*.89,-.007,0,.04,.02,4,trim)
        box(0,-.09,-1.76,1.72,.18,.48,face)
    elif k=='wall':
        for s in [-1,1]:panel(s,1.5,1.99,3)
    elif k=='window':
        for s in [-1,1]:panel(s*1.65,1.5,.7,3)
        for y in [.34,2.77]:box(0,y,0,2.6,.68 if y<1 else .46,.18,face)
        box(0,1.61,0,2.6,1.86,.035,glass)
        for x in [-1.29,0,1.29]:box(x,1.61,0,.054,1.86,.16,dark)
        for y in [.68,2.54]:box(0,y,0,2.67,.065,.24,trim)
    elif k=='door':
        for s in [-1,1]:
            panel(s*1.35,1.5,1.30,3)
            box(s*.685,1.15,0,.03,2.3,.22,dark)
        box(0,2.64,0,1.4,.72,.19,face)
        box(0,2.3,0,1.42,.06,.23,trim)
    elif k=='leaf':
        box(.67,1.13,0,1.33,2.26,.082,face)
        for s in [-1,1]:
            if rib:
                for i in range(9):box(.1+i*.09,1.13,s*.047,.047,2.23,.02,dark)
            else:
                box(.29,1.13,s*.044,.26,2.13,.015,glass)
                for y in [.41,1.84]:box(.67,y,s*.05,1.32,.018,.018,trim)
            box(1.14,1.17,s*.055,.12,1.23,.03,dark)
            box(1.14,1.17,s*.09,.047,1.08,.06,trim)
    elif k=='fence':
        box(0,1.05,0,4,2.1,.15,face)
        for i in range(12 if rib else 4):
            box(-1.84+i*(.33 if rib else 1.22),1.3,0,.055,2.6,.2,dark)
        box(0,2.55,0,4,.095,.22,trim)
for rib in [False,True]:
    for k in ['door','wall','window','floor','roof','landing','leaf','fence','paving']:
        parts=[]
        build(k)
        bpy.ops.object.select_all(action='DESELECT')
        for o in parts:o.select_set(True)
        bpy.context.view_layer.objects.active=parts[0]
        bpy.ops.object.join()
        o=bpy.context.object
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        o.name=('rib_' if rib else 'stone_')+k
        # Continuous metre-scale box projection over the bevelled panels.
        mesh=o.data
        for f in mesh.polygons:
            axis=max(range(3),key=lambda a:abs(f.normal[a]))
            for i in f.loop_indices:
                pos=mesh.vertices[mesh.loops[i].vertex_index].co
                mesh.uv_layers.active.data[i].uv=[v*.5 for a,v in enumerate(pos) if a!=axis]
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[2]/'assets/survival/modern.glb'))
