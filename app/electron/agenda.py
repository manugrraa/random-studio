#!/usr/bin/env python3
"""(10-12-2026, Manu: «una agenda… como la típica agenda de clase… ver diariamente todas las cosas que hacemos… por
puntos y por categoría… por aplicación, por apartado, por negocio».) Apunta lo HECHO en la agenda de su perfil «Manu».

RandomStudio deja este archivo en <RandomStudio>\\agenda\\ de cada equipo. Lo que mandes lo recoge el escritorio abierto,
lo cifra para la agenda (ni este equipo ni el servidor pueden leerla después) y él lo ve en su perfil.

  python agenda.py hecho <área> "texto" [--negocio Carental] [--version 4.90.0] [--fecha 2026-12-10]
  python agenda.py titular "Lo más gordo del día" [--fecha 2026-12-10]
  python agenda.py personal compra "MacBook Air 15" [--precio 1999] [--detalle "…"] [--enlace https://…]
  python agenda.py personal objetivo "Un mini PC siempre encendido para RandomHistorias" [--detalle "…"]
                                    (18-12: el apartado «Personal» de sus checklists: compras y objetivos, cifrado)
  python agenda.py archivo.json     {"dias":[{"fecha":"…","titular":"…","puntos":[{"area","negocio","texto","version"}]}]}

Áreas: RandomStudio, RandomEditor, RandomHistorias, RandomClon, Canal R de Random, MDM (con --negocio), MDM Studio,
RandomFood, RandomCash, RandomFit, Webs, RandomVerso, Equipos, Otros.
Cómo escribir: verbo en pasado, concreto, ≤ 30 palabras («Publicada la 4.90.0 con…», «Montados 15 Shorts de…»).
Solo lo HECHO (lo pendiente va en las checklists). Nunca contraseñas, claves ni datos de otros.
"""
import hashlib, json, os, random, string, sys, time
from datetime import datetime, timezone, timedelta

AQUI = os.path.dirname(os.path.abspath(__file__))
ENTRADA = os.path.join(AQUI, "entrada")
AREAS = ["RandomStudio", "RandomEditor", "RandomHistorias", "RandomClon", "Canal R de Random", "MDM", "MDM Studio",
         "RandomFood", "RandomCash", "RandomFit", "Webs", "RandomVerso", "Equipos", "Otros"]
try: sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
except Exception: pass


def hoy():
    d = datetime.now(timezone.utc)
    verano = 3 < d.month < 10 or (d.month == 3 and d.day >= 25) or (d.month == 10 and d.day < 25)   # (aprox.: basta para el día)
    return (d + timedelta(hours=2 if verano else 1)).strftime("%Y-%m-%d")


def area_ok(a):
    for x in AREAS:
        if x.lower() == str(a).strip().lower(): return x
    sys.exit("Área no válida: " + str(a) + "\nÁreas: " + ", ".join(AREAS))


def pid(fecha, area, texto):   # el mismo punto mandado dos veces no se repite
    return "p" + hashlib.sha1((fecha + "|" + area + "|" + " ".join(texto.lower().split())).encode("utf-8")).hexdigest()[:14]


def mandar(dias):
    os.makedirs(ENTRADA, exist_ok=True)
    n = sum(len(d.get("puntos", [])) for d in dias)
    nombre = str(time.time_ns()) + "-" + "".join(random.choices(string.ascii_lowercase, k=4)) + ".json"
    tmp = os.path.join(ENTRADA, nombre + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f: json.dump({"dias": dias}, f, ensure_ascii=False, indent=1)
    os.replace(tmp, os.path.join(ENTRADA, nombre))
    print(f"✓ {n} punto(s) de {len(dias)} día(s) mandados. RandomStudio los sube cifrados en un minuto (con la app abierta).")


def mandar_personal(items):
    """(18-12) Compras y objetivos de su apartado «Personal». Van en .pjson: las versiones de RandomStudio anteriores a la
    4.154.0 no los recogen (los habrían tirado) y esperan aquí hasta que se actualice."""
    os.makedirs(ENTRADA, exist_ok=True)
    nombre = str(time.time_ns()) + "-" + "".join(random.choices(string.ascii_lowercase, k=4)) + ".pjson"
    tmp = os.path.join(ENTRADA, nombre + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f: json.dump({"personal": items}, f, ensure_ascii=False, indent=1)
    os.replace(tmp, os.path.join(ENTRADA, nombre))
    print(f"✓ {len(items)} punto(s) para «Personal» mandados. Los sube cifrados RandomStudio 4.154.0 o más nueva (con la app abierta).")


def limpiar(dias, origen):
    out = []
    for d in dias:
        f = str(d.get("fecha", ""))[:10]
        try: datetime.strptime(f, "%Y-%m-%d")
        except Exception: sys.exit("Fecha no válida: " + f)
        ps = []
        for p in d.get("puntos", []):
            t = " ".join(str(p.get("texto", "")).split())[:400]
            if not t: continue
            a = area_ok(p.get("area", "Otros"))
            ps.append({"id": p.get("id") or pid(f, a, t), "fecha": f, "area": a, "negocio": p.get("negocio") or None,
                       "texto": t, "version": p.get("version") or None, "origen": p.get("origen") or origen})
        x = {"fecha": f, "puntos": ps}
        if d.get("titular"): x["titular"] = " ".join(str(d["titular"]).split())[:140]
        out.append(x)
    return out


def op(args, nombre, defecto=None):
    if nombre in args:
        i = args.index(nombre); v = args[i + 1]; del args[i:i + 2]; return v
    return defecto


if __name__ == "__main__":
    a = sys.argv[1:]
    if not a: sys.exit(__doc__)
    fecha = op(a, "--fecha", None) or hoy(); negocio = op(a, "--negocio"); version = op(a, "--version"); origen = op(a, "--origen", "claude")
    if a[0] == "hecho" and len(a) >= 3:
        mandar(limpiar([{"fecha": fecha, "puntos": [{"area": a[1], "texto": " ".join(a[2:]), "negocio": negocio, "version": version}]}], origen))
    elif a[0] == "titular" and len(a) >= 2:
        mandar(limpiar([{"fecha": fecha, "titular": " ".join(a[1:]), "puntos": []}], origen))
    elif a[0] == "personal" and len(a) >= 3 and a[1] in ("compra", "objetivo"):
        precio = op(a, "--precio"); detalle = op(a, "--detalle"); enlace = op(a, "--enlace")
        texto = " ".join(" ".join(a[2:]).split())[:300]
        mandar_personal([{"id": "q" + hashlib.sha1((a[1] + "|" + texto.lower()).encode("utf-8")).hexdigest()[:14], "tipo": a[1], "texto": texto,
                          "precio": precio, "detalle": detalle, "enlace": enlace, "origen": origen}])
    elif a[0].endswith(".json"):
        d = json.load(open(a[0], encoding="utf-8"))
        dias = limpiar(d.get("dias", d if isinstance(d, list) else []), origen)
        for i in range(0, len(dias), 15):   # en lotes (cada lote va cifrado aparte)
            mandar(dias[i:i + 15])
    else:
        sys.exit(__doc__)
