"""Generate the Android launcher icons and splash screens from the app mark.

The mark is the same dumbbell used in public/icon.svg: dark field, lime line art.
Geometry is expressed in the 512-unit space of that SVG and scaled per target.
"""
from PIL import Image, ImageDraw
import glob
import os

BG = (11, 13, 16)
ACCENT = (198, 242, 78)
SS = 4  # supersampling factor for smooth edges

# icon.svg geometry, in a 512 box
BAR = ((170, 256), (342, 256))
PLATES = [((170, 196), (170, 316)), ((342, 196), (342, 316))]
OUTER = [((120, 226), (120, 286)), ((392, 226), (392, 286))]
STROKE = 26
RADIUS = 96


def draw_mark(draw, size, scale=1.0, center=None, stroke=STROKE, color=ACCENT):
    """Draw the dumbbell centred in a `size` pixel box, scaled by `scale`."""
    k = size / 512.0 * scale
    cx, cy = center if center else (size / 2.0, size / 2.0)
    ox, oy = cx - 256 * k, cy - 256 * k

    def pt(p):
        return (ox + p[0] * k, oy + p[1] * k)

    w = max(1, int(round(stroke * k)))
    for seg in [BAR] + PLATES + OUTER:
        draw.line([pt(seg[0]), pt(seg[1])], fill=color, width=w)
        for p in seg:
            x, y = pt(p)
            r = w / 2.0
            draw.ellipse([x - r, y - r, x + r, y + r], fill=color)


def icon(size, shape="square", scale=1.0):
    """Launcher icon: dark field with the mark centred."""
    big = size * SS
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if shape == "round":
        d.ellipse([0, 0, big - 1, big - 1], fill=BG)
    else:
        d.rounded_rectangle([0, 0, big - 1, big - 1], radius=big * RADIUS / 512.0, fill=BG)
    draw_mark(d, big, scale=scale)
    return img.resize((size, size), Image.LANCZOS)


def foreground(size):
    """Adaptive-icon foreground layer: transparent, art inside the safe zone."""
    big = size * SS
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw_mark(ImageDraw.Draw(img), big, scale=0.95)
    return img.resize((size, size), Image.LANCZOS)


def splash(w, h):
    big_w, big_h = w * 2, h * 2
    img = Image.new("RGBA", (big_w, big_h), BG + (255,))
    d = ImageDraw.Draw(img)
    # soft lime glow behind the mark, echoing the app's top gradient
    glow = Image.new("RGBA", (big_w, big_h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    r = min(big_w, big_h) * 0.62
    cx, cy = big_w / 2, big_h / 2
    steps = 26
    for i in range(steps, 0, -1):
        f = i / steps
        a = int(26 * (1 - f) ** 2)
        rr = r * f
        gd.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=ACCENT + (a,))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)
    mark = min(big_w, big_h) * 0.42
    draw_mark(d, big_w, scale=(mark / 272.0) * 512.0 / big_w, center=(cx, cy))
    return img.resize((w, h), Image.LANCZOS).convert("RGB")


root = os.path.join(os.path.dirname(__file__), "..", "android", "app", "src", "main", "res")
DENSITY = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}

for name, f in DENSITY.items():
    d = os.path.join(root, f"mipmap-{name}")
    if not os.path.isdir(d):
        continue
    icon(round(48 * f), scale=1.2).save(os.path.join(d, "ic_launcher.png"))
    icon(round(48 * f), shape="round", scale=1.2).save(os.path.join(d, "ic_launcher_round.png"))
    foreground(round(108 * f)).save(os.path.join(d, "ic_launcher_foreground.png"))
    print("mipmap", name, "done")

for path in sorted(glob.glob(os.path.join(root, "drawable*", "splash.png"))):
    w, h = Image.open(path).size
    splash(w, h).save(path)
    print("splash", os.path.relpath(path, root), w, h)
