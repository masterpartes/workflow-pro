"""
historial_precios.py — junta data/cotizaciones/*.json en data/historial_precios.csv
(una fila por parte calculada). Para recalibrar contra lo cotizado en Inpart.
No corre solo: ejecutar cuando se quiera revisar precios.
"""
import csv
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
COLS = ["fecha", "ref", "cliente", "placa", "vin", "numero_parte", "descripcion", "cantidad",
        "fuente", "moneda", "precio_compra", "fob_usd", "costo_landed_usd", "sugerido_usd"]


def main() -> None:
    filas = []
    for p in sorted((DATA / "cotizaciones").glob("C*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        for f in d.get("filas") or []:
            filas.append([d.get("creado"), d.get("ref"), d.get("cliente"), d.get("placa"), d.get("vin"),
                          f.get("parte"), f.get("descripcion"), f.get("cantidad"), f.get("fuente"),
                          f.get("currency"), f.get("precio_proveedor"), f.get("fob"),
                          f.get("costo"), f.get("precio")])
    filas.sort(key=lambda r: r[0] or "")
    out = DATA / "historial_precios.csv"
    with out.open("w", newline="", encoding="utf-8-sig") as fh:
        w = csv.writer(fh)
        w.writerow(COLS)
        w.writerows(filas)
    print(f"{len(filas)} filas -> {out}")


if __name__ == "__main__":
    main()
