"""Iconos e imagen de invitación de RandomFood desde tools/marca_food.html (10-12).
Él eligió el logo C1 (palo de tenedor y pata de cuchillo de mango fino, la R siempre centrada) y la invitación 3A
(neón, con notas buenas y malas).

  python tools/marca_food.py            -> escribe food-512/192/180/maskable-512.png, food-og.png y build/food.png/.ico
  python tools/marca_food.py hoja       -> solo las hojas de bocetos (logos e invitaciones) en App comida - bocetos
"""
import os, subprocess, sys, tempfile
from urllib.parse import quote
from PIL import Image

LOGO, INV = "C1", "3A"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAIZ = os.path.dirname(APP)
HTML = os.path.join(APP, "tools", "marca_food.html")


def pintar(params, ancho, alto, salida, transparente=False):
    url = "file:///" + quote(HTML.replace("\\", "/"), safe="/:") + "?" + params
    args = [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=%d,%d" % (ancho, alto),
            "--virtual-time-budget=8000", "--screenshot=" + salida]
    if transparente:
        args.append("--default-background-color=00000000")
    subprocess.run(args + [url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90, check=False)
    if not os.path.exists(salida):
        sys.exit("no se pintó " + salida)
    return Image.open(salida)


def icono(tam, redondo=False, ocupa=None):
    """Se pinta a 1024 y se reduce (bordes finos y limpios en los tamaños pequeños)."""
    tmp = os.path.join(tempfile.gettempdir(), "rfo_icono.png")
    p = "ver=icono&logo=%s&tam=1024&redondo=%d" % (LOGO, 1 if redondo else 0) + ("&ocupa=%s" % ocupa if ocupa else "")
    im = pintar(p, 1024, 1024, tmp, transparente=redondo).convert("RGBA").crop((0, 0, 1024, 1024))
    return im.resize((tam, tam), Image.LANCZOS)


def escribir():
    # (10-12) él: «no redondees las esquinas para el logo, porque en Android las esquinas son diferentes que en iPhone…
    # extiende el color y que sea un cuadrado 1:1». Los iconos van cuadrados y el sistema pone sus esquinas. El cuadrado
    # redondeado se queda para las imágenes (la invitación y lo que se haga): «me gusta más que un cuadrado».
    icono(512).convert("RGB").save(os.path.join(RAIZ, "food-512.png"))
    icono(192).convert("RGB").save(os.path.join(RAIZ, "food-192.png"))
    icono(180).convert("RGB").save(os.path.join(RAIZ, "food-180.png"))
    icono(512, redondo=False, ocupa=.5).convert("RGB").save(os.path.join(RAIZ, "food-maskable-512.png"))   # Android recorta en círculo
    # (10-12, 4.79.0) él: «como logo de página web y tal usa el que tiene la forma que has puesto en la invitación, con las
    # esquinas redondeadas». El de la pestaña del navegador y el de dentro de la app: redondeado, con las esquinas transparentes.
    for t in (512, 192, 32):
        icono(t, redondo=True).save(os.path.join(RAIZ, "food-web-%d.png" % t), optimize=True)
    # (10-12, 4.95.0) él: «el de RandomFood, que tenga las esquinas redondeadas… como los demás logos, para que estén todos
    # iguales de forma». El del PC (build/: ventana, accesos directos y RandomFood.exe) va redondeado como los de las otras apps.
    grande = icono(256, redondo=True)
    grande.save(os.path.join(APP, "build", "food.png"))
    tams = [16, 24, 32, 48, 64, 128, 256]
    grande.save(os.path.join(APP, "build", "food.ico"), sizes=[(t, t) for t in tams])
    og = os.path.join(RAIZ, "food-og.png")
    pintar("ver=og&logo=%s&inv=%s" % (LOGO, INV), 1200, 630, og).convert("RGB").crop((0, 0, 1200, 630)).save(og, optimize=True)
    print("ok: iconos y food-og.png con el logo", LOGO, "y la invitación", INV)


def solo_pc():
    """Solo los del PC (build/food.png y .ico), sin tocar los de la web ni el móvil."""
    grande = icono(256, redondo=True)
    grande.save(os.path.join(APP, "build", "food.png"))
    grande.save(os.path.join(APP, "build", "food.ico"), sizes=[(t, t) for t in [16, 24, 32, 48, 64, 128, 256]])
    print("ok: build/food.png y food.ico redondeados")


if __name__ == "__main__":
    escribir()
