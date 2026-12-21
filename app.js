/* Cabildo Quest — app de estudio gamificada (CPYAP, 8º semestre, Administración Municipal) */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var M = window.MATERIAS, A = window.AUTORES, PAL = window.PAL, SPR = window.SPR;
  var byId = {}; M.forEach(function (m) { byId[m.id] = m; });
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a, n) { return shuffle(a).slice(0, n); }
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  /* ---------- estado guardado ---------- */
  var KEY = "cabildoquest_v1";
  function def() { return { xp: 0, souls: 0, streak: 0, last: "", best: 0, prog: {}, box: {}, seen: {}, ach: {}, titles: [], title: "", daily: "", mute: false, st: { ans: 0, ok: 0, battles: 0, wins: 0, perfect: 0, bosses: 0, maxCombo: 0 } }; }
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s) { var d = def(); for (var k in s) d[k] = s[k]; d.st = Object.assign(def().st, s.st || {}); return d; } } catch (e) { } return def(); }
  var S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function today() { return ymd(new Date()); }
  function touchStreak() {
    var t = today(); if (S.last === t) return;
    var y = new Date(); y.setDate(y.getDate() - 1);
    S.streak = (S.last === ymd(y)) ? S.streak + 1 : 1; S.last = t; S.best = Math.max(S.best, S.streak);
  }
  function streakAlive() { if (!S.last) return 0; var y = new Date(); y.setDate(y.getDate() - 1); return (S.last === today() || S.last === ymd(y)) ? S.streak : 0; }
  var RANKS = ["Aldeano", "Escudero", "Regidor", "Síndico", "Tesorero", "Cronista", "Alcalde", "Presidente Municipal", "Gobernador", "Archi-Cabildante"];
  function lvlOf(xp) { return Math.floor(Math.sqrt(xp / 50)) + 1; }
  function rankOf(l) { return RANKS[Math.min(l - 1, RANKS.length - 1)]; }
  function lvlPct(xp) { var l = lvlOf(xp), a = 50 * (l - 1) * (l - 1), b = 50 * l * l; return Math.round((xp - a) / (b - a) * 100); }

  /* ---------- sonido ---------- */
  var ac;
  function beep(f, d, type, v, delay) {
    if (S.mute) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + (delay || 0);
      o.type = type || "square"; o.frequency.value = f; g.gain.setValueAtTime(v || 0.05, s);
      g.gain.exponentialRampToValueAtTime(0.0001, s + (d || 0.1)); o.connect(g); g.connect(ac.destination); o.start(s); o.stop(s + (d || 0.1));
    } catch (e) { }
  }
  var sfx = {
    ok: function () { beep(660, .08); beep(880, .12, "square", .05, .08); },
    crit: function () { beep(523, .08); beep(784, .08, "square", .05, .07); beep(1046, .16, "square", .06, .14); },
    bad: function () { beep(160, .3, "sawtooth", .07); beep(110, .3, "sawtooth", .07, .12); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { beep(f, .15, "square", .05, i * .11); }); },
    lose: function () { [330, 262, 196, 130].forEach(function (f, i) { beep(f, .22, "sawtooth", .06, i * .15); }); },
    tick: function () { beep(440, .04, "square", .03); }
  };
  function vib(p) { try { if (navigator.vibrate && !S.mute) navigator.vibrate(p); } catch (e) { } }

  /* ---------- pixel art ---------- */
  function paint(c, rows, sc) {
    var h = rows.length, w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    c.width = w * sc; c.height = h * sc; var x = c.getContext("2d");
    rows.forEach(function (r, j) { for (var i = 0; i < r.length; i++) { var col = PAL[r[i]]; if (col) { x.fillStyle = col; x.fillRect(i * sc, j * sc, sc, sc); } } });
  }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function ico(c, name, sc) {
    var h = hash(name), cols = ["#c0213a", "#d9b24c", "#59d6c4", "#9d6bd6", "#ff9d2e", "#9fd4e8"], col = cols[h % 6], s = h;
    c.width = c.height = 9 * sc; var x = c.getContext("2d");
    x.fillStyle = "#1b1030"; x.fillRect(0, 0, 9 * sc, 9 * sc); x.fillStyle = col;
    for (var j = 0; j < 7; j++) for (var i = 0; i < 4; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      if ((s >>> 28) & 1) { x.fillRect((1 + i) * sc, (1 + j) * sc, sc, sc); x.fillRect((7 - i) * sc, (1 + j) * sc, sc, sc); }
    }
  }
  function draw() { $$("canvas[data-spr]").forEach(function (c) { if (!c.dataset.done) { paint(c, SPR[c.dataset.spr], +c.dataset.sc || 4); c.dataset.done = 1; } }); $$("canvas[data-ico]").forEach(function (c) { if (!c.dataset.done) { ico(c, c.dataset.ico, +c.dataset.sc || 5); c.dataset.done = 1; } }); }
  function sp(n, sc, cls) { return '<canvas data-spr="' + n + '" data-sc="' + sc + '"' + (cls ? ' class="' + cls + '"' : "") + "></canvas>"; }
  function drawBG() {
    var c = $("#bg"), W = 160, H = 300; c.width = W; c.height = H; var g = c.getContext("2d");
    for (var y = 0; y < H; y += 2) { var t = y / H; g.fillStyle = "rgb(" + Math.round(10 + 26 * t) + "," + Math.round(6 + 10 * t) + "," + Math.round(18 + 38 * t) + ")"; g.fillRect(0, y, W, 2); }
    var s = 7, rn = function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (var i = 0; i < 60; i++) { g.fillStyle = rn() > .7 ? "#e9e2f5" : "#6c5a94"; g.fillRect(Math.floor(rn() * W), Math.floor(rn() * H * .6), 1, 1); }
    g.fillStyle = "#e9e2f5"; g.beginPath(); g.arc(122, 44, 14, 0, 7); g.fill(); g.fillStyle = "#b9aed2"; g.fillRect(116, 40, 4, 4); g.fillRect(126, 49, 3, 3); g.fillRect(120, 52, 2, 2);
    g.fillStyle = "#07040c"; var base = H - 18;
    g.fillRect(0, base, W, 18);
    function tower(x, w, top) { g.fillRect(x, top, w, base - top); for (var k = 0; k < w; k += 4) g.fillRect(x + k, top - 3, 2, 3); }
    function roof(x, w, top, h) { for (var r = 0; r < h; r++) { var inset = Math.floor(r * w / 2 / h); g.fillRect(x + inset, top - r, w - inset * 2, 1); } }
    tower(40, 80, base - 70); tower(28, 16, base - 120); roof(28, 16, base - 120, 18); tower(116, 16, base - 104); roof(116, 16, base - 104, 16); tower(72, 20, base - 138); roof(72, 20, base - 138, 22);
    for (var k = 0; k < 14; k++) { var tx = k * 12 + 2, th = 8 + (k * 7) % 11; for (var r = 0; r < th; r++) g.fillRect(tx + Math.floor(r * 0.35), base - r, 8 - Math.floor(r * 0.7), 1); }
    g.fillStyle = "#ff9d2e"; [[84, base - 124, 2, 3], [34, base - 100, 2, 3], [122, base - 86, 2, 3], [54, base - 50, 2, 3], [96, base - 44, 2, 3], [70, base - 36, 2, 3]].forEach(function (w) { g.fillRect(w[0], w[1], w[2], w[3]); });
  }

  /* ---------- preguntas y repaso espaciado ---------- */
  function qsOf(m) { return m.preg.map(function (p, i) { return { id: m.id + "_" + i, mat: m.id, q: p[0], c: p[1], w: p[2], e: p[3] }; }); }
  var ALLQ = []; M.forEach(function (m) { ALLQ = ALLQ.concat(qsOf(m)); });
  var DAYS = [0, 1, 2, 4, 8, 16];
  function grade(id, ok) { var b = S.box[id] || { b: 0, due: 0 }; b.b = ok ? Math.min(5, b.b + 1) : 1; b.due = Date.now() + (ok ? DAYS[b.b] : 0.25) * 864e5; S.box[id] = b; }
  function dueQs() { var now = Date.now(); return ALLQ.filter(function (q) { var b = S.box[q.id]; return b && b.due <= now; }).sort(function (a, b) { return S.box[a.id].due - S.box[b.id].due; }); }
  function chunks(m) { var q = qsOf(m), out = [], n = 4; for (var i = 0; i < q.length; i += n) out.push(q.slice(i, i + n)); if (out.length > 1 && out[out.length - 1].length < 2) { var l = out.pop(); out[out.length - 1] = out[out.length - 1].concat(l); } return out; }
  function prog(id) { return S.prog[id] || (S.prog[id] = { lv: [], boss: 0 }); }
  function matStars(m) { var p = prog(m.id), n = chunks(m).length, s = 0; for (var i = 0; i < n; i++) s += p.lv[i] || 0; s += p.boss || 0; return { s: s, max: (n + 1) * 3, n: n }; }
  function authorQs(n, ids) {
    var pool = A.filter(function (a) { return !ids || a.m.some(function (x) { return ids.indexOf(x) >= 0; }); });
    return pick(pool, n).map(function (a) {
      var others = pick(A.filter(function (o) { return o.n !== a.n; }), 3).map(function (o) { return o.n; });
      var obra = a.o.split(" · ")[0], t = Math.random() < .5;
      return { id: "au_" + a.n, mat: "au", author: a.n, q: t ? "¿Quién es el autor de «" + obra + "»?" : "¿A quién corresponde esta idea? «" + a.a + "»", c: a.n, w: others, e: a.n + " — «" + a.o + "». " + a.a };
    });
  }

  /* ---------- navegación ---------- */
  var V = { v: "home" }, BT = null, NAV = [];
  function go(v, p) { NAV.push(V); V = Object.assign({ v: v }, p || {}); try { history.pushState({}, ""); } catch (e) { } render(); window.scrollTo(0, 0); }
  window.addEventListener("popstate", function () { BT = null; if (NAV.length) V = NAV.pop(); else V = { v: "home" }; render(); });
  function tab(v) { NAV = []; V = { v: v }; render(); window.scrollTo(0, 0); }

  function header() {
    var l = lvlOf(S.xp);
    return '<div class="top"><div class="grow"><div class="mut">NIVEL ' + l + ' · ' + rankOf(l) + (S.title ? ' · <i>' + esc(S.title) + "</i>" : "") + '</div><div class="bar xp thin"><i style="width:' + lvlPct(S.xp) + '%"></i></div></div>' +
      '<div class="badge">' + sp("soul", 2) + S.souls + '</div><div class="badge"><span class="flame">' + sp("flame", 2) + "</span>" + streakAlive() + "</div></div>";
  }
  function nav(on) {
    var it = [["home", "Inicio", "flame"], ["castle", "Castillo", "boss"], ["grim", "Grimorio", "book"], ["perfil", "Perfil", "soul"]];
    return '<nav class="bottom">' + it.map(function (x) { return '<button class="' + (on === x[0] ? "on" : "") + '" data-act="tab" data-v="' + x[0] + '">' + sp(x[2], 2) + x[1] + "</button>"; }).join("") + "</nav>";
  }

  /* ---------- vistas ---------- */
  function vHome() {
    var due = dueQs().length, doneToday = S.daily === today(), st = streakAlive();
    var total = M.reduce(function (a, m) { var x = matStars(m); return a + x.max; }, 0), got = M.reduce(function (a, m) { return a + matStars(m).s; }, 0);
    return header() + '<div class="hero"><h1>Cabildo Quest</h1><p>Administración Municipal · 8º semestre · Plan 2019</p></div>' +
      '<div class="panel"><h3>Misión del día</h3><p class="mut" style="margin:0 0 6px">10 preguntas mezclando tu repaso pendiente. ' + (doneToday ? "¡Ya la completaste hoy! Puedes repetirla sin bonus." : "Complétala para +40 XP, +15 almas y mantener tu llama encendida.") + "</p>" +
      '<button class="btn ' + (doneToday ? "ghost" : "gold") + '" data-act="daily">' + (doneToday ? "Repetir misión" : "Comenzar misión") + "</button>" +
      (st ? '<div class="mut">🔥 Racha de ' + st + (st === 1 ? " día" : " días") + "</div>" : '<div class="mut">Empieza hoy tu racha.</div>') + "</div>" +
      '<div class="grid2"><div class="tile" data-act="review">' + sp("skull", 5) + "Repaso de las sombras<small>" + (due ? due + " pendientes" : "Nada pendiente") + '</small></div>' +
      '<div class="tile" data-act="duel">' + sp("book", 5) + "Duelo de autores<small>¿Quién lo dijo?</small></div></div>" +
      '<div class="panel"><h3>Tu conquista del castillo</h3><div class="bar mastery"><i style="width:' + Math.round(got / total * 100) + '%"></i></div><div class="mut" style="margin-top:6px">' + got + " / " + total + " estrellas · " + Math.round(got / total * 100) + '%</div><button class="btn ghost" data-act="tab" data-v="castle">Entrar al castillo</button></div>' + nav("home");
  }
  function vCastle() {
    var req = M.filter(function (m) { return m.tipo.indexOf("Oblig") === 0; }), opt = M.filter(function (m) { return m.tipo.indexOf("Oblig") !== 0; });
    function row(m) { var x = matStars(m), pct = Math.round(x.s / x.max * 100); return '<div class="mat ' + (m.tipo.indexOf("Oblig") === 0 ? "req" : "") + '" data-act="mat" data-id="' + m.id + '">' + sp(m.icono, 4) + '<div class="grow"><div class="tp">' + m.tipo + '</div><div class="nm">' + esc(m.nombre) + '</div><div class="bar mastery thin" style="margin-top:6px"><i style="width:' + pct + '%"></i></div><div class="mut">' + x.s + "/" + x.max + " ★ · " + m.preg.length + " preguntas</div></div></div>"; }
    return header() + "<h2>El Castillo</h2><p class='mut'>Cada materia es una sala. Estudia su guía, supera sus cámaras y vence al jefe para ganar el sello.</p><h3>Tus obligatorias de 8º</h3>" + req.map(row).join("") + "<h3 style='margin-top:18px'>Optativas de 7º y 8º</h3>" + opt.map(row).join("") + nav("castle");
  }
  function vMat() {
    var m = byId[V.id], t = V.tab || "guia", p = prog(m.id), ch = chunks(m), x = matStars(m);
    var body = "";
    if (t === "guia") {
      body = '<div class="panel"><h3>Objetivo</h3><div>' + esc(m.objetivo) + "</div><div class='mut' style='margin-top:6px'>" + esc(m.area) + (m.clave ? " · clave " + m.clave : "") + "</div></div>" + (m.nota ? '<div class="note">' + esc(m.nota) + "</div>" : "") +
        "<h3>Unidades</h3>" + m.unidades.map(function (u, i) { return "<details" + (i === 0 ? " open" : "") + "><summary>" + (i + 1) + ". " + esc(u.t) + '</summary><div class="in">' + esc(u.k) + "<ul>" + u.s.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul></div></details>"; }).join("") +
        '<h3 style="margin-top:14px">Bibliografía básica del programa</h3><ul class="list">' + m.biblio.map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") + '</ul><p class="mut">Guía basada en el programa oficial de asignatura del Plan 2019 (FES Acatlán). Las explicaciones breves son resúmenes de apoyo: complétalos con las lecturas y la clase.</p>';
    } else if (t === "niv") {
      body = ch.map(function (c, i) { var unlocked = i === 0 || (p.lv[i - 1] || 0) > 0, s = p.lv[i] || 0; return '<div class="lv ' + (unlocked ? "" : "lock") + '" data-act="' + (unlocked ? "level" : "locked") + '" data-id="' + m.id + '" data-i="' + i + '">' + (unlocked ? sp("flame", 3) : sp("lock", 3)) + '<div class="grow"><b>Cámara ' + (i + 1) + "</b><div class='mut'>" + c.length + ' preguntas</div></div><div class="st">' + [0, 1, 2].map(function (k) { return sp(k < s ? "star" : "starOff", 3); }).join("") + "</div></div>"; }).join("");
      var bossOk = ch.every(function (c, i) { return (p.lv[i] || 0) > 0; });
      body += '<div class="lv boss ' + (bossOk ? "" : "lock") + '" data-act="' + (bossOk ? "boss" : "locked") + '" data-id="' + m.id + '">' + sp(bossOk ? "boss" : "lock", 3) + '<div class="grow"><b>Jefe: Guardián de la sala</b><div class="mut">' + (bossOk ? "Preguntas mezcladas de toda la materia" : "Supera todas las cámaras") + '</div></div><div class="st">' + [0, 1, 2].map(function (k) { return sp(k < (p.boss || 0) ? "star" : "starOff", 3); }).join("") + "</div></div>";
    } else {
      var al = A.filter(function (a) { return a.m.indexOf(m.id) >= 0; });
      body = al.length ? '<p class="mut">Autores que aparecen en el programa de esta materia.</p>' + al.map(cardHTML).join("") + '<button class="btn" data-act="duelmat" data-id="' + m.id + '">Duelo de autores de esta materia</button>' : '<p class="mut">Esta materia casi no cita autores concretos en su programa.</p>';
    }
    return '<button class="btn ghost sm" data-act="back">← Volver</button><h2 style="margin-top:6px">' + esc(m.nombre) + "</h2><div class='mut'>" + m.tipo + " · " + x.s + "/" + x.max + ' ★</div><div class="bar mastery thin" style="margin:6px 0"><i style="width:' + Math.round(x.s / x.max * 100) + '%"></i></div>' +
      '<div class="tabs">' + [["guia", "Guía"], ["niv", "Cámaras"], ["aut", "Autores"]].map(function (k) { return '<div class="tab ' + (t === k[0] ? "on" : "") + '" data-act="mtab" data-t="' + k[0] + '">' + k[1] + "</div>"; }).join("") + "</div>" + body + nav("castle");
  }
  function cardHTML(a, force) {
    var on = force || S.seen[a.n];
    return '<div class="card ' + (on ? "" : "off") + '"><canvas data-ico="' + esc(a.n) + '" data-sc="6"></canvas><div><div class="t">' + (on ? esc(a.n) : "???") + '</div><div class="o">' + (on ? esc(a.o) : "Autor sin descubrir") + '</div><div class="a">' + (on ? esc(a.a) : "Respóndelo bien en un duelo para revelarlo.") + "</div></div></div>";
  }
  function vGrim() {
    var n = Object.keys(S.seen).length;
    return header() + "<h2>Grimorio de autores</h2><p class='mut'>" + n + " / " + A.length + " descubiertos. Acierta preguntas sobre un autor en un duelo para revelar su carta.</p><button class='btn' data-act='duel'>Duelo de autores</button>" + A.map(function (a) { return cardHTML(a); }).join("") + nav("grim");
  }
  var ACH = [
    ["first", "Primera sangre", "Gana tu primer combate", function () { return S.st.wins >= 1; }],
    ["combo5", "Racha de fuego", "Combo de 5 aciertos", function () { return S.st.maxCombo >= 5; }],
    ["combo10", "Imparable", "Combo de 10 aciertos", function () { return S.st.maxCombo >= 10; }],
    ["perf", "Sin un rasguño", "Gana un combate con 3 estrellas", function () { return S.st.perfect >= 1; }],
    ["boss", "Cazajefes", "Vence a un jefe de sala", function () { return S.st.bosses >= 1; }],
    ["boss3", "Dueño del castillo", "Vence a 3 jefes", function () { return S.st.bosses >= 3; }],
    ["a10", "Erudito", "Descubre 10 autores", function () { return Object.keys(S.seen).length >= 10; }],
    ["a40", "Gran cronista", "Descubre 40 autores", function () { return Object.keys(S.seen).length >= 40; }],
    ["s3", "Llama de 3 días", "Racha de 3 días", function () { return S.best >= 3; }],
    ["s7", "Llama eterna", "Racha de 7 días", function () { return S.best >= 7; }],
    ["q100", "Cien verdades", "100 respuestas correctas", function () { return S.st.ok >= 100; }],
    ["l5", "Regidor veterano", "Llega al nivel 5", function () { return lvlOf(S.xp) >= 5; }]
  ];
  function checkAch() {
    ACH.forEach(function (a) { if (!S.ach[a[0]] && a[3]()) { S.ach[a[0]] = 1; S.souls += 20; toast("🏆 Logro: <b>" + a[1] + "</b> (+20 almas)"); } });
  }
  function toast(h) { var d = document.createElement("div"); d.className = "tst"; d.innerHTML = h; $("#toast").appendChild(d); setTimeout(function () { d.remove(); }, 3600); }
  function vPerfil() {
    var l = lvlOf(S.xp), acc = S.st.ans ? Math.round(S.st.ok / S.st.ans * 100) : 0;
    return header() + "<h2>Perfil</h2><div class='panel'><h3>" + rankOf(l) + " · nivel " + l + "</h3><div class='mut'>" + S.xp + " XP · próximo nivel a " + 50 * l * l + " XP</div>" +
      "<ul class='list' style='margin-top:8px'><li>Respuestas: " + S.st.ans + " (" + acc + "% de acierto)</li><li>Combates ganados: " + S.st.wins + " / " + S.st.battles + "</li><li>Mejor combo: " + S.st.maxCombo + "</li><li>Jefes vencidos: " + S.st.bosses + "</li><li>Mejor racha: " + S.best + " días</li></ul></div>" +
      (S.titles.length ? "<h3>Títulos</h3>" + S.titles.map(function (t) { return '<span class="chip" data-act="title" data-t="' + esc(t) + '" style="cursor:pointer;' + (S.title === t ? "border-color:#d9b24c" : "") + '">' + esc(t) + "</span>"; }).join("") : "") +
      "<h3 style='margin-top:14px'>Logros</h3>" + ACH.map(function (a) { return '<div class="ach ' + (S.ach[a[0]] ? "" : "off") + '">' + sp(S.ach[a[0]] ? "star" : "lock", 3) + "<div><b>" + a[1] + "</b><div class='mut'>" + a[2] + "</div></div></div>"; }).join("") +
      '<button class="btn ghost" data-act="mute">Sonido y vibración: ' + (S.mute ? "apagados" : "encendidos") + '</button><button class="btn ghost" data-act="reset">Borrar todo mi progreso</button>' + nav("perfil");
  }

  /* ---------- combate ---------- */
  function startBattle(cfg) {
    var qs = cfg.qs.map(function (q) { return Object.assign({}, q, { retry: false }); });
    BT = { cfg: cfg, queue: qs, total: qs.length, hp: qs.length, hearts: cfg.hearts || 3, combo: 0, maxCombo: 0, ok: 0, bad: 0, xp: 0, locked: false, authors: [] };
    NAV.push(V); V = { v: "battle" }; try { history.pushState({}, ""); } catch (e) { } render(); window.scrollTo(0, 0);
  }
  function heartsHTML(B) { var h = ""; for (var i = 0; i < (B.cfg.hearts || 3); i++) h += sp("heart", 3, i < B.hearts ? "" : "dim"); return h; }
  function vBattle() {
    var B = BT; if (!B) return vHome();
    var q = B.queue[0]; q._o = q._o || shuffle([q.c].concat(q.w));
    var en = B.cfg.enemy;
    return '<div class="battle"><div class="btop"><button class="x" data-act="quit">✕</button><div class="bt">' + esc(B.cfg.title) + '</div><div class="hearts" id="hearts">' + heartsHTML(B) + "</div></div>" +
      '<div class="enemywrap" id="ew"><div id="enemy" class="enemy">' + sp(en, en === "boss" ? 9 : 8) + '</div><div class="ehp"><i id="ehp" style="width:' + Math.round(B.hp / B.total * 100) + '%"></i></div><div class="combo" id="combo">' + (B.combo > 1 ? "COMBO x" + B.combo : "") + "</div></div>" +
      '<div class="panel" id="qbox"><div class="qn">' + (q.retry ? "⟲ Repaso: " : "") + esc(q.q) + '</div><div class="opts">' + q._o.map(function (o, i) { return '<button class="opt" data-act="ans" data-i="' + i + '">' + esc(o) + "</button>"; }).join("") + '</div></div><div id="fb"></div></div>';
  }
  function flash(k) { var f = $("#flash"); f.className = ""; void f.offsetWidth; f.className = k; }
  function answer(i) {
    var B = BT; if (!B || B.locked) return; B.locked = true;
    var q = B.queue[0], ok = q._o[i] === q.c, opts = $$(".opt");
    opts.forEach(function (b, k) { b.classList.add("dis"); if (q._o[k] === q.c) b.classList.add("ok"); else if (k === i) b.classList.add("bad"); });
    S.st.ans++; var crit = false, dmg = 0;
    grade(q.id, ok);
    if (ok) {
      S.st.ok++; B.ok++; B.combo++; B.maxCombo = Math.max(B.maxCombo, B.combo);
      crit = !q.retry && B.combo >= 3; dmg = q.retry ? 0 : (crit ? 2 : 1); B.hp = Math.max(0, B.hp - dmg);
      B.xp += (q.retry ? 5 : 10) + Math.min(B.combo, 5) * 2;
      if (q.author && !S.seen[q.author]) { S.seen[q.author] = 1; B.authors.push(q.author); }
      var en = $("#enemy"); en.classList.remove("hit"); void en.offsetWidth; en.classList.add("hit");
      if (dmg) { var d = document.createElement("div"); d.className = "dmg" + (crit ? " c" : ""); d.textContent = (crit ? "¡CRÍTICO! -" : "-") + dmg; $("#ew").appendChild(d); setTimeout(function () { d.remove(); }, 900); }
      $("#ehp").style.width = Math.round(B.hp / B.total * 100) + "%"; $("#combo").textContent = B.combo > 1 ? "COMBO x" + B.combo : "";
      flash(crit ? "crit" : "ok"); (crit ? sfx.crit : sfx.ok)(); if (B.combo >= 3) vib(30);
    } else {
      B.bad++; B.combo = 0; B.hearts--; if (!q.retry) B.queue.push(Object.assign({}, q, { retry: true, _o: null }));
      $("#combo").textContent = ""; $("#hearts").innerHTML = heartsHTML(B); flash("bad"); sfx.bad(); vib([60, 40, 80]);
      $("#app").classList.remove("shake"); void $("#app").offsetWidth; $("#app").classList.add("shake");
    }
    draw();
    $("#fb").innerHTML = '<div class="fb ' + (ok ? "ok" : "bad") + '"><b>' + (ok ? (crit ? "¡Golpe crítico!" : "¡Correcto!") : "Fallaste") + "</b><br>" + (ok ? "" : "Respuesta correcta: <b>" + esc(q.c) + "</b><br>") + esc(q.e) + '</div><button class="btn ' + (ok ? "gold" : "") + '" data-act="next">Continuar</button>';
    $("#fb").scrollIntoView({ behavior: "smooth", block: "end" });
  }
  function next() {
    var B = BT; if (!B) return;
    B.queue.shift();
    if (B.hearts <= 0) return end(false);
    if (B.hp <= 0 || !B.queue.length) return end(true);
    B.locked = false; render();
  }
  function end(win) {
    var B = BT; BT = null; var c = B.cfg, stars = win ? Math.max(1, Math.min(3, B.hearts)) : 0, before = lvlOf(S.xp);
    S.st.battles++; S.st.maxCombo = Math.max(S.st.maxCombo, B.maxCombo);
    var xp = B.xp, souls = B.ok * 2, chest = false, bonus = "";
    if (win) {
      S.st.wins++; if (stars === 3) S.st.perfect++; if (c.boss) S.st.bosses++;
      xp += stars * 8 + (c.boss ? 40 : 0); souls += stars * 3 + (c.boss ? 20 : 0); touchStreak();
      if (c.daily && S.daily !== today()) { S.daily = today(); xp += 40; souls += 15; bonus = "Misión del día completada: +40 XP, +15 almas"; }
      if (c.onWin) c.onWin(stars);
      chest = stars === 3 || c.boss || Math.random() < 0.25; sfx.win();
    } else { sfx.lose(); xp = Math.round(xp / 2); }
    S.xp += xp; S.souls += souls; var after = lvlOf(S.xp); checkAch(); save();
    V = { v: "result", win: win, stars: stars, xp: xp, souls: souls, chest: chest, bonus: bonus, B: B, lvlUp: after > before ? after : 0, cfg: c };
    render(); window.scrollTo(0, 0);
    if (V.lvlUp) setTimeout(function () { var m = document.createElement("div"); m.className = "modal"; m.innerHTML = '<div class="panel"><h1>¡Subes de nivel!</h1><div style="margin:10px 0">' + sp("flame", 6) + "</div><h2>Nivel " + V.lvlUp + "</h2><p>Ahora eres <b>" + rankOf(V.lvlUp) + '</b></p><button class="btn gold" data-act="closemodal">Seguir</button></div>'; document.body.appendChild(m); draw(); sfx.crit(); }, 700);
  }
  function vResult() {
    var R = V, B = R.B;
    var st = [0, 1, 2].map(function (k) { return sp(k < R.stars ? "star" : "starOff", 6); }).join("");
    return '<div class="res"><h1>' + (R.win ? "¡Victoria!" : "Derrotado…") + "</h1><p class='mut'>" + esc(R.cfg.title) + "</p>" + (R.win ? '<div class="stars">' + st + "</div>" : "<div style='margin:14px'>" + sp("skull", 8) + "</div><p>Cada error te enseñó algo. Revisa la guía y vuelve a intentarlo.</p>") +
      '<div class="rw"><div class="badge">+' + R.xp + " XP</div><div class=\"badge\">" + sp("soul", 2) + " +" + R.souls + '</div><div class="badge">Mejor combo ' + B.maxCombo + "</div></div>" + (R.bonus ? "<p><b>" + R.bonus + "</b></p>" : "") +
      (B.authors.length ? "<div class='panel'><h3>Autores descubiertos</h3>" + B.authors.map(function (n) { return '<span class="chip">' + esc(n) + "</span>"; }).join("") + "</div>" : "") +
      (R.chest ? '<div id="chestwrap"><div class="chestbox" id="chest" data-act="chest">' + sp("chest", 8) + "</div><div class='mut'>Toca el cofre</div></div>" : "") +
      '<button class="btn gold" data-act="again">' + (R.win ? "Continuar" : "Reintentar") + '</button><button class="btn ghost" data-act="home">Inicio</button></div>';
  }
  function openChest() {
    var c = $("#chest"); if (!c || c.classList.contains("opened")) return; c.classList.add("opened"); c.innerHTML = sp("chestopen", 8); draw(); sfx.crit(); vib(50);
    var r = Math.random(), msg;
    if (r < 0.5) { var s = rnd(15, 40); S.souls += s; msg = "+" + s + " almas"; }
    else if (r < 0.85) { var x = rnd(20, 60); S.xp += x; msg = "+" + x + " XP"; }
    else {
      var T = ["Portador del Cabildo", "Cazador de Autores", "Guardián del Presupuesto", "Sombra del Erario", "Archivista Sombrío", "Vigía de la Hacienda"], free = T.filter(function (t) { return S.titles.indexOf(t) < 0; });
      if (free.length) { var t = free[rnd(0, free.length - 1)]; S.titles.push(t); S.title = t; msg = "¡Reliquia! Nuevo título: " + t; } else { S.souls += 80; msg = "+80 almas"; }
    }
    save(); $("#chestwrap").insertAdjacentHTML("beforeend", '<div class="reward">' + msg + "</div>");
  }

  /* ---------- lanzadores ---------- */
  function launchLevel(id, i) { var m = byId[id], ch = chunks(m); startBattle({ title: m.nombre + " · Cámara " + (i + 1), qs: shuffle(ch[i]), enemy: m.icono, onWin: function (s) { var p = prog(id); p.lv[i] = Math.max(p.lv[i] || 0, s); }, again: function () { go("mat", { id: id, tab: "niv" }); } }); }
  function launchBoss(id) { var m = byId[id]; startBattle({ title: "Jefe · " + m.nombre, qs: pick(qsOf(m), Math.min(8, m.preg.length)), enemy: "boss", boss: true, onWin: function (s) { var p = prog(id); p.boss = Math.max(p.boss || 0, s); }, again: function () { go("mat", { id: id, tab: "niv" }); } }); }
  function launchDaily() {
    var due = dueQs().slice(0, 6), ids = {}; due.forEach(function (q) { ids[q.id] = 1; });
    var rest = ALLQ.filter(function (q) { return !ids[q.id]; }).sort(function (a, b) { return ((S.box[a.id] || { b: 0 }).b) - ((S.box[b.id] || { b: 0 }).b) + (Math.random() - .5); });
    var qs = due.concat(rest.slice(0, 10 - due.length)); startBattle({ title: "Misión del día", qs: shuffle(qs), enemy: "bat", daily: true });
  }
  function launchReview() { var due = dueQs(); if (!due.length) return toast("No tienes repaso pendiente. ¡Bien hecho!"); startBattle({ title: "Repaso de las sombras", qs: shuffle(due.slice(0, 10)), enemy: "skull" }); }
  function launchDuel(ids) { startBattle({ title: "Duelo de autores", qs: authorQs(8, ids), enemy: "skull" }); }

  /* ---------- eventos ---------- */
  var ACT = {
    tab: function (d) { tab(d.v); }, mat: function (d) { go("mat", { id: d.id, tab: "guia" }); }, mtab: function (d) { V.tab = d.t; render(); },
    back: function () { history.back(); }, level: function (d) { launchLevel(d.id, +d.i); }, boss: function (d) { launchBoss(d.id); },
    locked: function () { toast("🔒 Supera la cámara anterior para desbloquear esta."); sfx.tick(); },
    daily: launchDaily, review: launchReview, duel: function () { launchDuel(); }, duelmat: function (d) { launchDuel([d.id]); },
    ans: function (d) { answer(+d.i); }, next: next, quit: function () { ask("¿Abandonar el combate? Perderás el avance de esta ronda.", function () { BT = null; history.back(); }); },
    yes: function () { var f = ASK; ASK = null; ACT.closemodal(); if (f) f(); },
    chest: openChest, home: function () { tab("home"); },
    again: function () { var c = V.cfg; if (V.win && c.again) { NAV = []; V = { v: "home" }; c.again(); } else if (!V.win) { startBattle(Object.assign({}, c, { qs: c.qs.map(function (q) { return Object.assign({}, q, { _o: null }); }) })); } else tab("home"); },
    closemodal: function () { var m = $(".modal"); if (m) m.remove(); },
    mute: function () { S.mute = !S.mute; save(); render(); }, title: function (d) { S.title = d.t; save(); render(); },
    reset: function () { ask("¿Borrar TODO tu progreso? No se puede deshacer.", function () { S = def(); save(); tab("home"); }); }
  };
  var ASK = null;
  function ask(msg, fn) {
    ASK = fn; var m = document.createElement("div"); m.className = "modal";
    m.innerHTML = '<div class="panel"><h3>Confirmar</h3><p>' + esc(msg) + '</p><button class="btn" data-act="yes">Sí, continuar</button><button class="btn ghost" data-act="closemodal">Cancelar</button></div>';
    document.body.appendChild(m);
  }
  document.addEventListener("click", function (e) { var t = e.target.closest("[data-act]"); if (!t) return; var f = ACT[t.dataset.act]; if (f) { e.preventDefault(); f(t.dataset, t); } });

  function render() {
    var h; switch (V.v) { case "castle": h = vCastle(); break; case "mat": h = vMat(); break; case "grim": h = vGrim(); break; case "perfil": h = vPerfil(); break; case "battle": h = vBattle(); break; case "result": h = vResult(); break; default: h = vHome(); }
    $("#app").innerHTML = h; draw(); save();
  }
  drawBG(); render();
})();
