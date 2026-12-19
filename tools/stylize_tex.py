# Stylised "toy stickman" body textures: skin -> white vinyl, plus per-character recolours (Alto green hoodie, boss navy suit + burgundy tie)
import numpy as np, glob, os, sys
from scipy import ndimage
from PIL import Image
def hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; mx = a.max(-1); mn = a.min(-1); d = mx - mn + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, np.where(mx > 0, d / (mx + 1e-6), 0), mx
def ss(e0, e1, x): t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
def skin_mask(a, h0=4, v0=0.36, s1=0.62):
    h, s, v = hsv(a); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = ss(h0, h0 + 6, h) * (1 - ss(30, 38, h)) * ss(0.16, 0.24, s) * (1 - ss(s1, s1 + 0.1, s)) * ss(v0, v0 + 0.1, v) * ss(0.12, 0.2, r - b) * (r > g)
    return m
def to_white(a, m):
    lum = a @ np.array([0.3, 0.55, 0.15]); ref = np.median(lum[m > 0.6]) if (m > 0.6).sum() > 100 else 0.6
    w = np.clip(lum / ref, 0.55, 1.15)[..., None] * np.array([0.93, 0.92, 0.9])
    return a * (1 - m[..., None]) + np.clip(w, 0, 1) * m[..., None]
def recolor(a, mask, rgb, keep=0.9):   # keep luminance detail, new chroma
    lum = (a @ np.array([0.3, 0.55, 0.15]))[..., None]; ref = np.median(lum[mask > 0.6]) if (mask > 0.6).sum() > 50 else 0.5
    col = np.clip(np.array(rgb) * (lum / ref) ** keep, 0, 1)
    return a * (1 - mask[..., None]) + col * mask[..., None]
out = {}
for f in sorted(glob.glob('assets/rb/*/*_body_color.jpg')):
    av = f.split('/')[2]; a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255
    kw = {'Business_Female_01': dict(v0=0.2, s1=0.8), 'Female_Adult_05': dict(h0=12)}.get(av, {})
    m = skin_mask(a, **kw)
    if av == 'Male_Adult_10': a = recolor(a, m, (0.94, 0.79, 0.68), 0.6)   # Alto keeps warm skin (animated-feature look)
    else: a = to_white(a, m)
    h, s, v = hsv(a)
    if av == 'Male_Adult_10':     # red hoodie -> green hoodie
        red = ((h < 15) | (h > 340)) * ss(0.35, 0.5, s) * ss(0.15, 0.25, v)
        a = recolor(a, red, (0.25, 0.43, 0.24), 0.85)
        # tracksuit -> plain pullover hoodie (owner reference): paint out the sleeve / shoulder stripes, zip and pocket zips
        H = a.shape[0]; yy, xx = np.mgrid[0:H, 0:H] / H; h, s_, v = hsv(a)
        green = (h > 80) & (h < 170) & (s_ > 0.25)
        region = ((xx > 0.31) & (xx < 0.67) & (yy > 0.42) & (yy < 0.87)) | (((xx < 0.31) | (xx > 0.69)) & (yy > 0.42) & (yy < 0.84))
        bad = ndimage.binary_dilation(region & ~green, iterations=7) & region
        good = (~bad) & green; w = good.astype(np.float32)
        fill = ndimage.gaussian_filter(a * w[..., None], (22, 22, 0)) / np.maximum(ndimage.gaussian_filter(w, 22), 1e-4)[..., None]
        grain = ndimage.gaussian_filter(np.random.RandomState(4).rand(H, H).astype(np.float32), 1.2)[..., None]
        a = np.where(bad[..., None], np.clip(fill * (0.94 + 0.12 * grain), 0, 1), a)
    if av == 'Business_Male_03':  # black suit -> dark navy, teal tie -> burgundy
        teal = (h > 140) * (h < 215) * ss(0.12, 0.25, s) * (v > 0.1)
        a = recolor(a, teal, (0.42, 0.06, 0.11), 0.9); h, s, v = hsv(a)
        dark = (v < 0.42) * (1 - ss(0.2, 0.32, s))
        a = recolor(a, dark, (0.1, 0.12, 0.2), 1.0)
    dst = f.replace('_body_color.jpg', '_body_color_sty.jpg')
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(dst, quality=92); out[av] = dst
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((256, 256)).save(f'{sys.argv[1]}/{av}.jpg')
print(len(out))
