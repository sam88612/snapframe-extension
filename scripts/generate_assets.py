#!/usr/bin/env python3
"""Generate crisp PNG extension icons (16/32/48/128) and Chrome Web Store promo tile (440x280) with zero dependencies."""

import math
import os
import struct
import zlib


def write_png(path, width, height, pixels, rgba=True):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    channels = 4 if rgba else 3
    color_type = 6 if rgba else 2
    raw = bytearray()
    stride = width * channels
    for y in range(height):
        raw.append(0)
        start = y * stride
        raw.extend(pixels[start : start + stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, color_type, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 6)) + chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def clamp(v):
    return max(0, min(255, int(v)))


def rounded_rect_sdf(px, py, x0, y0, x1, y1, r):
    cx = (x0 + x1) / 2.0
    cy = (y0 + y1) / 2.0
    hx = (x1 - x0) / 2.0 - r
    hy = (y1 - y0) / 2.0 - r
    qx = abs(px - cx) - hx
    qy = abs(py - cy) - hy
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def draw_icon(size):
    buf = bytearray(size * size * 4)
    for y in range(size):
        ny = y / size
        for x in range(size):
            nx = x / size
            d_outer = rounded_rect_sdf(nx, ny, 0.04, 0.04, 0.96, 0.96, 0.22)
            alpha = max(0.0, min(1.0, (0.015 - d_outer) * size * 0.85))
            if alpha <= 0:
                continue

            # Vibrant cyan -> violet -> pink gradient background
            t = (nx + ny) * 0.5
            if t < 0.5:
                k = t * 2.0
                r = 14 * (1 - k) + 139 * k
                g = 165 * (1 - k) + 92 * k
                b = 233 * (1 - k) + 246 * k
            else:
                k = (t - 0.5) * 2.0
                r = 139 * (1 - k) + 236 * k
                g = 92 * (1 - k) + 72 * k
                b = 246 * (1 - k) + 153 * k

            # Inner sleek dark window mockup frame
            d_win = rounded_rect_sdf(nx, ny, 0.19, 0.21, 0.81, 0.79, 0.09)
            if d_win < 0:
                if ny < 0.34:
                    r, g, b = 30, 41, 59
                else:
                    r, g, b = 15, 23, 42

                # Traffic light dots
                for idx_d, (dx_c, col) in enumerate([(0.28, (255, 95, 86)), (0.36, (255, 189, 46)), (0.44, (39, 201, 63))]):
                    if math.hypot(nx - dx_c, ny - 0.275) < 0.028:
                        r, g, b = col

                # Accent highlight block inside window
                d_bar = rounded_rect_sdf(nx, ny, 0.27, 0.43, 0.73, 0.55, 0.03)
                if d_bar < 0:
                    r, g, b = 56, 189, 248
                d_bar2 = rounded_rect_sdf(nx, ny, 0.27, 0.61, 0.58, 0.70, 0.03)
                if d_bar2 < 0:
                    r, g, b = 168, 85, 247

            idx = (y * size + x) * 4
            buf[idx] = clamp(r)
            buf[idx + 1] = clamp(g)
            buf[idx + 2] = clamp(b)
            buf[idx + 3] = clamp(alpha * 255)
    return buf


def draw_promo_tile(w=440, h=280):
    buf = bytearray(w * h * 3)
    for y in range(h):
        ny = y / h
        for x in range(w):
            nx = x / w
            t = (nx * 0.7 + ny * 0.3)
            r = 14 * (1 - t) + 168 * t
            g = 165 * (1 - t) + 85 * t
            b = 233 * (1 - t) + 247 * t

            # Mockup window
            d_win = rounded_rect_sdf(nx, ny, 0.14, 0.16, 0.86, 0.84, 0.05)
            if d_win < 0:
                if ny < 0.28:
                    r, g, b = 30, 41, 59
                else:
                    r, g, b = 15, 23, 42
                for dx_c, col in [(0.19, (255, 95, 86)), (0.23, (255, 189, 46)), (0.27, (39, 201, 63))]:
                    if math.hypot((nx - dx_c) * (w / h), ny - 0.22) < 0.022:
                        r, g, b = col
                # Card blocks
                if rounded_rect_sdf(nx, ny, 0.20, 0.36, 0.56, 0.56, 0.02) < 0:
                    r, g, b = 56, 189, 248
                if rounded_rect_sdf(nx, ny, 0.60, 0.36, 0.80, 0.56, 0.02) < 0:
                    r, g, b = 52, 211, 153
                # Privacy blur strip representation (pixelated look)
                if rounded_rect_sdf(nx, ny, 0.20, 0.62, 0.80, 0.75, 0.02) < 0:
                    bx = int(nx * 44) % 3
                    by = int(ny * 28) % 2
                    shade = 90 + (bx * 24 + by * 18)
                    r, g, b = shade, shade + 12, shade + 28

            idx = (y * w + x) * 3
            buf[idx] = clamp(r)
            buf[idx + 1] = clamp(g)
            buf[idx + 2] = clamp(b)
    return buf


def draw_store_screenshot(w=640, h=400):
    """Draw a clean 24-bit RGB Studio screenshot (upscaled to 1280x800 by sips)."""
    buf = bytearray(w * h * 3)
    for y in range(h):
        ny = y / h
        for x in range(w):
            nx = x / w
            # Studio background
            if nx < 0.24:
                # Left sidebar
                r, g, b = 17, 24, 39
                if abs(nx - 0.24) < 0.002:
                    r, g, b = 51, 65, 85
                # Swatches in sidebar
                if 0.03 < nx < 0.21 and 0.16 < ny < 0.24:
                    r, g, b = 30, 41, 59
                if 0.03 < nx < 0.21 and 0.28 < ny < 0.38:
                    sx = int((nx - 0.03) / 0.036)
                    palette = [(56, 189, 248), (244, 63, 94), (16, 185, 129), (168, 85, 247), (250, 204, 21)]
                    r, g, b = palette[min(4, max(0, sx))]
                if 0.03 < nx < 0.21 and 0.44 < ny < 0.50:
                    r, g, b = 30, 41, 59
                if 0.03 < nx < 0.21 and 0.56 < ny < 0.62:
                    r, g, b = 30, 41, 59
            else:
                # Dotted workspace
                r, g, b = 11, 15, 25
                if ny < 0.11:
                    r, g, b = 17, 24, 39
                    # Copy PNG primary CTA button
                    if rounded_rect_sdf(nx, ny, 0.72, 0.025, 0.85, 0.085, 0.012) < 0:
                        r, g, b = 56, 189, 248
                    if rounded_rect_sdf(nx, ny, 0.87, 0.025, 0.96, 0.085, 0.012) < 0:
                        r, g, b = 30, 41, 59
                else:
                    # Centered gradient framed preview
                    d_bg = rounded_rect_sdf(nx, ny, 0.31, 0.18, 0.93, 0.91, 0.02)
                    if d_bg < 0:
                        t = ((nx - 0.31) / 0.62 + (ny - 0.18) / 0.73) * 0.5
                        r = 14 * (1 - t) + 168 * t
                        g = 165 * (1 - t) + 85 * t
                        b = 233 * (1 - t) + 247 * t

                        # macOS Window inside gradient
                        d_win = rounded_rect_sdf(nx, ny, 0.38, 0.26, 0.86, 0.83, 0.025)
                        if d_win < 0:
                            if ny < 0.34:
                                r, g, b = 30, 41, 59
                            else:
                                r, g, b = 15, 23, 42
                            for dx_c, col in [(0.41, (255, 95, 86)), (0.435, (255, 189, 46)), (0.46, (39, 201, 63))]:
                                if math.hypot((nx - dx_c) * (w / h), ny - 0.30) < 0.014:
                                    r, g, b = col
                            # 3 Dashboard metric cards
                            if rounded_rect_sdf(nx, ny, 0.42, 0.40, 0.54, 0.56, 0.012) < 0:
                                r, g, b = 52, 211, 153
                            if rounded_rect_sdf(nx, ny, 0.56, 0.40, 0.68, 0.56, 0.012) < 0:
                                r, g, b = 56, 189, 248
                            if rounded_rect_sdf(nx, ny, 0.70, 0.40, 0.82, 0.56, 0.012) < 0:
                                r, g, b = 192, 132, 252
                            # Pixelated privacy blur block
                            if rounded_rect_sdf(nx, ny, 0.42, 0.62, 0.82, 0.75, 0.012) < 0:
                                bx = int(nx * 60) % 3
                                by = int(ny * 40) % 2
                                shade = 84 + bx * 26 + by * 20
                                r, g, b = shade, shade + 14, shade + 30
                            # Highlight box outline
                            d_hi = rounded_rect_sdf(nx, ny, 0.555, 0.395, 0.685, 0.565, 0.012)
                            if abs(d_hi) < 0.0045:
                                r, g, b = 244, 63, 94

            idx = (y * w + x) * 3
            buf[idx] = clamp(r)
            buf[idx + 1] = clamp(g)
            buf[idx + 2] = clamp(b)
    return buf


if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for sz in (16, 32, 48, 128):
        write_png(os.path.join(root, "icons", f"icon-{sz}.png"), sz, sz, draw_icon(sz), rgba=True)
    write_png(os.path.join(root, "store-assets", "promo-440x280.png"), 440, 280, draw_promo_tile(440, 280), rgba=False)
    write_png(os.path.join(root, "store-assets", "screenshot-1280x800.png"), 640, 400, draw_store_screenshot(640, 400), rgba=False)
    print("Generated SnapFrame icons, 24-bit RGB promo tile, and store screenshot.")
