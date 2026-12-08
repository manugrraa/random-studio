"""Iconos de RandomStudio, RandomCash, RandomFit y RandomFood con el mismo diseño (1-12).
Él: «que los dos logos pongan la R en medio, como la de RandomStudio, con la misma tipografía, cambiando solo el color, y
el símbolo en la esquina inferior derecha… y el de RandomStudio estilo cuadrado, con el filo dorado igual que la R».

  python tools/iconos_apps.py bocetos <salida.png>   -> hoja con las variantes para que él elija
  python tools/iconos_apps.py <variante>             -> (cuando elija) escribe los iconos de verdad
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

FUENTE = r"C:\Windows\Fonts\arialbd.ttf"     # la de la R del Studio (Arial Bold)
ORO, VERDE, NARANJA, ROJO = (212, 175, 55), (34, 197, 94), (255, 122, 26), (255, 77, 61)
FONDO = (0, 0, 0)
APPS = {"studio": ORO, "cash": VERDE, "fit": NARANJA, "food": ROJO}   # food: 8-12 (RandomFood)

# variantes: grosor del filo, dónde va (0 = pegado al borde), tamaño del símbolo, color del símbolo, radio de las esquinas
VARIANTES = {
    "A": dict(nombre="Filo al borde", filo=.035, dentro=0, simbolo=.17, color_simbolo="blanco", radio=0),
    "B": dict(nombre="Filo por dentro", filo=.03, dentro=.06, simbolo=.13, color_simbolo="blanco", radio=0),
    "C": dict(nombre="Símbolo de color", filo=.03, dentro=.06, simbolo=.13, color_simbolo="app", radio=0),
    "D": dict(nombre="Filo redondeado", filo=.035, dentro=.03, simbolo=.16, color_simbolo="blanco", radio=.20),
}


def _r_centrada(d, T, color):
    f = ImageFont.truetype(FUENTE, int(T * 0.67))          # altura de la R ~48 % del icono, como la del Studio
    x0, y0, x1, y1 = d.textbbox((0, 0), "R", font=f)
    d.text((T / 2 - (x0 + x1) / 2, T / 2 - (y0 + y1) / 2), "R", font=f, fill=color)


def _simbolo(d, app, cx, cy, s, color):
    """s = lado del símbolo en píxeles."""
    if app == "cash":
        f = ImageFont.truetype(FUENTE, int(s * 1.35))
        x0, y0, x1, y1 = d.textbbox((0, 0), "€", font=f)
        d.text((cx - (x0 + x1) / 2, cy - (y0 + y1) / 2), "€", font=f, fill=color)
    elif app == "fit":                                       # mancuerna
        w, h = s * 1.15, s * .7
        barra = h * .22
        d.rectangle([cx - w * .5, cy - barra / 2, cx + w * .5, cy + barra / 2], fill=color)
        for lado in (-1, 1):
            for (dx, ph, pw) in ((.36, 1.0, .16), (.18, .72, .14)):
                px = cx + lado * w * dx
                d.rounded_rectangle([px - w * pw / 2, cy - h * ph / 2, px + w * pw / 2, cy + h * ph / 2], radius=w * .03, fill=color)
    elif app == "food":                                      # tenedor
        w, h = s * .62, s * 1.05
        top = cy - h / 2; diente = h * .36; g = w * .15
        for i in range(4):
            x = cx - w / 2 + g / 2 + i * (w - g) / 3
            d.rounded_rectangle([x - g / 2, top, x + g / 2, top + diente + g], radius=g / 2, fill=color)
        d.rounded_rectangle([cx - w / 2, top + diente, cx + w / 2, top + diente + h * .16], radius=h * .07, fill=color)
        d.rounded_rectangle([cx - w * .13, top + diente + h * .1, cx + w * .13, cy + h / 2], radius=w * .13, fill=color)


def icono(app, v, tam, fondo_lleno=True):
    esc = 4; T = tam * esc
    color = APPS[app]
    im = Image.new("RGBA", (T, T), FONDO + (255,) if fondo_lleno else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rad = int(T * v["radio"])
    d.rounded_rectangle([0, 0, T - 1, T - 1], radius=rad, fill=FONDO + (255,))
    g = max(2, int(T * v["filo"])); m = int(T * v["dentro"])
    d.rounded_rectangle([m, m, T - 1 - m, T - 1 - m], radius=max(0, rad - m), outline=color + (255,), width=g)
    _r_centrada(d, T, color + (255,))
    if app != "studio" and tam >= 40:
        # en la esquina inferior derecha, dentro del filo y sin tocar la pata de la R (que acaba en ~0,72 del ancho)
        s = T * v["simbolo"]
        dentro = 1 - v["dentro"] - v["filo"] - .035
        w = s * (1.15 if app == "fit" else .62 if app == "food" else .75); h = s * (.7 if app == "fit" else 1.05 if app == "food" else 1)
        cx = max(T * .735 + w / 2, T * dentro - w / 2); cy = T * dentro - h / 2
        _simbolo(d, app, cx, cy, s, (255, 255, 255, 255) if v["color_simbolo"] == "blanco" else color + (255,))
    return im.resize((tam, tam), Image.LANCZOS)


def mascara_iphone(im):
    """Así lo recorta el iPhone (esquinas redondeadas ~22 %)."""
    T = im.size[0]
    m = Image.new("L", (T * 4, T * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, T * 4 - 1, T * 4 - 1], radius=int(T * 4 * .2237), fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0)); out.paste(im, (0, 0), m.resize(im.size, Image.LANCZOS))
    return out


def bocetos(salida):
    t, sep, izq = 200, 26, 250
    filas = len(VARIANTES)
    W = izq + 6 * t + 7 * sep + 40
    H = 120 + filas * (t + 70)
    hoja = Image.new("RGBA", (W, H), (24, 24, 27, 255))
    d = ImageDraw.Draw(hoja)
    f_t = ImageFont.truetype(FUENTE, 30); f_n = ImageFont.truetype(r"C:\Windows\Fonts\arial.ttf", 20)
    d.text((izq, 30), "Como se diseña", font=f_t, fill=(240, 240, 240))
    d.text((izq + 3 * (t + sep) + sep, 30), "Como queda en el iPhone", font=f_t, fill=(240, 240, 240))
    y = 100
    for k, v in VARIANTES.items():
        d.text((30, y + t / 2 - 40), k, font=ImageFont.truetype(FUENTE, 54), fill=(255, 255, 255))
        d.text((30, y + t / 2 + 25), v["nombre"], font=f_n, fill=(170, 170, 170))
        x = izq
        for app in APPS:
            hoja.alpha_composite(icono(app, v, t), (x, y)); x += t + sep
        x += sep
        for app in APPS:
            hoja.alpha_composite(mascara_iphone(icono(app, v, t)), (x, y)); x += t + sep
        y += t + 70
    hoja.convert("RGB").save(salida)
    print("ok", salida)


def escribir(k, solo=None):
    """Los iconos de verdad. Él eligió la D el 1-12 (filo redondeado)."""
    import base64, io, re
    v = VARIANTES[k]
    app_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    raiz = os.path.dirname(app_dir)
    build = os.path.join(app_dir, "build")
    pref = {"studio": "icono", "cash": "cash", "fit": "fit", "food": "food"}
    for app in (solo or APPS):
        icono(app, v, 180, fondo_lleno=True).save(os.path.join(raiz, pref[app] + "-180.png"))   # iPhone: sin transparencia
        for t in (192, 512):
            icono(app, v, t, fondo_lleno=False).save(os.path.join(raiz, pref[app] + "-" + str(t) + ".png"))
        nombre = "icon" if app == "studio" else app
        icono(app, v, 256, fondo_lleno=False).save(os.path.join(build, nombre + ".png"))
        # el .ico de los accesos directos y de lo anclado a la barra de tareas (FUERA del .exe: las actualizaciones con la
        # app abierta solo cambian el código, y el icono de dentro del .exe se quedaría en el de la versión instalada)
        if True:
            tams = [16, 24, 32, 48, 64, 128, 256]
            grande = icono(app, v, 256, fondo_lleno=False)
            grande.save(os.path.join(build, nombre + ".ico"), sizes=[(t, t) for t in tams],
                        append_images=[icono(app, v, t, fondo_lleno=False) for t in tams[:-1]])
    if solo and "studio" not in solo:
        print("ok: variante", k, solo); return
    # el icono del iPhone del Studio va incrustado en app/index.html (la build de un solo archivo)
    html = os.path.join(app_dir, "index.html")
    b = io.BytesIO(); icono("studio", v, 180, fondo_lleno=True).save(b, "PNG", optimize=True)
    t = open(html, encoding="utf-8").read()
    t2 = re.sub(r'(apple-touch-icon" href="data:image/png;base64,)[^"]+', lambda m: m.group(1) + base64.b64encode(b.getvalue()).decode(), t)
    assert "apple-touch-icon\" href=\"data:image/png;base64," in t
    open(html, "w", encoding="utf-8", newline="").write(t2)
    print("ok: variante", k)


if __name__ == "__main__":
    if sys.argv[1] == "bocetos":
        bocetos(sys.argv[2])
    else:
        escribir(sys.argv[1], sys.argv[2].split(",") if len(sys.argv) > 2 else None)   # p. ej. «D food»: solo esa app
