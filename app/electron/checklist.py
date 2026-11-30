#!/usr/bin/env python3
"""(30-11-2026, Manu: «una checklist individual para cada apartado… que se puedan añadir puntos desde una sesión de Claude»)
Apunta, marca o quita puntos de las CHECKLISTS de RandomStudio (pestaña «Checklists», también en el móvil).
RandomStudio deja este archivo en <RandomStudio>\\checklists\\ de cada equipo y recoge lo que mandes en unos segundos
(con la app abierta; si está cerrada, al abrirla).

  python checklist.py anadir historias "Botón de ideas por tipo" --de maggi
  python checklist.py hecho historias "Botón de ideas por tipo" --de maggi     (por el texto, o por el id que da «ver»)
  python checklist.py quitar historias "texto o id" --de maggi
  python checklist.py ver [historias]                                          (lo que había en la última sincronización)
  python checklist.py lista.json --de maggi      un archivo con [{"apartado": "historias", "texto": "…"}, …]
                                                 (cada punto puede llevar "hecho": true o "op": "hecho" | "quitar")

Apartados: historias (RandomHistorias), cash (RandomCash), studio (RandomStudio), editor (RandomEditor),
clon (RandomClon), verso (RandomVerso), carental (Carental). Uno nuevo se crea solo con el nombre que pongas.
"""
import json, os, random, string, sys, time

AQUI = os.path.dirname(os.path.abspath(__file__))
ENTRADA = os.path.join(AQUI, "entrada")
ESTADO = os.path.join(AQUI, "estado.json")
try: sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
except Exception: pass


def mandar(ops):
    os.makedirs(ENTRADA, exist_ok=True)
    # en orden de llegada aunque se manden varios en el mismo segundo (la app los aplica por orden de nombre)
    nombre = str(time.time_ns()) + "-" + "".join(random.choices(string.ascii_lowercase, k=4)) + ".json"
    tmp = os.path.join(ENTRADA, nombre + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f: json.dump(ops, f, ensure_ascii=False, indent=1)
    os.replace(tmp, os.path.join(ENTRADA, nombre))
    print(f"✓ {len(ops)} cambio(s) mandado(s). RandomStudio los recoge en unos segundos (con la app abierta).")


def ver(apartado):
    if not os.path.exists(ESTADO): sys.exit("Aún no hay copia: abre RandomStudio (se escribe tras la primera sincronización).")
    d = json.load(open(ESTADO, encoding="utf-8"))
    listas = d.get("listas", {})
    for k, l in listas.items():
        if apartado and k != apartado: continue
        items = [i for i in d.get("items", []) if i.get("apartado") == k and not i.get("borrado")]
        print(f"\n== {l.get('nombre', k)} ({k}): {sum(1 for i in items if not i.get('hecho'))} pendientes ==")
        for i in sorted(items, key=lambda i: (bool(i.get("hecho")), i.get("creado", 0))):
            print(f"  [{'x' if i.get('hecho') else ' '}] {i['texto']}  ({i['id']}{', ' + i['de'] if i.get('de') else ''})")
    print(f"\n(copia del {d.get('guardado', '?')})")


def main(a):
    de = a[a.index("--de") + 1] if "--de" in a else ""
    a = [x for i, x in enumerate(a) if x != "--de" and (i == 0 or a[i - 1] != "--de")]
    if not a: print(__doc__); return
    cmd = a[0].lower().replace("ñ", "n")
    if cmd == "ver": return ver(a[1] if len(a) > 1 else "")
    if not de: sys.exit("✗ Di quién lo manda: --de maggi | claudie | manu")
    if cmd in ("anadir", "hecho", "quitar", "pendiente"):
        if len(a) < 3: sys.exit("✗ Falta el apartado o el texto")
        op = {"anadir": "anadir", "hecho": "hecho", "quitar": "quitar", "pendiente": "pendiente"}[cmd]
        return mandar([{"op": op, "apartado": a[1].lower(), "texto": " ".join(a[2:]), "de": de}])
    datos = json.load(sys.stdin) if a[0] == "-" else json.load(open(a[0], encoding="utf-8-sig"))
    datos = datos if isinstance(datos, list) else [datos]
    ops = []
    for x in datos:
        if not x.get("apartado") or not str(x.get("texto", "")).strip(): print(f"✗ sin apartado o texto: {x}"); continue
        ops.append({"op": x.get("op") or ("hecho" if x.get("hecho") else "anadir"), "apartado": str(x["apartado"]).lower(),
                    "texto": str(x["texto"]).strip(), "de": de})
    if ops: mandar(ops)


if __name__ == "__main__":
    main(sys.argv[1:])
