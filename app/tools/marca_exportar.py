"""(10-12-2026) Iconos de verdad con los logos que eligió él en tools/marca_apps2.html:
RandomStudio S8 (bobina), RandomCash C7 (tarjeta), RandomEditor E1 (corte), RandomFit F2 (mancuerna) y
MDM Studio D1 (M ▶ M en dorado). Los dibuja Chrome sin ventana desde esa misma hoja (?exportar=K) y aquí se recortan
los tamaños. RandomFood no se toca: tiene los suyos (marca_food.py).

  python tools/marca_exportar.py            -> todos
  python tools/marca_exportar.py cash,fit   -> solo esos
"""
import base64, html, io, os, re, subprocess, sys, tempfile, urllib.parse
from PIL import Image

CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))      # random-studio/app
RAIZ = os.path.dirname(APP)                                             # random-studio (lo que sirve Pages)
HOJA = os.path.join(APP, "tools", "marca_apps2.html")
LOGOS = {  # app: (opción elegida, prefijo de los png de la web, nombre en build/)
    "studio": ("S8", "icono", "icon"), "cash": ("C7", "cash", "cash"), "fit": ("F2", "fit", "fit"),
    "editor": ("E1", "editor", "editor"), "mdm": ("D1", "mdm", "mdm"),
}
PERFIL = os.path.join(tempfile.gettempdir(), "rs_marca_chrome")


def _url(**q):
    return "file:///" + urllib.parse.quote(HOJA.replace("\\", "/")) + "?" + urllib.parse.urlencode(q)


def dibujar(k, forma, tam=1024):
    out = os.path.join(tempfile.gettempdir(), f"rs_marca_{k}_{forma}.png")
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--user-data-dir=" + PERFIL,
                    "--default-background-color=00000000", f"--window-size={tam},{tam}", "--screenshot=" + out,
                    _url(exportar=k, tam=tam, forma=forma)], capture_output=True, timeout=60)
    return Image.open(out).convert("RGBA")


def svg_de(k):
    r = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--user-data-dir=" + PERFIL, "--dump-dom", _url(svg=k)],
                       capture_output=True, timeout=60, text=True, encoding="utf-8")
    m = re.search(r'<pre id="svg">(.*?)</pre>', r.stdout, re.S)
    return html.unescape(m.group(1)).strip()


def main(solo=None):
    build = os.path.join(APP, "build")
    svgs = {}
    for app, (k, pref, nombre) in LOGOS.items():
        if solo and app not in solo:
            continue
        cuad, red = dibujar(k, "cuadrado"), dibujar(k, "redondo")
        t = lambda im, n: im.resize((n, n), Image.LANCZOS)
        t(cuad, 180).convert("RGB").save(os.path.join(RAIZ, pref + "-180.png"))      # iPhone: sin transparencia, él redondea
        for n in (192, 512):
            t(red, n).save(os.path.join(RAIZ, pref + "-" + str(n) + ".png"))
        t(red, 256).save(os.path.join(build, nombre + ".png"))
        tams = [16, 24, 32, 48, 64, 128, 256]
        t(red, 256).save(os.path.join(build, nombre + ".ico"), sizes=[(n, n) for n in tams])
        svgs[app] = svg_de(k)
        print("ok", app, k)
    if "studio" in svgs:
        # el icono del iPhone y el favicon del Studio van dentro de app/index.html (la build de un solo archivo)
        idx = os.path.join(APP, "index.html")
        b = io.BytesIO(); Image.open(os.path.join(RAIZ, "icono-180.png")).save(b, "PNG", optimize=True)
        s = open(idx, encoding="utf-8").read()
        s = re.sub(r'(apple-touch-icon" href="data:image/png;base64,)[^"]+', lambda m: m.group(1) + base64.b64encode(b.getvalue()).decode(), s)
        fav = "data:image/svg+xml," + urllib.parse.quote(svgs["studio"].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ', 1), safe=" =:/'\"")
        s = re.sub(r'(<link rel="icon" type="image/svg\+xml" href=")[^"]+', lambda m: m.group(1) + fav.replace('"', "'"), s)
        open(idx, "w", encoding="utf-8", newline="").write(s)
    # los SVG para dentro de la app (src/marca_apps.js)
    js = os.path.join(APP, "src", "marca_apps.js")
    viejos = {}
    if os.path.exists(js):
        for m in re.finditer(r'^  (\w+): (".*"),$', open(js, encoding="utf-8").read(), re.M):
            viejos[m.group(1)] = m.group(2)
    import json
    for app, sv in svgs.items():
        viejos[app] = json.dumps(re.sub(r'^<svg[^>]*>|</svg>$', "", sv), ensure_ascii=False)
    with open(js, "w", encoding="utf-8", newline="\n") as f:
        f.write("/* (10-12-2026) Los logos de las apps que eligió él (tools/marca_apps2.html). Lo escribe tools/marca_exportar.py:\n"
                " * no se toca a mano. Cada uno es el interior de un <svg viewBox=\"0 0 512 512\">. */\n")
        f.write("export const LOGOS = {\n" + "".join(f"  {a}: {v},\n" for a, v in viejos.items()) + "};\n")
        f.write("/** El logo en HTML (para dangerouslySetInnerHTML); redondo = el cuadrado con las esquinas redondeadas. */\n"
                "export const logoSvg = (app, tam = 34, redondo = true) => `<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"${tam}\" height=\"${tam}\" viewBox=\"0 0 512 512\">`\n"
                "  + (LOGOS[app] || \"\").replace(/rx=\"112\" fill=\"url\\(#rsLogo/, redondo ? \"rx=\\\"112\\\" fill=\\\"url(#rsLogo\" : \"rx=\\\"0\\\" fill=\\\"url(#rsLogo\") + \"</svg>\";\n")
    print("ok", js)


if __name__ == "__main__":
    main(sys.argv[1].split(",") if len(sys.argv) > 1 else None)
