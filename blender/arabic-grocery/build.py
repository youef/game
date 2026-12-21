import bpy, math, random, os, json
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
scene = bpy.context.scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
source = os.path.join(ROOT, '..', '..', 'model free', 'supermarket.glb')
bpy.ops.import_scene.gltf(filepath=source)
# The source includes three merged copies over the individually editable meshes.
# Remove those copies to eliminate coincident surfaces and roof flicker.
for name in ('Material3', 'Material3.026', 'Material2.076'):
    obj = bpy.data.objects.get(name)
    if obj:
        bpy.data.objects.remove(obj, do_unlink=True)
bpy.context.preferences.filepaths.save_version = 0
for obj in list(scene.objects):
    if obj.type == 'CAMERA':
        bpy.data.objects.remove(obj, do_unlink=True)
def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c
added = collection('Arabic grocery | signs and produce')
studio = collection('Preview studio | excluded from GLB')
def move(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj
def material(name, color, rough=.55):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    return m
green = material('Grocery • deep green enamel', (.018,.105,.075))
gold = material('Grocery • brass trim', (.57,.34,.10), .3)
wood = material('Produce crates • cedar', (.30,.125,.045))
darkwood = material('Produce crates • dark cedar', (.16,.06,.025))
fruitm = [material('Oranges',(.95,.29,.018)), material('Lemons',(.92,.71,.025)),
          material('Dates',(.22,.065,.017),.3)]
leaf = material('Fresh leaves',(.055,.27,.055))
def box(name, loc, size, mat, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = move(bpy.context.object, added)
    o.name = name
    o.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    if bevel:
        mod = o.modifiers.new('Soft edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        o.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return o
signm = {}
def signmat(key):
    if key not in signm:
        m = material('Arabic sign | '+key, (.02,.1,.07))
        nodes = m.node_tree.nodes
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(os.path.join(ROOT,key+'.png'), check_existing=True)
        tex.image.pack()
        p = nodes.get('Principled BSDF')
        m.node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
        p.inputs['Roughness'].default_value = .45
        signm[key] = m
    return signm[key]
def sign(key,x,y,z,w,h):
    box(key+' | frame',(x,y+.035,z),(w+.06,.07,h+.06),gold,.015)
    mesh = bpy.data.meshes.new(key+' face')
    mesh.from_pydata([(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[],[(0,1,2,3)])
    mesh.update()
    uv = mesh.uv_layers.new(name='UVMap')
    for loop,co in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):
        loop.uv = co
    o = bpy.data.objects.new('Arabic lettering | '+key,mesh)
    added.objects.link(o)
    o.location = (x,y-.004,z)
    mesh.materials.append(signmat(key))

# Fascia is on the negative Y side of the original building.
box('Fascia enamel backing',(-.10,-3.65,2.055),(7.45,.09,.59),green,.025)
sign('store',-.10,-3.715,2.06,4.12,.51)
for x in (-3.05,2.85):
    box('Brass fascia accent',(x,-3.707,2.06),(1.05,.018,.035),gold,.01)
    box('Brass fascia accent',(x,-3.707,1.96),(.72,.018,.018),gold,.006)
sign('welcome',-.18,-3.18,1.39,.74,.17)
sign('checkout',2.24,-2.43,1.60,1.15,.23)
sign('dates',-1.65,3.69,1.83,1.62,.32)
sign('dairy',.25,3.69,1.83,1.62,.32)
sign('pantry',2.15,3.69,1.83,1.62,.32)
box('Back wall Arabic fascia',(-.10,3.75,2.19),(7.65,.035,.76),green,.012)
sign('store',-.10,3.66,2.34,3.05,.38)
for x in (-2.95,2.75):
    box('Back wall brass trim',(x,3.718,2.34),(1.10,.02,.025),gold,.006)
sign('produce',-1.90,-1.54,1.39,1.55,.30)
sign('pantry',.85,-1.54,1.39,1.55,.30)

# A freestanding shelf with Arabic-labelled pantry packages.
products = json.load(open(os.path.join(ROOT,'products.json'),encoding='utf-8'))
box('Pantry shelf back',(-2.68,-2.34,.72),(1.40,.045,1.44),green,.012)
for x in (-3.38,-1.98):
    box('Pantry shelf upright',(x,-2.55,.72),(.045,.46,1.44),green,.01)
for z in (.10,.49,.88,1.27):
    box('Pantry shelf board',(-2.68,-2.55,z),(1.42,.46,.045),wood,.01)
sign('pantry',-2.68,-2.81,1.40,1.23,.18)
pack_colors=[(.48,.27,.06),(.18,.075,.035),(.23,.10,.04),(.025,.20,.28),(.36,.08,.04),(.18,.12,.24)]
for row,z in enumerate((.1225,.5125,.9025)):
    for col,item in enumerate(products):
        x=-3.20+col*.205
        mat=bpy.data.materials.get('Package | '+item['id'])
        if not mat:
            mat=material('Package | '+item['id'],pack_colors[col])
        box('Pantry package | '+item['id'],(x,-2.58,z+.135),(.175,.19,.27),mat,.012)
        key='pack-'+item['id']
        face=bpy.data.meshes.new(key+' label')
        w,h=.147,.232
        face.from_pydata([(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[],[(0,1,2,3)])
        face.update()
        uv=face.uv_layers.new(name='UVMap')
        for loop,co in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]): loop.uv=co
        label=bpy.data.objects.new('Arabic package label | '+item['id'],face)
        added.objects.link(label)
        label.location=(x,-2.677,z+.135)
        face.materials.append(signmat(key))

# Three stocked wooden produce bins at the front window.
rng = random.Random(19)
for k,x in enumerate((1.55,2.44,3.33)):
    y = -4.08
    box('Crate stand', (x,y,.26),(.70,.43,.47),darkwood,.025)
    box('Crate base', (x,y,.48),(.83,.57,.07),wood,.015)
    for yy in (y-.26,y+.26):
        for zz in (.55,.65):
            box('Crate slat',(x,yy,zz),(.83,.035,.075),wood,.01)
    for xx in (x-.40,x+.40):
        box('Crate end',(xx,y,.60),(.035,.54,.20),wood,.01)
    for row in range(3):
        for col in range(5):
            px=x-.30+col*.15+rng.uniform(-.012,.012)
            py=y-.17+row*.17+rng.uniform(-.01,.01)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1,location=(px,py,.66+rng.uniform(0,.025)))
            o=move(bpy.context.object,added)
            o.name='Produce | '+('orange','lemon','date')[k]
            o.scale = ((.07,.067,.065) if k==0 else (.075,.055,.055) if k==1 else (.038,.068,.043))
            o.rotation_euler[2]=rng.uniform(-.5,.5)
            o.data.materials.append(fruitm[k])
            for p in o.data.polygons: p.use_smooth=True

# Preview setup is separate from the exported asset.
def studio_obj(o):
    return move(o,studio)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.045))
ground=studio_obj(bpy.context.object)
ground.name='Preview ground'
ground.data.materials.append(material('Preview sand',(.29,.25,.19)))
def aim(o,point):
    o.rotation_euler=(Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()
for loc,power,size in [((1,-8,10),1800,8),((-7,-1,6),1100,7),((3,6,9),1600,6)]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=studio_obj(bpy.context.object)
    o.data.energy=power
    o.data.shape='DISK'
    o.data.size=size
    aim(o,(0,0,1))
for loc in [(-1.8,-1.7,2.05),(1.7,0,2.05),(-.5,2.5,2.05)]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=studio_obj(bpy.context.object)
    o.data.energy=65
    o.data.size=1.5
    aim(o,(loc[0],loc[1],0))
bpy.ops.object.camera_add(location=(11,-17,10))
cam=studio_obj(bpy.context.object)
cam.name='Exterior preview'
aim(cam,(0,-.2,1.1))
cam.data.type='ORTHO'
cam.data.ortho_scale=13.2
scene.camera=cam
bpy.ops.object.camera_add(location=(.05,-3.02,1.58))
interior=studio_obj(bpy.context.object)
interior.name='Interior preview'
aim(interior,(-1.5,.3,.95))
interior.data.lens=25
bpy.ops.object.camera_add(location=(-2.68,-3.12,.97)
)
packages=studio_obj(bpy.context.object)
packages.name='Pantry package preview'
aim(packages,(-2.68,-2.58,.75))
packages.data.lens=16
scene.render.engine='CYCLES'
scene.cycles.samples=16
scene.cycles.use_denoising=True
scene.world.color=(.28,.28,.28)
scene.render.resolution_x=1280
scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.render.filepath=os.path.join(ROOT,'Exterior.png')
bpy.ops.object.select_all(action='DESELECT')
for o in scene.objects:
    if o.type=='MESH' and o.name not in studio.objects:
        o.select_set(True)
bpy.context.view_layer.objects.active=bpy.data.objects.get('Arabic lettering | store')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'ArabicGrocery.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'ArabicGrocery.glb'),export_format='GLB',
                          use_selection=True,export_cameras=False,export_lights=False)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.render.render(write_still=True)
scene.camera=interior
scene.render.filepath=os.path.join(ROOT,'Interior.png')
bpy.ops.render.render(write_still=True)
scene.camera=packages
scene.render.filepath=os.path.join(ROOT,'PantryPreview.png')
bpy.ops.render.render(write_still=True)
