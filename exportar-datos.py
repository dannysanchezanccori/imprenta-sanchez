
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Exporta los datos publicados en Supabase a archivos locales del repositorio.

Qu? hace:
- Lee la configuraci?n de js/cloud-config.js (url, anonKey, bucket).
- Descarga settings, services, products, reviews, faqs, seasonal_products y gallery desde Supabase.
- Descarga a img/ las im?genes referenciadas (Supabase Storage o URLs externas) y
  reescribe las rutas en los datos para que apunten a archivos locales del repo.
- Regenera js/data.js con una copia completa y v?lida (window.SITE_DATA_DEFAULT).

Uso:
  python exportar-datos.py

Requisitos:
- Python 3.8+
- Acceso a internet
- js/cloud-config.js con la URL y la clave p?blica (anon/publishable) del proyecto

Nota:
- No usa ni requiere claves secretas (service_role / sb_secret_...).
- Ejecuta este script despu?s de hacer cambios desde el panel para que el repo
  quede actualizado para GitHub Pages / respaldo / edici?n manual.
"""
from __future__ import annotations

import json
import mimetypes
import os
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CONFIG_PATH = ROOT / "js" / "cloud-config.js"
OUTPUT_JS = ROOT / "js" / "data.js"
IMG_DIR = ROOT / "img" / "exported"

# Im?genes locales que ya existen en el repo (se conservan tal cual).
# Tambi?n se conservan rutas locales ya presentes en los datos.
LEGACY_IMAGES = {
    "img/tajetas_servicios.png": "img/tajetas_servicios.webp",
    "img/volante_servicios.png": "img/volante_servicios.webp",
    "img/volante_2.jpeg": "img/volante_2.webp",
    "img/formato_web.png": "img/formato_web.webp",
}


def die(msg: str) -> None:
    print("ERROR: " + msg)
    sys.exit(1)


def read_config() -> dict:
    if not CONFIG_PATH.exists():
        die(f"No se encontr? {CONFIG_PATH}")
    text = CONFIG_PATH.read_text(encoding="utf-8", errors="ignore")
    def pick(name: str, default: str = "") -> str:
        m = re.search(rf"{re.escape(name)}\s*:\s*'([^']*)'", text)
        return m.group(1) if m else default
    cfg = {
        "url": pick("url").rstrip("/"),
        "anonKey": pick("anonKey"),
        "storageBucket": pick("storageBucket", "imagenes") or "imagenes",
    }
    if not cfg["url"] or "TU-PROYECTO" in cfg["url"]:
        die("Configura la URL de Supabase en js/cloud-config.js")
    if not cfg["anonKey"] or cfg["anonKey"].startswith("TU_"):
        die("Configura la clave p?blica (anon/publishable) en js/cloud-config.js")
    if cfg["anonKey"].startswith("sb_secret") or "service_role" in cfg["anonKey"]:
        die("La clave configurada parece secreta. Usa solo la clave p?blica anon/publishable.")
    return cfg


def api_get(cfg: dict, path: str):
    req = urllib.request.Request(
        cfg["url"] + path,
        headers={
            "apikey": cfg["anonKey"],
            "Authorization": "Bearer " + cfg["anonKey"],
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read().decode("utf-8"))


def normalize_local_path(value: str) -> str:
    v = str(value or "").strip().replace("\\", "/")
    if not v:
        return ""
    v = LEGACY_IMAGES.get(v, v)
    if v.startswith("../"):
        v = v[3:]
    return v


def is_local_repo_file(path: str) -> bool:
    v = normalize_local_path(path)
    return bool(v) and not re.match(r"^https?://", v, re.I) and not v.startswith("data:")


def safe_name(name: str) -> str:
    name = os.path.basename(name)
    name = re.sub(r"[^A-Za-z0-9._-]+", "_", name).strip("._")
    return name or "imagen"


def guess_ext(url: str, content_type: str = "") -> str:
    # Prefer extension from URL path
    path = urllib.parse.urlparse(url).path
    ext = os.path.splitext(path)[1].lower()
    if ext in {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"}:
        return ".jpg" if ext == ".jpeg" else ext
    ct = (content_type or "").split(";")[0].strip().lower()
    mapping = {
        "image/png": ".png",
        "image/jpeg": ".jpg",
        "image/webp": ".webp",
        "image/gif": ".gif",
        "image/svg+xml": ".svg",
    }
    return mapping.get(ct, ".jpg")


def download_image(url: str, dest_dir: Path, used: set[str]) -> str:
    parsed = urllib.parse.urlparse(url)
    base = safe_name(os.path.splitext(os.path.basename(parsed.path))[0]) or "imagen"
    req = urllib.request.Request(url, headers={"User-Agent": "ImprentaSanchez-Export/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        content_type = r.headers.get("Content-Type", "")
        data = r.read()
        ext = guess_ext(url, content_type)
    filename = base + ext
    i = 2
    while filename.lower() in used:
        filename = f"{base}_{i}{ext}"
        i += 1
    used.add(filename.lower())
    dest_dir.mkdir(parents=True, exist_ok=True)
    (dest_dir / filename).write_bytes(data)
    return f"img/exported/{filename}"


def localize_image(value: str, cache: dict[str, str], used: set[str], stats: dict) -> str:
    v = normalize_local_path(value)
    if not v:
        return ""
    if is_local_repo_file(v):
        local = ROOT / v
        if local.exists():
            stats["local_ok"] += 1
            return v
        # keep path even if missing, but warn
        stats["local_missing"].append(v)
        return v
    if not re.match(r"^https?://", v, re.I):
        return v
    if v in cache:
        return cache[v]
    try:
        local_path = download_image(v, IMG_DIR, used)
        cache[v] = local_path
        stats["downloaded"] += 1
        print(f"  - imagen: {v} -> {local_path}")
    except Exception as e:
        # Keep original URL if download fails, but warn.
        cache[v] = v
        stats["download_failed"].append(f"{v} ({e})")
        print(f"  ! no se pudo descargar: {v} ({e})")
    return cache[v]


def normalize_faqs(value):
    if value is None:
        return []
    items = value if isinstance(value, list) else value.get("items")
    if not isinstance(items, list):
        return []
    out = []
    for i, item in enumerate(items, 1):
        if not isinstance(item, dict):
            continue
        q = str(item.get("question") or "").strip()
        a = str(item.get("answer") or "").strip()
        if not q or not a:
            continue
        out.append({"id": str(item.get("id") or f"faq-{i}"), "question": q, "answer": a})
    return out


def normalize_seasonal(value, cache, used, stats):
    if value is None:
        return []
    items = value if isinstance(value, list) else value.get("items")
    if not isinstance(items, list):
        return []
    out = []
    for i, item in enumerate(items, 1):
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "").strip()
        if not name:
            continue
        out.append({
            "id": str(item.get("id") or f"temp-{i}"),
            "name": name,
            "description": str(item.get("description") or "").strip(),
            "image": localize_image(item.get("image") or "", cache, used, stats),
            "badge": str(item.get("badge") or "Temporada").strip() or "Temporada",
        })
    return out


def normalize_gallery(value, cache, used, stats):
    if value is None:
        return []
    items = value if isinstance(value, list) else value.get("items")
    if not isinstance(items, list):
        return []
    out = []
    for i, item in enumerate(items, 1):
        if not isinstance(item, dict):
            continue
        image = localize_image(item.get("image") or "", cache, used, stats)
        title = str(item.get("title") or "").strip()
        description = str(item.get("description") or "").strip()
        if not (image or title or description):
            continue
        out.append({
            "id": str(item.get("id") or f"gal_{i}"),
            "title": title,
            "description": description,
            "image": image,
        })
    return out


def clean_service(row, cache, used, stats):
    return {
        "id": str(row.get("id") or ""),
        "title": str(row.get("title") or "").strip(),
        "description": str(row.get("description") or "").strip(),
        "icon": str(row.get("icon") or "default").strip() or "default",
        "image": localize_image(row.get("image") or "", cache, used, stats),
    }


def clean_product(row, cache, used, stats):
    return {
        "id": str(row.get("id") or ""),
        "name": str(row.get("name") or "").strip(),
        "description": str(row.get("description") or "").strip(),
        "image": localize_image(row.get("image") or "", cache, used, stats),
        "badge": str(row.get("badge") or "").strip(),
    }


def clean_review(row):
    return {
        "id": str(row.get("id") or ""),
        "name": str(row.get("name") or "").strip(),
        "text": str(row.get("text") or "").strip(),
        "rating": int(row.get("rating") or 5),
        "status": str(row.get("status") or "pending").strip() or "pending",
        "date": str(row.get("date") or "").strip(),
    }


def main() -> None:
    cfg = read_config()
    print("Conectando a Supabase...")
    print(f"  URL: {cfg['url']}")

    settings_rows = api_get(cfg, "/rest/v1/site_settings?select=id,value")
    services = api_get(cfg, "/rest/v1/services?select=id,title,description,icon,image,position&order=position.asc,id.asc")
    products = api_get(cfg, "/rest/v1/products?select=id,name,description,image,badge,position&order=position.asc,id.asc")
    reviews = api_get(cfg, "/rest/v1/reviews?select=id,name,text,rating,status,date&order=date.desc")

    rows = {r["id"]: r.get("value") for r in settings_rows if isinstance(r, dict)}
    settings = rows.get("main") if isinstance(rows.get("main"), dict) else {}
    faqs = normalize_faqs(rows.get("faqs"))

    cache: dict[str, str] = {}
    used_names: set[str] = set()
    # reserve names already present in img/exported to avoid collisions
    if IMG_DIR.exists():
        for p in IMG_DIR.iterdir():
            if p.is_file():
                used_names.add(p.name.lower())

    stats = {"downloaded": 0, "local_ok": 0, "local_missing": [], "download_failed": []}

    # Localize settings hero photos
    for key in ["heroPhoto1", "heroPhoto2", "heroPhoto3"]:
        if key in settings:
            settings[key] = localize_image(settings.get(key) or "", cache, used_names, stats)

    seasonal = normalize_seasonal(rows.get("seasonal_products"), cache, used_names, stats)
    gallery = normalize_gallery(rows.get("gallery"), cache, used_names, stats)
    clients = normalize_gallery(rows.get("clients"), cache, used_names, stats)
    services_clean = [clean_service(r, cache, used_names, stats) for r in services if isinstance(r, dict)]
    products_clean = [clean_product(r, cache, used_names, stats) for r in products if isinstance(r, dict)]
    reviews_clean = [clean_review(r) for r in reviews if isinstance(r, dict)]

    data = {
        "settings": settings,
        "services": services_clean,
        "products": products_clean,
        "reviews": reviews_clean,
        "faqs": faqs,
        "seasonalProducts": seasonal,
        "gallery": gallery,
        "clients": clients,
    }

    js = "/* Archivo generado autom?ticamente por exportar-datos.py. No editar a mano. */\n"
    js += "/* Contiene una copia de respaldo de los datos del sitio (Supabase -> repo local). */\n"
    js += "window.SITE_DATA_DEFAULT = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n"
    OUTPUT_JS.write_text(js, encoding="utf-8", newline="\n")

    print("")
    print("Listo.")
    print(f"  settings: {len(settings)} campos")
    print(f"  services: {len(services_clean)}")
    print(f"  products: {len(products_clean)}")
    print(f"  reviews:  {len(reviews_clean)}")
    print(f"  faqs:     {len(faqs)}")
    print(f"  seasonal: {len(seasonal)}")
    print(f"  gallery:  {len(gallery)}")
    print(f"  imagenes descargadas: {stats['downloaded']}")
    print(f"  imagenes locales OK:  {stats['local_ok']}")
    if stats["local_missing"]:
        print(f"  AVISO imagenes locales no encontradas ({len(stats['local_missing'])}):")
        for p in stats["local_missing"]:
            print(f"    - {p}")
    if stats["download_failed"]:
        print(f"  AVISO descargas fallidas ({len(stats['download_failed'])}):")
        for p in stats["download_failed"]:
            print(f"    - {p}")
    print("")
    print(f"Generado: {OUTPUT_JS}")


if __name__ == "__main__":
    main()
