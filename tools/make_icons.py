"""Genera los iconos de Cabina (PNG para la web y .ico para el acceso directo) con Pillow.
Dibuja el mismo motivo que web/icon.svg: un disco con degradado naranja→azul y el brazo."""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
S = 4            # sobremuestreo para bordes suaves
N = 512 * S


def lerp(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def gradient():
    c0, c1, c2 = (255, 106, 61), (255, 176, 74), (72, 199, 238)
    img = Image.new("RGB", (N, N))
    px = img.load()
    for y in range(N):
        for x in range(0, N):
            t = min(1, max(0, ((x / N - 0.16) + (y / N - 0.22)) / 1.25))
            px[x, y] = lerp(c0, c1, t / 0.55) if t < 0.55 else lerp(c1, c2, (t - 0.55) / 0.45)
    return img


def build():
    u = N / 64
    icon = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(icon)
    d.rounded_rectangle([0, 0, N - 1, N - 1], radius=15 * u, fill=(17, 19, 24, 255))
    ring = Image.new("L", (N, N), 0)
    ImageDraw.Draw(ring).ellipse([32 * u - 22.5 * u, 32 * u - 22.5 * u, 32 * u + 22.5 * u, 32 * u + 22.5 * u], fill=255)
    ImageDraw.Draw(ring).ellipse([32 * u - 14.5 * u, 32 * u - 14.5 * u, 32 * u + 14.5 * u, 32 * u + 14.5 * u], fill=0)
    icon.paste(gradient(), (0, 0), ring)
    d = ImageDraw.Draw(icon)
    d.ellipse([32 * u - 9.5 * u, 32 * u - 9.5 * u, 32 * u + 9.5 * u, 32 * u + 9.5 * u], outline=(54, 58, 66, 255), width=round(1.4 * u))
    d.ellipse([32 * u - 3.6 * u, 32 * u - 3.6 * u, 32 * u + 3.6 * u, 32 * u + 3.6 * u], fill=(240, 242, 245, 255))
    d.line([47 * u, 13 * u, 38 * u, 26 * u], fill=(240, 242, 245, 255), width=round(3.4 * u))
    for cx, cy in ((47, 13), (38, 26)):
        d.ellipse([cx * u - 1.7 * u, cy * u - 1.7 * u, cx * u + 1.7 * u, cy * u + 1.7 * u], fill=(240, 242, 245, 255))
    return icon.resize((512, 512), Image.LANCZOS)


if __name__ == "__main__":
    img = build()
    img.save(ROOT / "web" / "icon-512.png")
    img.resize((192, 192), Image.LANCZOS).save(ROOT / "web" / "icon-192.png")
    img.save(ROOT / "Cabina.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print("iconos generados")
