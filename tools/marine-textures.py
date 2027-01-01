"""Original tiling teak, quilted vinyl, gelcoat and brushed metal. Run in repository root with basisu on PATH."""
import numpy as np
from PIL import Image
import subprocess,tempfile
from pathlib import Path
rng=np.random.default_rng(113)
N=2048
def grain(w,h):
    return np.asarray(Image.fromarray(rng.normal(0,1,(h,w)).astype('f')).resize((N,N),Image.Resampling.BICUBIC))
y,x=np.mgrid[:N,:N].astype('f')/N
grit=grain(N,N)
plank=x*16
u=plank%1
seam=np.clip((np.minimum(u,1-u)-.009)*110,0,1)
grainx=x*1980+grain(36,6)*3+grain(128,10)*1.3
tone=grain(1700,20)*.041+grain(560,9)*.047+grain(16,8)*.036+grit*.025+np.sin(grainx)*.04+rng.uniform(-.1,.1,16)[plank.astype(int)]
wood=(.99+tone)*(.18+.82*seam)
q=np.abs(np.sin(24*np.pi*(x+y*.75))*np.sin(24*np.pi*(x-y*.75)))**.48
leather=.8+.2*q+grit*.021
salt=grain(64,58)*.017+grit*.026+grain(500,12)*.03
satin=grain(32,1900)*.055+grit*.024
def tile(a,b,c,d):
    return np.block([[a,b],[c,d]])
def stack(*layers):
    return np.uint8(np.clip(np.stack(layers,axis=-1),0,255))
base=stack(*(tile(wood*w,leather*l,242+salt*160,220+satin*210) for w,l in [(190,255),(128,242),(76,220)]))
height=tile(.67*seam+tone*.45,.38*q+grit*.011,salt*.055,satin*.042)
gx,gy=np.gradient(height)
normal=stack(127-280*gy,127+280*gx,255-120*(gx*gx+gy*gy))
rough=tile(.82-tone,.68-.14*q+grit*.042,.32+salt,.26+satin)
ao=tile(.56+seam*.44,.82+.18*q,1+salt*.24,1+satin*.22)
orm=stack(ao*255,rough*255,tile(seam*0,q*0,grit*0,242+satin*100))
out=Path('assets/marine')
with tempfile.TemporaryDirectory() as tmp:
 for name,data in [('color',base),('normal',normal),('surface',orm)]:
    for size in (1024,2048,4096):
        im=Image.fromarray(data).resize((size,size),Image.Resampling.LANCZOS)
        if size==1024:im.save(out/(name+'.webp'),quality=90)
        path=Path(tmp)/(name+'.png')
        im.save(path,compress_level=1)
        subprocess.run(['basisu','-q','145','-comp_level','1','-mipmap','-output_file',str(out/(name+str(size)+'.basis')),str(path)]+([] if name=='color' else ['-linear']),check=True)
