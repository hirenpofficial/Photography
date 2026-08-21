"""
Render a 1080x1920 advertisement reel as an MP4.

Sells a portfolio-website service to photographers: Rs 2,400 one-time setup,
then Rs 999/month. Uses the real photographs and design tokens from the
Photography project so the product shown on screen is the product sold.

Frames are generated with Pillow and piped straight into ffmpeg as raw video,
so no intermediate image files are written.
"""

import io
import json
import math
import os
import subprocess

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SITE = r"E:\project\Static Website\Photography"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "photography-website-reel.mp4")

W, H, FPS = 1080, 1920, 30

# Design tokens lifted from css/style.css so the ad matches the product.
CREAM = (250, 249, 247)
INK = (23, 23, 23)
BODY_INK = (37, 37, 37)
MUTED = (107, 107, 107)
ACCENT = (176, 141, 87)
DARK = (18, 18, 18)

F_DISPLAY = r"C:\Windows\Fonts\georgia.ttf"
F_DISPLAY_I = r"C:\Windows\Fonts\georgiai.ttf"
F_DISPLAY_B = r"C:\Windows\Fonts\georgiab.ttf"
F_BODY = r"C:\Windows\Fonts\arial.ttf"
F_BODY_B = r"C:\Windows\Fonts\arialbd.ttf"

# No brand, number or URL is burned into the video by request. The end card
# carries the offer only, leaving contact details for the caption or a later
# edit — which is also the safer default for something that gets posted.

_font_cache = {}


def font(path, size):
    key = (path, size)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(path, size)
    return _font_cache[key]


# ------------------------------------------------------------------ easing --

def ease(t):
    """Smooth in/out, clamped."""
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def ease_out(t):
    t = max(0.0, min(1.0, t))
    return 1 - pow(1 - t, 3)


# ------------------------------------------------------------------ photos --

_photo_cache = {}


def photo(rel):
    if rel not in _photo_cache:
        with Image.open(os.path.join(SITE, rel)) as im:
            _photo_cache[rel] = im.convert("RGB").copy()
    return _photo_cache[rel]


ZOOM_MAX = 1.32
_base_cache = {}


def _base(rel):
    """Photo pre-scaled once to cover the frame at maximum zoom."""
    if rel not in _base_cache:
        src = photo(rel)
        scale = max(W / src.width, H / src.height) * ZOOM_MAX
        _base_cache[rel] = src.resize(
            (max(int(W * ZOOM_MAX), int(src.width * scale)),
             max(int(H * ZOOM_MAX), int(src.height * scale))), Image.LANCZOS)
    return _base_cache[rel]


def ken_burns(rel, t, zoom_from=1.12, zoom_to=1.26, drift=(0.0, 0.0)):
    """Fill the frame from a photograph, slowly pushing in.

    The expensive LANCZOS upscale happens once per photograph; each frame only
    crops a window and does one small resize, which is what makes an 850-frame
    render finish in minutes rather than hours.
    """
    base = _base(rel)
    z = zoom_from + (zoom_to - zoom_from) * t
    cw = min(base.width, int(W * ZOOM_MAX / z))
    ch = min(base.height, int(H * ZOOM_MAX / z))
    max_x, max_y = base.width - cw, base.height - ch
    x = int(max(0, min(max_x, max_x * (0.5 + drift[0] * (t - 0.5)))))
    y = int(max(0, min(max_y, max_y * (0.42 + drift[1] * (t - 0.5)))))
    win = base.crop((x, y, x + cw, y + ch))
    return win if win.size == (W, H) else win.resize((W, H), Image.BILINEAR)


_scrim_cache = {}


def scrim(im, top=0.55, bottom=0.86):
    """Vertical darkening so type stays readable over any photograph."""
    key = (round(top, 3), round(bottom, 3))
    if key not in _scrim_cache:
        grad = Image.new("L", (1, H))
        px = grad.load()
        for y in range(H):
            px[0, y] = int(255 * (top + (bottom - top) * (y / (H - 1.0))))
        _scrim_cache[key] = grad.resize((W, H))
    return Image.composite(Image.new("RGB", (W, H), (6, 6, 8)), im, _scrim_cache[key])


def veil(im, amount):
    """Blend the frame toward black; used for cross-fades."""
    if amount <= 0:
        return im
    return Image.blend(im, Image.new("RGB", im.size, (0, 0, 0)), min(1.0, amount))


# -------------------------------------------------------------------- text --

def tracked(draw, xy, text, fnt, fill, tracking=0, anchor_center=True, alpha=255):
    """Draw text with letter-spacing (Pillow has no tracking of its own)."""
    widths = [draw.textlength(ch, font=fnt) for ch in text]
    total = sum(widths) + tracking * max(0, len(text) - 1)
    x, y = xy
    if anchor_center:
        x -= total / 2
    colour = fill if alpha >= 255 else tuple(list(fill) + [alpha])
    for ch, w in zip(text, widths):
        draw.text((x, y), ch, font=fnt, fill=colour, anchor="lt")
        x += w + tracking
    return total


def wrap(draw, text, fnt, max_w):
    words, lines, cur = text.split(), [], ""
    for word in words:
        trial = (cur + " " + word).strip()
        if draw.textlength(trial, font=fnt) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def block(draw, text, fnt, fill, cy, max_w=880, leading=1.16, alpha=255, rise=0):
    lines = wrap(draw, text, fnt, max_w)
    lh = fnt.size * leading
    total = lh * len(lines)
    y = cy - total / 2 + rise
    for line in lines:
        colour = fill if alpha >= 255 else tuple(list(fill) + [alpha])
        draw.text((W / 2, y), line, font=fnt, fill=colour, anchor="mt")
        y += lh
    return total


def fit_font(draw, text, path, size, max_w):
    """Shrink a line until it fits, so it can never wrap into the next one."""
    while size > 20 and draw.textlength(text, font=font(path, size)) > max_w:
        size -= 2
    return font(path, size)


def stack(draw, items, cy, max_w=940, gap=18, alpha=255):
    """
    Draw centred lines as one measured column.

    Fixed per-line y-coordinates were the bug behind the overlapping text:
    a line that wrapped silently grew downward into its neighbour. Here every
    line is auto-fitted to one line and the column is laid out from its
    measured total height.
    """
    prepared = []
    for text, path, size, colour in items:
        f = fit_font(draw, text, path, size, max_w)
        prepared.append((text, f, colour, f.size * 1.05))
    total = sum(h for _, _, _, h in prepared) + gap * (len(prepared) - 1)
    y = cy - total / 2
    for text, f, colour, h in prepared:
        fill = colour if alpha >= 255 else tuple(list(colour) + [alpha])
        draw.text((W / 2, y), text, font=f, fill=fill, anchor="mt")
        y += h + gap
    return total


def layer(frame, painter):
    """Paint onto an RGBA layer so per-element opacity works."""
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    painter(ImageDraw.Draw(lay))
    return Image.alpha_composite(frame.convert("RGBA"), lay).convert("RGB")


# ----------------------------------------------- a mock-up of the real site --

def build_site_shot():
    """
    Compose a tall image that looks like the live site: hero, then the
    editorial category cards, then a masonry strip. Built from the project's
    own photographs and colours.
    """
    data = json.load(io.open(os.path.join(SITE, "data", "photography.json"), encoding="utf-8"))
    sw, sh = 900, 2600
    shot = Image.new("RGB", (sw, sh), CREAM)
    d = ImageDraw.Draw(shot)

    # --- hero -----------------------------------------------------------
    hero_h = 1180
    hero = photo(data["home"]["hero"]["image"])
    scale = max(sw / hero.width, hero_h / hero.height)
    hero = hero.resize((int(hero.width * scale), int(hero.height * scale)), Image.LANCZOS)
    hero = hero.crop((0, 0, sw, hero_h))
    grad = Image.new("L", (1, hero_h))
    gp = grad.load()
    for y in range(hero_h):
        f = y / (hero_h - 1.0)
        gp[0, y] = int(255 * (0.45 + 0.45 * f * f))
    hero = Image.composite(Image.new("RGB", (sw, hero_h), (8, 8, 10)), hero, grad.resize((sw, hero_h)))
    shot.paste(hero, (0, 0))

    # site header
    d.text((56, 62), "Aperture & Light", font=font(F_DISPLAY, 40), fill=(255, 255, 255))
    tracked(d, (56, 112), "PHOTOGRAPHY STUDIO", font(F_BODY, 15), (235, 232, 226), tracking=5, anchor_center=False)
    nav_x = sw - 56
    for label in ["CONTACT", "ABOUT", "PORTFOLIO", "HOME"][:4]:
        w = d.textlength(label, font=font(F_BODY, 17))
        nav_x -= w
        d.text((nav_x, 74), label, font=font(F_BODY, 17), fill=(240, 238, 234))
        nav_x -= 42

    tracked(d, (72, 780), "CAPTURING STORIES", font(F_BODY, 20), (226, 199, 154), tracking=7, anchor_center=False)
    d.text((66, 826), "That last", font=font(F_DISPLAY, 132), fill=(255, 255, 255))
    d.text((66, 962), "forever", font=font(F_DISPLAY_I, 132), fill=(226, 199, 154))

    # --- featured category cards ----------------------------------------
    y0 = hero_h + 96
    tracked(d, (72, y0), "WHAT WE PHOTOGRAPH", font(F_BODY, 19), ACCENT, tracking=6, anchor_center=False)
    d.text((66, y0 + 44), "Featured collections", font=font(F_DISPLAY, 76), fill=INK)

    cats = [c for c in data["categories"] if c.get("featured")][:2]
    cy = y0 + 172
    cw, ch = (sw - 132 - 28) // 2, 430
    for i, cat in enumerate(cats):
        cim = photo(cat["coverImage"])
        s = max(cw / cim.width, ch / cim.height)
        cim = cim.resize((int(cim.width * s), int(cim.height * s)), Image.LANCZOS)
        left = (cim.width - cw) // 2
        cim = cim.crop((left, 0, left + cw, ch))
        g2 = Image.new("L", (1, ch))
        g2p = g2.load()
        for y in range(ch):
            g2p[0, y] = int(255 * (0.12 + 0.62 * pow(y / (ch - 1.0), 2.2)))
        cim = Image.composite(Image.new("RGB", (cw, ch), (8, 8, 10)), cim, g2.resize((cw, ch)))
        x = 66 + i * (cw + 28)
        shot.paste(cim, (x, cy))
        d.text((x + 26, cy + ch - 104), cat["shortName"], font=font(F_DISPLAY, 52), fill=(255, 255, 255))
        d.text((x + 26, cy + ch - 44), cat.get("tagline", ""), font=font(F_BODY, 21), fill=(226, 222, 216))

    # --- masonry strip ---------------------------------------------------
    my = cy + ch + 104
    tracked(d, (72, my), "SELECTED WORK", font(F_BODY, 19), ACCENT, tracking=6, anchor_center=False)
    my += 54
    thumbs = []
    for cat in data["categories"]:
        for alb in cat["albums"]:
            for img in alb["images"]:
                thumbs.append(img["thumbnail"])
    cols, gap = 3, 16
    tw = (sw - 132 - gap * (cols - 1)) // cols
    heights = [round(tw * r) for r in (1.25, 0.78, 1.0)]
    col_y = [my] * cols
    for i in range(12):
        c = i % cols
        th = heights[(i // cols + c) % 3]
        tim = photo(thumbs[(i * 5) % len(thumbs)])
        s = max(tw / tim.width, th / tim.height)
        tim = tim.resize((int(tim.width * s), int(tim.height * s)), Image.LANCZOS)
        lft = (tim.width - tw) // 2
        top = int((tim.height - th) * 0.35)
        tim = tim.crop((lft, top, lft + tw, top + th))
        shot.paste(tim, (66 + c * (tw + gap), col_y[c]))
        col_y[c] += th + gap
    return shot


_site_shot = None


def site_shot():
    global _site_shot
    if _site_shot is None:
        _site_shot = build_site_shot()
    return _site_shot


_phone_parts = {}


def phone_frame(scroll, tilt=0.0):
    """A phone showing the site, scrolled to `scroll` px."""
    pw, ph, radius = 900, 1780, 74
    if not _phone_parts:
        mask = Image.new("L", (pw, ph), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, pw - 1, ph - 1), radius=radius, fill=255)
        shell = Image.new("RGBA", (pw + 26, ph + 26), (0, 0, 0, 0))
        ImageDraw.Draw(shell).rounded_rectangle(
            (0, 0, pw + 25, ph + 25), radius=radius + 13, fill=(28, 28, 30, 255))
        _phone_parts["mask"] = mask
        _phone_parts["shell"] = shell
        # One pre-scaled copy of the site mock-up at viewport width.
        shot = site_shot()
        vw = pw - 24
        _phone_parts["shot"] = shot.resize(
            (vw, int(shot.height * vw / shot.width)), Image.LANCZOS)

    shot = _phone_parts["shot"]
    vw, vh = pw - 24, ph - 24
    body = Image.new("RGB", (pw, ph), (250, 249, 247))
    top = int(max(0, min(shot.height - vh, scroll)))
    body.paste(shot.crop((0, top, vw, top + vh)), (12, 12))

    card = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    card.paste(body, (0, 0))
    card.putalpha(_phone_parts["mask"])

    out = _phone_parts["shell"].copy()
    out.alpha_composite(card, (13, 13))
    if tilt:
        out = out.rotate(tilt, resample=Image.BICUBIC, expand=True)
    return out


# ------------------------------------------------------------------ scenes --

# The first frame is what the platform offers as the cover thumbnail, so it has
# to read at postage-stamp size: strong silhouette, high contrast, and dark
# where the type sits. The previous opener was a pale, low-contrast frame that
# turned to mush as a thumbnail.
HOOK_A = "images/pre-wedding/cover.webp"      # rooftop silhouette, city at dusk
HOOK_B = "images/wedding/aarav-riya/05.webp"  # backlit couple at the altar
F1 = "images/maternity/the-waiting-room/01.webp"
F2 = "images/newborn/little-vihaan/02.webp"
F3 = "images/events/sangeet-nights/01.webp"


def scene_hook_a(t, u):
    a = int(255 * ease((t - 0.15) / 0.35))
    # Frame 0 becomes the cover thumbnail, and at that instant there is no text
    # to protect — so bring the darkening in with the words rather than sitting
    # it over the photograph from the start.
    k = a / 255.0
    frame = scrim(ken_burns(HOOK_A, u, 1.10, 1.22),
                  0.02 + 0.16 * k, 0.30 + 0.48 * k)

    def paint(d):
        stack(d, [("You shoot", F_DISPLAY, 104, (255, 255, 255)),
                  ("₹1,00,000 weddings.", F_DISPLAY, 104, (255, 255, 255))],
              cy=1250, alpha=a)
    return layer(frame, paint)


def scene_hook_b(t, u):
    frame = scrim(ken_burns(HOOK_B, u, 1.12, 1.24), 0.22, 0.82)
    a = int(255 * ease((t - 0.1) / 0.35))

    def paint(d):
        stack(d, [("Then send the photos", F_DISPLAY, 92, (245, 243, 240)),
                  ("as a Drive link.", F_DISPLAY_I, 92, ACCENT)],
              cy=1250, alpha=a)
    return layer(frame, paint)


def scene_turn(t, u):
    frame = Image.new("RGB", (W, H), CREAM)
    a = int(255 * ease(t / 0.35))
    rise = int(28 * (1 - ease_out(t / 0.5)))

    def paint(d):
        tracked(d, (W / 2, 700), "THE PROBLEM", font(F_BODY, 30), ACCENT, tracking=11, alpha=a)
        stack(d, [("Clients judge your website", F_DISPLAY, 92, INK),
                  ("before they judge", F_DISPLAY, 92, INK),
                  ("your photographs.", F_DISPLAY_I, 92, ACCENT)],
              cy=1120 + rise, alpha=a)
    return layer(frame, paint)


def scene_product(t, u, dur):
    frame = Image.new("RGB", (W, H), (16, 16, 18))
    scroll = ease(min(1.0, max(0.0, (t - 0.4) / (dur - 0.9)))) * 1500
    ph = phone_frame(scroll)
    target_w = 760
    ph = ph.resize((target_w, int(ph.height * target_w / ph.width)), Image.BILINEAR)
    rise = int(70 * (1 - ease_out(t / 0.55)))
    frame_rgba = frame.convert("RGBA")
    frame_rgba.alpha_composite(ph, ((W - ph.width) // 2, 300 + rise))
    frame = frame_rgba.convert("RGB")
    a = int(255 * ease((t - 0.15) / 0.35))

    def paint(d):
        tracked(d, (W / 2, 150), "THE FIX", font(F_BODY, 30), ACCENT, tracking=11, alpha=a)
        block(d, "A real portfolio website", font(F_DISPLAY, 70), (255, 255, 255), 232, alpha=a)
    return layer(frame, paint)


FEATURES = [
    (F1, "Galleries by category", "Wedding, maternity, newborn — organised."),
    (F3, "WhatsApp built in", "Enquiries land in your chats."),
    (F2, "You add the photos", "No developer. No waiting."),
]


def scene_features(t, u, dur):
    slot = dur / len(FEATURES)
    idx = min(len(FEATURES) - 1, int(t / slot))
    local = (t - idx * slot) / slot
    rel, title, sub = FEATURES[idx]
    frame = scrim(ken_burns(rel, local, 1.14, 1.24), 0.20, 0.86)
    a = int(255 * min(ease(local / 0.22), ease((1 - local) / 0.18)))
    rise = int(24 * (1 - ease_out(local / 0.35)))

    def paint(d):
        tracked(d, (W / 2, 1035 + rise), "0%d" % (idx + 1), font(F_DISPLAY, 44), ACCENT,
                tracking=4, alpha=a)
        stack(d, [(title, F_DISPLAY, 88, (255, 255, 255))], cy=1200 + rise, alpha=a)
        block(d, sub, font(F_BODY, 38), (224, 221, 216), 1330 + rise, max_w=820, alpha=a)
    return layer(frame, paint)


def scene_price(t, u):
    frame = Image.new("RGB", (W, H), CREAM)
    a1 = int(255 * ease(t / 0.32))
    a2 = int(255 * ease((t - 0.42) / 0.32))
    a3 = int(255 * ease((t - 0.84) / 0.32))
    r1 = int(26 * (1 - ease_out(t / 0.45)))
    r2 = int(26 * (1 - ease_out((t - 0.42) / 0.45)))

    def paint(d):
        tracked(d, (W / 2, 470), "SIMPLE PRICING", font(F_BODY, 30), ACCENT, tracking=11, alpha=a1)
        d.line((300, 900, 780, 900), fill=(226, 221, 212, a2), width=2)

        block(d, "\u20b92,400", font(F_DISPLAY, 168), INK, 690 + r1, alpha=a1)
        block(d, "one-time setup", font(F_BODY, 42), MUTED, 820 + r1, alpha=a1)

        block(d, "\u20b9999", font(F_DISPLAY, 168), INK, 1080 + r2, alpha=a2)
        block(d, "per month after that", font(F_BODY, 42), MUTED, 1210 + r2, alpha=a2)

        block(d, "Hosting, updates and unlimited", font(F_BODY, 38), BODY_INK, 1420, max_w=860, alpha=a3)
        block(d, "photo changes included.", font(F_BODY, 38), BODY_INK, 1470, max_w=860, alpha=a3)
    return layer(frame, paint)


def scene_cta(t, u):
    frame = veil(scrim(ken_burns(HOOK_A, u, 1.20, 1.30), 0.34, 0.88), 0.22)
    a = int(255 * ease(t / 0.32))
    a2 = int(255 * ease((t - 0.38) / 0.32))

    def paint(d):
        stack(d, [("Your work deserves", F_DISPLAY, 84, (255, 255, 255)),
                  ("a proper home.", F_DISPLAY_I, 84, ACCENT)],
              cy=860, alpha=a)

        d.rounded_rectangle((228, 1120, 852, 1262), radius=8, fill=(255, 255, 255, a2))
        tracked(d, (W / 2, 1170), "DM TO GET STARTED", font(F_BODY_B, 36), INK, tracking=5, alpha=a2)

        tracked(d, (W / 2, 1350), "PORTFOLIO WEBSITES FOR PHOTOGRAPHERS",
                font(F_BODY, 26), (222, 218, 212), tracking=6, alpha=a2)
    return layer(frame, paint)


SCENES = [
    ("hook_a", 2.0, scene_hook_a),
    ("hook_b", 1.8, scene_hook_b),
    ("turn", 2.0, scene_turn),
    ("product", 4.0, scene_product),
    ("features", 3.9, scene_features),
    ("price", 3.2, scene_price),
    ("cta", 2.4, scene_cta),
]

FADE = 0.15


def render():
    total = sum(s[1] for s in SCENES)
    frames = int(total * FPS)
    exe = imageio_ffmpeg.get_ffmpeg_exe()
    # ffmpeg chatters on stderr throughout the encode. Left as a PIPE that
    # nobody drains, its buffer fills, ffmpeg blocks, and our writes deadlock —
    # so send it to a log file instead.
    log_path = os.path.join(os.path.dirname(OUT), "ffmpeg.log")
    log = open(log_path, "wb")
    proc = subprocess.Popen(
        [exe, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
         "-s", "%dx%d" % (W, H), "-r", str(FPS), "-i", "-",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "21",
         "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT],
        stdin=subprocess.PIPE, stdout=log, stderr=log)

    print("rendering %.1fs (%d frames)" % (total, frames))
    for i in range(frames):
        now = i / float(FPS)
        acc = 0.0
        for name, dur, fn in SCENES:
            if now < acc + dur or name == SCENES[-1][0]:
                t = now - acc
                u = min(1.0, max(0.0, t / dur))
                if fn in (scene_product, scene_features):
                    frame = fn(t, u, dur)
                else:
                    frame = fn(t, u)
                # short dip to black between scenes
                if t < FADE and acc > 0:
                    frame = veil(frame, 1 - t / FADE)
                elif dur - t < FADE and name != SCENES[-1][0]:
                    frame = veil(frame, 1 - (dur - t) / FADE)
                proc.stdin.write(frame.tobytes())
                break
            acc += dur
        if i % 60 == 0:
            print("  %3d%%" % (100 * i // frames), flush=True)

    proc.stdin.close()
    proc.wait()
    log.close()
    if proc.returncode != 0:
        print(io.open(log_path, encoding="utf-8", errors="replace").read()[-1500:])
    print("done ->", OUT, os.path.getsize(OUT) if os.path.exists(OUT) else "FAILED")


if __name__ == "__main__":
    render()
