"""Generates the pixel-art dungeon textures + logo variants. Run: python3 tools/gen-assets.py
Needs Pillow + numpy. Source logo: assets/kndrx-logo-original.jpg (kept as-is)."""
import random, math
from PIL import Image, ImageDraw
import numpy as np
A='assets/'
random.seed(7)

# ---------- logo: white-on-transparent (threshold black -> alpha) ----------
src=Image.open(A+'kndrx-logo-original.jpg').convert('L')
a=np.asarray(src).astype(float)
ys,xs=np.where(a>40)
box=(max(xs.min()-12,0),max(ys.min()-12,0),min(xs.max()+12,a.shape[1]),min(ys.max()+12,a.shape[0]))
a=a[box[1]:box[3],box[0]:box[2]]
alpha=(np.clip((a-20)/180,0,1)*255).astype(np.uint8)
def tinted(alpha_arr,rgb):
    o=np.zeros(alpha_arr.shape+(4,),np.uint8); o[...,0],o[...,1],o[...,2]=rgb; o[...,3]=alpha_arr; return Image.fromarray(o)
white=tinted(alpha,(255,255,255)); white.save(A+'kndrx-logo-white.png')
# pixelated variants (hard alpha) for the LCD badge / accents
def pix(w,rgb,name):
    h=round(white.height*w/white.width)
    al=white.split()[3].resize((w,h),Image.LANCZOS)
    al=al.point(lambda v:255 if v>60 else 0)
    tinted(np.asarray(al),rgb).save(A+name)
pix(78,(255,255,255),'kndrx-pixel-mini.png')
pix(132,(140,236,255),'kndrx-pixel-cyan.png')

# ---------- favicons ----------
def icon(size,name,pad=0.1):
    bg=Image.new('RGBA',(size,size),(5,12,26,255))
    d=ImageDraw.Draw(bg)
    d.rectangle([0,0,size-1,size-1],outline=(53,224,255,255),width=max(1,size//32))
    w=int(size*(1-2*pad)); h=round(white.height*w/white.width)
    lg=white.resize((w,h),Image.LANCZOS)
    bg.alpha_composite(lg,((size-w)//2,(size-h)//2))
    bg.save(A+name)
icon(32,'favicon-32.png',0.06); icon(48,'favicon-48.png',0.06); icon(180,'apple-touch-icon.png',0.08)

# ---------- brick tile 64x64 (display at 3x pixelated) ----------
def clamp(v): return max(0,min(255,int(v)))
bricks=[(14,29,51),(17,35,60),(11,24,43),(19,41,70),(13,27,48)]
img=Image.new('RGB',(64,64),(4,10,20)); px=img.load()
cells={}
for r in range(4):
    for c in range(2):
        cells[(r,c)]=random.choice(bricks)
for y in range(64):
    for x in range(64):
        r=y//16; off=(r%2)*16
        xx=(x-off)%64; c=xx//32
        bx=xx%32; by=y%16
        base=cells[(r,c)]
        if by==15 or bx==31: col=(4,10,20)          # mortar bottom/right
        elif by==0: col=tuple(clamp(v+34) for v in base)   # top highlight
        elif bx==0: col=tuple(clamp(v+22) for v in base)   # left highlight
        elif by==14 or bx==30: col=tuple(clamp(v-8) for v in base) # AO inner shadow
        else:
            n=random.randint(-5,5)
            if (x+y)%2==0 and random.random()<.18: n-=6   # dither speckle
            col=tuple(clamp(v+n) for v in base)
        px[x,y]=col
# cracks
for _ in range(7):
    x=random.randint(0,63); y=random.randint(0,63)
    for _ in range(random.randint(4,9)):
        px[x%64,y%64]=(6,14,26); x+=random.choice([-1,0,1]); y+=1
img.save(A+'tile-brick.png')

# ---------- grain tile ----------
g=Image.new('RGBA',(64,64)); gp=g.load()
for y in range(64):
    for x in range(64):
        v=random.random()
        gp[x,y]=(255,255,255,int(v*26)) if v>.5 else (0,0,0,int((1-v)*40))
g.save(A+'tile-grain.png')

# ---------- chain tile 16x32 ----------
ch=Image.new('RGBA',(16,32)); cp=ch.load()
def shade(t):  # t in [0,1] left->right
    steel=[(18,34,56),(60,96,132),(150,200,232),(88,132,170),(34,58,88),(10,20,36)]
    i=min(int(t*len(steel)),len(steel)-1); return steel[i]+(255,)
def ring(cy,rx,ry,th):
    for y in range(-ry-1,ry+2):
        for x in range(-rx-1,rx+2):
            d=math.hypot(x/ (rx+.5), y/(ry+.5))
            din=math.hypot(x/(rx-th+.5), y/(ry-th+.5))
            if d<=1 and din>=1:
                t=(x+rx)/(2*rx)
                cp[(8+x)%16,(cy+y)%32]=shade(t)
ring(8,6,10,3)      # face-on link
ring(24,2,10,2)     # edge-on link
ch.save(A+'tile-chain.png')

# ---------- torch sprite: 3 frames of 16x40 ----------
fr=Image.new('RGBA',(48,40)); fp=fr.load()
flames=[
 [(7,1),(6,3),(5,5),(4,7),(4,9),(4,10)],
 [(8,1),(7,3),(6,5),(4,7),(4,9),(4,10)],
 [(7,0),(7,2),(5,5),(4,7),(4,9),(4,10)],
]
for f,rows in enumerate(flames):
    ox=f*16
    # bracket + handle
    for y in range(22,40):
        for x in range(6,10):
            t=(x-6)/3; col=[(70,110,150),(140,190,225),(60,96,132),(20,36,58)][x-6]
            fp[ox+x,y]=col+(255,)
    for x in range(3,13):   # cup
        for y in range(18,22):
            fp[ox+x,y]=((110,160,200) if y==18 else (50,84,118) if y<21 else (14,26,44))+(255,)
    # flame layers: outer blue, mid cyan, core white
    top=17
    for layer,(col,shrink) in enumerate([((20,110,220),0),((53,224,255),1),((235,255,255),2)]):
        for i,(w,y0) in enumerate(rows):
            pass
    for yy in range(0,17):
        t=yy/16
        wmax=int(2+4*math.sin(min(t,1)*math.pi*.75+.2)); 
        wob=[0,1,0][f] if yy%3==0 else [0,0,1][f] if yy%4==1 else 0
        cx=8+(wob if yy<9 else 0)
        y=17-yy
        taper=max(0,(yy-9)/7.5) if yy>9 else 0
        hw=max(0,int(round(wmax*(1-taper*taper))))-(1 if f==1 and yy>12 else 0)
        for x in range(cx-hw,cx+hw+1):
            d=abs(x-cx)
            col=(20,110,220) if d>=hw-1 else (53,224,255) if d>=hw-3 or yy>11 else (235,255,255)
            if hw==0 and yy>14: continue
            fp[ox+x,y]=col+(255,)
fr.save(A+'sprite-torch.png')
print('assets ok')
