"""Erzeugt die App-Symbole (PNG) ohne Zusatzbibliotheken: Verlauf + goldener Stern."""
import math, struct, zlib, pathlib

def star(cx, cy, r_out, r_in, n=5):
    pts = []
    for i in range(2 * n):
        r = r_out if i % 2 == 0 else r_in
        a = -math.pi / 2 + i * math.pi / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def inside(x, y, poly):
    c = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]; xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c

def make(size, path, rounded=False):
    s = size
    poly = star(s / 2, s * 0.53, s * 0.30, s * 0.13)
    ss = 3  # Kantenglättung
    rows = []
    for y in range(s):
        row = bytearray([0])
        for x in range(s):
            t = (x + y) / (2 * s)
            # Verlauf violett -> pink
            r = int(108 + (192 - 108) * t); g = int(86 + (107 - 86) * t); b = int(230 + (240 - 230) * t)
            cov = 0
            for sy in range(ss):
                for sx in range(ss):
                    if inside(x + (sx + .5) / ss, y + (sy + .5) / ss, poly):
                        cov += 1
            a = cov / (ss * ss)
            r = int(r * (1 - a) + 255 * a); g = int(g * (1 - a) + 214 * a); b = int(b * (1 - a) + 92 * a)
            alpha = 255
            if rounded:
                rad = s * 0.22
                dx = max(rad - x - .5, 0, x + .5 - (s - rad)); dy = max(rad - y - .5, 0, y + .5 - (s - rad))
                d = math.hypot(dx, dy)
                alpha = int(255 * max(0, min(1, rad - d + .5)))
            row += bytes([r, g, b, alpha])
        rows.append(bytes(row))
    raw = b''.join(rows)
    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', s, s, 8, 6, 0, 0, 0)) \
        + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    pathlib.Path(path).write_bytes(png)

if __name__ == '__main__':
    out = pathlib.Path(__file__).resolve().parent.parent / 'icons'
    out.mkdir(exist_ok=True)
    make(180, out / 'apple-touch-icon.png')  # iOS rundet selbst ab
    make(192, out / 'icon-192.png', rounded=True)
    make(512, out / 'icon-512.png')
    print('Symbole erzeugt in', out)
