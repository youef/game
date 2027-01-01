# QAFAR truck v2 — realistic body, 4 opening doors, full interior, GLB animations.
# Axes: +X front, +Y left (driver side, LHD), +Z up. Units: meters.
import bpy, math, os, random, sys
from mathutils import Vector, Matrix

OUT = os.path.expanduser('~/workspace/your_files/qafar-3d')
os.makedirs(OUT, exist_ok=True)
random.seed(11)
D = math.radians

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
for coll in (bpy.data.meshes, bpy.data.cameras, bpy.data.lights, bpy.data.curves):
    for item in list(coll):
        if item.users == 0:
            coll.remove(item)

# ---------------- materials ----------------
def mat(name, color, metallic=0.0, rough=0.5, emission=None, estr=0.0,
        alpha=1.0, coat=0.0, sheen=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metallic
    b.inputs['Roughness'].default_value = rough
    b.inputs['Alpha'].default_value = alpha
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.08
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
        b.inputs['Sheen Roughness'].default_value = 0.5
    if emission:
        b.inputs['Emission Color'].default_value = (*emission, 1)
        b.inputs['Emission Strength'].default_value = estr
    if alpha < 1.0:
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
        m.diffuse_color = (*color, alpha)
    return m

PAINT   = mat('QAFAR Orange Paint', (0.78,0.21,0.004), 0.85, 0.27, coat=1.0)
PAINT_D = mat('Orange Dark', (0.6,0.15,0.003), 0.85, 0.32, coat=0.9)
PLASTIC = mat('Black Plastic', (0.018,0.018,0.022), 0.0, 0.86)
PLASTIC2= mat('Charcoal Trim', (0.045,0.048,0.055), 0.1, 0.55)
TIRE    = mat('Tire Rubber', (0.006,0.006,0.008), 0.0, 0.96)
GLASS   = mat('Window Glass', (0.22,0.38,0.45), 0.0, 0.03, alpha=0.2)
LENS    = mat('Headlight Lens', (0.75,0.88,0.95), 0.0, 0.08, alpha=0.45)
CHROME  = mat('Chrome', (0.9,0.92,0.95), 1.0, 0.05)
ALU     = mat('Brushed Aluminum', (0.62,0.64,0.67), 1.0, 0.22)
STEEL   = mat('Brake Steel', (0.42,0.43,0.45), 1.0, 0.32)
TEAL    = mat('Teal Neon', (0,0.5,0.5), 0.1, 0.3, (0,0.95,0.88), 1.7)
RED     = mat('Fuel Red', (0.72,0.03,0.02), 0.1, 0.42, coat=0.5)
CALIPER = mat('Caliper Red', (0.8,0.05,0.02), 0.3, 0.35)
TAN     = mat('Canvas Tan', (0.45,0.32,0.16), 0.0, 0.88)
WHITE   = mat('Plate White', (0.9,0.9,0.88), 0.0, 0.45)
HEAD    = mat('LED Headlight', (0.9,0.97,1.0), 0.0, 0.15, (0.8,0.93,1.0), 7)
AMBER   = mat('Amber Light', (1.0,0.72,0.2), 0.0, 0.2, (1.0,0.6,0.08), 4)
TAIL    = mat('Taillight', (0.55,0.01,0.01), 0.1, 0.22, (1,0.02,0.02), 3.2)
LEATHER = mat('Seat Leather', (0.035,0.03,0.03), 0.0, 0.58, sheen=0.6)
LEATHER2= mat('Seat Insert', (0.09,0.05,0.03), 0.0, 0.62, sheen=0.5)
STITCH  = mat('Orange Stitching', (0.9,0.35,0.02), 0.0, 0.6)
DASH    = mat('Dashboard', (0.03,0.032,0.038), 0.0, 0.78)
CARPET  = mat('Carpet', (0.02,0.02,0.024), 0.0, 0.98)
SCREEN  = mat('Center Screen', (0.01,0.08,0.1), 0.0, 0.25, (0.0,0.55,0.6), 0.9)
GAUGE   = mat('Gauge Face', (0.008,0.01,0.014), 0.2, 0.35, (0.0,0.25,0.3), 0.7)
MIRROR  = mat('Mirror Glass', (0.75,0.82,0.88), 1.0, 0.03)
MUD     = mat('Mud', (0.11,0.065,0.03), 0.0, 1.0)
BEDLINER= mat('Bed Liner', (0.025,0.026,0.03), 0.0, 0.9)


def add_bump(m, scale=18.0, strength=0.35):
    """Procedural micro-texture bump (visible in Blender renders)."""
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexCoord')
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 6.0
    noise.inputs['Roughness'].default_value = 0.8
    bumpn = nt.nodes.new('ShaderNodeBump')
    bumpn.inputs['Strength'].default_value = strength
    bumpn.inputs['Distance'].default_value = 0.02
    nt.links.new(tex.outputs['Object'], noise.inputs['Vector'])
    nt.links.new(noise.outputs['Fac'], bumpn.inputs['Height'])
    nt.links.new(bumpn.outputs['Normal'], bsdf.inputs['Normal'])
    return m
for _m,_sc,_st in [(PLASTIC,26,0.4),(PLASTIC2,22,0.35),(TIRE,40,0.7),
                   (LEATHER,60,0.3),(DASH,30,0.35),(CARPET,50,0.5),
                   (BEDLINER,34,0.5),(TAN,24,0.45)]:
    add_bump(_m,_sc,_st)
# glass IOR / specular
_gb = GLASS.node_tree.nodes['Principled BSDF']
_gb.inputs['IOR'].default_value = 1.45
_lb = LENS.node_tree.nodes['Principled BSDF']
_lb.inputs['IOR'].default_value = 1.5

root = bpy.data.objects.new('QAFAR_Truck', None)
bpy.context.collection.objects.link(root)

def parent_keep(obj, parent):
    bpy.context.view_layer.update()
    obj.parent = parent
    obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj

def finish(obj, material=None, bevel=0.0, parent=root, smooth=False):
    if material and hasattr(obj.data, 'materials'):
        obj.data.materials.append(material)
    if smooth and obj.type == 'MESH':
        for p in obj.data.polygons: p.use_smooth = True
    if bevel > 0 and obj.type == 'MESH':
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel; mod.segments = 3
        mod.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if parent is not None:
        parent_keep(obj, parent)
    return obj

def box(name, loc, dims, material, rot=(0,0,0), bevel=0.015, parent=root):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name; o.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, material, bevel, parent)

def cyl(name, loc, radius, depth, material, rot=(0,0,0), verts=32, bevel=0.0, parent=root):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth,
                                        location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name
    return finish(o, material, bevel, parent, smooth=True)

def torus(name, loc, major, minor, material, rot=(0,0,0), parent=root, seg=48):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
        major_segments=seg, minor_segments=14, location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name
    return finish(o, material, 0.0, parent, smooth=True)

def sphere(name, loc, radius, material, scale=(1,1,1), parent=root):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=loc,
                                         segments=24, ring_count=16)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, material, 0.0, parent, smooth=True)

def empty(name, loc, parent=root, rot=(0,0,0)):
    o = bpy.data.objects.new(name, None)
    o.empty_display_type = 'PLAIN_AXES'; o.empty_display_size = 0.12
    o.location = loc; o.rotation_euler = rot
    bpy.context.collection.objects.link(o)
    if parent is not None:
        parent_keep(o, parent)
    return o

def prism(name, pts_xz, half_w, material, bevel=0.03, parent=root):
    """Extrude an XZ side profile across Y."""
    n = len(pts_xz)
    verts = [(x,-half_w,z) for x,z in pts_xz] + [(x,half_w,z) for x,z in pts_xz]
    faces = [tuple(range(n-1,-1,-1)), tuple(range(n,2*n))]
    for i in range(n):
        j = (i+1) % n
        faces.append((i,j,j+n,i+n))
    mesh = bpy.data.meshes.new(name+'Mesh')
    mesh.from_pydata(verts, [], faces); mesh.update()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    return finish(o, material, bevel, parent)


def set_orientation(obj, xcol, ycol, zcol):
    """Set rotation from desired world directions of local X/Y/Z axes."""
    m = Matrix((xcol, ycol, zcol)).transposed()
    obj.rotation_euler = m.to_euler()
    bpy.context.view_layer.update()

def panel_arch(name, x0, x1, z0, z1, cx, cz, R, y, thick, material):
    """Side body panel with a real semicircular wheel-arch opening cut
    into its lower edge. The arch edge is part of the panel itself."""
    a0 = math.asin(max(-1,min(1,(z0-cz)/R)))       # arc meets panel bottom
    dx = math.cos(a0)*R
    outline = [(x0,z0),(cx-dx,z0)]
    steps = 28
    for i in range(1,steps):
        a = math.pi-a0 - (math.pi-2*a0)*i/steps
        outline.append((cx+math.cos(a)*R, cz+math.sin(a)*R))
    outline += [(cx+dx,z0),(x1,z0),(x1,z1),(x0,z1)]
    n=len(outline); y0,y1=y-thick/2,y+thick/2
    verts=[(x,y0,z) for x,z in outline]+[(x,y1,z) for x,z in outline]
    faces=[tuple(range(n-1,-1,-1)), tuple(range(n,2*n))]
    for i in range(n):
        j=(i+1)%n
        faces.append((i,j,j+n,i+n))
    mesh=bpy.data.meshes.new(name+'Mesh')
    mesh.from_pydata(verts,[],faces); mesh.update()
    o=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(o)
    return finish(o, material, 0.012, root)

# ================= chassis / underbody =================
box('Chassis', (0,0,0.34), (4.9,1.45,0.22), PLASTIC, bevel=0.04)
box('FuelTank', (-0.6,-0.45,0.3), (1.1,0.55,0.3), PLASTIC2, bevel=0.06)
cyl('ExhaustPipe', (-1.4,-0.55,0.3), 0.045, 2.6, ALU, rot=(0,D(90),0), verts=16)
cyl('ExhaustTip', (-2.72,-0.55,0.32), 0.06, 0.22, CHROME, rot=(0,D(90),0), verts=20)
cyl('ExhaustTipHole', (-2.83,-0.55,0.32), 0.045, 0.02, PLASTIC, rot=(0,D(90),0), verts=20)
for wx in (1.72,-1.78):
    cyl('Axle', (wx,0,0.365), 0.055, 1.7, PLASTIC2, rot=(D(90),0,0), verts=14)
    sphere('Differential', (wx,0,0.365), 0.13, PLASTIC2)
    for s in (-1,1):
        cyl('ShockAbsorber', (wx-0.12,s*0.62,0.55), 0.04, 0.5, CALIPER,
            rot=(s*D(18),D(14),0), verts=12)
box('UnderglowStrip', (0,0,0.2), (4.3,1.55,0.025), TEAL, bevel=0.01)

# ================= front clip =================
prism('Hood', [(2.6,0.94),(2.58,1.07),(1.9,1.16),(1.24,1.2),(1.2,0.94)], 0.86, PAINT, 0.045)
for s in (-1,1):
    box('HoodCrease', (1.92,s*0.42,1.165), (1.25,0.05,0.02), PAINT_D,
        rot=(0,D(4),0), bevel=0.008)
    # fender side panel + arch
    panel_arch('FrontFender', 1.175, 2.625, 0.6, 1.16, 1.72, 0.42, 0.475,
               s*0.925, 0.08, PAINT)
    box('FrontValance', (2.42,s*0.925,0.55), (0.42,0.08,0.3), PAINT, bevel=0.04)
    cyl('FrontWheelWell', (1.72,s*0.72,0.42), 0.47, 0.04, PLASTIC,
        rot=(D(90),0,0), verts=48)
    box('MudFlapFront', (1.08,s*0.95,0.3), (0.05,0.3,0.42), PLASTIC, bevel=0.02)
box('HoodScoop', (1.98,0,1.19), (0.62,0.5,0.07), PLASTIC, rot=(0,D(3),0), bevel=0.03)
box('HoodScoopIntake', (2.24,0,1.185), (0.16,0.4,0.045), PLASTIC2, rot=(0,D(3),0), bevel=0.015)
for s in (-1,1):  # wipers parked at windshield base
    box('Wiper', (1.27,s*0.38,1.23), (0.03,0.62,0.02), PLASTIC,
        rot=(0,D(-40),s*D(8)), bevel=0.008)

# grille + headlights
box('GrilleFrame', (2.62,0,0.88), (0.09,1.34,0.4), PLASTIC, bevel=0.04)
for i in range(11):
    y = -0.55 + i*0.11
    box('GrilleSlat', (2.665,y,0.88), (0.035,0.045,0.32), PLASTIC2, bevel=0.01)
box('GrilleBarTop', (2.67,0,1.05), (0.04,1.26,0.05), CHROME, bevel=0.015)
cyl('GrilleLogo', (2.69,0,0.88), 0.07, 0.04, TEAL, rot=(0,D(90),0), verts=28)
for s in (-1,1):
    box('HeadlightHousing', (2.58,s*0.72,0.99), (0.14,0.44,0.2), PLASTIC,
        rot=(0,0,s*D(5)), bevel=0.045)
    for dy in (-0.11,0.1):
        cyl('HeadlightReflector', (2.645,s*0.72+dy,0.99), 0.068, 0.05, CHROME,
            rot=(0,D(90),0), verts=24)
        cyl('HeadlightLED', (2.665,s*0.72+dy,0.99), 0.052, 0.03, HEAD,
            rot=(0,D(90),0), verts=20)
    box('DRLStrip', (2.66,s*0.72,1.085), (0.04,0.4,0.035), HEAD, bevel=0.012)
    box('Indicator', (2.64,s*0.9,0.9), (0.08,0.1,0.14), AMBER, bevel=0.03)
    box('HeadlightLens', (2.655,s*0.72,0.99), (0.03,0.43,0.19), LENS,
        rot=(0,0,s*D(5)), bevel=0.04)
box('FrontBumper', (2.6,0,0.45), (0.3,1.96,0.36), PLASTIC, bevel=0.07)
box('FrontBumperTrim', (2.74,0,0.56), (0.05,1.5,0.07), PLASTIC2, bevel=0.02)
for s in (-1,1):
    cyl('FogLight', (2.74,s*0.66,0.46), 0.075, 0.05, HEAD, rot=(0,D(90),0), verts=22)
    cyl('TowHook', (2.72,s*0.35,0.3), 0.035, 0.16, CALIPER, rot=(0,D(90),0), verts=12)
box('LightBar', (2.76,0,0.66), (0.06,0.8,0.1), AMBER, bevel=0.025)
box('SkidPlate', (2.5,0,0.22), (0.6,1.05,0.05), ALU, rot=(0,D(-16),0), bevel=0.02)
box('FrontPlate', (2.76,0,0.36), (0.03,0.52,0.15), WHITE, bevel=0.01)

# ================= cab shell =================
box('CabFloor', (0.16,0,0.5), (2.25,1.78,0.1), PLASTIC2, bevel=0.03)
box('CarpetFloor', (0.16,0,0.56), (2.15,1.68,0.03), CARPET, bevel=0.01)
box('Firewall', (1.24,0,0.92), (0.08,1.78,0.85), PLASTIC2, bevel=0.03)
box('CabRearWall', (-0.94,0,0.9), (0.09,1.8,0.82), PAINT, bevel=0.035)
box('CabRearWallInner', (-0.885,0,0.92), (0.03,1.66,0.78), DASH, bevel=0.01)
box('Roof', (-0.13,0,1.83), (1.72,1.8,0.09), PAINT, bevel=0.05)
box('Headliner', (-0.13,0,1.775), (1.6,1.66,0.03), mat('Headliner',(0.16,0.15,0.14),0,0.9), bevel=0.01)
box('RoofFrontHeader', (0.66,0,1.79), (0.14,1.76,0.1), PAINT, bevel=0.04)
for s in (-1,1):
    box('RoofRail', (-0.13,s*0.885,1.79), (1.72,0.09,0.1), PAINT, bevel=0.035)
    box('APillar', (0.95,s*0.87,1.49), (0.1,0.09,0.9), PAINT, rot=(0,D(-42),0), bevel=0.03)
    box('BPillar', (0.145,s*0.9,1.52), (0.09,0.07,0.58), PLASTIC, bevel=0.02)
    box('CPillar', (-0.86,s*0.88,1.52), (0.13,0.09,0.58), PAINT, bevel=0.03)
    box('Sill', (0.16,s*0.92,0.44), (2.2,0.1,0.16), PLASTIC, bevel=0.04)
    box('SideStep', (0.16,s*1.04,0.36), (1.95,0.24,0.06), PLASTIC, bevel=0.025)
    for i in range(7):
        box('StepGrip', (-0.65+i*0.27,s*1.04,0.395), (0.16,0.18,0.012), PLASTIC2, bevel=0.005)
box('Windshield', (0.95,0,1.5), (0.035,1.66,0.86), GLASS, rot=(0,D(-42),0), bevel=0.015)
box('RearWindow', (-0.93,0,1.54), (0.035,1.48,0.46), GLASS, bevel=0.015)
box('RearWindowFrame', (-0.945,0,1.79), (0.05,1.56,0.06), PLASTIC, bevel=0.02)
# shark-fin antenna + snorkel
prism('SharkFin', [(-0.72,1.87),(-0.5,1.87),(-0.62,2.0)], 0.035, PAINT_D, 0.015)
cyl('Snorkel', (1.16,-0.99,1.42), 0.065, 0.9, PLASTIC, verts=18)
box('SnorkelHead', (1.27,-0.99,1.9), (0.32,0.15,0.15), PLASTIC, bevel=0.035)
box('SnorkelIntake', (1.42,-0.99,1.9), (0.03,0.11,0.1), PLASTIC2, bevel=0.01)
cyl('Antenna', (-2.45,-0.8,1.72), 0.011, 1.0, PLASTIC, verts=8)

# ================= doors (hinged, animated) =================
def build_door(name, side, hinge_x, length, front=True):
    """side=+1 left/driver, -1 right. Door extends toward -X from hinge."""
    door = empty(name, (hinge_x, side*0.93, 0.0))
    cx = hinge_x - length/2            # skin centre x
    y = side*0.93
    box(name+'_Skin', (cx,y,0.88), (length,0.07,0.78), PAINT, bevel=0.035, parent=door)
    box(name+'_LowerTrim', (cx,side*0.97,0.56), (length-0.06,0.03,0.14), PLASTIC,
        bevel=0.02, parent=door)
    box(name+'_Stripe', (cx,side*0.972,0.74), (length-0.04,0.025,0.07), TEAL,
        bevel=0.01, parent=door)
    box(name+'_BeltTrim', (cx,side*0.955,1.28), (length,0.05,0.05), PLASTIC,
        bevel=0.015, parent=door)
    # window frame + glass
    box(name+'_FrameTop', (cx,y,1.745), (length-0.04,0.06,0.07), PAINT,
        bevel=0.02, parent=door)
    box(name+'_FrameFront', (hinge_x-0.05,y,1.51), (0.07,0.06,0.46), PAINT,
        bevel=0.02, parent=door)
    box(name+'_FrameRear', (hinge_x-length+0.05,y,1.51), (0.07,0.06,0.46), PAINT,
        bevel=0.02, parent=door)
    box(name+'_Glass', (cx,y,1.515), (length-0.14,0.03,0.42), GLASS,
        bevel=0.012, parent=door)
    # handle + keyhole near rear edge
    box(name+'_Handle', (hinge_x-length+0.17,side*0.975,1.15), (0.24,0.035,0.05),
        PLASTIC, bevel=0.018, parent=door)
    cyl(name+'_Keyhole', (hinge_x-length+0.05,side*0.975,1.15), 0.018, 0.03,
        CHROME, rot=(D(90),0,0), verts=12, parent=door)
    # hinges
    for hz in (0.68,1.12):
        box(name+'_Hinge', (hinge_x+0.01,side*0.915,hz), (0.06,0.045,0.1), PLASTIC2,
            bevel=0.015, parent=door)
    # interior door card
    iy = side*0.885
    box(name+'_Card', (cx,iy,0.92), (length-0.1,0.035,0.68), DASH,
        bevel=0.03, parent=door)
    box(name+'_CardInsert', (cx,side*0.862,1.08), (length-0.24,0.02,0.26), LEATHER2,
        bevel=0.02, parent=door)
    box(name+'_Armrest', (cx+0.02,side*0.845,0.94), (length-0.3,0.09,0.07), LEATHER,
        bevel=0.03, parent=door)
    box(name+'_InnerHandle', (hinge_x-length+0.2,side*0.855,1.18), (0.2,0.03,0.045),
        CHROME, bevel=0.015, parent=door)
    cyl(name+'_Speaker', (hinge_x-length+0.24,side*0.862,0.66), 0.11, 0.03,
        PLASTIC2, rot=(D(90),0,0), verts=24, parent=door)
    torus(name+'_SpeakerRing', (hinge_x-length+0.24,side*0.845,0.66), 0.11, 0.012,
          TEAL, rot=(D(90),0,0), parent=door)
    for i in range(2 if front else 1):
        box(name+'_WindowSwitch', (cx+0.18-i*0.11,side*0.83,0.985), (0.08,0.05,0.02),
            PLASTIC2, bevel=0.008, parent=door)
    if front:
        # mirror mounted on door (moves with it)
        box(name+'_MirrorArm', (hinge_x-0.04,side*1.0,1.42), (0.07,0.16,0.05),
            PLASTIC, bevel=0.02, parent=door)
        box(name+'_Mirror', (hinge_x-0.06,side*1.1,1.46), (0.1,0.08,0.26),
            PLASTIC, bevel=0.035, parent=door)
        box(name+'_MirrorGlass', (hinge_x-0.115,side*1.1,1.46), (0.02,0.065,0.22),
            MIRROR, bevel=0.01, parent=door)
        box(name+'_MirrorIndicator', (hinge_x-0.005,side*1.1,1.38), (0.02,0.07,0.035),
            AMBER, bevel=0.008, parent=door)
        # QAFAR lettering on the door skin
        bpy.ops.object.text_add(location=(cx, side*0.975, 0.95))
        t = bpy.context.active_object; t.name = name+'_Text'
        if side > 0:  # reading toward rear, up, normal outward +Y
            set_orientation(t, (-1,0,0), (0,0,1), (0,1,0))
        else:         # reading toward front, up, normal outward -Y
            set_orientation(t, (1,0,0), (0,0,1), (0,-1,0))
        t.data.body = 'QAFAR'; t.data.size = 0.19
        t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'
        t.data.extrude = 0.006
        bpy.context.view_layer.objects.active = t
        bpy.ops.object.convert(target='MESH')
        finish(t, WHITE, 0.0, door)
    return door

doors = {
    'Door_FL': build_door('Door_FL', +1, 1.16, 0.94, front=True),
    'Door_FR': build_door('Door_FR', -1, 1.16, 0.94, front=True),
    'Door_RL': build_door('Door_RL', +1, 0.12, 0.92, front=False),
    'Door_RR': build_door('Door_RR', -1, 0.12, 0.92, front=False),
}
OPEN_ANGLE = {'Door_FL':-D(68), 'Door_FR':D(68), 'Door_RL':-D(62), 'Door_RR':D(62)}

# ================= interior =================
def build_seat(name, y, rear=False):
    seat = empty(name, (0.0, y, 0.0))
    if not rear:
        for dy in (-0.2,0.2):
            box(name+'_Rail', (0.16,y+dy,0.6), (0.55,0.05,0.05), STEEL, bevel=0.01, parent=seat)
        box(name+'_Base', (0.16,y,0.66), (0.52,0.56,0.1), PLASTIC, bevel=0.03, parent=seat)
        box(name+'_Cushion', (0.18,y,0.76), (0.56,0.6,0.17), LEATHER, bevel=0.06, parent=seat)
        box(name+'_CushionInsert', (0.2,y,0.845), (0.44,0.4,0.03), LEATHER2, bevel=0.015, parent=seat)
        for dy in (-0.27,0.27):
            box(name+'_Bolster', (0.18,y+dy,0.8), (0.5,0.11,0.2), LEATHER, bevel=0.05, parent=seat)
        box(name+'_Back', (-0.14,y,1.12), (0.17,0.6,0.78), LEATHER,
            rot=(0,D(-11),0), bevel=0.07, parent=seat)
        box(name+'_BackInsert', (-0.045,y,1.14), (0.04,0.4,0.58), LEATHER2,
            rot=(0,D(-11),0), bevel=0.02, parent=seat)
        for dy in (-0.27,0.27):
            box(name+'_BackBolster', (-0.13,y+dy,1.12), (0.16,0.11,0.7), LEATHER,
                rot=(0,D(-11),0), bevel=0.05, parent=seat)
        for dy in (-0.16,0.16):
            box(name+'_Stitch', (-0.02,y+dy,1.14), (0.015,0.015,0.55), STITCH,
                rot=(0,D(-11),0), bevel=0.004, parent=seat)
        for dy in (-0.11,0.11):
            cyl(name+'_HeadrestPost', (-0.26,y+dy,1.56), 0.016, 0.14, CHROME, verts=10, parent=seat)
        box(name+'_Headrest', (-0.28,y,1.68), (0.14,0.34,0.2), LEATHER,
            rot=(0,D(-8),0), bevel=0.06, parent=seat)
        box(name+'_Seatbelt', (-0.2,y+(0.3 if y>0 else -0.3),1.2), (0.03,0.06,0.85),
            PLASTIC2, rot=(0,D(-10),0), bevel=0.01, parent=seat)
        box(name+'_Buckle', (-0.02,y-(0.32 if y>0 else -0.32),0.82), (0.07,0.05,0.12),
            CALIPER, bevel=0.015, parent=seat)
    else:
        box(name+'_Cushion', (-0.52,0,0.74), (0.52,1.52,0.18), LEATHER, bevel=0.06, parent=seat)
        box(name+'_Back', (-0.84,0,1.1), (0.16,1.52,0.72), LEATHER,
            rot=(0,D(-9),0), bevel=0.07, parent=seat)
        for yy in (-0.48,0.0,0.48):
            box(name+'_Insert', (-0.75,yy,1.12), (0.04,0.4,0.54), LEATHER2,
                rot=(0,D(-9),0), bevel=0.02, parent=seat)
            box(name+'_Headrest', (-0.92,yy,1.56), (0.12,0.32,0.18), LEATHER, bevel=0.05, parent=seat)
        box(name+'_Armrest', (-0.62,0,0.92), (0.42,0.24,0.09), LEATHER, bevel=0.035, parent=seat)
    return seat

build_seat('Seat_Driver', 0.45)
build_seat('Seat_Passenger', -0.45)
build_seat('Seat_Rear', 0.0, rear=True)

# dashboard
box('Dashboard', (1.06,0,1.08), (0.34,1.72,0.34), DASH, bevel=0.07)
box('DashboardTop', (1.0,0,1.27), (0.42,1.74,0.07), DASH, rot=(0,D(6),0), bevel=0.03)
box('DashTrimStrip', (0.9,0,1.13), (0.03,1.66,0.05), TEAL, bevel=0.012)
box('Glovebox', (0.92,-0.5,0.92), (0.05,0.62,0.3), PLASTIC2, bevel=0.025)
box('GloveboxHandle', (0.89,-0.5,1.02), (0.03,0.22,0.035), CHROME, bevel=0.01)
for vy in (-0.72,-0.28,0.28,0.72):
    box('AirVent', (0.9,vy,1.2), (0.04,0.2,0.09), PLASTIC, bevel=0.02)
    for i in range(3):
        box('VentSlat', (0.875,vy,1.175+i*0.028), (0.015,0.17,0.012), PLASTIC2, bevel=0.004)
# instrument cluster (driver, +Y)
box('ClusterHood', (0.94,0.45,1.3), (0.26,0.52,0.07), DASH, rot=(0,D(10),0), bevel=0.03)
box('ClusterPanel', (0.9,0.45,1.16), (0.06,0.5,0.26), PLASTIC, rot=(0,D(-14),0), bevel=0.025)
for dy in (-0.13,0.13):
    cyl('Gauge', (0.865,0.45+dy,1.17), 0.085, 0.03, GAUGE,
        rot=(0,D(90-14),0), verts=28)
    torus('GaugeRing', (0.855,0.45+dy,1.17), 0.085, 0.01, TEAL,
          rot=(0,D(90-14),0))
    box('GaugeNeedle', (0.845,0.45+dy+0.03,1.2), (0.012,0.012,0.07), CALIPER,
        rot=(D(35),D(-14),0), bevel=0.003)
box('ClusterDisplay', (0.86,0.45,1.17), (0.025,0.1,0.12), SCREEN, rot=(0,D(-14),0), bevel=0.01)
# centre screen + controls
box('ScreenBezel', (0.92,0,1.24), (0.05,0.46,0.3), PLASTIC, rot=(0,D(-12),0), bevel=0.02)
box('CenterScreen', (0.895,0,1.24), (0.03,0.42,0.26), SCREEN, rot=(0,D(-12),0), bevel=0.01)
for i in range(3):
    box('ScreenUIBar', (0.878,-0.12+i*0.12,1.2), (0.012,0.09,0.1), TEAL,
        rot=(0,D(-12),0), bevel=0.004)
box('ScreenUIMap', (0.878,0,1.33), (0.012,0.36,0.07), mat('MapGlow',(0.1,0.3,0.15),0,0.4,(0.1,0.7,0.3),1.2),
    rot=(0,D(-12),0), bevel=0.004)
for i in range(3):
    cyl('ClimateKnob', (0.9,-0.18+i*0.18,0.98), 0.045, 0.05, PLASTIC2,
        rot=(0,D(90),0), verts=20)
    torus('KnobRing', (0.875,-0.18+i*0.18,0.98), 0.045, 0.008, CHROME, rot=(0,D(90),0))
box('HazardButton', (0.9,0,1.06), (0.04,0.09,0.05), CALIPER, bevel=0.012)
cyl('StartButton', (0.9,0.3,1.02), 0.035, 0.04, TEAL, rot=(0,D(90),0), verts=18)

# steering wheel — origin at hub, spin around local Z
bpy.ops.mesh.primitive_torus_add(major_radius=0.205, minor_radius=0.028,
    major_segments=48, minor_segments=14, location=(0.74,0.45,1.1),
    rotation=(0,D(68),0))
wheel = bpy.context.active_object; wheel.name = 'SteeringWheel'
wheel.rotation_mode = 'YXZ'
finish(wheel, LEATHER, 0.0, root, smooth=True)
bpy.context.view_layer.update()
def wheel_child(obj):
    obj.parent = wheel
    obj.matrix_parent_inverse = Matrix.Identity(4)
    return obj
for ang in (90, 210, 330):
    bpy.ops.mesh.primitive_cube_add(location=(math.cos(D(ang))*0.1,
                                              math.sin(D(ang))*0.1, 0),
                                    rotation=(0,0,D(ang)))
    sp = bpy.context.active_object; sp.name = 'SteeringSpoke'
    sp.dimensions = (0.2,0.045,0.035)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    sp.data.materials.append(PLASTIC2); wheel_child(sp)
bpy.ops.mesh.primitive_cylinder_add(radius=0.075, depth=0.07, location=(0,0,0.01),
                                    vertices=24)
hub = bpy.context.active_object; hub.name = 'SteeringHub'
hub.data.materials.append(DASH); wheel_child(hub)
bpy.ops.mesh.primitive_cylinder_add(radius=0.035, depth=0.02, location=(0,0,0.055),
                                    vertices=20)
logo_c = bpy.context.active_object; logo_c.name = 'SteeringLogo'
logo_c.data.materials.append(TEAL); wheel_child(logo_c)
cyl('SteeringColumn', (0.9,0.45,1.06), 0.04, 0.34, PLASTIC,
    rot=(0,D(68),0), verts=16)
for s in (-1,1):
    box('Stalk', (0.86,0.45+s*0.16,1.12), (0.16,0.03,0.03), PLASTIC,
        rot=(0,0,s*D(12)), bevel=0.01)

# centre console + gear + pedals
box('CenterConsole', (0.42,0,0.72), (0.95,0.34,0.3), DASH, bevel=0.06)
box('ConsoleLid', (-0.02,0,0.9), (0.42,0.32,0.07), LEATHER, bevel=0.03)
box('GearGate', (0.62,0,0.885), (0.3,0.2,0.03), PLASTIC, bevel=0.012)
cyl('GearLever', (0.6,0,0.97), 0.02, 0.18, CHROME, rot=(0,D(-12),0), verts=12)
sphere('GearKnob', (0.575,0,1.07), 0.045, LEATHER, scale=(1.15,0.9,0.9))
box('GearKnobStripe', (0.575,0,1.11), (0.07,0.02,0.015), TEAL, bevel=0.005)
for cx_ in (0.3,0.08):
    cyl('Cupholder', (cx_,0,0.88), 0.055, 0.04, PLASTIC, verts=20)
box('Handbrake', (0.22,0.14,0.9), (0.34,0.05,0.05), PLASTIC, rot=(0,D(-14),0), bevel=0.018)
for i,(py,pw) in enumerate([(0.58,0.09),(0.42,0.09),(0.26,0.13)]):
    box('Pedal', (1.08,py,0.68), (0.04,pw,0.16), PLASTIC2, rot=(0,D(28),0), bevel=0.015)
    box('PedalPad', (1.055,py,0.68), (0.02,pw-0.02,0.13), PLASTIC, rot=(0,D(28),0), bevel=0.01)
box('DeadPedal', (1.06,0.74,0.66), (0.04,0.1,0.2), PLASTIC2, rot=(0,D(28),0), bevel=0.015)
box('RearViewMirror', (0.8,0,1.66), (0.04,0.34,0.11), PLASTIC, bevel=0.025)
box('RearViewGlass', (0.775,0,1.66), (0.015,0.31,0.09), MIRROR, bevel=0.008)
cyl('MirrorStem', (0.84,0,1.74), 0.015, 0.12, PLASTIC, rot=(0,D(30),0), verts=10)
for s in (-1,1):
    box('SunVisor', (0.72,s*0.45,1.72), (0.26,0.52,0.025), DASH, rot=(0,D(18),0), bevel=0.012)
    box('GrabHandle', (0.2,s*0.8,1.72), (0.24,0.04,0.04), PLASTIC2, bevel=0.015)
box('DomeLight', (-0.1,0,1.755), (0.3,0.18,0.025),
    mat('DomeLight',(0.9,0.9,0.85),0,0.4,(1,0.95,0.85),2.5), bevel=0.01)
box('FloorMats', (0.55,0.45,0.58), (0.6,0.55,0.015), PLASTIC, bevel=0.008)
box('FloorMats', (0.55,-0.45,0.58), (0.6,0.55,0.015), PLASTIC, bevel=0.008)

# ================= bed (hollow) =================
box('BedFloor', (-1.78,0,0.8), (1.66,1.68,0.08), BEDLINER, bevel=0.02)
for i in range(7):
    box('BedRib', (-2.45+i*0.22,0,0.85), (0.07,1.6,0.025), PLASTIC2, bevel=0.008)
for s in (-1,1):
    panel_arch('BedSide', -2.64, -0.92, 0.51, 1.29, -1.78, 0.42, 0.475,
               s*0.925, 0.08, PAINT)
    box('BedInnerWall', (-1.78,s*0.855,1.1), (1.62,0.03,0.36), BEDLINER, bevel=0.01)
    box('BedRailCap', (-1.78,s*0.925,1.31), (1.74,0.11,0.05), PLASTIC, bevel=0.02)
    cyl('RearWheelWell', (-1.78,s*0.72,0.42), 0.47, 0.04, PLASTIC, rot=(D(90),0,0), verts=48)
    box('WheelTub', (-1.78,s*0.66,0.98), (1.12,0.36,0.36), BEDLINER, bevel=0.09)
    box('MudFlapRear', (-2.42,s*0.95,0.3), (0.05,0.3,0.42), PLASTIC, bevel=0.02)
    box('BedStripe', (-1.78,s*0.972,0.74), (1.6,0.025,0.07), TEAL, bevel=0.01)
box('BedFrontWall', (-0.97,0,1.04), (0.07,1.7,0.54), BEDLINER, bevel=0.02)
# tailgate
box('Tailgate', (-2.65,0,0.96), (0.08,1.82,0.68), PAINT, bevel=0.04)
box('TailgateInner', (-2.6,0,0.98), (0.03,1.66,0.56), BEDLINER, bevel=0.01)
box('TailgateHandle', (-2.7,0,1.2), (0.04,0.34,0.06), PLASTIC, bevel=0.02)
box('TailgateStripe', (-2.7,0,1.05), (0.03,1.45,0.07), TEAL, bevel=0.01)
bpy.ops.object.text_add(location=(-2.705,0,0.86))
t = bpy.context.active_object; t.name = 'TailgateText'
set_orientation(t, (0,-1,0), (0,0,1), (-1,0,0))
t.data.body = 'QAFAR'; t.data.size = 0.17
t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'; t.data.extrude = 0.006
bpy.context.view_layer.objects.active = t
bpy.ops.object.convert(target='MESH')
finish(t, WHITE)
for s in (-1,1):
    box('TaillightHousing', (-2.66,s*0.8,0.98), (0.09,0.2,0.4), PLASTIC, bevel=0.035)
    box('Taillight', (-2.7,s*0.8,1.02), (0.05,0.15,0.3), TAIL, bevel=0.025)
    box('ReverseLight', (-2.7,s*0.8,0.82), (0.05,0.15,0.08), HEAD, bevel=0.02)
box('RearBumper', (-2.68,0,0.44), (0.26,1.96,0.34), PLASTIC, bevel=0.07)
box('RearStepPad', (-2.72,0,0.63), (0.2,0.9,0.04), PLASTIC2, bevel=0.015)
box('RearPlate', (-2.82,0,0.46), (0.03,0.52,0.15), WHITE, bevel=0.01)
cyl('TowBall', (-2.86,0,0.34), 0.045, 0.12, CHROME, rot=(0,D(90),0), verts=16)

# roll bar + roof rack + cargo (identity gear)
for s in (-1,1):
    cyl('RollBarLeg', (-1.14,s*0.76,1.52), 0.045, 0.55, PLASTIC, verts=16)
    cyl('RollBarBrace', (-1.45,s*0.76,1.42), 0.04, 0.75, PLASTIC,
        rot=(0,D(48),0), verts=14)
cyl('RollBarTop', (-1.14,0,1.8), 0.045, 1.56, PLASTIC, rot=(D(90),0,0), verts=16)
for i in range(4):
    box('RollBarLight', (-1.08,-0.45+i*0.3,1.86), (0.09,0.16,0.09), HEAD, bevel=0.025)
for sx in (0.42,-0.68):
    for s in (-1,1):
        box('RackPost', (sx,s*0.7,1.93), (0.07,0.07,0.16), PLASTIC, bevel=0.02)
for s in (-1,1):
    box('RackRail', (-0.13,s*0.74,2.02), (1.4,0.06,0.06), PLASTIC, bevel=0.02)
for sx in (0.48,0.1,-0.28,-0.66):
    box('RackBar', (sx,0,2.01), (0.06,1.5,0.05), PLASTIC, bevel=0.015)

def jerry(x,y,z,parent=root):
    g = empty('JerryCan', (x,y,z), parent=parent)
    box('JerryBody', (x,y,z), (0.34,0.16,0.46), RED, bevel=0.045, parent=g)
    box('JerryHandle', (x,y,z+0.27), (0.24,0.1,0.07), RED, bevel=0.025, parent=g)
    box('JerryCross', (x,y+0.085,z), (0.24,0.02,0.3), PLASTIC, bevel=0.01, parent=g)
    cyl('JerryCap', (x+0.11,y,z+0.25), 0.035, 0.06, PLASTIC, verts=12, parent=g)
    return g
jerry(0.34,-0.46,2.26)
jerry(-2.32,0.52,1.1); jerry(-2.32,-0.52,1.1)
for (x,y,z) in [(0.36,0.42,2.16),(-1.55,-0.42,1.0),(-1.55,0.08,1.0)]:
    cyl('Roll', (x,y,z), 0.125, 0.92, TAN, rot=(0,D(90),0), verts=20)
    for dx in (-0.27,0.27):
        torus('RollStrap', (x+dx,y,z), 0.13, 0.018, PLASTIC, rot=(0,D(90),0))

# ================= wheels =================
def tire_mesh(name, x, y, z, r, width, parent):
    """Lathe-profile tire: flat sidewalls, rounded shoulders, flat crown."""
    hw = width/2
    profile = [  # (radius factor, y offset factor of hw)
        (0.60,-0.78),(0.80,-0.94),(0.92,-1.0),(0.975,-0.9),
        (0.998,-0.66),(1.0,-0.32),(1.0,0.32),(0.998,0.66),
        (0.975,0.9),(0.92,1.0),(0.80,0.94),(0.60,0.78),
    ]
    seg = 72
    verts = []
    for i in range(seg):
        a = i*math.tau/seg
        for rf, yf in profile:
            verts.append((x+math.cos(a)*r*rf, y+yf*hw, z+math.sin(a)*r*rf))
    np_ = len(profile)
    faces = []
    for i in range(seg):
        j = (i+1) % seg
        for k in range(np_-1):
            faces.append((i*np_+k, j*np_+k, j*np_+k+1, i*np_+k+1))
    mesh = bpy.data.meshes.new(name+'Mesh')
    mesh.from_pydata(verts, [], faces); mesh.update()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    for p in mesh.polygons:
        p.use_smooth = True
    o.data.materials.append(TIRE)
    parent_keep(o, parent)
    return o

def build_wheel(name, x, y, z=0.365, r=0.36, width=0.245, flat=False):
    w = empty(name, (x,y,z))
    side = 1 if y >= 0 else -1
    if flat:
        cyl(name+'_Tire', (x,y,z), r, width, TIRE, verts=48, bevel=0.05, parent=w)
        cyl(name+'_Rim', (x,y,z+width/2-0.02), r*0.6, 0.06, PLASTIC2, verts=36, parent=w)
        cyl(name+'_Hub', (x,y,z+width/2+0.015), r*0.2, 0.05, ALU, verts=20, parent=w)
        for i in range(6):
            a = i*math.tau/6
            box(name+'_Spoke', (x+math.cos(a)*r*0.37, y+math.sin(a)*r*0.37, z+width/2),
                (r*0.46,0.085,0.045), ALU, rot=(0,0,a), bevel=0.018, parent=w)
        return w
    tire_mesh(name+'_Tire', x, y, z, r, width, w)
    # all-terrain tread: 3 rows of regular blocks with grooves
    for i in range(36):
        a = i*math.tau/36
        for row, yoff in enumerate((-0.37,0.0,0.37)):
            ang = a + (0.035 if row != 1 else -0.02) * (1 if i % 2 else -1)
            box(name+'_Tread',
                (x+math.cos(ang)*(r-0.004), y+yoff*width, z+math.sin(ang)*(r-0.004)),
                (0.02, width*0.26, 0.046), TIRE,
                rot=(D(14 if row==0 else (-14 if row==2 else 0)),-ang,0),
                bevel=0.005, parent=w)
    # circumferential grooves between tread rows
    for gy in (-0.185,0.185):
        torus(name+'_Groove', (x,y+gy*width,z), r-0.006, 0.007, PLASTIC,
              rot=(D(90),0,0), parent=w, seg=72)
    # sidewall detail rings on outer face
    torus(name+'_SidewallRing', (x,y+side*(width/2+0.002),z), r*0.74, 0.006,
          PLASTIC2, rot=(D(90),0,0), parent=w)
    torus(name+'_SidewallRing2', (x,y+side*(width/2+0.002),z), r*0.64, 0.005,
          PLASTIC2, rot=(D(90),0,0), parent=w)
    # brake disc + caliper behind spokes
    cyl(name+'_BrakeDisc', (x,y+side*(width/2-0.055),z), r*0.5, 0.03, STEEL,
        rot=(D(90),0,0), verts=40, parent=w)
    box(name+'_Caliper', (x-r*0.38,y+side*(width/2-0.04),z+r*0.16),
        (0.06,0.05,0.13), CALIPER, bevel=0.02, parent=w)
    # deep-dish rim: chrome lip, recessed dark face, 6 thick metal spokes
    torus(name+'_RimLip', (x,y+side*(width/2-0.005),z), r*0.605, 0.028, CHROME,
          rot=(D(90),0,0), parent=w)
    torus(name+'_RimBarrel', (x,y+side*(width/2-0.07),z), r*0.585, 0.035, PLASTIC2,
          rot=(D(90),0,0), parent=w)
    for i in range(6):
        a = i*math.tau/6 + 0.26
        box(name+'_Spoke', (x+math.cos(a)*r*0.35, y+side*(width/2-0.03),
                            z+math.sin(a)*r*0.35),
            (r*0.52,0.055,0.13), ALU, rot=(0,-a,0), bevel=0.02, parent=w)
    cyl(name+'_Hub', (x,y+side*(width/2-0.015),z), r*0.2, 0.06, ALU,
        rot=(D(90),0,0), verts=24, parent=w)
    for i in range(6):
        a = i*math.tau/6
        cyl(name+'_LugNut', (x+math.cos(a)*r*0.125, y+side*(width/2+0.02),
                             z+math.sin(a)*r*0.125),
            0.018, 0.032, CHROME, rot=(D(90),0,0), verts=6, parent=w)
    cyl(name+'_CenterCap', (x,y+side*(width/2+0.018),z), 0.038, 0.028, PLASTIC2,
        rot=(D(90),0,0), verts=20, parent=w)
    return w

wheels = {
    'Wheel_FL': build_wheel('Wheel_FL', 1.72, 0.87),
    'Wheel_FR': build_wheel('Wheel_FR', 1.72, -0.87),
    'Wheel_RL': build_wheel('Wheel_RL', -1.78, 0.87),
    'Wheel_RR': build_wheel('Wheel_RR', -1.78, -0.87),
}
build_wheel('Spare_Roof', -0.4, 0.26, z=2.14, r=0.345, width=0.23, flat=True)
# upright spare in bed
sp = build_wheel('Spare_Bed', -1.32, 0.5, z=1.22, r=0.34, width=0.23)



# ================= Saudi flag in the bed =================
flag_group = empty('SaudiFlag', (-2.48, 0.74, 0.85))
cyl('FlagPoleBase', (-2.48,0.74,0.92), 0.07, 0.16, PLASTIC2, verts=20, parent=flag_group)
cyl('FlagPoleMount', (-2.48,0.8,1.18), 0.035, 0.22, PLASTIC2,
    rot=(D(90),0,0), verts=14, parent=flag_group)
cyl('FlagPole', (-2.48,0.74,1.72), 0.021, 1.72, CHROME, verts=18, parent=flag_group)
sphere('FlagFinial', (-2.48,0.74,2.62), 0.045,
       mat('Finial Gold',(0.83,0.62,0.15),1.0,0.22), parent=flag_group)
cyl('FlagFinialNeck', (-2.48,0.74,2.56), 0.016, 0.06, CHROME, verts=12, parent=flag_group)
for _rz in (2.46,1.82):
    torus('FlagRing', (-2.48,0.74,_rz), 0.032, 0.008, CHROME, parent=flag_group)

_flag_img = bpy.data.images.load(os.path.join(OUT,'saudi-flag-texture.png'))
def flag_material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    tex = m.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = _flag_img
    tex.interpolation = 'Linear'
    m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.82
    bsdf.inputs['Metallic'].default_value = 0.0
    bsdf.inputs['Sheen Weight'].default_value = 0.55
    bsdf.inputs['Sheen Roughness'].default_value = 0.55
    return m

def flag_cloth(name, y_off, flip_u, phase=0.0):
    """Wavy cloth: hoist at pole (x=-2.48), flying rearward (-X), 1.05 x 0.70 (2:3)."""
    nx, nz = 30, 18
    verts, uvs = [], []
    for iz in range(nz+1):
        v = iz/nz                      # 0 bottom .. 1 top
        for ix in range(nx+1):
            t = ix/nx                  # 0 hoist .. 1 fly
            x = -2.48 - t*1.05
            wave = math.sin(t*7.5 + phase + v*1.6) * 0.085 * t
            wave += math.sin(t*13.0 + phase*1.7) * 0.028 * t
            y = 0.74 + y_off + wave
            z = 1.80 + v*0.68 + math.sin(t*5.5 + phase) * 0.035 * t - t*t*0.05
            verts.append((x,y,z))
            uvs.append(((1-t) if flip_u else t, v))
    faces = []
    for iz in range(nz):
        for ix in range(nx):
            a = iz*(nx+1)+ix; b = a+1; c = a+nx+1; d = c+1
            faces.append((a,b,d,c) if y_off >= 0 else (a,c,d,b))
    mesh = bpy.data.meshes.new(name+'Mesh')
    mesh.from_pydata(verts, [], faces); mesh.update()
    uv = mesh.uv_layers.new(name='UVMap')
    for loop in mesh.loops:
        uv.data[loop.index].uv = uvs[loop.vertex_index]
    for p in mesh.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(flag_material(name+'Mat'))
    parent_keep(o, flag_group)
    return o

flag_front = flag_cloth('FlagCloth_Front', 0.004, flip_u=False)
flag_back  = flag_cloth('FlagCloth_Back', -0.004, flip_u=True)
# wave shape keys (phase-shifted cloth) for in-Blender flutter
for cloth, y_off, flip in ((flag_front,0.004,False),(flag_back,-0.004,True)):
    cloth.shape_key_add(name='Basis')
    kb = cloth.shape_key_add(name='Wave')
    nx, nz = 30, 18
    idx = 0
    for iz in range(nz+1):
        v = iz/nz
        for ix in range(nx+1):
            t = ix/nx
            wave = math.sin(t*7.5 + 2.6 + v*1.6) * 0.085 * t
            wave += math.sin(t*13.0 + 4.4) * 0.028 * t
            kb.data[idx].co = (-2.48 - t*1.05, 0.74 + y_off + wave,
                               1.80 + v*0.68 + math.sin(t*5.5+2.6)*0.035*t - t*t*0.05)
            idx += 1

# ================= rigging: steering pivots, body suspension, seat points =================
steering = {}
for wname, sname in (('Wheel_FL','Steering_FL'), ('Wheel_FR','Steering_FR')):
    w = wheels[wname]
    bpy.context.view_layer.update()
    piv = empty(sname, tuple(w.matrix_world.translation))
    parent_keep(w, piv)
    steering[sname] = piv

# BodyRig carries everything except the four road wheels / steering pivots,
# so suspension roll/pitch/bounce moves the body over wheels that stay planted.
body_rig = empty('BodyRig', (0,0,0.55))
_keep_out = set(wheels.values()) | set(steering.values())
for child in list(root.children):
    if child not in _keep_out and child is not body_rig:
        parent_keep(child, body_rig)

# seat recline pivots (backrest + headrest tilt together)
for seat_name, sy in (('Seat_Driver',0.45), ('Seat_Passenger',-0.45)):
    seat_obj = bpy.data.objects[seat_name]
    piv = empty(seat_name+'_BackPivot', (-0.04, sy, 0.84), parent=body_rig)
    for child in list(seat_obj.children):
        if any(k in child.name for k in ('_Back','_Headrest','_Stitch')):
            parent_keep(child, piv)

# sitting / entry / eye points for the player character
seat_points = {
    'SeatPoint_Driver':    ((0.16, 0.45, 0.86), body_rig),
    'SeatPoint_Passenger': ((0.16,-0.45, 0.86), body_rig),
    'SeatPoint_RearLeft':  ((-0.52, 0.45, 0.85), body_rig),
    'SeatPoint_RearRight': ((-0.52,-0.45, 0.85), body_rig),
    'EyePoint_Driver':     ((0.02, 0.45, 1.5), body_rig),
    'EntryPoint_Driver':   ((0.66, 1.5, 0.0), root),
    'EntryPoint_Passenger':((0.66,-1.5, 0.0), root),
}
for pname, (ploc, pparent) in seat_points.items():
    empty(pname, ploc, parent=pparent)

# ================= animations =================
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 1, 50
def make_action(obj, name, keys):
    """keys: list of (frame, rot_z). Stored on a muted-offset NLA track so the
    default pose stays closed while glTF still exports the action."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    if not obj.animation_data:
        obj.animation_data_create()
    obj.animation_data.action = act
    for frame, rz in keys:
        obj.rotation_euler = (0,0,rz)
        obj.keyframe_insert('rotation_euler', frame=frame)
    for fc in act.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
    obj.animation_data.action = None
    obj.rotation_euler = (0,0,0)
    track = obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 200, act)
    strip.frame_start = 200
    strip.frame_end = 200 + (keys[-1][0] - keys[0][0])
    track.mute = True
    return act

for dname, door in doors.items():
    ang = OPEN_ANGLE[dname]
    make_action(door, dname+'_Open',  [(1,0.0),(25,ang)])
    make_action(door, dname+'_Close', [(1,ang),(25,0.0)])
# steering turn demo action
act = bpy.data.actions.new('SteeringWheel_Turn'); act.use_fake_user = True
wheel.animation_data_create(); wheel.animation_data.action = act
for frame, rz in [(1,0.0),(25,D(140)),(50,0.0)]:
    wheel.rotation_euler = (0,D(68),rz)
    wheel.keyframe_insert('rotation_euler', frame=frame)
wheel.animation_data.action = None
wheel.rotation_euler = (0,D(68),0)
track = wheel.animation_data.nla_tracks.new(); track.name = 'SteeringWheel_Turn'
strip = track.strips.new('SteeringWheel_Turn', 200, act)
strip.frame_start = 200; strip.frame_end = 249; track.mute = True

def make_action_general(obj, name, keys, interp='BEZIER'):
    """keys: list of (frame, location_or_None, rotation_euler_or_None)"""
    act = bpy.data.actions.new(name); act.use_fake_user = True
    if not obj.animation_data:
        obj.animation_data_create()
    obj.animation_data.action = act
    base_loc = tuple(obj.location); base_rot = tuple(obj.rotation_euler)
    for frame, loc, rot in keys:
        if loc is not None:
            obj.location = loc
            obj.keyframe_insert('location', frame=frame)
        if rot is not None:
            obj.rotation_euler = rot
            obj.keyframe_insert('rotation_euler', frame=frame)
    for fc in act.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = interp
    obj.animation_data.action = None
    obj.location = base_loc; obj.rotation_euler = base_rot
    track = obj.animation_data.nla_tracks.new(); track.name = name
    strip = track.strips.new(name, 200, act)
    strip.frame_start = 200
    strip.frame_end = 200 + (keys[-1][0] - keys[0][0])
    track.mute = True
    return act

# wheel spin (loopable, linear): forward roll = +Y rotation
for wname, w in wheels.items():
    make_action_general(w, wname+'_Spin',
        [(1,None,(0,0,0)), (25,None,(0,math.tau,0))], interp='LINEAR')
# steering yaw (front pivots) + matching steering-wheel turn
for sname, piv in steering.items():
    make_action_general(piv, sname+'_Left',
        [(1,None,(0,0,0)), (19,None,(0,0,D(32)))])
    make_action_general(piv, sname+'_Right',
        [(1,None,(0,0,0)), (19,None,(0,0,D(-32)))])
make_action_general(wheel, 'SteeringWheel_Left',
    [(1,None,(0,D(68),0)), (19,None,(0,D(68),D(-150)))])
make_action_general(wheel, 'SteeringWheel_Right',
    [(1,None,(0,D(68),0)), (19,None,(0,D(68),D(150)))])
# body suspension: roll in corners, pitch on accel/brake, bounce over bumps
_bl = tuple(body_rig.location)
make_action_general(body_rig, 'BodyRoll_Left',
    [(1,_bl,(0,0,0)), (19,(_bl[0],_bl[1],_bl[2]-0.02),(D(3.5),0,0))])
make_action_general(body_rig, 'BodyRoll_Right',
    [(1,_bl,(0,0,0)), (19,(_bl[0],_bl[1],_bl[2]-0.02),(D(-3.5),0,0))])
make_action_general(body_rig, 'BodyPitch_Accel',
    [(1,_bl,(0,0,0)), (16,(_bl[0],_bl[1],_bl[2]-0.015),(0,D(-2.2),0))])
make_action_general(body_rig, 'BodyPitch_Brake',
    [(1,_bl,(0,0,0)), (16,(_bl[0],_bl[1],_bl[2]-0.03),(0,D(2.8),0))])
make_action_general(body_rig, 'SuspensionBounce',
    [(1,_bl,(0,0,0)),
     (7,(_bl[0],_bl[1],_bl[2]-0.04),(0,D(1.2),0)),
     (13,(_bl[0],_bl[1],_bl[2]+0.018),(0,D(-0.8),0)),
     (19,(_bl[0],_bl[1],_bl[2]-0.012),(0,D(0.4),0)),
     (25,_bl,(0,0,0))])
make_action_general(flag_group, 'FlagWave',
    [(1,None,(0,0,0)),
     (7,None,(D(1.6),D(2.2),D(-2.6))),
     (13,None,(D(-1.2),D(-1.6),D(2.0))),
     (19,None,(D(1.4),D(1.8),D(-2.2))),
     (25,None,(0,0,0))])
# driver seat recline
_piv = bpy.data.objects['Seat_Driver_BackPivot']
make_action_general(_piv, 'Seat_Driver_Recline',
    [(1,None,(0,0,0)), (19,None,(0,D(-16),0))])

scene.frame_set(1)

# ================= stage / lights / camera =================
bpy.ops.mesh.primitive_plane_add(size=44, location=(0,0,0))
ground = bpy.context.active_object; ground.name = 'Ground'
ground.data.materials.append(mat('Asphalt',(0.02,0.021,0.026),0.25,0.38))
bpy.ops.mesh.primitive_circle_add(vertices=72, radius=3.7, fill_type='NGON',
                                  location=(0,0,0.012))
disc = bpy.context.active_object; disc.name = 'StageDisc'
disc.data.materials.append(mat('Stage',(0.055,0.06,0.078),0.55,0.22))
ring = torus('StageRing', (0,0,0.03), 3.7, 0.032, TEAL, parent=None)
for o in (ground, disc, ring): o.parent = None


world = bpy.data.worlds['World']; world.use_nodes = True
_wnt = world.node_tree
_bg = _wnt.nodes['Background']
_coord = _wnt.nodes.new('ShaderNodeTexCoord')
_sep = _wnt.nodes.new('ShaderNodeSeparateXYZ')
_ramp = _wnt.nodes.new('ShaderNodeValToRGB')
_ramp.color_ramp.elements[0].position = 0.32
_ramp.color_ramp.elements[0].color = (0.012,0.016,0.03,1)
_ramp.color_ramp.elements[1].position = 0.72
_ramp.color_ramp.elements[1].color = (0.35,0.48,0.68,1)
_mid = _ramp.color_ramp.elements.new(0.52)
_mid.color = (0.9,0.55,0.3,1)
_wnt.links.new(_coord.outputs['Generated'], _sep.inputs['Vector'])
_wnt.links.new(_sep.outputs['Z'], _ramp.inputs['Fac'])
_wnt.links.new(_ramp.outputs['Color'], _bg.inputs['Color'])
_bg.inputs['Strength'].default_value = 0.85

def add_light(name, typ, loc, energy, color=(1,1,1), size=6, target=(0,0,0.9)):
    ld = bpy.data.lights.new(name, typ); ld.energy = energy; ld.color = color
    if typ == 'AREA': ld.shape = 'DISK'; ld.size = size
    if typ == 'SUN': ld.angle = D(4)
    o = bpy.data.objects.new(name, ld); o.location = loc
    bpy.context.collection.objects.link(o)
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    return o
add_light('Sun','SUN',(8,6,12),2.6,(1,0.88,0.72))
add_light('Key','AREA',(6,6,8),1300,(1,0.86,0.7),7)
add_light('Fill','AREA',(-7,4,5),550,(0.62,0.8,1),7)
add_light('Rim','AREA',(-4,-7,6),950,(1,0.55,0.2),6)
add_light('UnderGlowLight','POINT',(0,0,0.22),55,(0,0.9,0.85))
add_light('CabinLight','POINT',(0.1,0,1.62),14,(1,0.94,0.82),target=(0.1,0,0.6))


def softbox(name, loc, size, energy, color, target=(0,0,0.9)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name
    o.dimensions = (size[0], size[1], 0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('Z','Y').to_euler()
    m = bpy.data.materials.new(name+'Mat'); m.use_nodes = True
    em = m.node_tree.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*color,1)
    em.inputs['Strength'].default_value = energy
    m.node_tree.links.new(em.outputs['Emission'],
                          m.node_tree.nodes['Material Output'].inputs['Surface'])
    o.data.materials.append(m)
    o.visible_camera = False
    o.visible_shadow = False
    o.parent = None
    return o
softbox('SoftboxTop', (0,0,9), (14,7), 5.0, (1,0.96,0.9))
softbox('SoftboxLeft', (1,10,4.5), (13,4.5), 4.0, (0.85,0.92,1))
softbox('SoftboxRight', (1,-10,4), (13,4), 3.2, (1,0.8,0.6))
softbox('SoftboxFront', (11,0,3.5), (10,3.5), 2.6, (1,0.95,0.88))
softbox('SoftboxRear', (-11,0,4), (10,3.5), 2.2, (0.7,0.85,1))

cam_data = bpy.data.cameras.new('Camera')
cam = bpy.data.objects.new('Camera', cam_data)
bpy.context.collection.objects.link(cam)
scene.camera = cam
def set_cam(loc, target=(0,0,0.95), lens=42):
    cam.location = loc; cam_data.lens = lens; cam_data.clip_start = 0.05
    cam.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()

scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.device = 'CPU'
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.08
scene.cycles.adaptive_min_samples = 12
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 3
scene.cycles.glossy_bounces = 3
scene.cycles.transmission_bounces = 1
scene.cycles.transparent_max_bounces = 4
scene.render.resolution_x = 1600; scene.render.resolution_y = 900
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.view_transform = 'Standard'

ONLY = set(sys.argv[sys.argv.index('--')+1:]) if '--' in sys.argv else set()
def render(fname, loc, target=(0,0,0.95), lens=42, samples=12, res_pct=100):
    if ONLY and not any(k in fname for k in ONLY):
        print('SKIP', fname); return
    scene.cycles.samples = samples
    scene.render.resolution_percentage = res_pct
    set_cam(loc, target, lens)
    scene.render.filepath = os.path.join(OUT, fname)
    bpy.ops.render.render(write_still=True)
    print('RENDERED', fname)

render('QAFAR-truck-render-front34.png', (7.4,6.9,3.0))
render('QAFAR-truck-render-rear34.png', (-7.5,6.6,3.3))
render('QAFAR-truck-render-flag.png', (-8.4,7.6,3.7), (-0.45,0,1.15))
render('QAFAR-truck-render-side.png', (0.35,10.6,1.75), (0.1,0,0.95))
# side view with driver doors open
doors['Door_FL'].rotation_euler = (0,0,OPEN_ANGLE['Door_FL'])
doors['Door_RL'].rotation_euler = (0,0,OPEN_ANGLE['Door_RL'])
bpy.context.view_layer.update()
render('QAFAR-truck-render-side-open.png', (0.35,10.6,1.75), (0.1,0,0.95))
# interior through the open driver door: seat, steering wheel, dash, console
render('QAFAR-truck-render-interior.png', (1.15,3.4,1.95), (0.3,0.0,0.95), lens=28, samples=12, res_pct=100)
_hidden=[]
for _o in bpy.data.objects:
    if _o.name.startswith(('Seat_Driver','Seat_Passenger')):
        _o.hide_render=True; _hidden.append(_o)
render('QAFAR-truck-render-dashboard.png', (-0.45,0,1.62), (1.0,0,1.02), lens=15, samples=12, res_pct=100)
for _o in _hidden: _o.hide_render=False
doors['Door_FL'].rotation_euler = (0,0,0)
doors['Door_RL'].rotation_euler = (0,0,0)
bpy.context.view_layer.update()
for _piv in steering.values():
    _piv.rotation_euler = (0,0,D(32))
wheel.rotation_euler = (0,D(68),D(-150))
bpy.context.view_layer.update()
render('QAFAR-truck-render-steering.png', (7.4,6.9,3.0))
for _piv in steering.values():
    _piv.rotation_euler = (0,0,0)
wheel.rotation_euler = (0,D(68),0)
bpy.context.view_layer.update()
render('QAFAR-truck-render-wheel.png', (3.1,3.2,1.05), (1.72,0.87,0.42), lens=50)
render('QAFAR-truck-render-top.png', (0.01,0.01,13.5))

set_cam((7.4,6.9,3.0))
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'QAFAR-truck.blend'))

# export truck only (root + descendants), with animations
bpy.ops.object.select_all(action='DESELECT')
def select_tree(o):
    o.select_set(True)
    for c in o.children: select_tree(c)
select_tree(root)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'QAFAR-truck.glb'),
    export_format='GLB', use_selection=True, export_apply=False,
    export_animations=True, export_animation_mode='ACTIONS',
    export_frame_range=False)
print('DONE')
for f in sorted(os.listdir(OUT)):
    print(f, os.path.getsize(os.path.join(OUT,f)))
