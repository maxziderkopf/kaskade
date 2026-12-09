"""KASKADE – App-Symbole fürs Handy (Startbildschirm) zeichnen.   Start:  python tools/icons.py
Fünf glänzende Blöcke wie das Logo im Menü, auf dunklem Petrol-Grund."""
import pathlib
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'icons'
OUT.mkdir(exist_ok=True)

BG_TOP, BG_BOT = (15, 37, 43), (5, 12, 14)
BLOCKS = [('#ff5d8f', 0, 0), ('#ffc53d', 1, 0), ('#45d6a0', 1, 1), ('#33c9e6', 2, 1), ('#9d7bff', 2, 2)]


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def shade(c, a):
    return tuple(round(v + (255 - v) * a) if a >= 0 else round(v * (1 + a)) for v in c)


def vgrad(w, h, top, bot):
    g = Image.new('RGB', (1, h))
    for y in range(h):
        t = y / max(1, h - 1)
        g.putpixel((0, y), tuple(round(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    return g.resize((w, h))


def block(size, color):
    """ein Block wie im Spiel: Verlauf, Glanz oben, Schatten unten, runde Ecken"""
    c = rgb(color)
    r = round(size * 0.2)
    body = vgrad(size, size, shade(c, 0.2), shade(c, -0.2))
    body = Image.blend(body, Image.new('RGB', (size, size), c), 0.35)
    layer = body.convert('RGBA')
    gloss = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(gloss)
    for y in range(size // 2):
        gd.line([(0, y), (size, y)], fill=(255, 255, 255, round(90 * (1 - y / (size / 2)))))
    for y in range(size - size * 3 // 10, size):
        k = (y - (size - size * 3 // 10)) / (size * 0.3)
        gd.line([(0, y), (size, y)], fill=(0, 0, 0, round(56 * k)))
    layer = Image.alpha_composite(layer, gloss)
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], r, fill=255)
    layer.putalpha(mask)
    rim = ImageDraw.Draw(layer)
    lw = max(1, round(size * 0.035))
    rim.rounded_rectangle([lw // 2, lw // 2, size - 1 - lw // 2, size - 1 - lw // 2], r, outline=(255, 255, 255, 42), width=lw)
    return layer


def icon(px, logo_frac, rounded):
    S = px * 4  # groß zeichnen, dann verkleinern = glatte Kanten
    img = vgrad(S, S, BG_TOP, BG_BOT).convert('RGBA')
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([S * 0.15, S * 0.1, S * 0.85, S * 0.8], fill=(51, 201, 230, 70))
    img = Image.alpha_composite(img, glow.filter(ImageFilter.GaussianBlur(S * 0.12)))
    L = S * logo_frac
    cell = L / 3
    ox, oy = (S - L) / 2, (S - L) / 2
    gap = cell * 0.06
    shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    for _, x, y in BLOCKS:
        x0, y0 = ox + x * cell + gap, oy + y * cell + gap + S * 0.02
        sd.rounded_rectangle([x0, y0, x0 + cell - 2 * gap, y0 + cell - 2 * gap], cell * 0.2, fill=(0, 0, 0, 140))
    img = Image.alpha_composite(img, shadow.filter(ImageFilter.GaussianBlur(S * 0.02)))
    for col, x, y in BLOCKS:
        b = block(round(cell - 2 * gap), col)
        img.alpha_composite(b, (round(ox + x * cell + gap), round(oy + y * cell + gap)))
    if rounded:
        m = Image.new('L', (S, S), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, S - 1, S - 1], S * 0.22, fill=255)
        img.putalpha(m)
    return img.resize((px, px), Image.LANCZOS)


for name, px, frac, rounded in [
    ('icon-192.png', 192, 0.62, False),
    ('icon-512.png', 512, 0.62, False),
    ('icon-maskable-512.png', 512, 0.5, False),  # Android schneidet Kreise/Formen aus: Logo kleiner in der Mitte
    ('apple-touch-icon.png', 180, 0.6, False),
    ('favicon-64.png', 64, 0.8, True),
]:
    icon(px, frac, rounded).save(OUT / name, optimize=True)
    print(OUT / name)
