"""Bake tileable Dar limestone, walnut, polished porcelain and woven upholstery."""
from pathlib import Path
import numpy as np
from PIL import Image
out=Path(__file__).resolve().parent.parent/'assets'/'dar'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(286)
n=1024
v,u=np.indices((n,n))/n
def grain(w,h):
 a=rng.normal(size=(h,w))
 x,y=u*w,v*h
 i,j=x.astype(int),y.astype(int)
 f,g=x-i,y-j
 f=f*f*(3-2*f)
 g=g*g*(3-2*g)
 return ((1-f)*a[j,i]+f*a[j,(i+1)%w])*(1-g)+((1-f)*a[(j+1)%h,i]+f*a[(j+1)%h,(i+1)%w])*g
def edge(x):
 return np.minimum(x%1,1-x%1)
def bake(name,rgb,diffuse,height,rough):
 a=np.clip(np.array(rgb)+diffuse[:,:,None],0,255)
 def write(kind,img):
  im=Image.fromarray(np.uint8(np.clip(img,0,255)))
  if kind!='albedo': im=im.resize((512,512),Image.Resampling.LANCZOS)
  im.save(out/(name+'-'+kind+'.webp'),quality=86)
 write('albedo',a)
 dx,dy=[np.roll(height,1,i)-np.roll(height,-1,i) for i in [1,0]]
 norm=np.stack((dx,-dy,np.ones_like(dx)),axis=2)
 write('normal',128+127*norm/np.linalg.norm(norm,axis=2,keepdims=True))
 write('rough',rough)
noise=grain(1024,1024)
cloud=grain(4,4)*.65+grain(16,16)*.3+grain(64,64)*.2
row=np.floor(6*v).astype(int)
joint=np.clip(2.3-np.minimum(edge(u*3+row*.5)/3,edge(v*6)/6)*n,0,1)
block=rng.normal(size=(6,3))[row,np.floor(3*u+row*.5).astype(int)%3]
pits=np.maximum(grain(240,280)-1.4,0)
bake('fascia',[226,209,180],8*cloud+6*block+5*noise-50*joint-35*pits,-joint*.53-pits*.21+noise*.02,198+noise*11+joint*52)
cut=np.clip(1.6-np.minimum(edge(u*2),edge(v*2))*n/2,0,1)
vein=np.exp(-np.abs(np.sin(2*np.pi*(u+v+cloud*.21)))*22)
bake('porcelain',[241,236,225],cloud*7-30*vein-54*cut+noise*1.5,-.23*cut+noise*.002,89+cut*120+cloud*6)
grainline=grain(14,3)*9+grain(140,8)*6+grain(500,16)*5+noise*3
pore=np.sin(2*np.pi*96*u+grain(18,5)*5)
bake('walnut',[149,92,54],grainline+pore*7,pore*.04+grainline*.002,119+grainline*1.6)
thread=np.sin(u*2*np.pi*125)*np.sin(v*2*np.pi*125)
bake('weave',[226,221,211],thread*18+noise*9+grain(170,170)*7,.12*thread+noise*.03,221+thread*18)
