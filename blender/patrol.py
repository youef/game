"""Desert patrol attachments in the FrontierCrew bind pose."""
import bpy,math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sand='b69264';dark='272522';web='655237';cloth='917553';glass='101921'
parts=[]
def piece(c,x,y,z,w,h,d,round=False,angle=0):
 if round:bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=.5)
 else:bpy.ops.mesh.primitive_cube_add(size=1)
 o=bpy.context.object;o.location=(x,-z,y);o.scale=(w,d,h)
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if round:bpy.ops.object.shade_smooth()
 else:
  m=o.modifiers.new('Seams','BEVEL');m.width=min(w,h,d)*.19;m.segments=3 if min(w,h,d)>.04 else 1
  bpy.ops.object.modifier_apply(modifier=m.name)
 o.rotation_euler[1]=angle
 a=o.data.color_attributes.new(name='Fabric',type='BYTE_COLOR',domain='CORNER')
 for l in a.data:l.color_srgb=tuple(int(c[i:i+2],16)/255 for i in (0,2,4))+(1,)
 parts.append(o)
def finish(name):
 bpy.ops.object.select_all(action='DESELECT')
 for p in parts:p.select_set(True)
 bpy.context.view_layer.objects.active=parts[0]
 bpy.ops.object.join();o=bpy.context.object;o.name=name
 bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 m=bpy.data.materials.new(name);m.use_nodes=True
 a=m.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Fabric'
 m.node_tree.links.new(a.outputs[0],m.node_tree.nodes.get('Principled BSDF').inputs[0])
 o.data.materials.append(m);parts.clear()
piece(cloth,0,1.5,.019,.219,.241,.236,True)
for i in range(5):piece(web,0,1.441+i*.023,.055,.194,.035,.159,True,.08*math.sin(i))
piece(sand,0,1.669,0,.292,.226,.313,True)
piece(web,0,1.628,0,.299,.058,.321,True)
piece(dark,0,1.68,.153,.06,.076,.018)
piece(cloth,0,1.676,.163,.042,.054,.014)
for s in (-1,1):
 piece(dark,s*.053,1.588,.111,.119,.081,.059,True,s*-.1)
 piece(glass,s*.054,1.588,.12,.106,.067,.059,True)
 piece(dark,s*.124,1.55,0,.058,.149,.116,True)
 piece(web,s*.149,1.55,0,.037,.116,.093,True)
 piece(cloth,s*.137,1.64,0,.028,.042,.145)
 for j in range(4):piece(dark,s*.153,1.64,.032*j-.05,.008,.012,.016)
piece(dark,.109,1.492,.094,.019,.017,.19)
piece(dark,.07,1.492,.181,.094,.016,.014)
piece(dark,.026,1.492,.18,.044,.03,.033,True)
finish('Helmet')
web='494132';cloth='655a46';edge='847559'
piece(web,0,1.176,0,.391,.394,.302)
piece(cloth,0,1.221,.145,.299,.248,.052)
# Individual webbing loops and binding
for i in range(5):
 for k in range(-3,4):
  piece(web,k*.041,1.181+.031*i,.174,.039,.023,.011)
for s in (-1,1):
 piece(edge,s*.138,1.236,.18,.005,.189,.006)
 piece(cloth,s*.172,1.18,-.134,.04,.3,.062)
 for j in range(4):
  piece(web,s*.2,1.05+j*.044,-.043,.014,.032,.114)
 for j in range(3):
  piece(cloth,s*(.143+j*.005),1.316+j*.029,.152,.056,.021,.016,False,-s*.17)

for s in (-1,1):
 piece(web,s*.145,1.307,.109,.054,.231,.08,False,-s*.17)
 piece(dark,s*.149,1.275,.16,.052,.045,.031)
 piece(dark,s*.186,1.13,.062,.068,.212,.087)
 piece(cloth,s*.19,1.18,.072,.071,.081,.092)
for j in range(-1,2):
 piece(web,j*.091,1.102,.179,.087,.158,.066)
 piece(cloth,j*.091,1.149,.192,.088,.06,.055)
 for s in (-1,1):
  piece(edge,j*.091+s*.037,1.106,.213,.003,.138,.004)
 piece(web,j*.091,1.105,.221,.032,.136,.008)
 piece(dark,j*.091,1.117,.227,.038,.032,.008)
 piece(cloth,j*.091,1.116,.232,.024,.015,.004)
 piece(edge,j*.091,1.056,.226,.027,.004,.003)
 piece(dark,j*.091,1.04,.224,.009,.009,.005,True)

piece('14634b',0,1.274,.18,.12,.058,.009)
piece('eee1bc',0,1.274,.186,.078,.006,.004)
finish('Carrier')
# Consistent texel density across webbing, pouches and backing.
mesh=bpy.context.object.data
for face in mesh.polygons:
 axis=max(range(3),key=lambda i:abs(face.normal[i]))
 for i in face.loop_indices:
  pos=mesh.vertices[mesh.loops[i].vertex_index].co
  mesh.uv_layers.active.data[i].uv=[v*3 for k,v in enumerate(pos) if k!=axis]

bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/Patrol.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'assets/Patrol.glb'))
