/* ===========================================================================
 * pl24_worker.js — worker de Partslink24 (28-nov-2026)
 *
 * Corre DENTRO de la pestaña de partslink24.com que abre MODO_REMOTO (#mpworker),
 * con la sesión del dueño ya iniciada. Mismo patrón que catalog_worker.js: toma
 * trabajos de catalog_job cuyo vin empieza con "PL24:", lee las páginas como las
 * ve el dueño (iframe mismo-origen, la app es JS) y devuelve TEXTO.
 *
 *   job.vin = "PL24:<VIN>", job.descripciones = {servicio: "skoda_parts",
 *            terminos: [{desc: "parabrisas", en: "windscreen"}, ...]}
 *
 * Por término: búsqueda del catálogo filtrada por VIN (/search?q=...) → hits
 * (número, descripción, MG, SG, ilustración). Para el grupo VW (servicio
 * skoda/vw/audi/seat) abre además la lámina (BOM) de la ilustración principal,
 * que trae todas las variantes con fechas y restricciones.
 *
 * Sesión: si la app muestra "Demo" o la pantalla de login, el latido lo dice
 * ("DEMO") y el relay avisa por Telegram. Cada 10 min recarga su propia pestaña
 * para que la sesión no expire (decisión del dueño, 28-nov).
 * =========================================================================== */
(function () {
  var SUPABASE_URL = "__SUPABASE_URL__";
  var ANON_KEY     = "__SUPABASE_ANON_KEY__";
  var POLL_MS = 5000, ESPERA_MS = 20000, RECARGA_MS = 10 * 60 * 1000, LATIDO_ID = 2;
  var VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
  var SERV_RE = /^[a-z]+_parts$/;
  var VWAG = { skoda_parts: 1, vw_parts: 1, audi_parts: 1, seat_parts: 1, cupra_parts: 1 };

  if (!/partslink24/.test(location.hostname)) return;
  if (window.__pl24Worker) { window.__pl24Worker.stop(); return; }

  function txt(s) { return String(s || "").replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(); }
  function esperar(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function sinSesion(t) { return /\bDemo\b|Become a partslink24 user|Log ?in to partslink24|Anmelden/i.test(t || ""); }

  function leer(url, listo) {          // carga en iframe oculto y espera a que el texto cumpla `listo`
    return new Promise(function (ok, mal) {
      var f = document.createElement("iframe");
      f.style.cssText = "position:fixed;left:-3000px;top:0;width:1200px;height:900px;";
      f.src = url;
      var t0 = Date.now();
      var iv = setInterval(function () {
        var t = "";
        try { t = f.contentDocument && f.contentDocument.body ? f.contentDocument.body.innerText : ""; } catch (e) {}
        if (sinSesion(t)) { clearInterval(iv); f.remove(); mal(new Error("pl24_sin_sesion")); return; }
        var listoYa = listo(t, f);
        if (listoYa || Date.now() - t0 > ESPERA_MS) {
          clearInterval(iv);
          try { leer.url = f.contentWindow.location.href; } catch (e) { leer.url = ""; }
          f.remove();
          if (listoYa) ok(t); else mal(new Error("pl24_timeout"));
        }
      }, 400);
      document.body.appendChild(f);
    });
  }

  // ── modo completo (solo lo pide el pipeline remoto): códigos PR y láminas sin recortar ──
  var MAX_TERMINOS_C = 60, MAX_LAMINAS_C = 24, MAX_LAMINA_CHARS = 10000;

  function leerPR(url) {               // abre la ficha del VIN, despliega "PR no." y devuelve los códigos
    return new Promise(function (ok) {
      var f = document.createElement("iframe");
      f.style.cssText = "position:fixed;left:-3000px;top:0;width:1200px;height:900px;";
      f.src = url;
      var t0 = Date.now(), clic = false, previo = -1;
      var iv = setInterval(function () {
        var doc = null, t = "";
        try { doc = f.contentDocument; t = doc && doc.body ? doc.body.innerText : ""; } catch (e) {}
        if (!clic && /Vehicle data/.test(t)) {
          var el = Array.prototype.filter.call(doc.querySelectorAll("*"), function (e) {
            return e.children.length === 0 && e.textContent.trim() === "PR no.";
          })[0];
          if (el) { el.click(); clic = true; }
        }
        var codigos = [], re = /\n\s*([0-9A-Z]{3})\s*\n\s*Description\s*\n/g, m;
        while ((m = re.exec(t))) codigos.push(m[1]);
        if ((codigos.length && codigos.length === previo) || Date.now() - t0 > ESPERA_MS) {
          clearInterval(iv); f.remove(); ok(codigos);
        }
        previo = codigos.length;
      }, 800);
      document.body.appendChild(f);
    });
  }

  function compactar(t) {
    return txt(t).split("\n").map(function (x) { return x.trim(); }).filter(function (x) {
      return x && !/^(Part information|Pos\.|Part no\.|Description|Remark|Unit|Model)$/.test(x);
    }).join("|");
  }

  async function leerCompleto(servicio, vin, base, terminos, out) {
    var porTermino = [];
    for (var k = 0; k < terminos.length; k++) {
      var tq = String(terminos[k].en || terminos[k].desc || "").replace(/[^\w\s,\-]/g, " ").trim().slice(0, 60);
      pintar("buscando " + (k + 1) + "/" + terminos.length + " " + tq);
      latido();
      var res = { desc: terminos[k].desc || tq, busqueda: tq, hits: [] }, ilus = [];
      if (tq) {
        try {
          var t = await leer(base + "search?q=" + encodeURIComponent(tq) + "&lang=en&desktop=true",
                             function (x) { return /Search:/.test(x) && (/Part no\./.test(x) || /No hits|no results/i.test(x)); });
          res.hits = hits(t);
        } catch (e) {
          if (e.message === "pl24_sin_sesion") throw e;
          res.error = e.message;
        }
        var pal = tq.toLowerCase().split(/[\s,]+/).filter(function (w) { return w.length > 2; });
        res.hits.map(function (h, n) {
          var d = h.descripcion.toLowerCase();
          return { h: h, n: n, sc: pal.filter(function (w) { return d.indexOf(w) >= 0; }).length };
        }).sort(function (a, b) { return b.sc - a.sc || a.n - b.n; }).forEach(function (x) {
          var clave = x.h.ilustracion + "|" + x.h.mg;
          if (x.h.ilustracion && ilus.indexOf(clave) < 0 && ilus.length < 2) ilus.push(clave);
        });
      }
      res.hits = res.hits.slice(0, 8);
      porTermino.push(ilus);
      out.piezas.push(res);
    }
    var elegidas = [];                  // primero la mejor lámina de cada pieza, después las segundas
    [0, 1].forEach(function (n) {
      porTermino.forEach(function (l) { if (l[n] && elegidas.indexOf(l[n]) < 0) elegidas.push(l[n]); });
    });
    // las pedidas por número van primero; las ya leídas en rondas anteriores no se repiten
    var d = out.pedido || {};
    var pedidas = (d.laminas || []).filter(function (x) { return /^\d{3}-\d{3}$/.test(x); })
      .map(function (x) { return x + "|" + x.charAt(0); });
    var ya = (d.omitir || []).concat(pedidas.map(function (c) { return c.split("|")[0]; }));
    elegidas = pedidas.concat(elegidas.filter(function (c) { return ya.indexOf(c.split("|")[0]) < 0; }));
    delete out.pedido;
    out.laminas_omitidas = elegidas.slice(MAX_LAMINAS_C).map(function (c) { return c.split("|")[0]; });
    elegidas = elegidas.slice(0, MAX_LAMINAS_C);
    for (var u = 0; u < elegidas.length; u++) {
      var p = elegidas[u].split("|");
      pintar("lámina " + (u + 1) + "/" + elegidas.length + " " + p[0]);
      latido();
      try {
        var previo = -1;
        var tl = await leer(urlLamina(servicio, vin, p[0], p[1]), function (x) {
          var i = x.indexOf("Pos."), estable = x.length === previo;   // esperar a que deje de crecer
          previo = x.length;
          return estable && i >= 0 && /\b[0-9A-Z]{3} [0-9]{3} [0-9]{3}/.test(x.slice(i));
        });
        var i0 = tl.indexOf(p[0]), c = compactar(tl.slice(i0 >= 0 ? i0 : 0));
        out.laminas.push({ ilustracion: p[0], texto: c.slice(0, MAX_LAMINA_CHARS), cortada: c.length > MAX_LAMINA_CHARS });
      } catch (e) {
        if (e.message === "pl24_sin_sesion") throw e;
        out.laminas_omitidas.push(p[0]);
      }
    }
    return out;
  }

  function hits(t) {                    // bloques "Part no. / Description / MG / SG / Illustration"
    var i = t.indexOf("Search:"); if (i < 0) return [];
    var cuerpo = t.slice(i), fin = cuerpo.indexOf("\nMain group"); if (fin > 0) cuerpo = cuerpo.slice(0, fin);
    return cuerpo.split(/\nPart no\.\n/).slice(1).map(function (b) {
      var m = b.match(/^([^\n]+)\nDescription\n([\s\S]*?)\nMG\n(\w+)\nSG\n(\w+)(?:\nIllustration\n([^\n]+))?/);
      if (m) return { numero: m[1].trim(), descripcion: m[2].replace(/\s+/g, " ").trim(),
                      mg: m[3], sg: m[4], ilustracion: (m[5] || "").trim() };
      // Mitsubishi (mmc_parts): sin MG/SG; la columna "Illustration" trae fechas o variante
      var n = b.match(/^([^\n]+)\nDescription\n([^\n]+)(?:\nIllustration\n([^\n]*))?/);
      return n && !/\nMG\n/.test(b) ? { numero: n[1].trim(), descripcion: n[2].replace(/\s+/g, " ").trim(),
                      mg: "", sg: "", ilustracion: (n[3] || "").trim() } : null;
    }).filter(Boolean).slice(0, 15);
  }

  function urlLamina(servicio, vin, ilu, mg) {
    var j = { path: "/p5vwag/extern/bom/vin?illustration=" + ilu + "&illustrationNormalized=" +
                    ilu.replace(/\D/g, "") + "&lang=en&maingroup=" + mg + "&serviceName=" + servicio + "&vin=" + vin,
              wid: "bomlist" };
    return "/pl24-app/" + servicio + "/" + vin + "/" + btoa(JSON.stringify(j));
  }

  /* ── Mercedes-Benz (mercedes_parts, catálogo /p5daimler/) — 30-nov-2026 ──
   * La búsqueda no trae números: da "DESCRIPCIÓN / MG nombre / SG nombre". La URL
   * de la búsqueda se reescribe con el grupo (cat=C253_FX, subAggregate=n-r…), con
   * eso se arma el link directo a la lámina (bomlist) del MG/SG elegido. */
  function hitsMB(t) {
    var i = t.indexOf("Search:"); if (i < 0) return [];
    // tabla (encabezado una vez) o tarjetas (etiqueta por fila): se quitan las etiquetas y quedan tríos
    var L = t.slice(i).split("\n").map(function (x) { return x.trim(); })
      .filter(function (x) { return x && !/^(Description|Main group|Sub group)$/.test(x); });
    var out = [];
    for (var k = 1; k + 2 < L.length; k += 3) {
      var mg = L[k + 1].match(/^(\d{2}) (.+)$/), sg = L[k + 2].match(/^(\w{3}) (.+)$/);
      if (!mg || !sg) break;
      out.push({ numero: "", descripcion: L[k], mg: mg[1], sg: sg[1], grupo: mg[2] + " / " + sg[2] });
    }
    return out.slice(0, 15);
  }
  function urlDe(f) { try { return f.contentWindow.location.href; } catch (e) { return ""; } }
  function paramsMB(href) {
    try {
      var seg = new URL(href, location.origin).pathname.split("/")[4];
      var j = JSON.parse(atob(decodeURIComponent(decodeURIComponent(seg))));
      var q = new URLSearchParams(String(j.path || "").split("?")[1] || "");
      if (!q.get("cat")) return null;
      return { cat: q.get("cat"), subAggregate: q.get("subAggregate") || "", upds: q.get("upds") || "ND",
               productClassId: q.get("productClassId") || "P", scope: q.get("scope") || "F" };
    } catch (e) { return null; }
  }
  function urlLaminaMB(vin, p, mg, sg) {
    var j = { path: "/p5daimler/extern/bom/vin?bomIdType=position&cat=" + p.cat + "&lang=en&mainGroup=" + mg +
                    "&productClassId=" + p.productClassId + "&scope=" + p.scope + "&serviceName=mercedes_parts" +
                    "&subAggregate=" + p.subAggregate + "&subGroup=" + sg + "&upds=" + p.upds + "&vin=" + vin,
              wid: "bomlist", auto: false };
    return "/pl24-app/mercedes_parts/" + vin + "/" + encodeURIComponent(encodeURIComponent(btoa(JSON.stringify(j))));
  }
  var NUM_MB = /^(?:[A-Z] \d{3} \d{3} \d{2} \d{2}(?: [0-9A-Z]{2,5})?|N \d{6} \d{6})$/;
  function filasMB(t) {               // "Pos | Part no. | Descripción | Observación | Cant | Código" por fila
    var i = t.lastIndexOf("\nPos.\n"); if (i < 0) return "";
    var L = t.slice(i).split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
    var filas = [], cur = null;
    for (var k = 0; k < L.length; k++) {
      if (/^\d{1,4}$/.test(L[k]) && k + 1 < L.length && NUM_MB.test(L[k + 1])) {
        if (cur) filas.push(cur.join(" | "));
        cur = [L[k], L[k + 1]]; k++;
      } else if (cur) cur.push(L[k]);
    }
    if (cur) filas.push(cur.join(" | "));
    return filas.join("\n").slice(0, 5000);
  }
  function listoBomMB() {
    var previo = -1;
    return function (x) {
      var i = x.lastIndexOf("\nPos.\n"), estable = x.length === previo; previo = x.length;
      return estable && i >= 0 && /\n(?:[A-Z] \d{3} \d{3} \d{2} \d{2}|N \d{6} \d{6})\n/.test(x.slice(i));
    };
  }
  async function procesarMB(vin, terminos, base) {
    var out = { fuente: "Partslink24", vin: vin, servicio: "mercedes_parts", vehiculo: "", piezas: [],
                nota: "Mercedes: la búsqueda no trae números; los números salen de la lámina (Pos | Part no. | Descripción | Observación | Cant | Code). Elegir por Observación y Code." };
    var leidas = {}, params = null;
    for (var k = 0; k < terminos.length; k++) {
      var tq = String(terminos[k].en || terminos[k].desc || "").replace(/[^\w\s,\-]/g, " ").trim().slice(0, 60);
      pintar("MB buscando " + (k + 1) + "/" + terminos.length + " " + tq);
      latido();
      var res = { desc: terminos[k].desc || tq, busqueda: tq, hits: [], laminas: [] };
      out.piezas.push(res);
      if (!tq) continue;
      var t = "";
      try {
        t = await leer(base + "search?q=" + encodeURIComponent(tq) + "&lang=en&desktop=true", function (x, f) {
          if (!/Search:/.test(x)) return false;
          if (/No hits|no results|No entries/i.test(x)) return true;
          return hitsMB(x).length > 0 && !!paramsMB(urlDe(f));
        });
      } catch (e) {
        if (e.message === "pl24_sin_sesion") throw e;
        res.error = e.message === "pl24_timeout" ? "sin resultados" : e.message; continue;
      }
      params = paramsMB(leer.url) || params;
      if (!out.vehiculo) {
        var a = t.indexOf("Mercedes-Benz"), b = t.indexOf("Search:");
        if (a >= 0 && b > a) out.vehiculo = txt(t.slice(a, b)).replace(/\n/g, " · ").slice(0, 300);
      }
      res.hits = hitsMB(t);
      var pal = tq.toLowerCase().split(/[\s,]+/).filter(function (w) { return w.length > 2; });
      var puntuar = function (h) {
        var d = h.descripcion.toLowerCase(), g = h.grupo.toLowerCase(), sc = 0;
        pal.forEach(function (w, i) { if (d.indexOf(w) >= 0) sc += 2 * (i === 0 ? 2 : 1); if (g.indexOf(w) >= 0) sc += 1; });
        ["screw", "bolt", "nut", "clip", "rivet", "seal", "grommet", "bracket", "holder", "cable", "harness"].forEach(function (w) {
          if (d.indexOf(w) >= 0 && tq.toLowerCase().indexOf(w) < 0) sc -= 3;
        });
        return sc;
      };
      var grupos = [];
      res.hits.map(function (h, n) { return { h: h, n: n, sc: puntuar(h) }; })
        .sort(function (x, y) { return y.sc - x.sc || x.n - y.n; })
        .forEach(function (x) { var c = x.h.mg + "|" + x.h.sg; if (grupos.indexOf(c) < 0) grupos.push(c); });
      if (!params) { res.error = "no pude leer el grupo del vehículo (cat)"; continue; }
      for (var u = 0; u < Math.min(grupos.length, 2); u++) {
        var p = grupos[u].split("|");
        if (leidas[grupos[u]] === undefined) {
          try {
            var tl = await leer(urlLaminaMB(vin, params, p[0], p[1]), listoBomMB());
            leidas[grupos[u]] = filasMB(tl);
          } catch (e) {
            if (e.message === "pl24_sin_sesion") throw e;
            leidas[grupos[u]] = "";
          }
        }
        if (leidas[grupos[u]]) res.laminas.push({ grupo: p[0] + "/" + p[1], texto: leidas[grupos[u]] });
      }
      res.hits = res.hits.slice(0, 8);
    }
    return out;
  }

  async function procesar(job) {
    var vin = String(job.vin || "").replace(/^PL24:/, "").toUpperCase();
    var d = job.descripciones || {};
    var servicio = String(d.servicio || "");
    if (!VIN_RE.test(vin)) throw new Error("vin_invalido");
    if (!SERV_RE.test(servicio)) throw new Error("servicio_invalido");
    var terminos = (d.terminos || []).slice(0, d.completo ? 60 : 12);
    var base = "/pl24-app/" + servicio + "/" + vin + "/0/";
    if (servicio === "mercedes_parts") return procesarMB(vin, terminos, base);
    var vehiculo = await leer(base + "vehicle", function (t) { return /Vehicle data/.test(t) && /Main group/.test(t); });
    var iv = vehiculo.indexOf("Vehicle data"), fv = vehiculo.indexOf("Main group");
    var out = { fuente: "Partslink24", vin: vin, servicio: servicio,
                vehiculo: txt(vehiculo.slice(iv, fv)).slice(0, 900), piezas: [] };
    if (d.completo) {
      out.completo = true;
      out.version = 9;
      out.laminas = [];
      out.pedido = { laminas: d.laminas, omitir: d.omitir };
      out.pr = d.sin_pr ? [] : await leerPR(base + "vehicle");
      return leerCompleto(servicio, vin, base, terminos, out);
    }
    var laminasLeidas = {};
    for (var k = 0; k < terminos.length; k++) {
      var tq = String(terminos[k].en || terminos[k].desc || "").replace(/[^\w\s,\-]/g, " ").trim().slice(0, 60);
      pintar("buscando " + tq);
      var res = { desc: terminos[k].desc || tq, busqueda: tq, hits: [], laminas: [] };
      if (tq) {
        var t = await leer(base + "search?q=" + encodeURIComponent(tq) + "&lang=en&desktop=true",
                           function (x) { return /Search:/.test(x) && (/Part no\./.test(x) || /No hits|no results/i.test(x)); });
        res.hits = hits(t);
        if (VWAG[servicio]) {
          // láminas de los hits que más se parecen al término (no las primeras de la lista)
          var pal = tq.toLowerCase().split(/[\s,]+/).filter(function (w) { return w.length > 2; });
          var puntuar = function (h) {
            var d = h.descripcion.toLowerCase(), sc = 0;
            pal.forEach(function (w, i) { if (d.indexOf(w) >= 0) sc += (d.indexOf(w) < 15 ? 3 : 1) * (i === 0 ? 2 : 1); });
            ["cleaner", "cleaning", "solution", "washer", "pump", "wiper", "holder", "housing", "hose",
             "contact", "grease", "adhesive", "clip", "screw", "bolt", "bracket", "grommet"].forEach(function (w) {
              if (d.indexOf(w) >= 0 && tq.toLowerCase().indexOf(w) < 0) sc -= 3;
            });
            return sc;
          };
          var ilus = [];
          res.hits.slice().sort(function (a, b) { return puntuar(b) - puntuar(a); }).forEach(function (h) {
            if (puntuar(h) > 0 && h.ilustracion && ilus.indexOf(h.ilustracion + "|" + h.mg) < 0)
              ilus.push(h.ilustracion + "|" + h.mg);
          });
          for (var u = 0; u < Math.min(ilus.length, 2); u++) {
            var p = ilus[u].split("|");
            if (!laminasLeidas[ilus[u]]) {
              var tl = await leer(urlLamina(servicio, vin, p[0], p[1]), function (x) {
                var i = x.indexOf("Pos.");      // listo cuando ya hay filas con números de parte
                return i >= 0 && /\b[0-9A-Z]{3} [0-9]{3} [0-9]{3}/.test(x.slice(i));
              });
              var i0 = tl.indexOf(p[0]);
              laminasLeidas[ilus[u]] = txt(tl.slice(i0 >= 0 ? i0 : 0)).slice(0, 4000);
            }
            res.laminas.push({ ilustracion: p[0], texto: laminasLeidas[ilus[u]] });
          }
        }
      }
      out.piezas.push(res);
    }
    return out;
  }

  /* ------------------------------- cola --------------------------------- */
  var head = { "apikey": ANON_KEY, "Authorization": "Bearer " + ANON_KEY,
               "Content-Type": "application/json", "Accept": "application/json" };
  function rest(path, opts) {
    opts = opts || {}; opts.headers = head; opts.credentials = "omit";
    return fetch(SUPABASE_URL + "/rest/v1/" + path, opts);
  }
  function marcar(id, patch) {
    return rest("catalog_job?id=eq." + id, { method: "PATCH",
      body: JSON.stringify(Object.assign({ updated_at: new Date().toISOString() }, patch)) });
  }
  var vivo = true, hechos = 0, fallos = 0, ocupado = false, estadoSesion = "ok", t0 = Date.now();
  function latido() {
    return rest("catalog_worker?id=eq." + LATIDO_ID, { method: "PATCH",
      body: JSON.stringify({ last_seen: new Date().toISOString(),
                             note: (estadoSesion === "ok" ? "" : "DEMO · ") + hechos + " ok / " + fallos + " err" }) })
      .catch(function () {});
  }
  function revisarSesion() {
    estadoSesion = sinSesion(document.body ? document.body.innerText : "") ? "demo" : "ok";
    if (estadoSesion !== "ok") pintar("SESIÓN CERRADA: iniciá sesión en esta pestaña");
  }

  function vuelta() {
    if (!vivo) return;
    revisarSesion();
    latido();
    if (!ocupado && Date.now() - t0 > RECARGA_MS) { location.reload(); return; }   // mantiene la sesión
    if (ocupado || estadoSesion !== "ok") { setTimeout(vuelta, POLL_MS); return; }
    rest("catalog_job?status=eq.pending&vin=like.PL24*&order=created_at.asc&limit=1")
      .then(function (r) { return r.json(); })
      .then(function (jobs) {
        if (!jobs || !jobs.length) return;
        var job = jobs[0];
        ocupado = true;
        return marcar(job.id, { status: "working" })
          .then(function () { return procesar(job); })
          .then(function (res) { hechos++; return marcar(job.id, { status: "done", result: res }); })
          .catch(function (e) {
            fallos++;
            var msg = String(e && e.message || e).slice(0, 200);
            if (msg === "pl24_sin_sesion") estadoSesion = "demo";
            return marcar(job.id, { status: "error", error: msg });
          })
          .then(function () { ocupado = false; pintar(""); });
      })
      .catch(function (e) { pintar("error de cola: " + e); })
      .then(function () { setTimeout(vuelta, POLL_MS); });
  }

  var caja = document.createElement("div");
  caja.style.cssText = "position:fixed;bottom:14px;right:14px;z-index:2147483647;background:#6a1b9a;color:#fff;" +
    "font:12px/1.5 system-ui,sans-serif;padding:8px 12px;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.35);cursor:pointer";
  caja.title = "Clic para apagar el worker de Partslink24";
  function pintar(msg) {
    caja.textContent = "Partslink24 worker · " + hechos + " ok · " + fallos + " err" + (msg ? " · " + msg : "");
  }
  caja.onclick = function () { window.__pl24Worker.stop(); };
  window.__pl24Worker = { stop: function () { vivo = false; caja.remove(); delete window.__pl24Worker; } };
  function montar() { if (document.body) { document.body.appendChild(caja); pintar("arrancando"); vuelta(); } else setTimeout(montar, 500); }
  setTimeout(montar, 3000);          // la app de Partslink24 tarda en dibujar
})();
