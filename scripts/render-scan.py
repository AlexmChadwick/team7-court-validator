"""Draw a high-contrast page image so the in-browser OCR path has a fixture."""

import sys
from PIL import Image, ImageDraw, ImageFont

source, dest = sys.argv[1], sys.argv[2]
lines = open(source, encoding="utf-8").read().splitlines()
font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 28)
width = 3200
height = 48 + 42 * max(len(lines), 1)
image = Image.new("RGB", (width, height), "white")
draw = ImageDraw.Draw(image)
y = 24
for line in lines:
    draw.text((24, y), line, fill="black", font=font)
    y += 42
image.save(dest, "PNG")
