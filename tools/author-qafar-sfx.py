"""Original authored non-musical SFX. All signals mathematically synthesized.
Engine: combustion pulse events excite a bank of damped body/exhaust resonators,
with irregular cylinder amplitudes, air flow, crank casing and valve noise.
Foley: footfall heel/toe contacts excite material-specific granular responses.
No recording, copyrighted material, music, or real-world weapon sound reproduction.
"""
import numpy as np, scipy.signal as sig, wave, json, pathlib, hashlib
from collections import OrderedDict
SR=32000
rng=np.random.default_rng(7142027)
root=pathlib.Path(__file__).resolve().parents[1]
assets=root/'assets'/'audio';assets.mkdir(parents=True,exist_ok=True)
bank=OrderedDict()
def nrm(a,rms=.15,peak=.88):
 a=np.asarray(a,dtype=np.float64);a-=np.mean(a);a=a*(rms/max(1e-9,np.sqrt(np.mean(a*a))));m=np.max(np.abs(a));return a*min(1,peak/max(1e-9,m))
def fade(a,attack=.006,release=.02):
 a=a.copy();i=min(len(a)//2,int(attack*SR));j=min(len(a)//2,int(release*SR))
 if i:a[:i]*=np.sin(np.linspace(0,np.pi/2,i))**2
 if j:a[-j:]*=np.cos(np.linspace(0,np.pi/2,j))**2
 return a
def smooth_t(t,attack,decay):return (1-np.exp(-np.maximum(t,0)/attack))*np.exp(-np.maximum(t,0)/decay)
def circular_noise(n,low=40,high=3500,slope=0):
 f=np.fft.rfftfreq(n,1/SR);phase=rng.uniform(0,2*np.pi,len(f));mag=rng.rayleigh(1,len(f))
 shape=(f/(f+max(1,low)))**2/(1+(f/max(1,high))**5);shape*=np.maximum(f,80)**slope
 z=np.fft.irfft(mag*shape*np.exp(1j*phase),n);return z/(np.std(z)+1e-9)
def noise(n,low,high):
 x=rng.normal(size=n);return sig.sosfilt(sig.butter(2,[max(15,low),min(SR/2-200,high)],fs=SR,btype='bandpass',output='sos'),x)
def resonator(t,f,decay,phase=0):return np.sin(2*np.pi*f*t+phase)*np.exp(-t/decay)
def event_train(n,count,amp_pattern,jitter=.08):
 e=np.zeros(n);spacing=n/count
 for i in range(count):
  j=int(i*spacing+rng.uniform(-jitter,jitter)*spacing)%n
  e[j]+=amp_pattern[i%len(amp_pattern)]*rng.uniform(.84,1.15)
 return e
def circ_conv(e,k):return np.fft.irfft(np.fft.rfft(e)*np.fft.rfft(k),len(e))
def loopfix(a,overlap=.025):
 # Equal-power blend only the tiny seam. Original excitation is already circular.
 a=a.copy();n=len(a);k=min(int(overlap*SR),n//8)
 if k:
  d=(a[-k:]+a[:k])*.5;u=np.sin(np.linspace(0,np.pi/2,k))**2
  a[:k]=d*(1-u)+a[:k]*u;a[-k:]=a[-k:]*(1-u)+d*u
  point=(a[0]+a[-1])*.5;a[0]=a[-1]=point
 return a
def add(name,a,loop=False,rms=.18,peak=.88):
 a=nrm(a,rms,peak);a=loopfix(a) if loop else fade(a,.004,.045)
 bank[name]=(a.astype(np.float32),loop)
# Four distinct original combustion/sound signatures.
# Family: old pickup, smooth compact, heavy diesel/truck, multi-cylinder sport.
engine_specs={
 'old4':{'idle':(53,2.4),'load':(140,2.0),'body':[58,107,178,287,449],'weight':[1,.85,.48,.21,.10],'decay':[.043,.024,.017,.010,.006],'pattern':[1,.78,1.12,.86],'jitter':.045,'rattle':.26},
 'smooth4':{'idle':(61,2.4),'load':(147,2.0),'body':[70,138,235,380,582],'weight':[.86,.72,.28,.12,.055],'decay':[.034,.019,.011,.008,.005],'pattern':[1,.96,1.03,.97],'jitter':.018,'rattle':.09},
 'diesel':{'idle':(45,2.4),'load':(108,2.0),'body':[45,82,126,215,350],'weight':[1,.91,.61,.29,.13],'decay':[.055,.038,.019,.010,.007],'pattern':[1,.83,.96,.74,1.10,.89],'jitter':.038,'rattle':.35},
 'sport8':{'idle':(92,2.4),'load':(212,2.0),'body':[67,118,205,337,510],'weight':[1,.72,.36,.21,.08],'decay':[.042,.028,.016,.010,.005],'pattern':[1,.68,.96,.82,1.08,.72,.90,.86],'jitter':.025,'rattle':.15}
}
for fam,s in engine_specs.items():
 for phase in ('idle','load'):
  count,d=s[phase];n=int(SR*d);t=np.arange(n)/SR
  e=event_train(n,count,s['pattern'],s['jitter']);firing=count/d
  # Short asymmetric pressure shock with resonant body/exhaust response.
  h=np.zeros(n);short=(1-np.exp(-t/.00065))*np.exp(-t/.0045)-.30*np.exp(-t/.011)
  h+=.21*short
  for f,w,dec in zip(s['body'],s['weight'],s['decay']):
   h+=w*resonator(t,f,dec)*np.clip(t/.0017,0,1)
  x=circ_conv(e,h);x/=np.std(x)+1e-8
  # Exhaust pressure, filtered circular turbulence and moving mechanical texture.
  envelope=np.abs(circ_conv(e,np.exp(-t/.009)));envelope/=max(.0001,np.max(envelope))
  exhaust=circular_noise(n,48,370, -.15)*(.65+.85*envelope)
  intake=circular_noise(n,230,2200,-.20)*(.60+.6*envelope)
  rattle=e*.0
  for i in np.where(e>0)[0]:
   jj=(int(i+SR*rng.uniform(.0007,.0035)))%n;rattle[jj]=rng.uniform(.45,1.3)
  k=0.68*resonator(t,815,.004)+.31*resonator(t,1380,.0025)+.23*resonator(t,2130,.0019)
  mech=circ_conv(rattle,k);mech/=np.std(mech)+1e-8
  # Slow non-repetitive cylinder pressure fluctuation with exact cyclic alignment.
  flutter=1+.055*np.sin(2*np.pi*3*t/d)+.035*np.cos(2*np.pi*7*t/d)
  blend=x*flutter+(.28 if phase=='idle' else .42)*exhaust+(.10 if phase=='idle' else .24)*intake+s['rattle']*mech
  blend=np.tanh(blend*.75)
  add(f'{fam}_{phase}',blend,True,rms=.225 if phase=='idle' else .24,peak=.83)
# Road/rolling: broadband texture with periodic tread, gravel and wet hiss.
for name,lo,hi,grain in [('road_roll',75,1450,.20),('gravel_roll',90,4100,.52),('rubber_scrub',650,6800,.62),('rim_scrape',1300,8500,.58),('bike_chain',490,3400,.72),('water_wake',180,4300,.44),('jet_air',110,6200,.18),('boat_foam',210,6100,.48)]:
 n=SR*2;t=np.arange(n)/SR;v=circular_noise(n,lo,hi,-.2)
 amp=.78+.18*np.sin(2*np.pi*3*t/2)+.10*np.cos(2*np.pi*11*t/2)
 if name=='rubber_scrub':
  # Two friction resonances, noisy not pure sustained tones; wavering intensity.
  v=.58*v+.34*circular_noise(n,720,1600,.10)+.28*circular_noise(n,1500,2900,.15)
  ph=2*np.pi*np.cumsum(1125+68*np.sin(2*np.pi*t)+44*np.sin(2*np.pi*2.5*t))/SR
  ph-=np.arange(n)*(ph[-1]-round(ph[-1]/(2*np.pi))*2*np.pi)/n
  v+=.19*np.sin(ph)*(.6+.4*np.sin(2*np.pi*5*t/2)**2)
 if name=='rim_scrape':v+=.46*circular_noise(n,2900,4900,.5)*(.4+.6*np.sin(2*np.pi*8*t/2)**2)
 if name=='bike_chain':
  e=event_train(n,55,[1,.4,.75,.5],.13);v=.42*v+.73*nrm(circ_conv(e,resonator(t,1250,.004)+.4*resonator(t,2300,.002)),.8)
 if name in ('gravel_roll','water_wake','boat_foam'):
  e=event_train(n,39,[1,.58,.72],.43);v+=grain*nrm(circ_conv(e,resonator(t,210,.027)+.5*resonator(t,710,.009)),.65)
 add(name,v*amp,True,rms=.16 if name!='rubber_scrub' else .20,peak=.77)
# Original generic oscillating siren: a non-identical, speaker-like sweep with harmonics.
d=3;n=int(d*SR);t=np.arange(n)/SR
f=525+370*(.5+.5*np.sin(2*np.pi*t/d-.5*np.pi))
ph=2*np.pi*np.cumsum(f)/SR;ph-=np.arange(n)*(ph[-1]-round(ph[-1]/(2*np.pi))*2*np.pi)/n
horn=.81*np.sin(ph)+.29*np.sin(2*ph+.26)+.14*np.sin(3*ph+.43)+.065*np.sin(5*ph+.30)
horn=np.tanh(horn*1.46)*(.88+.10*np.cos(2*np.pi*t/d))
horn+=.025*circular_noise(n,600,2500)
add('patrol_siren',horn,True,rms=.23,peak=.77)
# Material-specific footfall variants with heel/toe, grit and contact resonance.
textures={
 'road':(88,640,2800,.040,.32),'stone':(118,1000,3900,.047,.38),
 'sand':(80,420,6400,.052,.76),'wood':(150,340,2300,.061,.31),
 'metal':(166,540,5200,.079,.30),'snow':(90,500,7100,.083,.81),
 'water':(125,840,7600,.14,.78),'wet':(110,900,6500,.10,.52)
}
for kind,(body,lo,hi,length,grit) in textures.items():
 for variant in range(4):
  d=.36 if kind in ['water','snow','wet'] else .25;n=int(d*SR);t=np.arange(n)/SR;a=np.zeros(n)
  for at,amp in [(0.012+rng.uniform(0,.007),1),(.073+rng.uniform(-.018,.021),.54)]:
   q=np.maximum(t-at,0);env=smooth_t(q,.0018,length)*(t>=at)
   a+=amp*(resonator(q,body*rng.uniform(.89,1.11),length*.78)*.62+resonator(q,body*2.1,length*.50)*.24)*env
   a+=amp*grit*noise(n,lo,hi)*smooth_t(q,.0025,length*.74)*(t>=at)
  if kind in ('sand','snow','water','wet'):
   for _ in range(25):
    at=rng.uniform(.012,.18);q=np.maximum(t-at,0);a+=rng.uniform(.008,.025)*noise(n,lo,hi)*smooth_t(q,.001,rng.uniform(.008,.04))*(t>=at)
  if kind=='wood':a+=.11*resonator(t,206+rng.uniform(-13,13),.04)
  if kind=='metal':a+=.12*resonator(t,550+rng.uniform(-21,21),.055)+.068*resonator(t,1000,.025)
  add(f'foot_{kind}_{variant}',a,False,rms=.10 if kind in ('sand','snow','water') else .11,peak=.70)
# Original authored event Foley: no recordings, layered body resonator and grit.
def transient(name,d,parts,rms=.14):
 n=int(d*SR);t=np.arange(n)/SR;a=np.zeros(n)
 for at,amp,lo,hi,decay,f,thud in parts:
  q=np.maximum(t-at,0);env=smooth_t(q,.002,decay)*(t>=at)
  a+=amp*noise(n,lo,hi)*env+thud*resonator(q,f,decay*.80)*(t>=at)*np.minimum(q/.002,1)
 add(name,a,False,rms=rms,peak=.86)
for i in range(3):
 j=rng.uniform(-.008,.008)
 transient(f'event_impact_{i}',.63,[(.008,.86,50,580,.085,74,1.06),(.017,.44,280,5600,.033,170,.37),(.11+j,.38,190,2500,.068,110,.21),(.24,.12,900,3900,.08,240,.05)],.16)
 transient(f'event_door_{i}',.34,[(.008,.32,450,3100,.036,210,.10),(.08+j,.38,110,1400,.047,94,.65),(.16,.18,650,3600,.022,550,.09)],.13)
 transient(f'event_burst_{i}',.88,[(.007,.96,90,8100,.050,87,.78),(.06,.50,500,5300,.12,130,.12),(.21,.25,150,2800,.07,91,.22),(.36+j,.21,110,1600,.08,84,.17),(.50,.14,240,3500,.11,110,.12)],.17)
 transient(f'event_land_{i}',.40,[(.008,.50,48,1200,.055,102,.64),(.068+j,.32,550,3100,.066,185,.16)],.13)
 transient(f'event_splash_{i}',.70,[(.01,.65,160,7800,.14,98,.22),(.13+j,.38,730,6400,.16,170,.13)],.13)
 transient(f'event_action_{i}',.23,[(.008,.24,150,1800,.045,140,.21),(.06,.34,640,4400,.059,380,.03)],.10)
 transient(f'event_hit_{i}',.29,[(.009,.51,60,1200,.060,95,.52),(.074,.18,620,3900,.027,245,.07)],.12)
for name,parts in {
 'enter':[(.01,.34,600,3600,.028,260,.18),(.075,.33,140,1150,.068,98,.47)],
 'exit':[(.008,.36,690,4200,.028,350,.13),(.09,.20,200,2000,.06,110,.26)],
 'jump':[(.009,.20,320,3200,.068,160,.07)],
 'lock':[(.01,.51,790,4900,.021,670,.14),(.075,.31,1100,5500,.025,820,.11)],
 'alert':[(.01,.27,120,1900,.06,530,.56)],
 'reward':[(.008,.14,600,2000,.05,735,.43)],
 'scan':[(.008,.11,500,2200,.04,610,.36)]
}.items():transient('event_'+name,.27,parts,.10)
# Single mono PCM bank: precise sample offsets; browser decodes once and slices cached buffers.
meta={};data=[];cursor=0
for name,(a,loop) in bank.items():
 # Guard-band on each side prevents browser resampling from bleeding into adjacent clips.
 pad=int(.012*SR)
 left=a[-pad:] if loop else np.zeros(pad,np.float32)
 right=a[:pad] if loop else np.zeros(pad,np.float32)
 meta[name]={'start':cursor+pad,'length':len(a),'loop':loop}
 data.extend([left,a,right]);cursor+=pad+len(a)+pad
whole=np.concatenate(data)
path=assets/'qafar-sfx-v2.wav'
with wave.open(str(path),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(whole,-.999,.999)*32767).astype('<i2').tobytes())
(root/'assets'/'qafar-sfx-index.js').write_text('/* Original QAFAR sample bank. Offsets are PCM frames at '+str(SR)+'Hz. */\nwindow.FrontierQafarSfxIndex='+json.dumps({'sampleRate':SR,'samples':meta},separators=(',',':'))+';\n')
print(f'{len(bank)} authored clips, {cursor/SR:.2f}s, {path.stat().st_size:,} bytes, peak={np.max(np.abs(whole)):.3f}, RMS={np.sqrt(np.mean(whole*whole)):.3f}')
for key in ['old4_idle','old4_load','smooth4_idle','diesel_idle','sport8_load','rubber_scrub','patrol_siren','foot_road_0','event_burst_0']:
 a=bank[key][0];print(key,'peak',round(float(np.max(abs(a))),3),'rms',round(float(np.sqrt(np.mean(a*a))),3))
