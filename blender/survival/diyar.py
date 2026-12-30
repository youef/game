"""Diyar. Blender 4.3: blender -b -t 2 -P blender/survival/diyar.py
Metres, +X right, -Y front (game +Z). Each piece has its own edit-ready mesh.
"""
import bpy, bmesh, json, math, random, sys
from mathutils import Vector, Matrix
from math import pi, sin, cos
from pathlib import Path
from contextlib import contextmanager

root=Path(__file__).resolve().parents[2]
dest=root/'assets/survival'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
random.seed(732)
# The vertex palette batches all trim and textiles into one draw per finish.
ink='17242d'; steel='526271'; silver='b7c6cc'; gold='efb350'; brass='bd7737'
teak='91542e'; oak='c88950'; cedar='603321'; coffee='382427'
clay='c48355'; sand='ebc292'; stone='d8ba8f'; ivory='fff0cd'; white='fcf5ec'
sea='117375'; aqua='3dbcb0'; dark='114455'; night='21374e'; blue='476381'
ruby='9b2638'; coral='dd513a'; cumin='d48b26'; green='398055'; lime='88ad5a'
light='ffdc89'; glass='739aa7'
def rgb(c):
 return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
materials=[]
for name,rough,metal in [('Woven and earthen',.77,0),('Brushed metal',.31,.52),('Amber lantern',.3,.08),('Tinted glazing',.16,.08),('Oiled walnut',.43,0)]:
 m=bpy.data.materials.new(name);m.use_nodes=True
 nodes=m.node_tree.nodes;b=nodes.get('Principled BSDF')
 b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough
 attr=nodes.new('ShaderNodeVertexColor');attr.layer_name='Palette';attr.location=(-400,300)
 m.node_tree.links.new(attr.outputs[0],b.inputs['Base Color'])
 if len(materials)==2:
  b.inputs['Emission Color'].default_value=(1,.52,.13,1);b.inputs['Emission Strength'].default_value=1.1
 if len(materials)==3:
  b.inputs['Alpha'].default_value=.26
 materials.append(m)

stack=Matrix.Identity(4)
@contextmanager
def at(x=0,y=0,z=0,angle=0):
 global stack
 old=stack
 stack=stack@Matrix.Translation((x,y,z))@Matrix.Rotation(angle,4,'Z')
 yield
 stack=old
def paint(faces,c):
 if c not in palette:palette.append(c)
 for f in faces:f.material_index=palette.index(c)
def primitive(kind,c,pos,sz,rot=None,r=0,n=12,tip=1):
 mat=stack@Matrix.Translation(pos)@(rot if rot is not None else Matrix.Identity(4))@Matrix.Diagonal((*sz,1))
 # Bevel each disconnected object before assembly to keep seams crisp.
 temp=bmesh.new()
 if kind=='box':
  bmesh.ops.create_cube(temp,size=1,matrix=mat)
  if r:bmesh.ops.bevel(temp,geom=list(temp.edges),offset=min(r,min(sz)*.48),segments=3 if r>.04 else 1,affect='EDGES',profile=.5)
 elif kind=='oval':bmesh.ops.create_uvsphere(temp,u_segments=n,v_segments=8,radius=1,matrix=mat)
 else:bmesh.ops.create_cone(temp,cap_ends=True,cap_tris=False,segments=n,radius1=1,radius2=tip,depth=1,matrix=mat)
 vs={v:bm.verts.new(v.co) for v in temp.verts}
 paint([bm.faces.new([vs[v] for v in f.verts]) for f in temp.faces],c)
 temp.free()
def box(x,y,z,w,d,h,c,r=0,tilt=0,lean=0):
 primitive('box',c,(x,y,z),(w,d,h),Matrix.Rotation(tilt,4,'Y')@Matrix.Rotation(lean,4,'X'),r)
def oval(x,y,z,a,b,d,c,angle=0):
 primitive('oval',c,(x,y,z),(a,b,d),Matrix.Rotation(angle,4,'Y'))
def rod(p,q,r,c,end=None,n=10):
 p=Vector(p);q=Vector(q);v=q-p
 primitive('tube',c,(p+q)/2,(r,r,v.length),v.to_track_quat('Z','Y').to_matrix().to_4x4(),n=n,tip=end/r if end is not None else 1)
def cyl(x,y,z,r,h,c,top=None,n=20):
 rod((x,y,z-h/2),(x,y,z+h/2),r,c,top,n)
def prism(points,y,d,c):
 # A closed extrusion of a polygon in the XZ plane.
 vs=[bm.verts.new(stack@Vector((x,y+s*d/2,z))) for s in (-1,1) for x,z in points]
 n=len(points);fs=[bm.faces.new(vs[:n]),bm.faces.new(vs[n:][::-1])]
 for i in range(n):
  j=(i+1)%n;fs.append(bm.faces.new([vs[i],vs[j],vs[j+n],vs[i+n]]))
 bmesh.ops.recalc_face_normals(bm,faces=fs);paint(fs,c)
def solid(x,y,w,d,h):
 # Oriented in Blender, emitted as game-local rectangles.
 ctr=stack@Vector((x,y,0));s=stack.to_3x3()
 bounds.append([round(k,3) for k in (ctr.x,-ctr.y,abs(s[0][0])*w+abs(s[0][1])*d,abs(s[1][0])*w+abs(s[1][1])*d,h)])
def weave(w,y,z,n):
 for i in range(n):
  x=w*((i+.5)/n-.5)
  for size,off,c in [(.29,0,ivory),(.16,.004,ruby),(.065,.008,gold)]:
   a=w*size/n
   prism([(x-a,z),(x,z+a),(x+a,z),(x,z-a)],y-off,.012,c)
def legs(w,d,h):
 for i in (-1,1):
  for j in (-1,1):
   x,y=w*i/2,d*j/2
   rod((x,y,.02),(x*.87,y*.87,h),.025,teak,.045)
   cyl(x,y,.036,.028,.064,brass)
def chair():
 legs(.54,.51,.46)
 box(0,0,.44,.61,.57,.08,cedar,.025)
 box(0,-.018,.513,.61,.56,.13,sea,.07)
 for s in (-1,1):
  rod((s*.257,.21,.4),(s*.257,.312,1.06),.035,oak)
  rod((s*.27,-.17,.45),(s*.27,-.17,.73),.021,brass)
  box(s*.278,.012,.738,.068,.52,.06,oak,.026)
 box(0,.24,.875,.55,.145,.36,sea,.067,lean=-.14)
 for x in (-.125,.125):oval(x,.162,.875,.017,.012,.017,gold)
def sofa(w=2.46,c=sea):
 legs(w-.28,.69,.216)
 box(0,0,.23,w,.92,.25,cedar,.035)
 box(0,-.46,.212,w-.07,.018,.022,gold)
 for s in (-1,1):
  box(s*(w/2-.106),0,.52,.212,.91,.5,c,.075)
  box(s*(w/2-.106),0,.78,.17,.8,.038,oak,.017)
 count=3 if w>1.8 else 1
 a=(w-.42)/count
 for i in range(count):
  x=(i-(count-1)/2)*a
  box(x,-.084,.431,a-.012,.765,.2,c,.092)
  box(x,.322,.706,a-.01,.277,.674,c,.119,lean=-.13)
  for j in (-1,1):oval(x+j*.112,.184,.73,.019,.014,.019,dark)
 for s in (-1,1):
  x=s*(w/2-.48)
  if count==1 and s==1:continue
  box(x,.027,.758,.425,.177,.401,cumin if s<0 else ivory,.087,tilt=-s*.22,lean=-.21)
  box(x,-.062,.76,.166,.021,.166,ruby if s<0 else sea,.01,pi/4)
def bench():
 box(0,0,.11,2.18,.82,.22,ruby,.046);box(0,.29,.435,2.16,.24,.54,ruby,.068,lean=-.12)
 for z in (.38,.604):box(0,.152+(z-.38)*.1,z,2.13,.025,.041,coffee)
 weave(2.1,.136,.49,8)
 for x in (-.94,.94):
  rod((x,-.35,.35),(x,.18,.35),.14,coffee,n=20)
  for y in (-.29,.083):rod((x,y,.35),(x,y+.04,.35),.144,gold,n=20)
def bed():
 legs(1.57,1.88,.26)
 box(0,0,.29,1.87,2.2,.29,cedar,.044)
 box(0,1.056,.68,1.98,.13,1.33,teak,.04)
 for i in range(7):box((i-3)*.26,.96,.908,.246,.11,.726,sea,.055)
 box(0,-.039,.525,1.81,2.06,.29,white,.111)
 box(0,-.37,.663,1.86,1.468,.16,ivory,.078)
 for i in (-1,1):
  box(i*.45,.671,.743,.784,.482,.201,white,.094,lean=.14)
  box(i*.45,.43,.801,.58,.305,.184,blue,.086,lean=.22)
 box(0,-.75,.77,1.92,.442,.085,sea,.033)
 for y in (-.912,-.582):box(0,y,.816,1.91,.034,.01,gold)
 for x in (-.944,.944):box(x,-.75,.592,.065,.442,.38,sea,.03)
def cabinet(w,h,d):
 legs(w-.21,d-.125,.177)
 box(0,0,h/2+.081,w,d,h-.162,cedar,.017)
 for i in (-1,1):
  x=i*w/4;box(x,-d/2,h/2+.08,w*.5-.018,.048,h-.2,oak,.012)
  for j in range(7):box(x+(j-3)*w/16,-d/2-.029,h/2+.082,.014,.013,h-.235,teak)
  box(i*.067,-d/2-.065,.073+h/2,.028,.048,min(h*.31,.36),gold,.01)
 box(0,0,h,w+.024,d+.035,.044,teak,.012)
def tv():
 cabinet(1.97,.53,.436)
 for s in (-1,1):
  for v in (-1,1):rod((s*.55,0,.688),(s*.65,v*.144,.55),.014,ink)
 box(0,0,1.136,1.722,.082,.988,ink,.024)
 box(0,-.046,1.136,1.662,.014,.933,dark)
 for i,c in enumerate([coral,'e88656','fca163','fdb36a','f6bf86','e79a84','ad7782','745c80','484879','30365f']):
  box(0,-.056,.719+i*.092,1.65,.008,.094,c)
 rod((.302,-.065,1.162),(.302,-.075,1.162),.14,light,n=32)
 for i,c in enumerate([ruby,night,ink]):
  line=[(-.824,.678),(.824,.678)]+[(.824-j*.103,.77+(.21+.092*sin(j*.97+i*2)+.046*cos(j*3+i))*(1-i*.22)-i*.048) for j in range(17)]
  prism(line,-.083-i*.009,.006,c)
 box(0,-.044,.653,.048,.009,.007,light)
def lowtable():
 for r,z,h,c in [(.391,.05,.072,teak),(.294,.221,.29,dark),(.312,.113,.04,gold),(.566,.383,.084,oak),(.573,.355,.02,brass),(.525,.426,.014,ivory)]:
  cyl(0,0,z,r,h,c,n=32)
 cyl(.012,.02,.45,.27,.034,brass)
 for x,y in [(-.138,-.06),(.125,-.099)]:cyl(x,y,.511,.041,.086,white,.054);cyl(x,y,.555,.04,.004,coffee)
 oval(0,.074,.57,.091,.091,.119,gold);cyl(0,.074,.71,.054,.117,gold,.034)
 cyl(0,.074,.787,.059,.06,brass,.011)
 rod((.054,.074,.594),(.146,.074,.657),.036,gold,.023);rod((.146,.074,.657),(.189,.074,.765),.022,gold,.009)
 for p,q in [((-.052,.074,.672),(-.162,.074,.705)),((-.162,.074,.705),(-.138,.074,.54)),((-.138,.074,.54),(-.065,.074,.54))]:rod(p,q,.011,brass)
def rug():
 box(0,0,.012,2.7,1.98,.022,ruby,.006)
 for side in (-1,1):
  for offset,c in [(.072,ivory),(.128,ink),(.204,cumin)]:
   box(0,side*(.99-offset),.025,2.7-2*offset,.046,.006,c)
   box(side*(1.35-offset),0,.025,.045,1.98-2*offset,.006,c)
  for j in range(23):box(side*1.38,.083*(j-11),.012,.077,.034,.012,ivory)
 for x in (-.701,0,.701):
  for i,c in enumerate([ivory,ink,coral,gold]):
   with at(x,0,.03+i*.004,pi/4):box(0,0,0,.481-.111*i,.481-.111*i,.005,c)
def lamp():
 cyl(0,0,.05,.26,.093,ink)
 cyl(0,0,.749,.03,1.4,gold);cyl(0,0,1.45,.286,.397,light,.171,32)
 for z,r in ((1.25,.291),(1.655,.18)):cyl(0,0,z,r,.025,brass,n=32)
 for i in range(12):
  a=i*pi/6;rod((.282*cos(a),.282*sin(a),1.25),(.177*cos(a),.177*sin(a),1.65),.009,brass)
def palm():
 cyl(0,0,.247,.194,.49,ivory,.283)
 cyl(0,0,.471,.292,.06,teak)
 cyl(0,0,.501,.26,.018,coffee)
 for i in range(11):
  with at(angle=i*2.399):
   a=.32+.11*(i%3);h=1.124+.189*(i%5)
   rod((0,0,.49),(a*.62,0,h-.136),.013,green,.009)
   for j in range(3):
    oval(a*(.56+j*.22),0,h-.165+.08*j,.16,.066,.022,[green,lime,sea][(i+j)%3],-.91+j*.57)
def shelves():
 box(0,.18,1.05,1.405,.041,2.1,cedar)
 for x in (-.682,.682):box(x,0,1.05,.066,.405,2.1,teak,.012)
 for i in range(6):box(0,0,.062+i*.402,1.36,.416,.062,oak,.01)
 for row in range(5):
  for i in range(9):
   x=(-.567+.082*i)*(-1 if row%2 else 1);h=.21+(i*7+row)%5*.022
   box(x,0,.094+row*.402+h/2,.075,.282,h,[sea,ivory,ruby,ink,clay][(i+row)%5])
   box(x,-.145,.144+row*.402,.065,.011,.016,gold)
  if row%2==0:
   oval(.411,0,.227+row*.402,.093,.093,.131,ivory)
   cyl(.411,0,.355+row*.402,.047,.086,ivory)
def kitchen():
 for i in (-1,0,1):
  with at(i*.93):cabinet(.926,.873,.61)
 box(0,0,.91,2.85,.715,.076,ivory,.02)
 box(-.898,0,.949,.66,.44,.024,silver,.01);box(-.898,0,.966,.597,.39,.018,steel)
 for a,b in [((-.9,.247,.954),(-.9,.247,1.25)),((-.9,.247,1.25),(-.9,.031,1.25)),((-.9,.031,1.25),(-.9,.031,1.169))]:rod(a,b,.022,silver)
 box(.881,0,.956,.82,.57,.035,ink,.01)
 for x in (.692,1.075):
  for y in (-.135,.135):cyl(x,y,.978,.109,.011,steel);cyl(x,y,.985,.078,.01,ink)
def dining():
 legs(1.64,.711,.78)
 box(0,0,.79,1.968,.95,.089,oak,.044)
 box(0,0,.84,.412,.948,.014,sea)
 for x in (-.55,.55):
  for y in (-.231,.231):
   cyl(x,y,.861,.176,.036,ivory);cyl(x,y,.881,.141,.012,white)
def mirror():
 for s in (-1,1):box(s*.51,0,1.04,.075,.12,2.08,teak,.02)
 box(0,0,1.042,.983,.062,1.871,glass);box(0,.048,1.042,.983,.023,1.871,blue)
 for z in (.09,2.01):box(0,0,z,1.054,.112,.137,brass,.02)
 box(-.09,-.04,1.21,.044,.015,1.31,ivory,.007,.43)
def fire():
 for i in range(14):
  with at(angle=i*pi/7):box(.59,0,.134,.213,.25,.26,[stone,clay,sand][i%3],.043)
 for i in range(5):
  with at(z=.087*i,angle=i*1.3):rod((-.39,0,.09),(.391,0,.09),.095,coffee)
 for i in range(8):
  with at(angle=i*pi/4):rod((.26,0,.192),(.041,0,.73+.24*cos(i*4)),.137,light if i%2 else coral,.004,6)

def window(w,modern):
 for side in (-1,1):
  x=side*w/2
  box(x,0,1.55,.082,.186,3.1,ink if modern else cedar)
 box(0,0,1.55,w,.021,3.01,glass)
 for z in (.1,3.03,2.52):box(0,0,z,w,.19,.069,ink if modern else cedar)
 for i in (-1,1):box(i*w/6,0,1.54,.036,.112,2.96,ink if modern else teak)
 if not modern:
  for i in range(8):box(0,-.119,.18+i*.09,w,.117,.053,oak,lean=.41)
  box(0,-.074,.92,w+.05,.28,.087,teak,.017)
  for i in range(8):box(w*((i+.5)/8-.5),-.09,2.78,.044,.12,.352,teak)
def arch(height=3.22):
 # Genuine archway with voussoirs on both faces.
 for s in (-1,1):
  box(1.52*s,0,height/2,.96,.29,height,clay,.016)
  box(1.13*s,0,.97,.18,.41,1.94,ivory,.023)
  box(1.13*s,0,.164,.292,.48,.328,teak,.02)
  box(1.13*s,0,1.94,.286,.46,.121,sand,.02)
 for j in range(16):
  a,b=j*pi/16,(j+1)*pi/16
  def point(r,t):return (r*cos(t),1.97+.91*r*sin(t))
  x,z=point(1.04,a);u,v=point(1.04,b)
  prism([(x,z),(u,v),(u,height),(x,height)],0,.29,clay)
  prism([point(1.02,a),point(1.02,b),point(1.2,b),point(1.2,a)],0,.397,ivory if j%2 else sand)
def lantern(x,y,z):
 with at(x,y,z):
  cyl(0,0,0,.122,.374,light,n=8)
  for a in range(4):
   with at(angle=a*pi/2):box(.12,0,0,.022,.022,.395,coffee)
  cyl(0,0,-.213,.1,.063,brass,.166,8)
  cyl(0,0,.247,.185,.12,brass,.043,8)
def rail():
 for x in (-1.93,1.93):
  box(x,0,.54,.138,.141,1.08,teak,.011)
  box(x,0,1.094,.143,.147,.066,brass)
 box(0,0,1.012,4,.104,.07,oak,.012)
 for i in range(4):box(0,0,.187+i*.21,3.887,.034,.034,steel)
def panel():
 for i in range(18):box((i-8.5)*.219,0,1.5,.088,.161,3,teak,.008)
 for z in (.065,2.935):box(0,0,z,4,.226,.13,brass,.013)
def floor(w):
 box(0,0,-.209,w,8,.362,clay,.023)
 for i in range(10):
  box(0,(i-4.5)*.8,-.033,w-.04,.797,.066,sand if i%3 else stone)
 for x in (-w*.5+.32,w*.5-.32):box(x,0,.003,.031,7.71,.009,teak)
def fixture(x,y,angle,fn,w,d,h,*args):
 with at(x,y,0,angle):
  fn(*args)
  if h:solid(0,0,w,d,h)
def home(modern):
 w=12 if modern else 8
 floor(w)
 c=white if modern else clay
 box(0,3.88,1.61,w,.24,3.22,c)
 solid(0,3.88,w,.24,3.22)
 for s in (-1,1):
  with at(s*(w/2-.12),0,0,s*pi/2):
   for a in (-1,1):box(a*2.77,0,1.61,2.22,.24,3.22,c)
   window(3.36,modern)
   box(0,0,3.156,3.36,.24,.128,c)
   solid(0,0,7.76,.24,3.22)
  with at(s*(w/4+1),-3.85):
   a=w/2-2
   window(a-.324,modern)
   for side in (-1,1):box(side*(a/2-.08),0,1.61,.161,.24,3.22,c)
   box(0,0,3.155,a,.234,.132,c)
  solid(s*(w/4+.53),-3.85,w/2-1.06,.3,3.22)
  lantern(s*1.54,-4.143,1.91)
 if not modern:
  with at(0,-3.85):arch()
  for s in (-1,1):
   box(s*1.898,-4.012,1.66,.084,.074,3.23,ivory)
   for i in range(6):
    box(s*1.644,-4.024,.551+i*.117,.071,.036,.07,white,tilt=pi/4)
  box(0,0,3.264,w+.155,8.12,.22,clay)
  for a in range(4):
   with at(angle=a*pi/2):
    box(0,-3.92,3.549,8,.246,.433,clay)
    for z in (3.364,3.71):box(0,-4.061,z,8.02,.066,.054,ivory)
    weave(7.84,-4.054,3.536,16)
    for j in range(12):
     x=(j-5.5)*.661
     box(x,-3.92,3.855,.495,.245,.219,clay)
     box(x,-3.92,4.018,.296,.232,.11,ivory)
     box(x,-4.076,3.11,.125,.39,.112,cedar)
 else:
  for s in (-1,1):
   box(1.545*s,-3.85,1.61,.91,.267,3.22,night)
   for j in range(8):box((1.167+j*.11)*s,-4.012,1.61,.055,.092,3.22,oak)
   box(s*5.202,-4.002,1.65,.097,.11,3.28,brass)
  box(0,-3.85,2.949,2.22,.26,.531,night)
  box(0,0,3.278,12.33,8.52,.22,ink)
  box(0,0,3.547,12.51,8.69,.32,ivory,.04)
  box(0,-4.26,3.194,12.14,.023,.027,light)
  box(-2.99,.453,3.98,5.615,5.66,.614,night)
  for i in range(12):box(-5.58+i*.467,-2.411,3.989,.11,.134,.584,teak)
  box(-2.99,.453,4.344,5.89,5.89,.122,oak)
 # Bedroom wing, with a 1.7 m opening off the main hall.
 split=w/2-2.922
 box(split,2.112,1.555,.193,3.4,3.11,c);solid(split,2.112,.193,3.4,3.11)
 box(split,.42,1.561,.215,.208,3.12,teak)
 box(split+2.23,.47,1.55,1.15,.161,3.1,c);solid(split+2.23,.47,1.15,.161,3.1)
 box(split+.859,.47,2.829,1.61,.17,.642,teak)
 fixture(split+1.383,2.6,0,bed,1.97,2.23,1.36)
 fixture(split+.43,3.212,0,lamp,.58,.58,1.7)
 fixture(-w/2+.7,.03,-pi/2,sofa if modern else bench,2.46,.95,1.06)
 fixture(-w/2+2.312,.046,0,rug,0,0,0)
 fixture(-w/2+2.312,.046,0,lowtable,1.11,1.11,.79)
 fixture(-1.164,3.36,0,kitchen,2.84,.71,1.27)
 fixture(w/2-.625,-2.943,0,palm,.54,.54,1.6)
 fixture(-w/2+.644,-3.174,0,palm,.54,.54,1.6)
 if modern:
  fixture(split-.341,1.732,pi/2,tv,1.975,.47,1.65)
  fixture(-4.183,2.16,0,dining,1.96,.956,.87)
  for i in (-1,1):fixture(-4.183+i*.544,1.268,pi,chair,.619,.61,1.093)
 else:fixture(-3.146,3.523,0,shelves,1.41,.423,2.1)
 for s in (-1,1):
  rod((s*2,0,3.164),(s*2,0,2.95),.011,brass);lantern(s*2,0,2.664)
def camp(safari):
 floor(8)
 post=teak if safari else coffee
 cloth=sand if safari else ink
 for s in (-1,1):
  for y in (-3.86,0,3.86):
   cyl(3.83*s,y,1.429,.089,2.85,post)
   for z in (.381,2.51):cyl(3.83*s,y,z,.093,.119,brass)
  for a in (-1,1):
   rod((s*3.83,0,2.82),(s*3.83,a*3.86,2.82),.069,post)
   box(3.817*s,a*2.65,1.407,.095,2.43,2.793,cloth)
   solid(3.817*s,a*2.65,.11,2.43,2.8)
   for i in range(4):
    box(3.817*s,a*2.65,.511+i*.52,.122,2.422,.078,ivory if not safari else oak)
  cyl(1.61*s,-3.8,1.825,.085,3.65,post)
  box(2.734*s,-3.82,1.444,2.202,.079,2.857,cloth)
  solid(2.734*s,-3.82,2.36,.176,3)
  for z in (.33,2.31):
   box(2.735*s,-3.87,z,2.11,.034,.34,teak if safari else ruby)
   weave(2.12,-3.892,z,5)
  for j in range(8):
   x=1.642*s+j*.091*s
   rod((x,-3.91,2.896),((1.586+j*.052)*s,-3.91,.094),.071 if j%2 else .09,ivory if safari else ruby)
  lantern(1.372*s,-3.808,2.328)
 box(0,3.848,1.432,7.72,.11,2.861,cloth)
 solid(0,3.848,7.72,.11,2.86)
 for z in (.321,1.23,2.604):box(0,3.783,z,7.7,.03,.092,ivory if not safari else teak)
 # Double-sided sewn canopy panels and ridge piping.
 for side in (-1,1):
  for i in range(12):
   y=-4.085+i*.681
   def canopy(x,y):
    u=abs(x)/4.16
    if safari:return 4.797-1.951*u-.16*abs(y/4.085)
    return 3.805-1.03*u-.254*sin(pi*u)-.116*sin(y*pi/4.085)**2
   for j in range(6):
    u,v=4.16*j/6,4.16*(j+1)/6
    pts=[(x*side,z,canopy(x,z)) for x,z in [(u,y),(v,y),(v,y+.681),(u,y+.681)]]
    c=cloth if i%3!=1 else (oak if safari else '453238')
    a,b,c1,d=[Vector(p) for p in pts]
    vs=[bm.verts.new(p) for p in (a,b,c1,d)]
    paint([bm.faces.new(vs if side==1 else vs[::-1])],c)
    rod(a,b,.022,ivory if not safari else teak,n=6)
  for y in (-4.085,4.085):
   for j in range(6):
    a,b=side*4.16*j/6,side*4.16*(j+1)/6
    prism([(a,2.68),(a,canopy(a,y)),(b,canopy(b,y)),(b,2.68)],y,.072,cloth)
   box(side*2.04,y,2.805,4.11,.096,.194,teak if safari else ruby)
   weave(4.06,y-.095,2.805,13)
  for j in range(16):
   x=(j+.5)*.25*side
   rod((x,-4.136,2.74),(x,-4.136,2.528),.015,ivory,.036,6)
 rod((0,-4.08,canopy(0,-4.08)),(0,4.08,canopy(0,4.08)),.068,post)
 if safari:
  fixture(-2.19,2.676,0,bed,1.98,2.2,1.34)
  fixture(-.79,3.21,0,lamp,.57,.57,1.72)
  fixture(2.969,2.831,pi/2,chair,.66,.6,1.06)
  fixture(2.545,1.7,0,lowtable,1.12,1.12,.81)
  fixture(3.14,-3,0,palm,.58,.58,1.6)
  fixture(-2.39,-3.388,pi,cabinet,1.82,.56,.93,1.8,.51,.541)
  fixture(0,-.22,0,rug,0,0,0)
 else:
  for x in (-2.24,0,2.24):fixture(x,3.29,0,bench,2.18,.82,.7)
  for s in (-1,1):
   fixture(3.278*s,2.015,s*pi/2,bench,2.18,.82,.7)
   fixture(s*2.5,-2.92,0,rug,0,0,0)
  fixture(0,1.421,0,rug,0,0,0)
  fixture(0,1.421,0,lowtable,1.112,1.112,.8)
  fixture(2.994,-2.375,0,lamp,.58,.58,1.69)
def tool(k):
 # 40 mm grip and a flared pommel. The long handles balance further up.
 length={'saw':.205,'pick':.703,'hammer':.445,'sickle':.347,'axe':.581,
         'mallet':.501,'shovel':.732}[k]
 cyl(0,0,length/2,.021,length,teak,.017)
 cyl(0,0,.013,.024,.026,steel,.023)
 cyl(0,0,.027,.023,.006,gold)
 if k!='saw':
  cyl(0,0,.115,.022,.154,ink,.019)
  for i in range(7):
   cyl(0,0,.046+i*.023,.0226-i*.00046,.003,brass if i in (0,6) else steel)
 cyl(0,0,length-.058,.022,.06,steel,.025)
 cyl(0,0,length-.084,.023,.007,gold)
 with at(z=length):
  if k=='mallet':
   box(0,0,0,.233,.097,.112,teak,.012)
   for side in (-1,1):
    box(side*.082,0,0,.013,.099,.114,brass,.004)
    box(side*.116,0,0,.009,.091,.104,oak,.004)
  elif k=='hammer':
   box(.014,0,0,.106,.048,.062,steel,.008)
   for y in (-.013,.013):
    prism([(-.02,.03),(-.071,.026),(-.111,-.023),(-.063,.001),(-.02,-.021)],y,.018,steel)
   rod((.057,0,0),(.088,0,0),.022,steel,.026,16)
   rod((.085,0,0),(.104,0,0),.03,silver,n=16)
   rod((.102,0,0),(.107,0,0),.03,silver,.026,16)
  elif k=='axe':
   prism([(-.043,-.033),(-.043,.043),(.146,.074),(.171,-.062),(.132,-.121),(.07,-.045)],0,.048,steel)
   prism([(.126,.071),(.146,.074),(.171,-.062),(.132,-.121),(.114,-.104),(.149,-.057)],0,.049,silver)
   box(-.043,0,.005,.011,.05,.074,silver,.002)
  elif k=='sickle':
   for i in range(16):
    a,b=-1.51+i*.287,-1.51+(i+1)*.287
    f=lambda t,r:(r*cos(t),.16+r*sin(t))
    prism([f(a,.171),f(b,.171),f(b,.134+.036*(i+1)/16),f(a,.134+.036*i/16)],0,.012,silver)
  elif k=='pick':
   for side in (-1,1):
    mid=(side*.143,0,-.024)
    rod((0,0,0),mid,.037,steel,.025,10)
    rod(mid,(side*.249,0,-.094),.025,silver,.003,10)
   box(0,0,0,.066,.081,.082,steel,.011)
  elif k=='shovel':
   prism([(-.099,0),(.099,0),(.089,.152),(0,.208),(-.089,.152)],0,.017,steel)
   rod((0,-.012,-.05),(0,-.012,.149),.029,silver,.008)
   for side in (-1,1):
    rod((side*.088,-.008,.011),(side*.08,-.008,.145),.01,silver,.006)
  elif k=='saw':
   box(0,0,0,.071,.049,.083,oak,.008)
   prism([(.011,-.04),(.414,-.045),(.408,.018),(.018,.071)],0,.008,silver)
   for i in range(13):
    x=.025+i*.029;prism([(x,-.039),(x+.03,-.039),(x+.014,-.059)],0,.006,steel)
  for side in (-1,1):rod((0,0,0),(0,.032*side,0),.011,gold)

catalog={}
pieces=[]
def build(k,fn,category='',ar='',en='',wood=0,stone=0,w=0,d=0,h=0):
 global palette,bm,bounds
 palette=[];bm=bmesh.new();bounds=[]
 fn()
 mesh=bpy.data.meshes.new(k)
 bm.to_mesh(mesh);bm.free();mesh.update()
 o=bpy.data.objects.new(k,mesh)
 scene.collection.objects.link(o)
 colors=mesh.color_attributes.new(name='Palette',type='BYTE_COLOR',domain='CORNER')
 mesh.color_attributes.active_color=colors
 # Remap the temporary per-face paint indices before assigning Blender slots.
 indices=[f.material_index for f in mesh.polygons]
 for mat in materials:mesh.materials.append(mat)
 for face,i in zip(mesh.polygons,indices):
  c=palette[i]
  # Bake contact tint into the vertex colours so even the low graphics
  # profile has soft shadow at the base of cabinetry and along skirting.
  color=rgb(c)
  for loop in face.loop_indices:
   z=mesh.vertices[mesh.loops[loop].vertex_index].co.z
   ao=.73+.27*min(1,max(0,z*3.7)) if category and h>0 else 1
   colors.data[loop].color=tuple(v*ao for v in color[:3])+(1,)
  if not category and len(face.vertices)==4 and abs(face.normal.z)<.08:
   # Smooth the turned shaft and ferrules, retaining the blade and end faces.
   r2=max(mesh.vertices[j].co.x**2+mesh.vertices[j].co.y**2 for j in face.vertices)
   if r2<.0255**2:face.use_smooth=True
  face.material_index=4 if not category and c in (teak,oak) else 2 if c==light else 3 if c==glass else 1 if c in (gold,brass,steel,silver) else 0
 o['module']=k;o['title']=ar or k
 if category:
  catalog[k]=dict(category=category,ar=ar,en=en,wood=wood,stone=stone,w=w,d=d,h=h)
  if bounds:catalog[k]['solids']=bounds
 bpy.context.view_layer.objects.active=o;o.select_set(True)
 if not category or '--tools' not in sys.argv:
  bpy.ops.export_scene.gltf(filepath=str(dest/(k+'.glb')),export_format='GLB',use_selection=True,export_yup=True,export_texcoords=False)
 o.select_set(False);pieces.append(o)
for k,fn,ar,en,c,s,w,d,h in [
 ('loungeChair',chair,'كرسي الواحة','Oasis chair',3,1,.63,.64,1.1),
 ('diwan',sofa,'كنبة فيروز','Turquoise sofa',8,2,2.46,.96,1.08),
 ('armchair',lambda:sofa(1.04,blue),'مقعد وثير','Lounge chair',4,2,1.06,.96,1.08),
 ('sadu',bench,'مسند سدو','Sadu bench',5,1,2.18,.82,.72),
 ('kingBed',bed,'سرير مزدوج','King bed',9,3,1.98,2.24,1.36),
 ('screen',tv,'تلفزيون وطاولة','TV console',7,4,2,.54,1.65),
 ('coffeeSet',lowtable,'طاولة قهوة ودلّة','Coffee service',4,1,1.16,1.16,.81),
 ('dining',dining,'طاولة طعام','Dining table',6,2,1.98,.96,.91),
 ('kitchen',kitchen,'مطبخ متكامل','Kitchen counter',11,8,2.86,.72,1.28),
 ('wardrobe',lambda:cabinet(1.55,2.12,.61),'دولاب ملابس','Wardrobe',7,2,1.58,.76,2.16),
 ('drawers',lambda:cabinet(1.2,.78,.48),'خزانة جانبية','Side cabinet',4,1,1.23,.6,.82),
 ('books',shelves,'مكتبة خشبية','Bookshelf',6,2,1.42,.43,2.12),
 ('kilim',rug,'سجادة هندسية','Kilim',3,0,2.86,1.98,0),
 ('brassLamp',lamp,'مصباح نحاسي','Brass lamp',2,3,.59,.59,1.68),
 ('indoorPalm',palm,'نخلة زينة','Potted palm',2,2,.58,.58,1.76),
 ('mirror',mirror,'مرآة بإطار','Framed mirror',4,3,1.12,.18,2.1),
 ('hearth',fire,'وجار حجري','Stone hearth',3,5,1.39,1.39,.96)
]:build(k,fn,'decor',ar,en,c,s,w,d,h)
for k,fn,ar,en,c,s,h in [
 ('arcade',lambda:arch(3),'قوس الطين','Mudbrick arch',3,5,3),
 ('balustrade',rail,'درابزين','Balustrade',3,2,1.12),
 ('lattice',panel,'فاصل شرائح','Slat divider',4,1,3),
 ('panorama',lambda:window(3.91,True),'واجهة زجاجية','Glass wall',4,4,3.07)
]:build(k,fn,'edge',ar,en,c,s,4,.24,h)
build('qasr',lambda:home(False),'ready','دار نجد','Najd house',64,88,8,8,4.08)
build('villa',lambda:home(True),'ready','فيلا الواحة','Oasis villa',85,112,12,8,4.42)
build('bayt',lambda:camp(False),'ready','مخيم بيت الشعر','Sadu camp',42,24,8,8,3.88)
build('safari',lambda:camp(True),'ready','مخيم السفاري','Safari lodge',46,28,8,8,4.87)
for name in 'axe pick hammer sickle shovel mallet saw'.split():build(name,lambda:tool(name))
if '--tools' not in sys.argv:(root/'assets/diyar.js').write_text('// Generated with blender/survival/diyar.py. Rectangles [x,z,width,depth,height] in local metres.\nwindow.diyar='+json.dumps(catalog,ensure_ascii=False,indent=1)+';\n')
# Arrange a source library, with buildings at the back and tools in the foreground.
for i,o in enumerate(pieces):
 if i<21:o.location=(4.4*(i%6),4.6*(i//6),0)
 elif i<25:o.location=(13*(i-21)-8,24,0)
 else:o.location=(1.4*(i-25),-3,0)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/survival/Diyar.blend'),compress=True)
if '--skip-art' in sys.argv:sys.exit()
scene.render.engine='CYCLES'
scene.cycles.samples=32;scene.cycles.max_bounces=4;scene.cycles.use_denoising=False
scene.cycles.adaptive_threshold=.055
scene.world=bpy.data.worlds.new('Desert daylight');scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.76,.87,1,1);bg.inputs[1].default_value=1.05
scene.render.film_transparent=True
scene.render.resolution_x=480;scene.render.resolution_y=360;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='WEBP';scene.render.image_settings.color_mode='RGBA';scene.render.image_settings.quality=93
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
bpy.ops.object.light_add(type='SUN',location=(-4,-5,8))
sun=bpy.context.object;sun.data.energy=3.65;sun.data.angle=.17;sun.rotation_euler=(.56,-.47,-.29)
bpy.ops.object.light_add(type='POINT')
fill=bpy.context.object;fill.data.color=(1,.73,.41);fill.data.shadow_soft_size=1
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object;cam.data.type='ORTHO'
for obj in pieces:obj.hide_render=True
for o in pieces:
 if '--tools' in sys.argv and o.name in catalog:continue
 o.hide_render=False
 fill.location=o.location+Vector((0,0,2.6))
 fill.data.energy=340 if catalog.get(o.name,{}).get('category')=='ready' else 0
 if not o.name in catalog:o.rotation_euler.y=.65
 bpy.context.view_layer.update()
 cam.rotation_euler=Vector((-.56,1,-.33 if fill.data.energy else -.46)).to_track_quat('-Z','Y').to_euler()
 R=cam.rotation_euler.to_matrix()
 pts=[R.transposed()@(o.matrix_world@v.co) for v in o.data.vertices]
 extents=[(min(axis),max(axis)) for axis in zip(*pts)]
 center=Vector([(a+b)/2 for a,b in extents])
 cam.location=R@(center+Vector((0,0,32)))
 cam.data.ortho_scale=max((b-a)*ratio for (a,b),ratio in zip(extents,[1,4/3]))*1.082
 scene.render.filepath=str(dest/'previews'/(o.name+'.webp'))
 bpy.ops.render.render(write_still=True)
 o.hide_render=True
