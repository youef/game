"""Bake a seamless paving slope (RG) and asphalt chip (B) map."""
from pathlib import Path
import numpy as np
from PIL import Image

rng = np.random.default_rng(411)
n = 1024
z, x = np.mgrid[:n, :n]
u = (x + 128 * ((z // 128) % 2)) % 256
v = z % 128
edge = np.minimum.reduce((u, 255-u, v, 127-v))
grain = rng.normal(0, 1, x.shape)
height = np.clip((edge + grain*.36 - 1)/5, 0, 1) + .025*grain
def slope(axis):
    return .5 + .65*(np.roll(height,1,axis)-np.roll(height,-1,axis))
chips = rng.random((256,256))
chips = np.asarray(Image.fromarray(chips.astype('f')).resize((n,n),Image.Resampling.BICUBIC))
# TextureLoader flips rows, so negate the image-row derivative for world Z.
packed = np.stack([slope(1),1-slope(0),chips*.72+.14+grain*.11],axis=2)
# Quantize slopes around the neutral normal to reduce mobile transfer size.
packed[:,:,:2] = np.round((packed[:,:,:2]-.5)*20)/20+.5
packed[:,:,2] = np.round(packed[:,:,2]*40)/40
Image.fromarray(np.uint8(np.clip(packed,0,1)*255)).save(Path(__file__).resolve().parents[1]/'assets/streets/relief.png')
