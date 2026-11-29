"""
ebay_service.py - eBay Browse API price lookup for auto parts
Required env vars: EBAY_APP_ID, EBAY_CERT_ID

Filters: New condition only, Buy It Now only, shipping to Miami FL 33195
Results split into: genuine / aftermarket / all
"""

import asyncio
import hashlib
import os
import time
from typing import Optional

import httpx

EBAY_TOKEN_URL  = "https://api.ebay.com/identity/v1/oauth2/token"
EBAY_BROWSE_URL = "https://api.ebay.com/buy/browse/v1/item_summary/search"
AUTO_PARTS_CATEGORY = "6028"
SHIPPING_ZIP     = "33195"
SHIPPING_COUNTRY = "US"

_token_cache: dict = {"access_token": None, "expires_at": 0}

# Title-keyword sets kept for backward compat but not used in search_part anymore.
# Genuine pricing now comes from brand-filtered eBay calls (GENUINE_BRAND_FILTER).
_GENUINE_WORDS = {
    "genuine", "oem", "original equipment", "factory oem", "dealer oem",
    "mopar", "motorcraft", "acdelco", "ac delco",
}
_AFTERMARKET_WORDS = {
    "aftermarket", "replacement", "compatible", "direct fit",
    "premium quality", "high quality", "new replacement",
}

# eBay Brand aspect values for genuine OEM filter.
# Used as aspect_filter=Brand:{value} (colon must NOT be URL-encoded — see genuine call).
GENUINE_BRAND_FILTER: dict[str, str] = {
    "ford":       "Ford",
    "gm":         "ACDelco",
    "mopar":      "Mopar",
    "toyota":     "Toyota",
    "honda":      "Honda",
    "nissan":     "Nissan",
    "infiniti":   "Infiniti",
    "hyundai":    "Hyundai",
    "kia":        "Kia",
    "bmw":        "BMW",
    "audi":       "Audi",
    "vw":         "Volkswagen",
    "subaru":     "Subaru",
    "mazda":      "Mazda",
    "lexus":      "Lexus",
    "acura":      "Acura",
    "mitsubishi": "Mitsubishi",
    "jaguar":     "Jaguar",
    "landrover":  "Land Rover",
    "porsche":    "Porsche",
    "volvo":      "Volvo",
    "isuzu":      "Isuzu",
    "suzuki":     "Suzuki",
}


async def _get_access_token() -> Optional[str]:
    now = time.time()
    if _token_cache["access_token"] and now < _token_cache["expires_at"] - 60:
        return _token_cache["access_token"]
    app_id  = os.environ.get("EBAY_APP_ID")
    cert_id = os.environ.get("EBAY_CERT_ID")
    if not app_id or not cert_id:
        print("[ebay] EBAY_APP_ID or EBAY_CERT_ID not set")
        return None
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.post(
            EBAY_TOKEN_URL,
            data={"grant_type": "client_credentials",
                  "scope": "https://api.ebay.com/oauth/api_scope"},
            auth=(app_id, cert_id),
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
    if resp.status_code != 200:
        print(f"[ebay] Token error {resp.status_code}: {resp.text[:200]}")
        return None
    data = resp.json()
    _token_cache["access_token"] = data.get("access_token")
    _token_cache["expires_at"]   = now + data.get("expires_in", 7200)
    return _token_cache["access_token"]


def _classify(title: str) -> str:
    t = title.lower()
    if any(kw in t for kw in _GENUINE_WORDS):
        return "genuine"
    if any(kw in t for kw in _AFTERMARKET_WORDS):
        return "aftermarket"
    return "unknown"


def _shipping_cost(item: dict) -> Optional[float]:
    costs = []
    for opt in item.get("shippingOptions", []):
        try:
            costs.append(float(opt.get("shippingCost", {}).get("value", 0)))
        except (ValueError, TypeError):
            pass
    return round(min(costs), 2) if costs else None


def _bucket_stats(items_data: list) -> dict:
    """Return cheapest price/total from a list of (price, shipping) tuples."""
    if not items_data:
        return {"count": 0, "price_min": None, "total_min": None}
    prices = [p for p, _ in items_data]
    totals = [p + (s if s is not None else 0) for p, s in items_data]
    return {
        "count":     len(prices),
        "price_min": round(min(prices), 2),
        "total_min": round(min(totals), 2),
    }


async def search_part(part_number: str, descripcion: str = "", brand: str = "") -> dict:
    """
    Search eBay for a part number (new + Buy It Now + ships to Miami FL 33195).
    Makes two concurrent calls: all listings + brand-filtered genuine (when brand known).
    Returns cheapest prices only — no averages needed.

    Genuine vs. aftermarket is decided per listing, not solely by the brand-
    filtered call: a listing counts as genuine if EITHER eBay's structured
    Brand aspect matched the vehicle brand, OR its title contains a genuine/
    OEM keyword. Sellers frequently leave the structured Brand field blank
    even when the title plainly says "OEM Genuine" — relying on the brand
    filter alone was misclassifying those as aftermarket.

    price_min/total_min: total_min is price + cheapest shipping to
    SHIPPING_ZIP — use that for pricing decisions, not price_min alone,
    since shipping is often a large fraction of these parts' cost.
    """
    _empty = {"count": 0, "price_min": None, "total_min": None}
    result = {
        "found": False, "listing_count": 0,
        "genuine": dict(_empty), "aftermarket": dict(_empty),
        "currency": "USD", "url": "", "error": None,
    }

    token = await _get_access_token()
    if not token:
        result["error"] = "no_credentials"
        return result

    # Strip spaces and dashes so eBay treats the part number as a single token
    # rather than multiple independent keywords. "205 620 01 98" → "2056200198".
    query = part_number.strip().replace(" ", "").replace("-", "").upper()
    genuine_brand = GENUINE_BRAND_FILTER.get(brand.lower()) if brand else None

    result["url"] = (
        "https://www.ebay.com/sch/6028/i.html"
        + "?_nkw=" + query
        + "&LH_BIN=1&LH_ItemCondition=1000&LH_Shipped_to=US"
    )

    enduserctx = (
        "contextualLocation=country%3D" + SHIPPING_COUNTRY
        + "%2Czip%3D" + SHIPPING_ZIP
    )
    headers = {
        "Authorization":           f"Bearer {token}",
        "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
        "X-EBAY-C-ENDUSERCTX":     enduserctx,
        "Content-Type":             "application/json",
    }
    base_params = {
        "q":            query,
        "category_ids": AUTO_PARTS_CATEGORY,
        "limit":        "5",   # top 5 by relevance; we take min price from these
        # No sort= → eBay default best-match/relevance sort.
        # sort=price returns clips/gaskets at $3.99 that list the assembly part
        # number as a compatibility note.  Relevance surfaces the actual part.
        "filter":       "conditionIds:{1000},buyingOptions:{FIXED_PRICE}",
    }

    genuine_items: dict = {}       # itemId -> (price, shipping)
    aftermarket_items: dict = {}   # itemId -> (price, shipping)

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            # Fire primary call + optional brand-filtered genuine call concurrently
            calls = [client.get(EBAY_BROWSE_URL, params=base_params, headers=headers)]
            if genuine_brand:
                # El valor va ENTRE LLAVES (Brand:{Ford}): sin ellas eBay ignora el filtro y
                # todo lo devuelto quedaba como "genuino" (29-nov, radiador 1640028560).
                # aspect_filter=Brand:{Ford} must have a raw (unencoded) colon.
                # httpx URL-encodes colons in param values (%3A), which eBay
                # silently ignores. Build the URL manually to keep it raw.
                import urllib.parse as _up
                _base_qs = _up.urlencode(base_params)
                # eBay's Browse API requires the category ID embedded IN the
                # aspect_filter value itself (aspect_filter=categoryId:<id>,
                # <aspect>:<value>) — without it, eBay can't resolve which
                # category's aspect schema "Brand" belongs to and silently
                # returns zero matches, even for listings that do have the
                # Brand aspect set. This was why "genuine" was always empty.
                g_url = (
                    f"{EBAY_BROWSE_URL}?{_base_qs}"
                    f"&aspect_filter=categoryId:{AUTO_PARTS_CATEGORY},Brand:{{{genuine_brand}}}"
                )
                calls.append(client.get(g_url, headers=headers))
            responses = await asyncio.gather(*calls, return_exceptions=True)

        # ── primary (all listings) — classify each by title ───────────────
        resp = responses[0]
        if isinstance(resp, Exception):
            result["error"] = str(resp)
        elif resp.status_code == 200:
            data  = resp.json()
            items = data.get("itemSummaries", [])
            total = data.get("total", 0)
            if items:
                result["found"] = True
                result["listing_count"] = total
                result["currency"] = items[0].get("price", {}).get("currency", "USD")
                for it in items:
                    try:
                        item_id = it.get("itemId") or it.get("itemWebUrl", "")
                        price   = float(it["price"]["value"])
                        ship    = _shipping_cost(it)
                    except (KeyError, ValueError, TypeError):
                        continue
                    title = it.get("title", "")
                    if _classify(title) == "genuine":
                        genuine_items[item_id] = (price, ship)
                    else:
                        aftermarket_items[item_id] = (price, ship)
            else:
                print(f"[ebay] {part_number}: no Buy-It-Now new listings found")
        elif resp.status_code == 401:
            _token_cache["access_token"] = None
            _token_cache["expires_at"]   = 0
            result["error"] = "token_expired"
        else:
            result["error"] = f"http_{resp.status_code}"
            print(f"[ebay] {part_number}: HTTP {resp.status_code} - {resp.text[:200]}")

        # ── genuine (brand-filtered, structured Brand aspect) ─────────────
        # A structured Brand match is also treated as genuine even if the
        # title didn't say so, and moves the listing out of aftermarket if
        # it landed there from the primary call.
        if len(responses) > 1:
            resp2 = responses[1]
            if isinstance(resp2, Exception):
                print(f"[ebay-genuine] {part_number}: call failed - {resp2}")
            elif resp2.status_code == 200:
                g_data = resp2.json()
                g_items = g_data.get("itemSummaries", [])
                g_total = g_data.get("total", 0)
                print(f"[ebay-genuine] {part_number}: Brand:{genuine_brand} -> {g_total} listings")
                for it in g_items:
                    try:
                        item_id = it.get("itemId") or it.get("itemWebUrl", "")
                        price   = float(it["price"]["value"])
                        ship    = _shipping_cost(it)
                    except (KeyError, ValueError, TypeError):
                        continue
                    aftermarket_items.pop(item_id, None)
                    genuine_items[item_id] = (price, ship)
            else:
                print(f"[ebay-genuine] {part_number}: HTTP {resp2.status_code}")

        result["genuine"]     = _bucket_stats(list(genuine_items.values()))
        result["aftermarket"] = _bucket_stats(list(aftermarket_items.values()))

        g = result["genuine"]; a = result["aftermarket"]
        print(f"[ebay] {part_number}: total={result['listing_count']} | "
              f"aftermarket_min=${a['price_min']} | genuine_min=${g['price_min']}")

    except httpx.TimeoutException:
        result["error"] = "timeout"
    except Exception as e:
        result["error"] = str(e)

    return result


async def search_by_description(query: str, year: str = "", make: str = "", model: str = "",
                                limit: int = 10) -> dict:
    """
    Busca por DESCRIPCION en ingles (no por numero de parte): nuevo + Buy It Now + envio a
    Miami 33195. Con year/make/model usa el filtro de COMPATIBILIDAD de eBay Motors, que deja
    solo publicaciones que declaran ajustar a ese vehiculo (mucho mas fiable que el texto).

    Pensado para cotizar "algo suficientemente bueno" de autos comunes en EE.UU. cuando no hay
    numero de parte (p.ej. Ford Escape 2010): despues, si se gana la subasta, se hace la
    busqueda exacta. Devuelve los `limit` mejores por relevancia con total = precio + envio.

    Return: {ok, query, compat, items:[{titulo, precio, envio, total, calidad, url, vendedor}],
             genuino_min, alterno_min, url_busqueda, error}
    calidad: "genuine" (palabras OEM/Motorcraft... o marca) | "aftermarket" | "unknown".
    """
    out = {"ok": False, "query": query, "compat": None, "items": [], "genuino_min": None,
           "alterno_min": None, "url_busqueda": "", "error": None}
    token = await _get_access_token()
    if not token:
        out["error"] = "no_credentials"
        return out

    import urllib.parse as _up
    params = {
        "q": query.strip(),
        "category_ids": AUTO_PARTS_CATEGORY,
        "limit": str(max(1, min(int(limit), 20))),
        "filter": "conditionIds:{1000},buyingOptions:{FIXED_PRICE}",
    }
    if year and make and model:
        out["compat"] = f"Year:{year};Make:{make};Model:{model}"
        params["compatibility_filter"] = out["compat"]
    out["url_busqueda"] = ("https://www.ebay.com/sch/6028/i.html?_nkw=" + _up.quote_plus(query.strip())
                           + "&LH_BIN=1&LH_ItemCondition=1000&LH_Shipped_to=US")
    headers = {
        "Authorization": f"Bearer {token}",
        "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
        "X-EBAY-C-ENDUSERCTX": "contextualLocation=country%3D" + SHIPPING_COUNTRY + "%2Czip%3D" + SHIPPING_ZIP,
    }
    try:
        async with httpx.AsyncClient(timeout=25) as client:
            r = await client.get(EBAY_BROWSE_URL, params=params, headers=headers)
        if r.status_code != 200:
            out["error"] = f"http_{r.status_code}: {r.text[:160]}"
            return out
        for it in r.json().get("itemSummaries", []):
            try:
                precio = float(it["price"]["value"])
            except (KeyError, ValueError, TypeError):
                continue
            envio = _shipping_cost(it)
            titulo = it.get("title", "")
            out["items"].append({
                "titulo": titulo, "precio": round(precio, 2), "envio": envio,
                "total": round(precio + (envio or 0), 2), "calidad": _classify(titulo),
                "url": it.get("itemWebUrl", ""),
                "vendedor": (it.get("seller") or {}).get("username"),
            })
        g = [i["total"] for i in out["items"] if i["calidad"] == "genuine"]
        a = [i["total"] for i in out["items"] if i["calidad"] != "genuine"]
        out["genuino_min"], out["alterno_min"] = (min(g) if g else None), (min(a) if a else None)
        out["ok"] = True
    except Exception as e:                       # noqa: BLE001
        out["error"] = str(e)
    return out


def compute_deletion_challenge_response(
    challenge_code: str, verification_token: str, endpoint: str
) -> str:
    m = hashlib.sha256()
    m.update(challenge_code.encode())
    m.update(verification_token.encode())
    m.update(endpoint.encode())
    return m.hexdigest()
