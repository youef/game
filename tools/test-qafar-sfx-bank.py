"""Validate the shipped PCM bank, indexes, guards and clipping."""
import json,re,wave,array,pathlib,sys,math
r=pathlib.Path(__file__).resolve().parents[1]
s=(r/'assets/qafar-sfx-index.js').read_text()
j=json.loads(re.search(r'window\.FrontierQafarSfxIndex=(\{.*\});',s,re.S).group(1))
with wave.open(str(r/'assets/audio/qafar-sfx-v2.wav'),'rb') as w:
 assert w.getnchannels()==1 and w.getsampwidth()==2 and w.getframerate()==j['sampleRate']
 n=w.getnframes();pcm=array.array('h',w.readframes(n))
if sys.byteorder!='little':pcm.byteswap()
assert len(j['samples'])==77
assert max(abs(x) for x in pcm)<32700
end=0
for name,m in j['samples'].items():
 a,b=m['start'],m['start']+m['length'];assert a>=end and b<=n and m['length']>1000,name
 x=pcm[a:b];rms=math.sqrt(sum(v*v for v in x)/len(x))/32768;assert rms>.005,name
 if m['loop']:assert abs(x[0]-x[-1])<2,name
 end=b
print('PASS 77 authored clips, mono PCM, sample guards, valid ranges, no clipping')
