/* LandStruck demo: small, dependency-free behaviour.
   1. reveal on scroll   2. mobile menu   3. the tract file (layer switch + gallery)
   4. payment calculator 5. budget finder  6. land browser (filters + Leaflet map)
   7. copy GPS           8. demo-only forms */
(function () {
  "use strict";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fmt = function (n, c) { return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: c ? 2 : 0, maximumFractionDigits: c ? 2 : 0 }); };

  /* 1. Reveal once, transform and opacity only */
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    $$(".rv:not(.in)").forEach(function (el) { io.observe(el); });
  } else { $$(".rv").forEach(function (el) { el.classList.add("in"); }); }

  /* 2. Mobile menu */
  var menu = $("[data-menu]"), openBtn = $("[data-menu-open]");
  if (menu && openBtn) {
    var close = function () { menu.classList.add("hidden"); openBtn.setAttribute("aria-expanded", "false"); document.body.style.overflow = ""; openBtn.focus(); };
    openBtn.addEventListener("click", function () { menu.classList.remove("hidden"); openBtn.setAttribute("aria-expanded", "true"); document.body.style.overflow = "hidden"; $("[data-menu-close]").focus(); });
    $("[data-menu-close]").addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.classList.contains("hidden")) close(); });
  }

  /* 3. The tract file: one tract, five real layers, wiped in on top of each other */
  // Stacked images would all download at once, so hidden ones carry data-src until needed.
  function hydrate(im) { if (!im) return; im.loading = "eager"; if (im.dataset.srcset) { im.srcset = im.dataset.srcset; im.removeAttribute("data-srcset"); } if (im.dataset.src) { im.src = im.dataset.src; im.removeAttribute("data-src"); } }
  $$("[data-tfile]").forEach(function (tf) {
    var stage = $(".tfile-stage", tf), tabs = $$("[data-show]", tf), notes = $$("[data-note]", tf), z = 2, timers = [], touched = false;
    function show(key, user) {
      if (user) { touched = true; timers.forEach(clearTimeout); }
      var layer = $('[data-layer="' + key + '"]', stage);
      if (!layer) return;
      hydrate(layer);
      layer.style.zIndex = ++z;
      var reveal = function () { requestAnimationFrame(function () { layer.classList.add("is-on"); }); };
      if (layer.tagName === "IMG" && !layer.complete) layer.addEventListener("load", reveal, { once: true }); else reveal();
      setTimeout(function () { $$(".layer", stage).forEach(function (l) { if (l !== layer) l.classList.remove("is-on"); }); }, reduce ? 0 : 950);
      tabs.forEach(function (b) { b.setAttribute("aria-selected", b.dataset.show === key ? "true" : "false"); });
      notes.forEach(function (n) { n.hidden = n.dataset.note !== key; });
      var thumbs = $(".gal-thumbs", tf); if (thumbs) thumbs.hidden = key !== "photo";
    }
    tabs.forEach(function (b) { b.addEventListener("click", function () { show(b.dataset.show, true); }); });
    // Plays once by itself, then hands control to the visitor.
    function play(seq) {
      if (touched || reduce) { if (reduce) show(seq[seq.length - 1]); return; }
      seq.forEach(function (k) { hydrate($('[data-layer="' + k + '"]', stage)); });
      seq.forEach(function (k, i) { timers.push(setTimeout(function () { if (!touched) show(k); }, 1400 + i * 1900)); });
    }
    if (tf.dataset.autoplay) { play(["perimeter", "lidar", "photo"]); }
    else if (!$(".gal-btn", tf) && "IntersectionObserver" in window) {
      var once = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { once.disconnect(); setTimeout(function () { play(["lidar"]); }, 200); } }, { threshold: 0.55 });
      once.observe(tf);
    }
    // Gallery (tract pages)
    var gal = $(".gal", tf);
    if (gal && $(".gal-btn", gal)) {
      var imgs = $$(".gal-img", gal), cur = 0, out = $("[data-gal-i]", gal);
      function go(i) {
        cur = (i + imgs.length) % imgs.length;
        imgs.forEach(function (im, j) { im.classList.toggle("is-cur", j === cur); var d = Math.abs(j - cur); if (d <= 1 || d === imgs.length - 1) hydrate(im); });
        if (out) out.textContent = cur + 1;
        $$(".gal-thumbs button", tf).forEach(function (b, j) { b.setAttribute("aria-current", j === cur ? "true" : "false"); if (j === cur) b.scrollIntoView({ block: "nearest", inline: "center", behavior: reduce ? "auto" : "smooth" }); });
      }
      $(".gal-prev", gal).addEventListener("click", function () { go(cur - 1); });
      $(".gal-next", gal).addEventListener("click", function () { go(cur + 1); });
      var sx = null;
      gal.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
      gal.addEventListener("touchend", function (e) { if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1)); sx = null; });
      tf.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") go(cur + 1); if (e.key === "ArrowLeft") go(cur - 1); });
      // thumbnail strip, built from the gallery itself
      var strip = document.createElement("div");
      strip.className = "gal-thumbs";
      imgs.forEach(function (im, j) {
        var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Show photo " + (j + 1));
        var t = document.createElement("img"); t.src = (im.dataset.src || im.getAttribute("src")).replace(/\.webp$/, "-s.webp"); t.alt = ""; t.loading = "lazy"; t.width = 96; t.height = 72;
        b.appendChild(t); b.addEventListener("click", function () { go(j); }); strip.appendChild(b);
      });
      $(".tfile-tabs", tf).after(strip);
      go(0);
    }
  });

  /* 4. Payment calculator. Same math as every LandStruck listing:
        (price - down) amortized at 10.75% / 12 over 240 months. */
  function amort(P, apr, n) { var r = apr / 1200; return P * r / (1 - Math.pow(1 + r, -n)); }
  function payoff(P, apr, pay) {
    var r = apr / 1200, bal = P, m = 0, interest = 0;
    while (bal > 0.005 && m < 600) { var i = bal * r; interest += i; bal = bal + i - pay; m++; }
    return { months: m, interest: interest };
  }
  function fill(rng) { if (!rng || rng.type !== "range") return; var p = (rng.value - rng.min) / (rng.max - rng.min) * 100; rng.style.setProperty("--p", p + "%"); }
  $$("[data-calc]").forEach(function (c) {
    var apr = parseFloat(c.dataset.apr), n = parseInt(c.dataset.years, 10) * 12;
    var sel = $("[data-c-tract]", c), price = $("[data-c-price]", c), custom = $("[data-c-custom]", c);
    var down = $("[data-c-down]", c), extra = $("[data-c-extra]", c);
    function getPrice() {
      if (sel) { var o = sel.options[sel.selectedIndex]; if (o && o.dataset.price) return parseFloat(o.dataset.price); return parseFloat(price && price.value) || 0; }
      return parseFloat(c.dataset.price);
    }
    function set(sel2, v) { $$(sel2, c).forEach(function (el) { el.textContent = v; }); }
    function calc() {
      if (custom && sel) custom.hidden = !!sel.options[sel.selectedIndex].dataset.price;
      var pr = getPrice(), d = Math.min(parseFloat(down ? down.value : 1000), pr * 0.9), x = extra ? parseFloat(extra.value) : 0;
      var P = Math.max(pr - d, 0), m = amort(P, apr, n), base = payoff(P, apr, m), fast = payoff(P, apr, m + x);
      set("[data-c-monthly]", fmt(m, true));
      set("[data-c-start]", fmt(d + 300));
      set("[data-c-financed]", fmt(P));
      set("[data-c-interest]", fmt(base.interest));
      set("[data-c-down-out]", fmt(d));
      set("[data-c-extra-out]", x ? "+" + fmt(x) + "/mo" : "$0");
      var yrs = fast.months / 12;
      set("[data-c-payoff]", x ? (Math.floor(yrs) + " yrs " + (fast.months % 12 ? (fast.months % 12) + " mo" : "")).trim() : "20 yrs");
      set("[data-c-saved]", fmt(Math.max(base.interest - fast.interest, 0)));
      fill(down); fill(extra);
    }
    [sel, price, down, extra].forEach(function (el) { if (el) el.addEventListener("input", calc); });
    calc();
  });

  /* 5. Budget finder (calculator page): which open tracts fit a monthly budget */
  var bud = $("[data-budget]");
  if (bud && window.LS_TRACTS) {
    var bmax = $("[data-b-max]", bud), bout = $("[data-b-out]", bud), bcount = $("[data-b-count]", bud), byCode = {};
    LS_TRACTS.forEach(function (t) { byCode[t.code] = t; });
    var bcards = $$("[data-b-list] .tcard", bud);
    function bf() {
      var v = parseFloat(bmax.value), k = 0;
      bcards.forEach(function (cd) { var t = byCode[cd.dataset.code]; var ok = t && t.monthly && t.monthly <= v; cd.hidden = !ok; if (ok) k++; });
      bout.textContent = fmt(v); bcount.textContent = k + (k === 1 ? " open tract fits" : " open tracts fit") + " a payment of " + fmt(v) + " a month or less.";
      fill(bmax);
    }
    bmax.addEventListener("input", bf); bf();
  }

  /* 6. Land browser: filters, sort, and the map of real perimeters */
  var br = $("[data-browse]");
  if (br && window.LS_TRACTS) {
    var form = $("[data-filters]"), list = $("[data-list]"), cards = $$(".tcard", list), data = {}, map = null, shapes = {};
    LS_TRACTS.forEach(function (t) { data[t.code] = t; });
    var maxR = form.elements.max, maxOut = $("[data-max-out]");
    function visible() {
      var f = form.elements, out = [];
      cards.forEach(function (cd) {
        var t = data[cd.dataset.code];
        var ok = (!f.county.value || t.county === f.county.value) && (!f.community.value || t.community === f.community.value) &&
          (t.acres >= parseFloat(f.acres.value)) && (t.status === "available" ? (maxR.value >= maxR.max || t.monthly <= parseFloat(maxR.value)) : f.pending.checked);
        cd.hidden = !ok; if (ok) out.push(t);
      });
      return out;
    }
    function sortCards() {
      var k = form.elements.sort.value;
      var key = function (t) { return k === "monthly" ? (t.monthly || 1e9) : k === "price" ? (t.price || 1e9) : k === "acres" ? -t.acres : t.code; };
      cards.sort(function (a, b) { var x = key(data[a.dataset.code]), y = key(data[b.dataset.code]); var sa = data[a.dataset.code].status === "available" ? 0 : 1, sb = data[b.dataset.code].status === "available" ? 0 : 1; var ta = data[a.dataset.code].state === "TN" ? 0 : 1, tb = data[b.dataset.code].state === "TN" ? 0 : 1; return sa - sb || ta - tb || (x > y ? 1 : x < y ? -1 : 0); });
      cards.forEach(function (cd) { list.appendChild(cd); });
    }
    function update(fit) {
      sortCards();
      var vis = visible(), av = vis.filter(function (t) { return t.status === "available"; }).length;
      $("[data-count]").textContent = av + " open";
      $("[data-count-sub]").textContent = ", " + (vis.length - av) + " pending";
      maxOut.textContent = maxR.value >= maxR.max ? "Any" : "Up to " + fmt(maxR.value);
      fill(maxR);
      if (map) drawMap(vis, fit);
    }
    function pinHtml(t) { return '<span class="ls-pin' + (t.status === "available" ? "" : " is-pend") + '">' + (t.status === "available" ? fmt(Math.round(t.monthly)) + "/mo" : "Pending") + "</span>"; }
    function drawMap(vis, fit) {
      Object.keys(shapes).forEach(function (c) { shapes[c].forEach(function (l) { map.removeLayer(l); }); });
      shapes = {}; var b = [];
      vis.forEach(function (t) {
        var ls = [];
        t.rings.forEach(function (ring) { var pg = L.polygon(ring, { color: "#FFF200", weight: 2.5, fillColor: "#FFF200", fillOpacity: 0.12 }); pg.addTo(map); ls.push(pg); ring.forEach(function (p) { b.push(p); }); });
        if (t.center) {
          var mk = L.marker(t.center, { icon: L.divIcon({ className: "", html: pinHtml(t), iconSize: null }) });
          mk.bindPopup('<div class="map-pop"><strong>' + t.name + "</strong><br>" + t.acres + " acres, " + t.county + "<br>" + (t.monthly ? fmt(t.monthly, true) + " a month, " + fmt(t.price) : "Pending") + '<br><a href="' + t.url + '">Open ' + t.code + "</a></div>");
          mk.addTo(map); ls.push(mk); b.push(t.center);
        }
        ls.forEach(function (l) { if (l.on) l.on("click", function () { if (l instanceof L.Polygon) l.bindPopup(mkPop(t)).openPopup(); }); });
        shapes[t.code] = ls;
      });
      // one pin per community when zoomed out, so pins never pile up
      if (commLayer) map.removeLayer(commLayer);
      commLayer = L.layerGroup(); var groups = {};
      vis.forEach(function (t) { if (!t.center) return; var g = groups[t.community] || (groups[t.community] = { n: 0, open: 0, lat: 0, lng: 0, min: null }); g.n++; g.lat += t.center[0]; g.lng += t.center[1]; if (t.status === "available") { g.open++; g.min = g.min === null ? t.monthly : Math.min(g.min, t.monthly); } });
      Object.keys(groups).forEach(function (k) { var g = groups[k], c = [g.lat / g.n, g.lng / g.n];
        var html = '<span class="ls-pin is-comm">' + k + (g.open ? ", " + g.open + " open from " + fmt(Math.round(g.min)) + "/mo" : ", pending") + "</span>";
        L.marker(c, { icon: L.divIcon({ className: "", html: html, iconSize: null }) }).on("click", function () { map.setView(c, 14); }).addTo(commLayer); });
      zoomSwap();
      var tn = vis.filter(function (t) { return t.state === "TN"; });
      var fb = []; (tn.length ? tn : vis).forEach(function (t) { t.rings.forEach(function (r) { r.forEach(function (p) { fb.push(p); }); }); if (t.center) fb.push(t.center); });
      if (fit && fb.length) map.fitBounds(fb, { padding: [30, 30], maxZoom: 15 });
    }
    var commLayer = null;
    function zoomSwap() {
      if (!map || !commLayer) return; var close = map.getZoom() >= 12;
      Object.keys(shapes).forEach(function (c) { shapes[c].forEach(function (l) { if (!(l instanceof L.Polygon)) { if (close) l.addTo(map); else map.removeLayer(l); } }); });
      if (close) map.removeLayer(commLayer); else commLayer.addTo(map);
    }
    function mkPop(t) { return '<div class="map-pop"><strong>' + t.name + '</strong><br><a href="' + t.url + '">Open ' + t.code + "</a></div>"; }
    function initMap() {
      if (map || !window.L) return;
      map = L.map("map", { scrollWheelZoom: false, zoomControl: true });
      var sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18, attribution: "Imagery &copy; Esri" }).addTo(map);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18, opacity: 0.85 }).addTo(map);
      var topo = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18, attribution: "Topo &copy; Esri" });
      L.control.layers({ "Satellite": sat, "Topo": topo }, null, { position: "topright" }).addTo(map);
      map.on("zoomend", zoomSwap);
      update(true);
    }
    form.addEventListener("input", function () { update(true); });
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    cards.forEach(function (cd) {
      cd.addEventListener("mouseenter", function () { (shapes[cd.dataset.code] || []).forEach(function (l) { if (l.setStyle) l.setStyle({ weight: 4.5, fillOpacity: 0.3 }); }); });
      cd.addEventListener("mouseleave", function () { (shapes[cd.dataset.code] || []).forEach(function (l) { if (l.setStyle) l.setStyle({ weight: 2.5, fillOpacity: 0.12 }); }); });
    });
    var wrap = $("[data-mapwrap]");
    $$("[data-view]").forEach(function (b) {
      b.addEventListener("click", function () {
        var m = b.dataset.view === "map";
        $$("[data-view]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        wrap.classList.toggle("hidden", !m); list.classList.toggle("hidden", m);
        if (m) { initMap(); setTimeout(function () { map.invalidateSize(); update(true); }, 60); }
      });
    });
    try { var qs = new URLSearchParams(location.search);
      if (qs.get("max")) { maxR.value = qs.get("max"); }
      if (qs.get("county")) { form.elements.county.value = qs.get("county"); }
      if (qs.get("community") && form.elements.community) { form.elements.community.value = qs.get("community"); }
    } catch (e) {}
    update(false);
    var lg = window.matchMedia("(min-width: 1024px)");
    if (lg.matches) { window.addEventListener("load", initMap); if (document.readyState === "complete") initMap(); }
    lg.addEventListener && lg.addEventListener("change", function (e) { if (e.matches) { wrap.classList.remove("hidden"); list.classList.remove("hidden"); initMap(); setTimeout(function () { map && map.invalidateSize(); }, 60); } });
  }

  /* 7. Copy GPS */
  $$("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var v = b.dataset.copy, done = function () { var t = b.innerHTML; b.textContent = "Copied"; setTimeout(function () { b.innerHTML = t; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(v).then(done, done); else done();
    });
  });

  /* 8. Demo-only forms: nothing is sent from this preview */
  $$("[data-demo-form]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("[data-demo-msg]", f);
      if (m) { m.textContent = "This is a design preview, so nothing was sent. On the live site this goes straight to the LandStruck office."; m.style.color = "#CCB24D"; }
    });
  });
  /* 9. Survey-line dividers draw themselves once, as you reach them */
  if ("IntersectionObserver" in window && !reduce) {
    var sio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); sio.unobserve(e.target); } }); }, { rootMargin: "0px 0px -12% 0px" });
    $$(".srule").forEach(function (el) { sio.observe(el); });
  } else { $$(".srule").forEach(function (el) { el.classList.add("in"); }); }

  /* 10. YouTube films: a still until tapped, then the privacy-enhanced player. Chapter buttons swap the film. */
  function ytPlay(frame, id, title) {
    if (!id) return;
    var f = document.createElement("iframe");
    f.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0&modestbranding=1&playsinline=1";
    f.title = title || "LandStruck video"; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true;
    var face = $("[data-yt-play]", frame); if (face) face.remove();
    var old = $("iframe", frame); if (old) old.remove();
    frame.insertBefore(f, frame.firstChild);
  }
  $$("[data-yt-frame]").forEach(function (fr) {
    var face = $("[data-yt-play]", fr);
    if (!face) return;
    face.addEventListener("click", function () {
      var on = $(".chap.is-on");
      var id = fr.dataset.ytId || (on ? on.dataset.yt : "");
      ytPlay(fr, id, face.getAttribute("aria-label").replace("Play: ", ""));
    });
  });
  $$(".chap").forEach(function (b) {
    b.addEventListener("click", function () {
      var fr = $(".film [data-yt-frame]"); if (!fr) return;
      $$(".chap").forEach(function (x) { x.classList.toggle("is-on", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      fr.dataset.ytId = b.dataset.yt;
      ytPlay(fr, b.dataset.yt, b.dataset.title);
    });
  });

  /* 11. Review row arrows (the row also swipes) */
  $$("[data-rv]").forEach(function (b) {
    b.addEventListener("click", function () { var row = $(".rvrow"); if (row) row.scrollBy({ left: Number(b.dataset.rv) * row.clientWidth * 0.9, behavior: reduce ? "auto" : "smooth" }); });
  });

  /* 12. Tabs (FAQ topics): click or arrow keys */
  $$("[data-tabs]").forEach(function (box) {
    var tabs = $$('[role="tab"]', box);
    function sel(t) {
      tabs.forEach(function (x) { var on = x === t; x.setAttribute("aria-selected", on ? "true" : "false"); x.tabIndex = on ? 0 : -1; var p = document.getElementById(x.getAttribute("aria-controls")); if (p) p.hidden = !on; });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { sel(t); });
      t.addEventListener("keydown", function (e) {
        var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
        if (j === null) return; e.preventDefault(); var n = tabs[(j + tabs.length) % tabs.length]; sel(n); n.focus();
      });
    });
  });

  /* 13. Tract finder: three taps, live counts on every answer, real tracts, a pre-written text */
  $$("[data-finder]").forEach(function (fm) {
    var data = []; try { data = JSON.parse($("[data-f-data]", fm).textContent); } catch (e) {}
    var step = 1, next = $("[data-f-next]", fm), back = $("[data-f-back]", fm), bars = $$(".finder-prog i", fm);
    var bands = { "425": [0, 425], "500": [425, 500], "650": [500, 650], "9999": [650, 1e9] };
    var sizes = { "5.5": [0, 5.5], "7": [5.5, 7], "99": [7, 1e9] };
    function val(n) { var c = $('input[name="' + n + '"]:checked', fm); return c ? c.value : null; }
    function fits(t, b, s, k) {
      if (b && b !== "any") { var r = bands[b]; if (!(t.m >= r[0] && t.m < r[1])) return false; }
      if (s && s !== "any") { var z = sizes[s]; if (!(t.a >= z[0] && t.a < z[1])) return false; }
      if (k && k !== "any" && t.k !== k) return false;
      return true;
    }
    function counts() {
      var b = val("b"), s = val("s");
      $$("[data-count]", fm).forEach(function (el) {
        var p = el.dataset.count.split(":"), n = 0;
        data.forEach(function (t) {
          if (p[0] === "b" && fits(t, p[1], null, null)) n++;
          if (p[0] === "s" && fits(t, b, p[1], null)) n++;
          if (p[0] === "k" && fits(t, b, s, p[1])) n++;
        });
        el.textContent = n === 1 ? "1 tract fits" : n + " tracts fit";
        el.parentNode.classList.toggle("is-zero", n === 0);
      });
    }
    function results() {
      var b = val("b"), s = val("s"), k = val("k");
      var hit = data.filter(function (t) { return fits(t, b, s, k); }), note = "";
      if (!hit.length) { hit = data.filter(function (t) { return fits(t, b, null, k); }); note = k && k !== "any" ? "Nothing matches all three, so here is everything in your budget there." : "Nothing matches that size, so here is everything in your budget."; }
      if (!hit.length) { hit = data.filter(function (t) { return fits(t, b, null, null); }); note = "Nothing is open there in that budget right now. These fit your budget."; }
      if (!hit.length && data.length) { hit = data.slice().sort(function (x, y) { return x.m - y.m; }).slice(0, 4); note = "Here are the lowest payments open now."; }
      if (!data.length) { $("[data-f-head]", fm).textContent = "The tract list did not load. Call or text the office and we will match you by hand."; $("[data-f-list]", fm).innerHTML = ""; $("[data-f-sms]", fm).href = "sms:+18653383077"; $("[data-f-preview]", fm).textContent = ""; return; }
      hit.sort(function (x, y) { return x.m - y.m; });
      var show = hit.slice(0, 6);
      $("[data-f-head]", fm).textContent = note || (hit.length === 1 ? "1 open tract fits all three." : hit.length + " open tracts fit all three.");
      $("[data-f-list]", fm).innerHTML = show.map(function (t) {
        return '<li><a href="' + t.u + '">' + (t.i ? '<img src="' + t.i + '" alt="" width="76" height="57" loading="lazy">' : '<span></span>') + '<span class="min-w-0"><span class="block font-mono text-[12px] tracking-[0.06em] text-ink-3">' + t.c + '</span><span class="block font-semibold leading-snug">' + t.n + '</span><span class="block text-[13.5px] text-ink-3">' + t.a + ' acres, ' + t.k + '</span></span><span class="text-right"><span class="block font-display text-[1.2rem] font-extrabold">' + fmt(t.m) + '</span><span class="block text-[12px] text-ink-3">a month</span></span></a></li>';
      }).join("");
      var codes = show.map(function (t) { return t.c; }).join(", ");
      var msg = "Hi, I used the tract finder on your website. Are these still open: " + codes + "?";
      $("[data-f-sms]", fm).href = "sms:+18653383077?&body=" + encodeURIComponent(msg);
      $("[data-f-preview]", fm).textContent = "Your text will say: “" + msg + "”";
    }
    function go(n) {
      step = n;
      $$("[data-fstep]", fm).forEach(function (el) { var on = Number(el.dataset.fstep) === n; el.hidden = !on; el.classList.toggle("is-active", on); });
      bars.forEach(function (b, i) { b.classList.toggle("is-on", i < Math.min(n, 3)); });
      back.hidden = n === 1;
      next.hidden = n === 4;
      next.textContent = n === 3 ? "Show My Tracts" : "Next";
      next.disabled = n < 4 && !val(["b", "s", "k"][n - 1]);
      if (n === 4) results(); else counts();
      var tgt = n === 4 ? $("[data-f-head]", fm) : $('[data-fstep="' + n + '"] input', fm);
      if (tgt && moved) { if (n === 4) tgt.setAttribute("tabindex", "-1"); tgt.focus({ preventScroll: false }); }
    }
    var moved = false;
    fm.addEventListener("change", function () { counts(); if (step < 4) next.disabled = !val(["b", "s", "k"][step - 1]); });
    next.addEventListener("click", function () { moved = true; if (step < 4) go(step + 1); });
    back.addEventListener("click", function () { moved = true; if (step > 1) go(step - 1); });
    counts();
  });

  // 14. Home: hide the sticky Call/Text bar while the hero's own buttons are on screen
  (function () {
    var hb = document.querySelector(".hero-panel .btn-gold"); if (!hb || !("IntersectionObserver" in window)) return;
    document.body.classList.add("cb-off");
    new IntersectionObserver(function (es) { es.forEach(function (e) { document.body.classList.toggle("cb-off", e.isIntersecting || e.boundingClientRect.top > 0); }); }).observe(hb.parentNode);
  })();
})();
