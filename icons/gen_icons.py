"""Static fallback icons for the extension toolbar.

Rendered with the **default theme** palette (#141414 surface + #1db954 accent).
The actual on-toolbar icon is redrawn per-tab at runtime by background.js to
match each tab's selected theme + accent (see chrome.action.setIcon there).
These PNGs only show before a tab's content script has run and as the manifest
fallback for restricted pages where content scripts can't inject.

Sizes: 48 + 128 (matches the manifest icons entries).
"""

import os
import struct
import zlib

# Default theme palette (matches shared.css :root)
BG     = (20, 20, 20, 255)     # #141414 — --vsc-dark
RING   = (0, 0, 0, 255)        # subtle outer ring
ACCENT = (29, 185, 84, 255)    # #1db954 — --vsc-green default

# Outer/inner ring proportions (fraction of canvas size)
R_OUTER = 0.48
R_INNER = 0.44


def create_png(width, height):
    pixels = []
    cx, cy = width / 2, height / 2
    r_outer = width * R_OUTER
    r_inner = width * R_INNER

    for y in range(height):
        row = []
        for x in range(width):
            dx, dy = x - cx, y - cy
            dist = (dx * dx + dy * dy) ** 0.5

            if dist <= r_inner:
                nx, ny = dx / r_inner, dy / r_inner
                # Right-pointing play triangle, slightly offset left
                in_triangle = (
                    nx > -0.30
                    and nx < 0.40
                    and abs(ny) < 0.40 - 0.40 * (nx + 0.30) / 0.70
                )
                row.extend(ACCENT if in_triangle else BG)
            elif dist <= r_outer:
                row.extend(RING)
            else:
                row.extend([0, 0, 0, 0])
        pixels.append(bytes([0] + row))

    raw = b"".join(pixels)

    def chunk(ctype, data):
        c = ctype + data
        return (
            struct.pack(">I", len(data))
            + c
            + struct.pack(">I", zlib.crc32(c) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(raw))
        + chunk(b"IEND", b"")
    )


here = os.path.dirname(os.path.abspath(__file__))
for size in [48, 128]:
    out = os.path.join(here, f"icon{size}.png")
    with open(out, "wb") as f:
        f.write(create_png(size, size))
    print(f"wrote {out}")
