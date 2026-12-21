"""Regenerates all Android icon + splash resources into resources/android/res (needs Pillow)."""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'resources', 'android', 'res')
FONT_CANDIDATES = ['/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf']
def font(size):
    for f in FONT_CANDIDATES:
        if os.path.exists(f): return ImageFont.truetype(f, size)
    return ImageFont.load_default()

def doors(size, scale=1.0, bg=None):
    S = size
    im = Image.new('RGBA', (S, S), bg or (0, 0, 0, 0))
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    w, h = int(S * 0.56 * scale), int(S * 0.70 * scale)
    x0, y0 = (S - w) // 2, int(S * 0.20 + (S * 0.70 - h) / 2)
    # red slit glow
    g.rectangle([S // 2 - 6, y0, S // 2 + 6, y0 + h], fill=(255, 30, 30, 255))
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.03))
    im = Image.alpha_composite(im, glow)
    d = ImageDraw.Draw(im)
    d.rectangle([x0 - 8, y0 - 8, x0 + w + 8, y0 + h + 8], fill=(24, 26, 28, 255))
    half = w // 2 - 4
    for i, xx in enumerate([x0 + 2, x0 + w // 2 + 4]):
        d.rectangle([xx, y0, xx + half, y0 + h], fill=(120, 126, 130, 255))
        for k in range(0, half, 9):
            d.line([xx + k, y0, xx + k, y0 + h], fill=(104, 110, 114, 255), width=2)
        d.rectangle([xx, y0, xx + half, y0 + h], outline=(40, 44, 46, 255), width=3)
    d.rectangle([S // 2 - 4, y0, S // 2 + 4, y0 + h], fill=(190, 20, 20, 255))
    # display with 13
    dw, dh = int(S * 0.24 * scale), int(S * 0.11 * scale)
    d.rectangle([S // 2 - dw // 2, y0 - dh - 14, S // 2 + dw // 2, y0 - 14], fill=(18, 6, 0, 255), outline=(60, 60, 60, 255), width=3)
    f = font(int(dh * 0.85)); t = '13'
    bb = d.textbbox((0, 0), t, font=f)
    d.text((S // 2 - (bb[2] - bb[0]) // 2 - bb[0], y0 - dh - 14 + (dh - (bb[3] - bb[1])) // 2 - bb[1]), t, font=f, fill=(255, 138, 42, 255))
    return im

def master_bg(S):
    im = Image.new('RGBA', (S, S), (13, 5, 5, 255))
    v = Image.new('L', (S, S), 0); ImageDraw.Draw(v).ellipse([-S * .2, -S * .2, S * 1.2, S * 1.2], fill=255)
    v = v.filter(ImageFilter.GaussianBlur(S * .18))
    red = Image.new('RGBA', (S, S), (70, 8, 10, 255))
    return Image.composite(red, im, v)

def save(im, rel):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True); im.save(p)

fg = doors(1024, 0.86)
legacy = Image.alpha_composite(master_bg(1024), doors(1024, 1.0))
dens = {'mdpi': (48, 108), 'hdpi': (72, 162), 'xhdpi': (96, 216), 'xxhdpi': (144, 324), 'xxxhdpi': (192, 432)}
for d, (ic, adp) in dens.items():
    save(fg.resize((adp, adp), Image.LANCZOS), f'mipmap-{d}/ic_launcher_foreground.png')
    sq = legacy.resize((ic, ic), Image.LANCZOS)
    save(sq, f'mipmap-{d}/ic_launcher.png')
    mask = Image.new('L', (ic, ic), 0); ImageDraw.Draw(mask).ellipse([0, 0, ic - 1, ic - 1], fill=255)
    rd = Image.new('RGBA', (ic, ic), (0, 0, 0, 0)); rd.paste(sq, (0, 0), mask)
    save(rd, f'mipmap-{d}/ic_launcher_round.png')
legacy.convert('RGB').save(os.path.join(os.path.dirname(__file__), '..', 'assets', 'icon.png'))

def splash(w, h):
    im = Image.new('RGB', (w, h), (0, 0, 0)); d = ImageDraw.Draw(im)
    glow = Image.new('RGB', (w, h), (0, 0, 0)); gd = ImageDraw.Draw(glow)
    gd.rectangle([w // 2 - 4, 0, w // 2 + 4, h], fill=(150, 10, 10)); glow = glow.filter(ImageFilter.GaussianBlur(min(w, h) * .04))
    im = Image.blend(im, glow, 0.9); d = ImageDraw.Draw(im)
    fs = int(min(w, h) * 0.09); f = font(fs)
    for i, word in enumerate(['THE', 'ELEVATOR']):
        t = ' '.join(word); bb = d.textbbox((0, 0), t, font=f)
        d.text(((w - (bb[2] - bb[0])) // 2 - bb[0], int(h * 0.38 + i * fs * 1.3)), t, font=f, fill=(216, 208, 192))
    return im

sizes = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
save(splash(480, 320), 'drawable/splash.png')
for dname, k in sizes.items():
    save(splash(int(480 * k), int(320 * k)), f'drawable-land-{dname}/splash.png')
    save(splash(int(320 * k), int(480 * k)), f'drawable-port-{dname}/splash.png')
print('icons + splash generated')
