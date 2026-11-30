"""Iconos de RandomCash (30-11): una «R» verde sobre negro con un «€» pequeño, como el del Studio pero en verde.
Salen en la raíz del repo (los sirve GitHub Pages): cash-180.png (iPhone), cash-192.png y cash-512.png (Android/PWA)."""
import os
from PIL import Image, ImageDraw, ImageFont

VERDE = (34, 197, 94)
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
FUENTE = r"C:\Windows\Fonts\arialbd.ttf"

def icono(tam, ruta, margen_iphone=False):
    esc = 4; T = tam * esc
    im = Image.new("RGBA", (T, T), (0, 0, 0, 255) if margen_iphone else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    r = int(T * 0.22)
    d.rounded_rectangle([0, 0, T - 1, T - 1], radius=r, fill=(8, 10, 9, 255))
    d.rounded_rectangle([int(T * .03), int(T * .03), T - 1 - int(T * .03), T - 1 - int(T * .03)], radius=int(r * .9), outline=VERDE + (255,), width=max(2, int(T * .025)))
    f = ImageFont.truetype(FUENTE, int(T * 0.56))
    d.text((T * 0.47, T * 0.53), "R", font=f, fill=VERDE + (255,), anchor="mm")
    f2 = ImageFont.truetype(FUENTE, int(T * 0.22))
    d.text((T * 0.74, T * 0.74), "€", font=f2, fill=(255, 255, 255, 255), anchor="mm")
    im.resize((tam, tam), Image.LANCZOS).save(ruta)

icono(180, os.path.join(RAIZ, "cash-180.png"), margen_iphone=True)
icono(192, os.path.join(RAIZ, "cash-192.png"))
icono(512, os.path.join(RAIZ, "cash-512.png"))
print("ok")
