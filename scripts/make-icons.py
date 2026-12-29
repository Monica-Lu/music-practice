"""Original grand-piano app artwork; Python/Pillow only needed to regenerate."""
from PIL import Image, ImageDraw
from pathlib import Path
import math
ROOT=Path(__file__).resolve().parent.parent
S=1024
im=Image.new('RGB',(S,S))
px=im.load()
for y in range(S):
 for x in range(S):
  f=min(1, math.hypot((x-350)/1050,(y-210)/1050))
  px[x,y]=tuple(round(a+(b-a)*f) for a,b in zip((37,102,85),(12,44,40)))
d=ImageDraw.Draw(im)
# Soft shadow and grand piano body, drawn within the maskable safe zone.
d.ellipse((200,701,824,832),fill=(18,52,45))
# sampled Bézier curves for a smooth grand piano silhouette
def curve(a,b,c,e):
 return [(round((1-t)**3*a[0]+3*(1-t)**2*t*b[0]+3*(1-t)*t*t*c[0]+t**3*e[0]),round((1-t)**3*a[1]+3*(1-t)**2*t*b[1]+3*(1-t)*t*t*c[1]+t**3*e[1])) for t in [i/40 for i in range(41)]]
body=[(241,279)]+curve((241,279),(377,169),(564,181),(594,311))+curve((594,311),(612,402),(692,403),(735,465))+curve((735,465),(824,590),(729,659),(666,659))+[(241,659)]
d.polygon(body,fill=(201,221,201));d.line(body+[body[0]],fill=(239,244,224),width=8,joint='curve')
d.line(curve((266,285),(382,214),(507,217),(550,310)),fill=(239,244,224),width=8)
# piano keyboard and casing
d.rounded_rectangle((220,623,799,787),radius=23,fill=(229,236,218))
d.rounded_rectangle((230,632,789,776),radius=16,fill=(251,249,232))
n=10;w=559/n
for i in range(1,n):d.line((int(230+i*w),635,int(230+i*w),774),fill=(104,132,115),width=3)
for i in [1,2,4,5,6,8,9]:
 x=int(230+i*w);d.rounded_rectangle((x-17,631,x+17,721),radius=7,fill=(25,56,50))
d.rounded_rectangle((239,617,780,643),radius=8,fill=(51,94,79))
for name,size in [('app-icon.png',512),('apple-touch-icon.png',180),('icon-192.png',192),('icon-512.png',512),('favicon.png',48)]:
 dest=ROOT/'assets'/name if name=='app-icon.png' else ROOT/'web-public'/name
 dest.parent.mkdir(exist_ok=True)
 im.resize((size,size),Image.Resampling.LANCZOS).save(dest,optimize=True)
