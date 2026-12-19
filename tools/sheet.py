# usage: python3 tools/sheet.py outdir sheet.jpg [cols] [cellw]
import sys, glob
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 3; cw = int(sys.argv[4]) if len(sys.argv) > 4 else 360
fs = sorted(glob.glob(d + '/f_*.jpg'))
ims = [Image.open(f) for f in fs]; ch = int(cw * 16 / 9)
rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * cw, rows * ch), 'black'); dr = ImageDraw.Draw(S)
for i, (f, im) in enumerate(zip(fs, ims)):
    x, y = i % cols * cw, i // cols * ch; S.paste(im.resize((cw, ch)), (x, y))
    dr.text((x + 6, y + 6), '%.2fs' % (int(f[-9:-4]) / 30), fill='red')
S.save(out, quality=88)
