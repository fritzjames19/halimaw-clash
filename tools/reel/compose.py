"""Step 2: compose the 1080x1920 reel from grabbed game frames. Usage: compose.py [frame ...]  (no args = full render to reel_silent.mp4)"""
import cv2, json, math, os, random, subprocess, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 1080, 1920; FPS = 30
META = json.load(open(os.path.join(HERE, 'meta.json')))[:600]
COL = {'bakunawa': (79, 208, 255), 'santelmo': (255, 122, 42), 'sirena': (47, 224, 200), 'kapre': (214, 164, 90), 'tikbalang': (170, 110, 255), 'tiktik': (255, 77, 109)}
TOP = ['WALANG AWA.', '8 HALIMAW.', '8 SUPERS.', 'BLOCK. DODGE. PARRY.', 'ONLINE 1v1.', 'PILIIN ANG HALIMAW MO.']
NAME = {'bakunawa': 'BAKUNAWA', 'santelmo': 'SANTELMO', 'sirena': 'SIRENA', 'kapre': 'KAPRE', 'tikbalang': 'TIKBALANG', 'tiktik': 'TIKTIK'}
GOLD = (255, 200, 60)
SPR = {k: np.array(Image.open(os.path.join(HERE, '../../site/assets/fighters/%s.webp' % k)).convert('RGBA')) for k in COL}
_f = {}
def font(w, s):
    k = (w, s)
    if k not in _f: _f[k] = ImageFont.truetype(os.path.join(HERE, 'bs%s.ttf' % w), s)
    return _f[k]
_t = {}
def textimg(txt, size, col, w='900', maxw=None):
    k = (txt, size, col, w, maxw)
    if k in _t: return _t[k]
    f = font(w, size); bb = f.getbbox(txt)
    if maxw and bb[2] - bb[0] > maxw: size = int(size * maxw / (bb[2] - bb[0])); f = font(w, size); bb = f.getbbox(txt)
    pad = 30; im = Image.new('RGBA', (bb[2] - bb[0] + pad * 2, bb[3] - bb[1] + pad * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for dx, dy in ((0, 8), (0, 0)):
        d.text((pad - bb[0] + dx, pad - bb[1] + dy), txt, font=f, fill=(0, 0, 0, 255) if dy else col + (255,), stroke_width=8 if dy else 0, stroke_fill=(0, 0, 0, 255))
    d.text((pad - bb[0], pad - bb[1]), txt, font=f, fill=col + (255,), stroke_width=0)
    a = np.array(im); _t[k] = a; return a
def blit(dst, src, cx, cy, scale=1.0, alpha=1.0):
    if scale != 1.0: src = cv2.resize(src, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_LINEAR)
    h, w = src.shape[:2]; x0, y0 = int(cx - w / 2), int(cy - h / 2)
    X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + h)
    if X0 >= X1 or Y0 >= Y1: return
    s = src[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0].astype(np.float32); a = (s[..., 3:4] / 255.0) * alpha
    dst[Y0:Y1, X0:X1] = dst[Y0:Y1, X0:X1] * (1 - a) + s[..., :3] * a
def back(t): c = t - 1; return 1 + 2.4 * c ** 3 + 1.4 * c ** 2
def glowify(sp, col, r=40):
    a = cv2.GaussianBlur(sp[..., 3], (0, 0), r); g = np.zeros_like(sp); g[..., 0], g[..., 1], g[..., 2] = col; g[..., 3] = np.clip(a * 1.6, 0, 255); return g
GL = {}
def sprite_with_glow(k, hh):
    if (k, hh) in GL: return GL[(k, hh)]
    sp = cv2.resize(SPR[k], (int(hh * 512 / 768), hh), interpolation=cv2.INTER_AREA); pad = 90
    big = cv2.copyMakeBorder(sp, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0)); g = glowify(big, COL[k], 36)
    GL[(k, hh)] = (big, g); return GL[(k, hh)]
rng = random.Random(7); BGC = {}
def background(game, col, n):
    small = cv2.resize(game, (192, 108), interpolation=cv2.INTER_AREA)
    s = cv2.resize(small[:, 30:162], (108, 192)); s = cv2.GaussianBlur(s, (0, 0), 3); bg = cv2.resize(s, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) * 0.55
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); cx = W / 2 + math.sin(n / 14) * 140; cy = 760
    rad = np.clip(1 - np.hypot(xx - cx, (yy - cy) * 0.8) / 900, 0, 1) ** 2
    for i in range(3): bg[..., i] += rad * col[i] * 0.55
    return bg
def clip_of(n): return META[n]
def frame(n, game):
    m = META[n]; k = m['f']; outro = m['outro'] == 1
    if not outro:
        fid = m['id']; col = COL[fid]; bg = background(game, col, n)
        # pulsing speed streaks
        for i in range(14):
            x = (i * 173 + n * (9 + i % 5)) % (W + 200) - 100; cv2.line(bg, (x, 0), (x - 160, H), tuple(float(c) * 0.10 for c in col), 3 + i % 4)
        # fighter looming behind the screen
        hh = 1150; big, g = sprite_with_glow(fid, hh); side = -150 if m['clip'] % 2 == 0 else 150
        rise = min(1.0, k / 7.0); off = (1 - back(rise)) * -1 * 0 + (1 - min(1, k / 9.0)) * 220
        bgf = bg
        gb = g.copy(); blit(bgf, gb, W / 2 + side, 880 + off, 1.0, 0.9); blit(bgf, big, W / 2 + side, 880 + off, 1.0, 1.0)
        # game frame, punch zoom + shake
        z = 1.0 + 0.16 * max(0, 1 - k / 7.0) ** 2 + (0.05 if 54 <= k <= 60 else 0)
        fw = int(W * z); fgm = cv2.resize(game, (fw, int(fw * 540 / 960)), interpolation=cv2.INTER_LINEAR)
        sh = 0 if k > 10 and not (54 <= k <= 64) else 22 * (1 - (k % 100 if k <= 10 else (k - 54) / 10.0) / 10.0 if k <= 10 else 1 - (k - 54) / 10.0)
        dx, dy = int(rng.uniform(-sh, sh)), int(rng.uniform(-sh, sh)); cy0 = 915 + dy; x0 = int((W - fw) / 2) + dx; y0 = int(cy0 - fgm.shape[0] / 2)
        fh = fgm.shape[0]; ys0, ys1 = max(0, y0), min(H, y0 + fh); xs0, xs1 = max(0, x0), min(W, x0 + fw)
        # glow border
        cv2.rectangle(bg, (x0 - 6, y0 - 6), (x0 + fw + 6, y0 + fh + 6), tuple(float(c) for c in col), 12)
        if ys1 > ys0 and xs1 > xs0: bg[ys0:ys1, xs0:xs1] = fgm[ys0 - y0:ys1 - y0, xs0 - x0:xs1 - x0].astype(np.float32)
        # top hook text (slam)
        t = min(1.0, k / 8.0); sc = back(t) * 1.0 if t < 1 else 1.0; ta = textimg(TOP[m['clip']], 150, (255, 255, 255), '900', 980)
        blit(bg, ta, W / 2, 150, 0.7 + 0.3 * sc + (1 - t) * 0.9, min(1, k / 3.0))
        tb = textimg('HALIMAW CLASH', 60, GOLD, '800', 700); blit(bg, tb, W / 2, 262, 1.0, 1.0)
        # name + super tag
        nm = textimg(NAME[fid], 190, col, '900', 980); u = min(1.0, max(0, (k - 3) / 7.0)); blit(bg, nm, W / 2, 1395 + (1 - u) * 90, 1.0, u)
        sp_ = textimg('SUPER  ·  ' + m['sup'].upper(), 62, (255, 255, 255), '800', 900); blit(bg, sp_, W / 2, 1530, 1.0, u)
        # impact flash + chroma split
        if k < 6: bg = bg * (1 - (1 - k / 6.0) * 0.9) + 255 * (1 - k / 6.0) * 0.9
        if 55 <= k <= 58: bg += 70 * (1 - (k - 55) / 4.0)
        if k < 5:
            s = int(14 * (1 - k / 5.0)); bg[..., 0] = np.roll(bg[..., 0], s, axis=1); bg[..., 2] = np.roll(bg[..., 2], -s, axis=1)
    else:
        bg = np.zeros((H, W, 3), np.float32); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        rad = np.clip(1 - np.hypot(xx - W / 2, (yy - 760) * 0.75) / 800, 0, 1) ** 2
        bg[..., 0] += 30 + rad * 250; bg[..., 1] += 16 + rad * 120; bg[..., 2] += 8 + rad * 20
        for i in range(18):
            x = (i * 131 + k * (7 + i % 4)) % (W + 200) - 100; cv2.line(bg, (x, 0), (x - 160, H), (150, 80, 30), 4)
        ids = ['kapre', 'sirena', 'santelmo', 'bakunawa', 'tikbalang', 'tiktik']
        # six heads in a row with stagger
        for i, fid in enumerate(ids):
            u = min(1.0, max(0, (k - i * 3) / 9.0)); big, g = sprite_with_glow(fid, 560)
            row, col_ = i // 3, i % 3; cx = 190 + col_ * 350; cy = 400 + row * 330 + (1 - u) * 300
            # crop to the upper body so they read as a squad
            crop = lambda a: a[:int(a.shape[0] * 0.56)]
            blit(bg, crop(g), cx, cy, 0.95, 0.8 * u); blit(bg, crop(big), cx, cy, 0.95, u)
        u = min(1.0, k / 10.0); t1 = textimg('HALIMAW', 260, GOLD, '900', 980); t2 = textimg('CLASH', 260, (255, 255, 255), '900', 980)
        blit(bg, t1, W / 2, 1010 + (1 - u) * -80, 0.8 + 0.2 * back(u), u); blit(bg, t2, W / 2, 1200 + (1 - u) * 80, 0.8 + 0.2 * back(u), u)
        u2 = min(1.0, max(0, (k - 12) / 8.0)); pulse = 1 + 0.04 * math.sin(k / 3.0)
        # play button
        bt = np.zeros((170, 760, 4), np.uint8); cv2.rectangle(bt, (4, 4), (755, 165), (225, 35, 60, 255), -1, cv2.LINE_AA)
        bt_ = np.array(Image.fromarray(bt)); bt_ = np.array(bt_); blit(bg, bt_, W / 2, 1420, pulse, u2)
        tp = textimg('PLAY FREE NOW', 96, (255, 255, 255), '900', 700); blit(bg, tp, W / 2, 1420, pulse, u2)
        t3 = textimg('HALIMAWCLASH.ONLINE', 76, (255, 255, 255), '800', 940); blit(bg, t3, W / 2, 1565, 1.0, u2)
        t4 = textimg('BROWSER  ·  ANDROID APK  ·  ONLINE 1v1', 46, (160, 215, 255), '800', 940); blit(bg, t4, W / 2, 1650, 1.0, u2)
        if k < 5: bg = bg * (1 - (1 - k / 5.0) * 0.9) + 255 * (1 - k / 5.0) * 0.9
    # vignette + scanlines + grain
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); vg = 1 - 0.55 * np.clip(np.hypot((xx - W / 2) / (W * 0.75), (yy - H / 2) / (H * 0.7)) - 0.25, 0, 1) ** 1.5
    bg *= vg[..., None]; bg[::4] *= 0.93; bg += np.random.RandomState(n).randn(H, W, 1).astype(np.float32) * 5
    return np.clip(bg, 0, 255).astype(np.uint8)
def get(n): return cv2.cvtColor(cv2.imread(os.path.join(HERE, 'frames', 'f%04d.jpg' % n)), cv2.COLOR_BGR2RGB)
if len(sys.argv) > 1:
    for a in sys.argv[1:]:
        n = int(a); cv2.imwrite(os.path.join(HERE, 'test_%04d.jpg' % n), cv2.cvtColor(frame(n, get(n)), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 90])
else:
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', os.path.join(HERE, 'reel_silent.tmp.mp4')], stdin=subprocess.PIPE)
    for n in range(600): p.stdin.write(cv2.cvtColor(frame(n, get(n)), cv2.COLOR_RGB2BGR).tobytes())
    p.stdin.close(); p.wait()
    if p.returncode == 0: os.replace(os.path.join(HERE, 'reel_silent.tmp.mp4'), os.path.join(HERE, 'reel_silent.mp4')); print('ok')
