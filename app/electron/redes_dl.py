# -*- coding: utf-8 -*-
"""Convertidor de redes (8-12-2026, MDM › Telepizza Jaén): YouTube, Instagram y TikTok a MP4 o MP3 (y las fotos de las publicaciones).

Él: «un convertidor para descargarnos vídeos de Instagram y de TikTok, que yo puedo seleccionar de dónde es…
720, 480, 4K, 1080… y el audio lo mismo… y también YouTube». Lo lanza RandomStudio (main.cjs, «redes-descargar»)
y cada cambio sale como una línea JSON por stdout, igual que convertidor.py --cli.

  redes_dl.py bajar  URL --red auto|youtube|instagram|tiktok --formato mp4|mp3 [--altura 0|360..2160] [--kbps 192]
                     --destino CARPETA [--h264 1] [--texto 1] [--yt-motor RUTA\\convertidor.py]
  redes_dl.py listar URL --red ... [--max 30]       (los vídeos de una cuenta de TikTok o de YouTube)

- La calidad se elige por el LADO CORTO (un 1080p vertical mide 1080x1920): `format_sort res:N`. Si la red no tiene
  esa calidad (Instagram y TikTok no pasan de 1080p) baja la mejor que haya y lo avisa.
- TikTok sale sin marca de agua (los formatos «play»; el de «download» la lleva y yt-dlp lo deja detrás).
- Instagram y TikTok dan el 1080p en VP9 o H.265: con --h264 se pasa a H.264 + AAC (se abre en cualquier sitio, en el
  RandomEditor y al subirlo a otra cuenta). Con la gráfica (NVENC) si la hay; si no, libx264.
- Con --texto deja al lado un .txt con la cuenta, la fecha, el enlace y el texto de la publicación (para resubirlo).
- YouTube va por el motor rápido de su Convertidor YT si existe (--yt-motor); si no, por yt-dlp normal.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import time

SIN_VENTANA = 0x08000000
COOKIES = None   # (4.113.0) --cookies ARCHIVO: la sesión de Instagram del Studio (main.cjs › instagram_sesion.cjs), solo para Instagram
RED_DE = [("youtube", re.compile(r"^https?://([a-z0-9-]+\.)?(youtube\.com|youtu\.be)/", re.I)),
          ("instagram", re.compile(r"^https?://([a-z0-9-]+\.)?(instagram\.com|instagr\.am)/", re.I)),
          ("tiktok", re.compile(r"^https?://([a-z0-9-]+\.)?tiktok\.com/", re.I))]
NOMBRE_RED = {"youtube": "YouTube", "instagram": "Instagram", "tiktok": "TikTok"}


def emitir(**d):
    sys.stdout.write(json.dumps(d, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def red_de(url):
    for r, rx in RED_DE:
        if rx.search(url):
            return r
    return None


def limpio(s, n=80):
    s = re.sub(r"[\r\n\t]+", " ", str(s or ""))
    s = re.sub(r'[<>:"/\\|?*\x00-\x1f#]', "", s)
    s = re.sub(r"\s+", " ", s).strip(" .")
    return s[:n].strip(" .") or "video"


def op(args, nombre, defecto=None):
    return args[args.index(nombre) + 1] if nombre in args and args.index(nombre) + 1 < len(args) else defecto


def ffprobe_codec(ruta):
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height",
                            "-of", "json", ruta], capture_output=True, text=True, timeout=60, creationflags=SIN_VENTANA)
        s = (json.loads(r.stdout or "{}").get("streams") or [{}])[0]
        return s.get("codec_name"), s.get("width"), s.get("height")
    except Exception:
        return None, None, None


def duracion(ruta):
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", ruta],
                           capture_output=True, text=True, timeout=60, creationflags=SIN_VENTANA)
        return float(r.stdout.strip())
    except Exception:
        return 0.0


def bitrate_video(ruta):
    """kb/s del vídeo (o del archivo entero si el flujo no lo dice)."""
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=bit_rate:format=bit_rate",
                            "-of", "json", ruta], capture_output=True, text=True, timeout=60, creationflags=SIN_VENTANA)
        j = json.loads(r.stdout or "{}")
        b = ((j.get("streams") or [{}])[0].get("bit_rate")) or (j.get("format") or {}).get("bit_rate")
        return int(b) / 1000 if b and str(b).isdigit() else 0
    except Exception:
        return 0


def cuenta_de(info, red):
    """El @ de la cuenta: en Instagram es «channel», en TikTok «uploader» (uploader_id es un número)."""
    if red == "instagram":
        return info.get("channel") or info.get("uploader") or ""
    if red == "tiktok":
        return info.get("uploader") or info.get("channel") or ""
    return info.get("channel") or info.get("uploader") or ""


def texto_corto(info):
    t = str(info.get("title") or "")
    if not t or t.lower().startswith("video by") or t.endswith("..."):
        d = str(info.get("description") or "").strip()
        if d:
            t = re.sub(r"#\S+", "", d.splitlines()[0]).strip() or t
    return limpio(t, 60)


def a_h264(ruta):
    """Pasa el vídeo a H.264 + AAC en el mismo sitio. Devuelve True si lo cambió."""
    codec, w, h = ffprobe_codec(ruta)
    if not codec or codec == "h264":
        return False
    tot = duracion(ruta) or 1.0
    tmp = ruta[:-4] + ".h264.tmp.mp4"
    # (el original de Instagram/TikTok va a 1-3 Mb/s: sin tope, NVENC a calidad fija lo multiplicaba por 8)
    src = bitrate_video(ruta)
    alto = max(w or 0, h or 0)
    techo = 40000 if alto > 2000 else 16000 if alto > 1300 else 8000
    kb = int(min(techo, max(2500, src * 1.6))) if src else (techo // 2)
    tope = ["-b:v", f"{kb}k", "-maxrate", f"{kb * 2}k", "-bufsize", f"{kb * 2}k"]
    for enc in (["-c:v", "h264_nvenc", "-preset", "p5", "-rc", "vbr", "-cq", "21", *tope],
                ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-maxrate", f"{kb * 2}k", "-bufsize", f"{kb * 2}k"]):
        emitir(evento="estado", texto="Pasando a H.264 (" + str(codec).upper() + " → H.264, para que se abra en cualquier sitio)…")
        cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-i", ruta, "-map", "0:v:0", "-map", "0:a?",
               *enc, "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", tmp]
        p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, creationflags=SIN_VENTANA)   # (22-12) con muchos avisos y sin leerlos, se quedaban los dos esperando
        for linea in p.stdout:
            if linea.startswith("out_time_us="):
                try:
                    emitir(evento="progreso", pct=round(min(99.0, int(linea.split("=")[1]) / 1e6 / tot * 100), 1))
                except ValueError:
                    pass
        p.wait()
        if p.returncode == 0 and os.path.exists(tmp) and os.path.getsize(tmp) > 1000:
            os.replace(tmp, ruta)
            return True
        try:
            os.remove(tmp)
        except OSError:
            pass
    emitir(evento="aviso", texto="No se pudo pasar a H.264: se queda en " + str(codec).upper())
    return False


def escribir_texto(ruta_video, info, red, url):
    txt = os.path.splitext(ruta_video)[0] + ".txt"
    fecha = info.get("upload_date") or ""
    if len(fecha) == 8:
        fecha = fecha[6:8] + "/" + fecha[4:6] + "/" + fecha[0:4]
    lineas = ["Red: " + NOMBRE_RED.get(red, red),
              "Cuenta: @" + str(cuenta_de(info, red) or "?") + (" (" + str(info.get("channel") if red == "tiktok" else info.get("uploader")) + ")" if (info.get("channel") if red == "tiktok" else info.get("uploader")) else ""),
              "Publicado: " + (fecha or "?"),
              "Enlace: " + str(info.get("webpage_url") or url), "",
              "Texto de la publicación:", str(info.get("description") or info.get("title") or "").strip(), ""]
    if info.get("track") or info.get("artist"):
        lineas += ["Música: " + " - ".join(x for x in [info.get("artist"), info.get("track")] if x), ""]
    with open(txt, "w", encoding="utf-8") as f:
        f.write("\n".join(lineas))
    return txt


class Cancelado(Exception):
    pass


def bajar_ytdlp(url, red, formato, altura, kbps, destino):
    import yt_dlp
    t_ult = [0.0]

    def hook(d):
        if d.get("status") == "downloading":
            if time.time() - t_ult[0] < 0.4:
                return
            t_ult[0] = time.time()
            tot = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
            if tot:
                emitir(evento="progreso", pct=round(min(100.0, d.get("downloaded_bytes", 0) * 100.0 / tot), 1))
                vel = d.get("speed") or 0
                emitir(evento="estado", texto="Descargando… " + (f"{vel / 1048576:.1f} MB/s" if vel else ""))
            else:
                emitir(evento="marquesina", activa=True)
        elif d.get("status") == "finished":
            emitir(evento="marquesina", activa=True)
            emitir(evento="estado", texto="Uniendo vídeo y audio…" if formato == "mp4" else "Pasando a MP3…")

    plantilla = os.path.join(destino, "_bajando_" + red + "_%(id)s.%(ext)s")   # luego se renombra con la cuenta y el texto
    o = {"outtmpl": plantilla, "progress_hooks": [hook], "noplaylist": True, "quiet": True, "no_warnings": True, "noprogress": True,
         "windowsfilenames": True, "restrictfilenames": False, "concurrent_fragment_downloads": 8, "retries": 15,
         "fragment_retries": 15, "socket_timeout": 30, "continuedl": True, "overwrites": True}
    if COOKIES and red == "instagram":
        o["cookiefile"] = COOKIES
    if formato == "mp4":
        o["format"] = "bv*+ba/b"
        o["format_sort"] = ([f"res:{altura}"] if altura else ["res"]) + ["vcodec:h264", "acodec:aac"]
        o["merge_output_format"] = "mp4"
    else:
        o["format"] = "ba/b"
        o["postprocessors"] = [{"key": "FFmpegExtractAudio", "preferredcodec": "mp3", "preferredquality": str(kbps)}]
    with yt_dlp.YoutubeDL(o) as y:
        info = y.extract_info(url, download=True)
        if info.get("_type") == "playlist" and info.get("entries"):
            info = next(e for e in info["entries"] if e)
        ruta = (info.get("requested_downloads") or [{}])[0].get("filepath") or y.prepare_filename(info)
    if formato == "mp3":
        ruta = os.path.splitext(ruta)[0] + ".mp3"
    if os.path.exists(ruta):
        nombre = NOMBRE_RED[red] + " - " + limpio(cuenta_de(info, red) or "cuenta", 40) + " - " + texto_corto(info) + " [" + str(info.get("id")) + "]"
        final = os.path.join(destino, nombre + os.path.splitext(ruta)[1])
        os.replace(ruta, final)
        ruta = final
    return info, ruta


# ——— (8-12, 4.61.0) PUBLICACIONES CON FOTOS ———
# Él: «nos vamos a descargar también publicaciones… la intención es descargarte la imagen al completo».
# yt-dlp lee la publicación entera pero tira las fotos («There is no video in this post» en Instagram, «No video
# formats found» en las fotos de TikTok). Se escuchan los datos que yt-dlp ya ha bajado (sin iniciar sesión) y se
# guardan todas las fotos a su tamaño completo, en el orden del carrusel, más los vídeos que lleve y el .txt.
def _escuchar(clase, metodo, caja):
    orig = getattr(clase, metodo)

    def espia(self, d, *a, **k):
        if isinstance(d, dict):
            caja.setdefault(metodo, d)
        return orig(self, d, *a, **k)
    setattr(clase, metodo, espia)
    return lambda: setattr(clase, metodo, orig)


def _mayor(cands, clave_url="url"):
    cands = [c for c in (cands or []) if isinstance(c, dict) and c.get(clave_url)]
    if not cands:
        return None
    return max(cands, key=lambda c: (c.get("width") or 0) * (c.get("height") or 0))[clave_url]


def _fecha_unix(t):
    try:
        return time.strftime("%Y%m%d", time.localtime(int(t)))
    except Exception:
        return ""


def leer_publicacion(url, red):
    """Lo que trae la publicación: (datos para el .txt, [{"tipo": "foto"|"video", "url"}]). Lista vacía si no hay fotos."""
    import yt_dlp
    caja, quitar = {}, []
    if red == "instagram":
        from yt_dlp.extractor.instagram import InstagramIE
        quitar.append(_escuchar(InstagramIE, "_extract_product", caja))
    else:
        from yt_dlp.extractor.tiktok import TikTokBaseIE
        quitar.append(_escuchar(TikTokBaseIE, "_parse_aweme_video_web", caja))
        quitar.append(_escuchar(TikTokBaseIE, "_parse_aweme_video_app", caja))
        url = re.sub(r"/photo/", "/video/", url)          # (yt-dlp no conoce los enlaces /photo/)
    try:
        with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "noplaylist": True, "skip_download": True,
                               **({"cookiefile": COOKIES} if COOKIES and red == "instagram" else {})}) as y:
            try:
                y.extract_info(url, download=False)
            except Exception:
                pass                                        # (lo normal en una de fotos: yt-dlp no encuentra vídeo)
    finally:
        for q in quitar:
            q()
    media, datos = [], {}
    if red == "instagram":
        p = caja.get("_extract_product") or {}
        for m in (p.get("carousel_media") or [p]):
            if not isinstance(m, dict):
                continue
            v = _mayor(m.get("video_versions"))
            f = _mayor((m.get("image_versions2") or {}).get("candidates"))
            if m.get("media_type") == 2 and v:
                media.append({"tipo": "video", "url": v})
            elif f:
                media.append({"tipo": "foto", "url": f})
        u = p.get("user") or {}
        datos = {"id": p.get("code") or p.get("id"), "channel": u.get("username"), "uploader": u.get("full_name"),
                 "description": (p.get("caption") or {}).get("text") or "", "upload_date": _fecha_unix(p.get("taken_at"))}
    else:
        d = caja.get("_parse_aweme_video_web") or {}
        if d:
            fotos = [_mayor([{"url": (i.get("imageURL") or {}).get("urlList", [None])[0], "width": i.get("imageWidth"), "height": i.get("imageHeight")}])
                     for i in ((d.get("imagePost") or {}).get("images") or [])]
            a, mu = d.get("author") or {}, d.get("music") or {}
            datos = {"id": d.get("id"), "uploader": a.get("uniqueId"), "channel": a.get("nickname"), "description": d.get("desc") or "",
                     "upload_date": _fecha_unix(d.get("createTime")), "track": mu.get("title"), "artist": mu.get("authorName")}
        else:
            d = caja.get("_parse_aweme_video_app") or {}
            fotos = [((i.get("display_image") or {}).get("url_list") or [None])[0] for i in ((d.get("image_post_info") or {}).get("images") or [])]
            a, mu = d.get("author") or {}, d.get("music") or {}
            datos = {"id": d.get("aweme_id"), "uploader": a.get("unique_id"), "channel": a.get("nickname"), "description": d.get("desc") or "",
                     "upload_date": _fecha_unix(d.get("create_time")), "track": mu.get("title"), "artist": mu.get("author")}
        media = [{"tipo": "foto", "url": f} for f in fotos if f]
    if not any(m["tipo"] == "foto" for m in media):
        return datos, []
    datos["webpage_url"] = url
    datos["title"] = (datos.get("description") or "").split("\n")[0][:120]
    return datos, media


def bajar_publicacion(datos, media, red, destino, h264):
    """Baja cada foto (y vídeo) de la publicación. Devuelve las rutas en el orden del carrusel."""
    import yt_dlp
    base = NOMBRE_RED[red] + " - " + limpio(cuenta_de(datos, red) or "cuenta", 40) + " - " + texto_corto(datos) + " [" + str(datos.get("id") or "publicacion") + "]"
    rutas, n = [], len(media)
    with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True}) as y:
        for i, m in enumerate(media):
            emitir(evento="estado", texto=("Bajando la foto " if m["tipo"] == "foto" else "Bajando el vídeo ") + f"{i + 1} de {n}…")
            emitir(evento="progreso", pct=round(i * 100.0 / n, 1))
            ext = ".mp4" if m["tipo"] == "video" else ".webp" if re.search(r"\.webp(\?|$)", m["url"]) else ".jpg"
            ruta = os.path.join(destino, base + (f" {i + 1:02d}" if n > 1 else "") + ext)
            r = y.urlopen(m["url"])
            with open(ruta + ".part", "wb") as f:
                while True:
                    b = r.read(1 << 16)
                    if not b:
                        break
                    f.write(b)
            os.replace(ruta + ".part", ruta)
            if m["tipo"] == "video" and h264:
                a_h264(ruta)
            rutas.append(ruta)
    emitir(evento="progreso", pct=100.0)
    return rutas


def resumen_fotos(rutas):
    f = sum(1 for r in rutas if not r.lower().endswith(".mp4"))
    v = len(rutas) - f
    return (f"{f} foto" + ("s" if f != 1 else "")) + (f" y {v} vídeo" + ("s" if v != 1 else "") if v else "")


def bajar_youtube_rapido(motor, url, formato, altura, kbps, destino):
    """El motor de 8 conexiones de su Convertidor YT (convertidor.py --cli), reenviando sus eventos."""
    cmd = [sys.executable, motor, "--cli", url, formato, "--altura", str(altura or 2160), "--kbps", str(kbps), "--destino", destino]
    p = subprocess.Popen(cmd, cwd=os.path.dirname(motor), stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                         encoding="utf-8", errors="replace", creationflags=SIN_VENTANA)
    archivos, error = [], None
    for linea in p.stdout:
        s = linea.strip()
        if not s.startswith("{"):
            continue
        try:
            ev = json.loads(s)
        except ValueError:
            continue
        if ev.get("evento") == "fin":
            archivos = ev.get("archivos") or []
        elif ev.get("evento") == "error":
            error = ev.get("mensaje")
        else:
            emitir(**ev)
    p.wait()
    if not archivos:
        raise RuntimeError(error or ("el motor de YouTube terminó sin archivo: " + (p.stderr.read() or "")[-300:]))
    return archivos[0]


def mensaje_error(e, red):
    t = str(e)
    if re.search(r"login|log in|private|cookies|not available|rate-limit|429", t, re.I):
        if red == "instagram" and COOKIES:
            return "Instagram no lo deja bajar ni con la sesión del Studio (la sesión caducó, o la cuenta está limitada por demasiadas descargas). Vuelve a entrar en Instagram en el convertidor o espera un rato."
        if red == "instagram":
            return "Instagram no deja bajarlo sin iniciar sesión (cuenta privada o demasiadas descargas seguidas). Espera unos minutos y vuelve a probar."
        if red == "tiktok":
            return "TikTok no deja bajarlo: la cuenta es privada o el vídeo ya no está."
    if "Unsupported URL" in t:
        return "Ese enlace no es de un vídeo ni de una publicación (pega el enlace de la publicación, el reel o el vídeo)."
    return re.sub(r"^ERROR:\s*", "", t.splitlines()[-1] if t else "error")[:300]


def bajar(args):
    url = args[0]
    red = op(args, "--red", "auto")
    detectada = red_de(url)
    if red == "auto":
        red = detectada
    if not red or red not in NOMBRE_RED:
        emitir(evento="error", mensaje="No reconozco el enlace: tiene que ser de YouTube, Instagram o TikTok")
        sys.exit(2)
    if detectada and detectada != red:
        emitir(evento="error", mensaje="Ese enlace es de " + NOMBRE_RED[detectada] + ", no de " + NOMBRE_RED[red])
        sys.exit(2)
    formato = "mp3" if op(args, "--formato") == "mp3" else "mp4"
    altura = int(op(args, "--altura", "0") or 0)
    kbps = int(op(args, "--kbps", "192") or 192)
    destino = op(args, "--destino") or os.getcwd()
    os.makedirs(destino, exist_ok=True)
    h264 = op(args, "--h264", "1") == "1"
    con_texto = op(args, "--texto", "1") == "1"
    motor = op(args, "--yt-motor")
    emitir(evento="estado", texto="Leyendo el enlace de " + NOMBRE_RED[red] + "…")
    emitir(evento="marquesina", activa=True)
    info = {}
    try:
        if red == "youtube" and motor and os.path.exists(motor):
            ruta = bajar_youtube_rapido(motor, url, formato, altura, kbps, destino)
            if con_texto or formato == "mp4":
                try:
                    import yt_dlp
                    with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "noplaylist": True}) as y:
                        info = y.extract_info(url, download=False, process=False) or {}
                except Exception:
                    info = {}
        else:
            # (4.61.0) una publicación (Instagram /p/, TikTok /photo/) puede traer fotos: se miran antes; si yt-dlp dice
            # que no hay vídeo, también (un enlace corto o /video/ de TikTok puede ser de fotos)
            if red in ("instagram", "tiktok") and re.search(r"instagram\.com/(?:[^/]+/)?p/|tiktok\.com/@[^/]+/photo/", url, re.I):
                fin_fotos(url, red, destino, h264, con_texto, formato)
            try:
                info, ruta = bajar_ytdlp(url, red, formato, altura, kbps, destino)
                # (una de fotos de TikTok con música: yt-dlp baja solo la música; si se pidió vídeo, van las fotos)
                if formato == "mp4" and red in ("instagram", "tiktok") and ruta and os.path.exists(ruta) and not ffprobe_codec(ruta)[0]:
                    try:
                        os.remove(ruta)
                    except OSError:
                        pass
                    fin_fotos(url, red, destino, h264, con_texto, formato)
            except Exception as e:
                if red in ("instagram", "tiktok") and re.search(r"no video|No video formats", str(e), re.I):
                    fin_fotos(url, red, destino, h264, con_texto, formato)
                raise
    except SystemExit:
        raise
    except Exception as e:
        emitir(evento="error", mensaje=mensaje_error(e, red))
        sys.exit(1)
    if not ruta or not os.path.exists(ruta):
        emitir(evento="error", mensaje="La descarga terminó pero no encuentro el archivo")
        sys.exit(1)
    emitir(evento="marquesina", activa=False)
    if formato == "mp4":
        codec, w, h = ffprobe_codec(ruta)
        if altura and w and h and min(w, h) < altura * 0.9:
            emitir(evento="aviso", texto=f"{NOMBRE_RED[red]} no lo tiene a {altura}p: bajado a {min(w, h)}p, lo máximo que hay")
        if h264:
            a_h264(ruta)
        codec, w, h = ffprobe_codec(ruta)
        emitir(evento="calidad", texto=(f"{min(w, h)}p" if w and h else "") + (" " + str(codec).upper() if codec else ""))
    archivos = [ruta]
    if con_texto and info:
        try:
            archivos.append(escribir_texto(ruta, info, red, url))
        except Exception:
            pass
    emitir(evento="fin", archivos=archivos, ok=True, red=red, titulo=(texto_corto(info) if info else os.path.splitext(os.path.basename(ruta))[0])[:120])
    sys.exit(0)


def fin_fotos(url, red, destino, h264, con_texto, formato):
    """Si la publicación trae fotos, las baja todas y termina aquí (fin). Si no, vuelve y sigue como un vídeo."""
    emitir(evento="estado", texto="Mirando si la publicación trae fotos…")
    datos, media = leer_publicacion(url, red)
    if not media:
        return
    if formato == "mp3":
        emitir(evento="aviso", texto="Es una publicación de fotos: se bajan las fotos (no tiene audio que sacar)")
    emitir(evento="marquesina", activa=False)
    try:
        rutas = bajar_publicacion(datos, media, red, destino, h264)
    except Exception as e:
        emitir(evento="error", mensaje="No se pudieron bajar las fotos: " + mensaje_error(e, red))
        sys.exit(1)
    archivos = list(rutas)
    if con_texto:
        try:
            archivos.append(escribir_texto(re.sub(r" 01(\.\w+)$", r"\1", rutas[0]), datos, red, url))
        except Exception:
            pass
    emitir(evento="calidad", texto=resumen_fotos(rutas))
    emitir(evento="fin", archivos=archivos, ok=True, red=red, fotos=sum(1 for r in rutas if not r.lower().endswith(".mp4")), titulo=texto_corto(datos)[:120])
    sys.exit(0)


def listar(args):
    """Los últimos vídeos de una cuenta (TikTok o YouTube). Instagram no deja listar una cuenta entera sin sesión."""
    import yt_dlp
    url = args[0]
    red = op(args, "--red", "auto")
    if red == "auto":
        red = red_de(url)
    if red == "instagram":
        emitir(evento="error", mensaje="Instagram no deja ver una cuenta entera sin iniciar sesión: abre la cuenta, copia el enlace de cada reel y pégalos aquí (uno por línea).")
        sys.exit(1)
    if red not in NOMBRE_RED:
        emitir(evento="error", mensaje="No reconozco el enlace: tiene que ser de YouTube, Instagram o TikTok")
        sys.exit(2)
    n = int(op(args, "--max", "30") or 30)
    try:
        with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "extract_flat": "in_playlist", "playlistend": n}) as y:
            info = y.extract_info(url, download=False)
    except Exception as e:
        emitir(evento="error", mensaje=mensaje_error(e, red))
        sys.exit(1)
    entradas = []
    for e in (info.get("entries") or [])[:n]:
        if not e:
            continue
        u = e.get("url") or e.get("webpage_url") or ""
        if red == "youtube" and u and not u.startswith("http"):
            u = "https://www.youtube.com/watch?v=" + u
        miniatura = e.get("thumbnail") or ((e.get("thumbnails") or [{}])[-1].get("url"))
        entradas.append({"url": u, "id": e.get("id"), "titulo": str(e.get("title") or e.get("description") or e.get("id") or "")[:140],
                         "duracion": e.get("duration"), "vistas": e.get("view_count"), "miniatura": miniatura,
                         "fecha": e.get("timestamp") or e.get("upload_date")})
    if not entradas:
        emitir(evento="error", mensaje="Esa cuenta no tiene vídeos que se puedan ver (o es privada).")
        sys.exit(1)
    emitir(evento="lista", cuenta=str(info.get("uploader") or info.get("title") or info.get("id") or ""), red=red, entradas=entradas)
    sys.exit(0)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    _ck = op(sys.argv, "--cookies")
    if _ck and os.path.exists(_ck):
        COOKIES = _ck
    if len(sys.argv) < 3 or sys.argv[1] not in ("bajar", "listar"):
        print(__doc__)
        sys.exit(2)
    if not shutil.which("ffmpeg"):
        emitir(evento="error", mensaje="Falta ffmpeg en este equipo")
        sys.exit(1)
    (bajar if sys.argv[1] == "bajar" else listar)(sys.argv[2:])
