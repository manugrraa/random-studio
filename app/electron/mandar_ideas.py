#!/usr/bin/env python3
"""(10-12-2026, Manu: «las ideas de Claude no se van a poder pedir dentro de MDM Studio. Se hacen desde aquí… los lunes y
los jueves… análisis de los vídeos virales del nicho… y me mandas 10 ideas a MDM Studio».)

Manda ideas a MDM Studio → Ideas → «Por revisar». RandomStudio deja este archivo en <RandomStudio>\\MDM\\ideas\\ de cada
equipo; lo que mandes lo sube el Studio de escritorio abierto (con la sesión de Google de MDM) y lo pasa a «enviadas».
Allí cualquiera del equipo las aprueba (van al carrete), las descarta o las cambia.

  python mandar_ideas.py ideas.json        (una lista de ideas, o {"ideas": [...]})
  python mandar_ideas.py - < ideas.json    (por la entrada estándar)
  python mandar_ideas.py --ver             lo que espera en el buzón y lo último enviado

Cada idea:
  nicho       id del nicho: "compraventa" (concesionarios, compraventas y talleres), "reformas", "pisosvacacionales", "hosteleria"
              o "rivals" (RDeRandom)
  titulo      ≤ 80 caracteres (no entra si ya hay una idea con el mismo título)
  gancho      la primera frase del vídeo, literal
  guion       3-6 frases: qué se graba y qué se dice, en orden
  formato     a cámara | lista o top | antes y después | tour | reacción | comparativa | tutorial | humor | pov | reto
  a_camara    true / false
  etiquetas   2-4 palabras clave
  por_que     una frase: por qué puede hacerse viral (la tendencia o el ejemplo con cifras)
  referencia  enlace a un vídeo de ejemplo (o vacío)
  libreto     (MDM 0.12, opcional) el guion por interlocutores, listo para grabar:
              {"voces": ["Vendedor", "Cliente"], "partes": [{"voz": "Vendedor", "dice": "lo que dice", "hace": "plano o lo que se ve"}]}
              1 voz si habla una sola persona (RDeRandom: "Manu"), 2 o más si el vídeo lo pide. Una parte sin diálogo (solo plano,
              acción o texto en pantalla) lleva "voz": "" y el texto en "hace". Si no se manda, MDM Studio lo escribe con IA al aprobarla.
"""
import json, os, sys, time, random, string

AQUI = os.path.dirname(os.path.abspath(__file__))
ENTRADA = os.path.join(AQUI, "entrada")
ENVIADAS = os.path.join(AQUI, "enviadas")
# (15-12) los de mdm_nichos: «hosteleria» (antes se llamaba «restauracion», que vale igual) y «rivals» (RDeRandom, RIVALS de Roblox)
# (22-12) «reformas» y «pisosvacacionales»: los clientes nuevos de MDM
NICHOS = {"compraventa", "hosteleria", "rivals", "reformas", "pisosvacacionales"}
ALIAS = {"restauracion": "hosteleria", "pisos": "pisosvacacionales", "vacacional": "pisosvacacionales", "reforma": "reformas"}
try: sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
except Exception: pass


def limpiar(i):
    if not isinstance(i, dict): raise ValueError("cada idea tiene que ser un objeto")
    t = str(i.get("titulo") or "").strip()
    if len(t) < 4: raise ValueError("idea sin título")
    if len(t) > 120: raise ValueError("título demasiado largo: " + t[:40] + "…")
    n = str(i.get("nicho") or "").strip()
    n = ALIAS.get(n, n)
    if n and n not in NICHOS: raise ValueError("nicho desconocido «" + n + "» en «" + t + "» (vale: " + ", ".join(sorted(NICHOS)) + ")")
    et = i.get("etiquetas") or []
    if isinstance(et, str): et = [x.strip() for x in et.split(",")]
    return {"nicho": n or None, "titulo": t, "gancho": str(i.get("gancho") or "").strip(), "guion": str(i.get("guion") or "").strip(),
            "formato": str(i.get("formato") or "").strip(), "a_camara": bool(i.get("a_camara", True)),
            "etiquetas": [str(x).strip() for x in et if str(x).strip()][:8], "por_que": str(i.get("por_que") or "").strip(),
            "referencia": str(i.get("referencia") or "").strip(), **({"libreto": lib} if (lib := libreto(i.get("libreto"))) else {})}


def libreto(x):
    """(MDM 0.12) El guion por interlocutores, si viene y tiene forma: {voces: [..], partes: [{voz, dice, hace}]}. Si no, None."""
    if not isinstance(x, dict): return None
    voces = [str(v).strip()[:40] for v in (x.get("voces") or []) if str(v).strip()][:5]
    partes = []
    for p in (x.get("partes") or [])[:40]:
        if not isinstance(p, dict): continue
        dice, hace = str(p.get("dice") or "").strip(), str(p.get("hace") or "").strip()
        if not dice and not hace: continue
        voz = p.get("voz")
        partes.append({"voz": voz if isinstance(voz, int) else str(voz or "").strip(), "dice": dice, "hace": hace})
    return {"voces": voces or ["Voz"], "partes": partes} if partes else None


def ver():
    for d, nombre in ((ENTRADA, "Esperando a que el Studio las suba"), (ENVIADAS, "Enviadas (últimas)")):
        fs = sorted(x for x in (os.listdir(d) if os.path.isdir(d) else []) if x.endswith(".json"))
        print(nombre + ": " + (", ".join(fs[-8:]) if fs else "nada"))
        if d == ENVIADAS and fs:
            r = os.path.join(d, fs[-1].replace(".json", ".resultado.txt"))
            if os.path.exists(r): print("  " + fs[-1] + ": " + open(r, encoding="utf-8").read().strip())


def main(a):
    if not a or a[0] in ("-h", "--help"): print(__doc__); return 0
    if a[0] == "--ver": ver(); return 0
    txt = sys.stdin.read() if a[0] == "-" else open(a[0], encoding="utf-8-sig").read()
    d = json.loads(txt)
    lista = d if isinstance(d, list) else (d.get("ideas") if isinstance(d, dict) else None)
    if not isinstance(lista, list) or not lista: print("ERROR: no hay ninguna idea"); return 1
    try: ideas = [limpiar(i) for i in lista]
    except ValueError as e: print("ERROR: " + str(e)); return 1
    vistos = set()
    ideas = [i for i in ideas if not (i["titulo"].lower() in vistos or vistos.add(i["titulo"].lower()))]
    os.makedirs(ENTRADA, exist_ok=True)
    nombre = time.strftime("%Y%m%d-%H%M%S") + "-" + "".join(random.choice(string.ascii_lowercase) for _ in range(4)) + ".json"
    tmp = os.path.join(ENTRADA, nombre + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f: json.dump({"ideas": ideas}, f, ensure_ascii=False, indent=1)
    os.replace(tmp, os.path.join(ENTRADA, nombre))
    print("OK: " + str(len(ideas)) + " ideas en el buzón (" + nombre + "). RandomStudio las sube a MDM Studio en un par de minutos (con la app abierta).")
    print("Para ver si ya subieron: python \"" + os.path.join(AQUI, "mandar_ideas.py") + "\" --ver")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
