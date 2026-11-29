"""
cotizacion.py — armado de la tabla interna y caché local de cotizaciones.

La tabla sigue las reglas de C:\\MasterPartesBot\\CLAUDE.md:
  * todo dentro de un bloque ``` (el bot la manda en MarkdownV2)
  * ninguna línea pasa de 42 caracteres
  * sin centavos, sin margen en el encabezado, sin total
  * avisos agrupados al final

Cada cotización se guarda en workflow-pro/data/cotizaciones/<ref>.json para que
create_order tome los números EXACTOS (no los que el modelo recuerde).
"""
from __future__ import annotations

import datetime as _dt
import json
import os
import re
import secrets
from pathlib import Path
from typing import Optional
from urllib.parse import urlparse

_DIR = Path(__file__).resolve().parents[2] / "data" / "cotizaciones"
QUITO = _dt.timezone(_dt.timedelta(hours=-5))


def nueva_ref() -> str:
    # corta y fácil de dictar: C1013-7F3A
    return f"C{_dt.datetime.now(QUITO):%m%d}-{secrets.token_hex(2).upper()}"


def guardar(ref: str, data: dict, reemplazar: bool = False) -> None:
    """Caché local (siempre) + copia en Supabase (si falla, la cotización sale igual)."""
    data.setdefault("origen", os.environ.get("MP_ORIGEN", "Alejandro"))
    _DIR.mkdir(parents=True, exist_ok=True)
    (_DIR / f"{ref}.json").write_text(json.dumps(data, ensure_ascii=False, indent=1),
                                      encoding="utf-8")
    try:
        subir_db(cabecera_db(ref, data), lineas_db(data), reemplazar=reemplazar)
    except Exception as e:                                  # noqa: BLE001
        with (_DIR / "_sin_subir.log").open("a", encoding="utf-8") as f:
            f.write(f"{_dt.datetime.now(QUITO):%Y-%m-%d %H:%M} {ref} {str(e)[:300]}\n")


# ── Supabase (tablas cotizacion / cotizacion_linea, migración 012) ────────────

def cabecera_db(ref: str, data: dict) -> dict:
    cab = {"ref": ref, "origen": data.get("origen") or "Alejandro",
           "cliente": data.get("cliente"), "tier": data.get("tier"),
           "clave": data.get("clave"), "cierre": data.get("cierre"),
           "vehiculo": data.get("vehiculo"), "vin": data.get("vin"),
           "margen_pct": data.get("margen_pct"), "tipo_precio": data.get("precio")}
    return {k: v for k, v in cab.items() if v not in (None, "")}


def lineas_db(data: dict) -> list[dict]:
    """Filas cotizadas (mismo número que la tabla) y después las sin cotizar."""
    entrada = data.get("entrada") or []
    por_parte = {p.get("parte"): p for p in entrada}
    # carril sin IA (genuino + alterno juntos): numera según el orden del mensaje
    pos = ({p.get("parte"): i for i, p in enumerate(entrada, 1)}
           if data.get("numeracion") == "entrada" and len(por_parte) == len(entrada) else {})
    out = []
    for f in data.get("filas") or []:
        out.append({"n": pos.get(f["parte"], f["n"]), "numero_parte": f["parte"],
                    "descripcion": f.get("descripcion"), "cantidad": f.get("cantidad") or 1,
                    "fuente": f.get("fuente"), "moneda": f.get("currency") or "USD",
                    "precio_proveedor": f.get("precio_proveedor"), "fob_usd": f.get("fob"),
                    "costo_quito_usd": f.get("costo"), "sugerido_usd": f.get("precio"),
                    "motivo": None})
    n = len(out)
    for s in data.get("sin_cotizar") or []:
        n += 1
        p = por_parte.get(s.get("parte")) or {}
        out.append({"n": pos.get(s.get("parte"), n), "numero_parte": s.get("parte"),
                    "descripcion": p.get("descripcion") or s.get("corta"),
                    "cantidad": p.get("cantidad") or 1, "fuente": None, "moneda": "USD",
                    "precio_proveedor": None, "fob_usd": None, "costo_quito_usd": None,
                    "sugerido_usd": None, "motivo": s.get("motivo")})
    return out


def _db(c, metodo: str, tabla_db: str, **kw):
    from shared.config import SUPABASE_URL, SUPABASE_ANON_KEY   # service_role si está en .env
    prefer = kw.pop("prefer", None)
    h = {"apikey": SUPABASE_ANON_KEY, "Authorization": f"Bearer {SUPABASE_ANON_KEY}"}
    if prefer:
        h["Prefer"] = prefer
    r = c.request(metodo, f"{SUPABASE_URL}/rest/v1/{tabla_db}", headers=h, **kw)
    if r.status_code >= 300:
        raise RuntimeError(f"{metodo} {tabla_db}: HTTP {r.status_code} {r.text[:200]}")
    return r.json() if r.content else []


def subir_db(cab: dict, lineas: list[dict], reemplazar: bool = False) -> str:
    """Upsert por ref y por (cotizacion, n): volver a guardar no borra lo ofertado.
    reemplazar=True borra antes las líneas (solo para renumerar una cotización recién hecha)."""
    import httpx
    with httpx.Client(timeout=8) as c:
        cid = _db(c, "POST", "cotizacion", params={"on_conflict": "ref"}, json=cab,
                  prefer="resolution=merge-duplicates,return=representation")[0]["id"]
        if reemplazar:
            _db(c, "DELETE", "cotizacion_linea", params={"cotizacion_id": f"eq.{cid}"})
        if lineas:
            _db(c, "POST", "cotizacion_linea", params={"on_conflict": "cotizacion_id,n"},
                json=[{"cotizacion_id": cid, **l} for l in lineas],
                prefer="resolution=merge-duplicates,return=minimal")
    return cid


def ofertar(quien: str, precios: dict) -> dict:
    """Anota precios ofertados. quien = ref o clave; precios = {fila o número de parte: unitario}.
    Valida todo antes de escribir nada."""
    import httpx
    q = (quien or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9\-_.]{3,40}", q):
        raise ValueError(f"referencia o clave no válida: {q!r}")
    with httpx.Client(timeout=10) as c:
        cab = _db(c, "GET", "cotizacion", params={"ref": f"eq.{q.upper()}"})
        if not cab:
            cab = _db(c, "GET", "cotizacion",
                      params={"clave": f"eq.{q}", "order": "creada.desc", "limit": "1"})
        if not cab:
            raise ValueError(f"no hay cotización guardada con ref o clave {q}")
        cab = cab[0]
        lineas = _db(c, "GET", "cotizacion_linea",
                     params={"cotizacion_id": f"eq.{cab['id']}", "order": "n.asc"})
        norm = lambda x: re.sub(r"[^A-Z0-9]", "", str(x or "").upper())
        cambios = []
        for clave, valor in precios.items():
            k = str(clave).strip()
            if k.isdigit() and len(k) <= 3:
                hit = [l for l in lineas if l["n"] == int(k)]
            else:
                hit = [l for l in lineas if norm(l["numero_parte"]) == norm(k)]
            valor = float(valor)
            if len(hit) != 1:
                raise ValueError(f"{cab['ref']}: no encuentro una sola fila '{k}'. No anoté nada.")
            if valor <= 0:
                raise ValueError(f"precio no válido en '{k}'. No anoté nada.")
            cambios.append((hit[0], round(valor, 2)))
        if not cambios:
            raise ValueError("no vino ningún precio")
        ahora = _dt.datetime.now(QUITO).isoformat(timespec="seconds")
        out = [f"✓ Ofertado en {cab['ref']}"
               + (f" · clave {cab['clave']}" if cab.get("clave") else "")
               + f" · {(cab.get('cliente') or 'sin cliente').upper()}"]
        for l, v in cambios:
            _db(c, "PATCH", "cotizacion_linea", params={"id": f"eq.{l['id']}"},
                json={"ofertado_usd": v, "fecha_oferta": ahora})
            costo = l.get("costo_quito_usd")
            aviso = f" ⚠ bajo el costo {costo:,.2f}" if costo and v < float(costo) else ""
            out.append(f"{l['n']}. {(l.get('descripcion') or l.get('numero_parte') or '?')[:24]}: {v:,.2f}{aviso}")
    return {"ref": cab["ref"], "texto": "\n".join(out)}


def cargar(ref: str) -> Optional[dict]:
    ref = (ref or "").strip().upper()
    if not re.fullmatch(r"C\d{4}-[0-9A-F]{4}", ref):
        return None
    p = _DIR / f"{ref}.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def fuente_corta(url: Optional[str], fallback: str = "") -> str:
    if not url:
        return fallback
    host = urlparse(url).netloc.lower().replace("www.", "")
    return host.split(".")[0] if host else fallback


def palabra(desc: str, n: int = 7) -> str:
    """Primera palabra significativa, en minúscula, cortada a n."""
    stop = {"de", "del", "la", "el", "los", "las", "para", "con", "y"}
    for w in re.split(r"[\s/,.-]+", (desc or "").lower()):
        if w and w not in stop:
            return w[:n]
    return "?"


def _n(x) -> str:
    return "" if x is None else f"{x:,.0f}".replace(",", "")


def tabla(encabezado: str, filas: list[dict], sin_cotizar: list[dict],
          avisos: list[str], pie: str = "OK / m=XX / precios / no") -> str:
    """Filas: {n, parte, corta, fob, costo, precio}. Ancho máx 42."""
    out = [encabezado[:42]]
    if filas:
        out.append(f"{'#':<2} {'PARTE':<13} {'DESCRIP':<7}{'FOB':>5}{'COSTO':>6}{'PRECIO':>7}")
    for f in filas:
        out.append(f"{f['n']:<2} {f['parte'][:13]:<13} {f['corta'][:7]:<7}"
                   f"{_n(f['fob']):>5}{_n(f['costo']):>6}{_n(f.get('precio')) or '—':>7}")
    if sin_cotizar:
        out += ([""] if filas else []) + [f"Sin cotizar ({len(sin_cotizar)})"]
        for s in sin_cotizar:
            out.append(f"{s['parte'][:13]:<13}  {s['corta'][:9]:<9} {s['motivo']}"[:42])
    if avisos:
        out.append("")
        for a in avisos:
            # cortar avisos largos en líneas de 42
            linea = "⚠ " + a
            while len(linea) > 42:
                cut = linea.rfind(" ", 0, 42)
                cut = cut if cut > 10 else 42
                out.append(linea[:cut])
                linea = "  " + linea[cut:].lstrip()
            out.append(linea)
    out.append(pie)
    return "```\n" + "\n".join(out) + "\n```"
