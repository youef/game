"""From repo root run blender -b -t 3 -P tools/marine-blender.py"""
import bpy,json,subprocess
from pathlib import Path
from mathutils import Matrix,Quaternion,Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
data=json.loads(subprocess.check_output(['node','tools/marine-export.cjs']))
axis=Matrix(((1,0,0),(0,0,-1),(0,1,0)))
def make(row,parent=None):
    me=None
    if 'vertices' in row:
        v=row['vertices']; f=row['faces'];uv=row['uv']
        me=bpy.data.meshes.new(row['name'])
        me.from_pydata([(x,-z,y) for x,y,z in zip(v[::3],v[1::3],v[2::3])],[],list(zip(f[::3],f[1::3],f[2::3])))
        layer=me.uv_layers.new()
        for loop in me.loops:
            i=loop.vertex_index*2
            layer.data[loop.index].uv=(uv[i],1-uv[i+1])
        for face in me.polygons:face.use_smooth=True
        name=row['material']
        mat=bpy.data.materials.get(name) or bpy.data.materials.new(name)
        mat.diffuse_color=(*row['color'],.34 if name=='Glass' else 1)
        mat.metallic=row['metal'];mat.roughness=row['rough']
        me.materials.append(mat)
    ob=bpy.data.objects.new(row['name'] or 'Sahl',me)
    bpy.context.collection.objects.link(ob)
    ob.parent=parent
    ob.location=axis@Vector(row['p'])
    x,y,z,w=row['q'];ob.rotation_mode='QUATERNION';ob.rotation_quaternion=Quaternion((w,x,-z,y))
    if me and row['name'] in ('Steel','Aluminium'):
        ob.modifiers.new('Face weighted finish','WEIGHTED_NORMAL').keep_sharp=True
    for child in row['children']:make(child,ob)
make(data)
out=Path.cwd()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'tools/Sahl.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'assets/marine/Sahl.glb'),export_apply=True,export_format='GLB')
