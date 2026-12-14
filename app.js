/* ED640 – 2e presentation engine (no frameworks) */
(function () {
  "use strict";

  const W = 1920, H = 1080;
  const IS_PRESENTER = /[?&]presenter\b/.test(location.search);
  const ICONS = window.ICONS || {};
  let DECK, SLIDES, CFG;
  let idx = 0, step = 0;

  /* ---------------- helpers ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const icon = (n) => ICONS[n]
    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`
    : "";
  const cfg = (key) => (key && CFG[key] ? String(CFG[key]).trim() : "");

  // Isolate Latin runs and year ranges so they keep correct order inside Arabic text.
  function bidiText(s) {
    return s
      .replace(/(^|[^A-Za-z0-9À-ɏ])([A-Za-zÀ-ɏ][A-Za-z0-9À-ɏ .,&\-'’]*(?:\([^)؀-ۿ]*\))?)/g,
        (m, pre, run) => {
          const t = run.replace(/[\s.,]+$/, "");
          if (!t) return m;
          return `${pre}<bdi dir="ltr">${t}</bdi>${run.slice(t.length)}`;
        })
      .replace(/\d+–\d+|\d+\(\d+\)/g, (m) => `<bdi dir="ltr">${m}</bdi>`);
  }
  function bidi(s) {
    if (!s) return "";
    // transform text only, never the inside of tags
    return String(s).split(/(<[^>]+>)/).map((p) => (p.startsWith("<") ? p : bidiText(p))).join("");
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function qrSVG(text) {
    if (!window.qrcode || !text) return "";
    const q = window.qrcode(0, "M");
    q.addData(text, "Byte");
    q.make();
    const n = q.getModuleCount(), m = 2, size = n + m * 2;
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    return `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="رمز QR"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#13294B"/></svg>`;
  }

  function videoEmbed(url) {
    try {
      const u = new URL(url);
      const h = u.hostname.replace(/^www\.|^m\./, "");
      let id = null, start = u.searchParams.get("t") || u.searchParams.get("start");
      if (h === "youtu.be") id = u.pathname.slice(1);
      else if (h.endsWith("youtube.com") || h.endsWith("youtube-nocookie.com")) {
        id = u.searchParams.get("v") || (u.pathname.match(/\/(embed|shorts|live)\/([^/?]+)/) || [])[2];
      }
      if (id) {
        const s = start ? `&start=${parseInt(start, 10) || 0}` : "";
        return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1${s}`;
      }
      if (h.endsWith("vimeo.com")) {
        const v = u.pathname.match(/(\d+)/);
        if (v) return `https://player.vimeo.com/video/${v[1]}?autoplay=1`;
      }
      if (h === "drive.google.com") {
        const f = u.pathname.match(/\/d\/([^/]+)/);
        if (f) return `https://drive.google.com/file/d/${f[1]}/preview`;
      }
      return url;
    } catch (e) { return url; }
  }

  /* ---------------- rendering ---------------- */
  let riseI = 0;
  const R = (cls = "") => `class="rise ${cls}" style="--i:${riseI++}"`;

  function head(s) {
    return `<header class="head">
      ${s.kicker ? `<div ${R("kicker")}>${bidi(s.kicker)}</div>` : ""}
      ${s.title ? `<h2 ${R("title")}>${bidi(s.title)}</h2>` : ""}
      ${s.subtitle && s.type !== "cover" ? `<p ${R("sub")}>${bidi(s.subtitle)}</p>` : ""}
    </header>`;
  }

  function card(c, variant, step) {
    let numHTML = "", titleHTML = bidi(c.title || "");
    if (variant === "agenda") {
      const m = (c.title || "").match(/^(\d+)\.\s*(.*)$/);
      if (m) { numHTML = `<span class="num" aria-hidden="true">${m[1]}</span>`; titleHTML = `<span class="visually">${bidi(m[2])}</span>`; }
    } else if (variant === "stats" && c.n) {
      numHTML = `<div class="big">${bidi(c.n)}</div>`;
    } else if (c.n) {
      numHTML = `<span class="num">${esc(c.n)}</span>`;
    }
    const ic = c.icon && variant !== "stats" ? `<span class="ic">${icon(c.icon)}</span>` : (c.icon ? `<span class="ic">${icon(c.icon)}</span>` : "");
    const iconFirst = variant === "agenda" ? "" : (!numHTML ? ic : "");
    return `<article ${R("card" + (c.hot ? " hot" : ""))}${step ? " data-step" : ""}>
      ${iconFirst}${numHTML}
      ${variant === "agenda" ? ic : ""}
      ${c.tag ? `<div class="tag">${bidi(c.tag)}</div>` : ""}
      ${c.title ? `<h3>${titleHTML}</h3>` : ""}
      ${c.text ? `<p>${bidi(c.text)}</p>` : ""}
      ${c.bullets ? `<ul>${c.bullets.map((b) => `<li>${bidi(b)}</li>`).join("")}</ul>` : ""}
    </article>`;
  }

  function nabdBlock(s) {
    const url = cfg(s.nabd);
    if (!url) return "";
    return `<div class="nabd">
      <div class="qr">${qrSVG(url)}</div>
      <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${icon("external-link")}عرض النتائج</a>
    </div>`;
  }

  const sourceBlock = (s) => s.source ? `<footer class="source"><b>المصدر:</b> ${bidi(s.source)}</footer>` : "";
  const timerBtns = (s) => s.timers ? `<div ${R("actions")}>${s.timers.map((t) =>
    `<button class="btn hot" data-timer="${t.seconds}">${icon("timer")}${esc(t.label)}</button>`).join("")}</div>` : "";
  const quoteBlock = (s) => s.quote ? `<blockquote class="quote" data-step>${bidi(s.quote)}</blockquote>` : "";

  const renderers = {
    cover(s) {
      return `${scopeSVG("seek")}
      <div class="slide-inner">
        <div ${R("kicker")}>${bidi(s.kicker)}</div>
        <h1 ${R("title")}>${bidi(s.title)}</h1>
        <p ${R("subtitle")}>${bidi(s.subtitle)}</p>
        <div class="badges">${s.badges.map((b, i) => `<span ${R("badge")}><span class="ic">${icon(i ? "graduation-cap" : "users")}</span>${bidi(b)}</span>`).join("")}</div>
        <div ${R("foot")}>${bidi(s.footer)}</div>
      </div>`;
    },
    cards(s) {
      let extra = "";
      if (s.variant === "game") extra = gameBlock(s);
      return `<div class="slide-inner">${head(s)}
        <div class="body">
          ${s.intro ? `<div ${R("intro")}${s.reveal ? " data-step" : ""}>${bidi(s.intro)}</div>` : ""}
          <div class="grid cols-${s.cols || 3}">${s.cards.map((c) => card(c, s.variant, s.reveal)).join("")}</div>
          ${s.note ? `<div ${R("note")}${s.reveal ? " data-step" : ""}><span class="ic">${icon("triangle-alert")}</span><span>${bidi(s.note)}</span></div>` : ""}
          ${extra}
          ${timerBtns(s)}
          ${quoteBlock(s)}
        </div>
        ${sourceBlock(s)}
      </div>${nabdBlock(s)}`;
    },
    list(s) {
      return `<div class="slide-inner">${head(s)}
        <div class="body"><div class="list">${s.items.map((it) => `<div ${R("row")}${s.reveal ? " data-step" : ""}>
          <span class="ic">${icon(it.icon)}</span><span class="key">${bidi(it.key)}</span><span class="val">${bidi(it.text)}</span></div>`).join("")}
        </div></div>${sourceBlock(s)}</div>`;
    },
    video(s) {
      return `<div class="slide-inner">
        <div ${R("kicker")}>${bidi(s.kicker)}</div>
        <h2 ${R("title")}>${bidi(s.title)}</h2>
        <button ${R("playbtn")} data-video="${esc(s.url)}" aria-label="تشغيل المقطع: ${esc(s.title)}">${icon("play")}</button>
      </div>`;
    },
    statement(s) {
      return `<div class="slide-inner">
        <div ${R("kicker")}>${bidi(s.kicker)}</div>
        <p ${R("statement")}>${s.statement}</p>
        ${s.cards ? `<div class="grid cols-2">${s.cards.map((c) => card(c, null, s.reveal)).join("")}</div>` : ""}
        ${s.chips ? `<div class="chips">${s.chips.map((c) => `<span ${R("chip")}>${icon("check")}${bidi(c)}</span>`).join("")}</div>` : ""}
        ${s.last ? `<p ${R("last")}>${bidi(s.last)}</p>` : ""}
      </div>${nabdBlock(s)}`;
    },
    gift(s) {
      const url = cfg(s.url);
      return `<div class="slide-inner">
        <div class="copy">
          <div ${R("gift-ic")}>${icon("gift")}</div>
          <h2 ${R("title")}>${bidi(s.title)}</h2>
          <p ${R("lead")}>${bidi(s.text)}</p>
        </div>
        <div ${R("qrbox" + (url ? "" : " empty"))}>${url ? qrSVG(url) : icon("gift")}</div>
      </div>`;
    },
    activity(s) {
      // Nabd activity: QR for phones + the live activity embedded (loaded only when the slide is shown)
      const url = cfg(s.url);
      return `<div class="slide-inner">
        <div class="act-side">
          ${head(s)}
          ${s.text ? `<p ${R("lead")}>${bidi(s.text)}</p>` : ""}
          <div ${R("qrbox sm" + (url ? "" : " empty"))}>${url ? qrSVG(url) : icon("smartphone")}</div>
          <p ${R("scan")}>${icon("smartphone")}امسح الرمز وشارك من هاتفك</p>
          ${url ? `<a ${R("btn")} href="${esc(url)}" target="_blank" rel="noopener">${icon("external-link")}فتح في نافذة جديدة</a>` : ""}
        </div>
        <div ${R("embed")} data-embed="${esc(url)}">
          <div class="embed-ph">${icon(url ? "wifi" : "triangle-alert")}<span>${url ? "يُحمَّل النشاط عند الاتصال بالإنترنت" : `لم يُضبط رابط النشاط بعد (${esc(s.url)} في slides.json)`}</span></div>
        </div>
      </div>`;
    },
    contact(s) {
      const mails = (s.emails || []).map(cfg).filter(Boolean);
      return `${scopeSVG("lit")}
      <div class="slide-inner">
        <h2 ${R("title")}>${bidi(s.title)}</h2>
        <div class="names">${s.names.map((n) => `<div ${R("nm")}>${bidi(n)}</div>`).join("")}</div>
        ${mails.length ? `<div ${R("emails")}>${mails.map((m) => `<span><span class="ic">${icon("mail")}</span><a class="ltr" href="mailto:${esc(m)}">${esc(m)}</a></span>`).join("")}</div>` : ""}
      </div>`;
    },
    refs(s) {
      return `<div class="slide-inner">
        <header class="head"><h2 ${R("title")}>${bidi(s.title)}</h2><p ${R("sub")}>${bidi(s.subtitle)}</p></header>
        <div class="refs">
          <div ${R()}><ol class="ar">${s.ar.map((r) => `<li>${bidi(r)}</li>`).join("")}</ol>
            <p class="disclosure">${bidi(s.disclosure)}</p></div>
          <div ${R()}><ol class="en" lang="en">${s.en.map((r) => `<li>${r}</li>`).join("")}</ol></div>
        </div>
      </div>`;
    },
  };

  function gameBlock(s) {
    const rounds = [1, 2].map((r) => `<div class="round" data-round="${r}">
      <label for="score${r}">الجولة ${r}</label>
      <input id="score${r}" type="text" inputmode="numeric" maxlength="2" placeholder="—" autocomplete="off" aria-label="أفضل نتيجة في الجولة ${r}">
      <button class="btn ${r === 2 ? "hot" : ""}" data-timer="20">${icon("timer")}ابدأ 20 ثانية</button>
    </div>`).join("");
    return `<div ${R("score")}>${rounds}</div>`;
  }

  function renderSlide(s, i) {
    riseI = 0;
    const r = renderers[s.type] || renderers.cards;
    const roomy = s.cards && !s.compact && s.variant !== "agenda" && s.cards.length <= 4 && (s.cols === 2 || s.cards.length <= 3);
    const cls = ["slide", `bg-${s.bg}`, `t-${s.type}`, s.variant ? `v-${s.variant}` : "", roomy ? "roomy" : "", cfg(s.nabd) ? "has-nabd" : ""].join(" ");
    const motes = (s.bg === "dark" || s.bg === "hot") ? motesHTML(i) : "";
    return `<section class="${cls}" id="s-${s.id}" data-index="${i}" aria-roledescription="شريحة" aria-label="${i + 1} من ${SLIDES.length}">${motes}${r(s)}</section>`;
  }

  /* ---------------- cover graphic: «موهبة تحتاج من يراها» ---------------- */
  // A constellation figure (arms raised) hides in a field of identical dots. A lens sweeps the field;
  // every point it passes over lights up and stays lit. When the whole figure is seen, its lines draw.
  const FIG = [[50, 15], [50, 36], [26, 15], [74, 15], [50, 59], [35, 87], [65, 87]];
  const FIG_L = [[0, 1], [1, 2], [1, 3], [1, 4], [4, 5], [4, 6]];
  function scopeSVG(mode) {
    let g = "";
    for (let y = 6; y <= 94.1; y += 8.8) for (let x = 6; x <= 94.1; x += 8.8) {
      if (FIG.some(([a, b]) => Math.hypot(a - x, b - y) < 5.5)) continue;
      g += `<circle class="gd" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r=".85"/>`;
    }
    const lines = FIG_L.map(([p, q], k) => `<line class="fl" style="--k:${k}" pathLength="1" x1="${FIG[p][0]}" y1="${FIG[p][1]}" x2="${FIG[q][0]}" y2="${FIG[q][1]}"/>`).join("");
    const pts = FIG.map(([x, y], k) => `<circle class="fp on${k ? "" : " head"}" style="--k:${k}" cx="${x}" cy="${y}" r="${k ? 2.3 : 3.6}"/>`).join("");
    const lens = mode === "seek" ? `<g class="lens" transform="translate(50 50)"><circle r="13"/><line x1="9.4" y1="9.4" x2="19.5" y2="19.5"/></g>` : "";
    const orbit = mode === "lit" ? `<g class="orbit"><circle cx="50" cy="3" r="1.1"/><circle cx="97" cy="50" r=".8"/><circle cx="50" cy="97" r="1"/><circle cx="3" cy="50" r=".7"/></g>` : "";
    return `<div class="scope drawn" data-mode="${mode}" aria-hidden="true"><svg viewBox="-4 -4 108 108">${orbit}<g>${g}</g><g>${lines}</g><g>${pts}</g>${lens}</svg></div>`;
  }
  let scopeRun = null;
  function runScope(slide) {
    if (scopeRun) { scopeRun.stop(); scopeRun = null; }
    const sc = $(".scope", slide);
    if (!sc || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pts = $$(".fp", sc);
    if (sc.dataset.mode === "lit") {
      sc.classList.remove("drawn");
      pts.forEach((p) => p.classList.remove("on"));
      const t = setTimeout(() => { pts.forEach((p) => p.classList.add("on")); sc.classList.add("drawn"); }, 350);
      scopeRun = { stop() { clearTimeout(t); pts.forEach((p) => p.classList.add("on")); sc.classList.add("drawn"); } };
      return;
    }
    const lens = $(".lens", sc);
    const grid = $$(".gd", sc).map((c) => [c, +c.getAttribute("cx"), +c.getAttribute("cy")]);
    let t0, phase, doneAt = 0, raf = 0;
    const reset = () => { sc.classList.remove("drawn", "done"); pts.forEach((p) => p.classList.remove("on")); phase = "seek"; t0 = performance.now(); };
    reset(); sc.classList.add("run");
    const tick = (now) => {
      const t = (now - t0) / 1000;
      if (phase === "seek") {
        const x = 50 + 38 * Math.sin(t * 0.9 + 0.4), y = 50 + 37 * Math.sin(t * 1.31 + 1.1);
        lens.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
        grid.forEach(([c, cx, cy]) => c.classList.toggle("near", Math.hypot(cx - x, cy - y) < 12));
        pts.forEach((p, k) => { if (Math.hypot(FIG[k][0] - x, FIG[k][1] - y) < 12.5) p.classList.add("on"); });
        if (t > 13) pts.forEach((p) => p.classList.add("on"));
        if (pts.every((p) => p.classList.contains("on"))) {
          phase = "show"; doneAt = now;
          sc.classList.add("done", "drawn");
          grid.forEach(([c]) => c.classList.remove("near"));
        }
      } else if (now - doneAt > 7000) reset();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    scopeRun = { stop() { cancelAnimationFrame(raf); sc.classList.remove("run", "done"); grid.forEach(([c]) => c.classList.remove("near")); pts.forEach((p) => p.classList.add("on")); sc.classList.add("drawn"); } };
  }

  function motesHTML(seed) {
    let x = seed * 9301 + 49297, out = "";
    const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
    for (let n = 0; n < 16; n++) {
      out += `<i style="--x:${(rnd() * 100).toFixed(1)}%;--s:${(4 + rnd() * 8).toFixed(0)}px;--d:${(14 + rnd() * 16).toFixed(1)}s;--dl:${(-rnd() * 30).toFixed(1)}s"></i>`;
    }
    return `<div class="motes" aria-hidden="true">${out}</div>`;
  }

  /* ---------------- stage ---------------- */
  const stage = () => $("#stage");

  function fit() {
    const st = stage();
    const vp = $("#viewport").getBoundingClientRect();
    const k = Math.min(vp.width / W, vp.height / H);
    st.style.transform = `translate(${(vp.width - W * k) / 2}px, ${(vp.height - H * k) / 2}px) scale(${k})`;
  }

  function steps(el) { return $$("[data-step]", el); }

  function show(i, st = 0, opts = {}) {
    i = Math.max(0, Math.min(SLIDES.length - 1, i));
    const changed = i !== idx || opts.force;
    const els = $$("#stage > .slide");
    if (changed) {
      stage().classList.toggle("back", i < idx);
      els.forEach((el, k) => el.classList.toggle("active", k === i));
      closeVideo();
      narr.stop();
    }
    idx = i;
    const cur = els[i];
    const all = steps(cur);
    step = st === "all" ? all.length : Math.max(0, Math.min(all.length, st));
    all.forEach((el, k) => {
      const was = el.classList.contains("shown");
      el.classList.toggle("shown", k < step);
      if (!changed && !was && k < step && $(".big", el)) countUp(el);
    });
    stage().classList.toggle("has-more", step < all.length);
    const bg = SLIDES[i].bg;
    stage().classList.toggle("on-dark", bg === "dark");
    stage().classList.toggle("on-hot", bg === "hot");
    $("#counter").textContent = `${i + 1} / ${SLIDES.length}`;
    $("#progress i").style.width = `${((i + 1) / SLIDES.length) * 100}%`;
    syncMenu(i);
    loadEmbeds(cur);
    if (changed) { countUp(cur); narr.bind(SLIDES[i]); runScope(cur); }
    fitText(cur);
    if (!opts.noHash) history.replaceState(null, "", `#${i + 1}`);
    document.title = `${i + 1}/${SLIDES.length} · ${DECK.deck.short}`;
    syncOut();
  }

  // Embedded activities load on first view and stay loaded (answers and live results are kept).
  function loadEmbeds(slide) {
    $$(".embed[data-embed]", slide).forEach((box) => {
      const url = box.dataset.embed;
      if (!url || $("iframe", box)) return;
      const f = document.createElement("iframe");
      f.src = url; f.title = SLIDES[idx].title || "نشاط تفاعلي"; f.loading = "eager";
      f.allow = "clipboard-write"; f.referrerPolicy = "strict-origin-when-cross-origin";
      box.appendChild(f);
      // give the keyboard / clicker back to the deck once the pointer leaves the activity
      box.addEventListener("mouseleave", () => { if (document.activeElement === f) { f.blur(); window.focus(); } });
    });
  }

  function next() {
    const all = steps($$("#stage > .slide")[idx]);
    if (step < all.length) { show(idx, step + 1); return; }
    if (idx < SLIDES.length - 1) show(idx + 1, 0);
  }
  function prev() {
    if (step > 0) { show(idx, step - 1); return; }
    if (idx > 0) show(idx - 1, "all");
  }
  function go(i) { show(i, 0); }

  /* ---------------- presenter sync (postMessage works on file:// too) ---------------- */
  let presenterWin = null;
  function syncOut() {
    const msg = { ed640: "state", idx, step };
    if (presenterWin && !presenterWin.closed) presenterWin.postMessage(msg, "*");
  }
  function openPresenter() {
    const url = location.href.split("#")[0].replace(/\?.*$/, "") + "?presenter";
    presenterWin = window.open(url, "ed640-presenter", "width=1400,height=860");
    if (!presenterWin) toast("اسمح بالنوافذ المنبثقة لفتح وضع المقدّم");
    setTimeout(syncOut, 600);
  }
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (!d || !d.ed640) return;
    if (IS_PRESENTER) { if (d.ed640 === "state") presenterShow(d.idx, d.step); return; }
    if (d.ed640 === "hello") { presenterWin = e.source; syncOut(); }
    if (d.ed640 === "cmd") {
      if (d.cmd === "next") next();
      else if (d.cmd === "prev") prev();
      else if (d.cmd === "go") go(d.idx);
      else if (d.cmd === "timer") timer.open(d.seconds, true);
      else if (d.cmd === "blackout") stage().classList.toggle("blackout");
    }
  });

  /* ---------------- timer ---------------- */
  const timer = (() => {
    let total = 30, left = 30, running = false, t0 = 0, raf = 0, leftAtStart = 30;
    const el = () => $("#timer");
    function fmt(s) { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
    function paint() {
      const e = el();
      $(".digits", e).textContent = fmt(left);
      $(".bar i", e).style.transform = `scaleX(${Math.max(0, left / total)})`;
      $("[data-t=toggle]", e).innerHTML = (running ? icon("pause") + "إيقاف مؤقت" : icon("play") + "ابدأ");
      $$("[data-preset]", e).forEach((b) => b.classList.toggle("sel", +b.dataset.preset === total));
    }
    function tick() {
      left = leftAtStart - (performance.now() - t0) / 1000;
      if (left <= 0) { left = 0; running = false; el().classList.add("done"); chime(); paint(); return; }
      paint(); raf = requestAnimationFrame(tick);
    }
    function start() { if (left <= 0) reset(); running = true; t0 = performance.now(); leftAtStart = left; el().classList.remove("done"); cancelAnimationFrame(raf); tick(); }
    function pause() { running = false; cancelAnimationFrame(raf); paint(); }
    function reset() { pause(); left = total; el().classList.remove("done"); paint(); }
    function set(sec) { total = sec; reset(); }
    function open(sec, auto) { el().classList.add("open"); if (sec) set(sec); if (auto) start(); paint(); }
    function close() { pause(); el().classList.remove("open", "done"); }
    function toggleOpen() { el().classList.contains("open") ? close() : open(); }
    return { open, close, toggleOpen, start, pause, reset, set, get running() { return running; } };
  })();

  function chime() {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      [660, 880].forEach((f, k) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = f; o.type = "sine";
        g.gain.setValueAtTime(0.0001, ac.currentTime + k * 0.35);
        g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + k * 0.35 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + k * 0.35 + 0.9);
        o.connect(g).connect(ac.destination); o.start(ac.currentTime + k * 0.35); o.stop(ac.currentTime + k * 0.35 + 1);
      });
    } catch (e) { /* audio optional */ }
  }

  /* ---------------- video modal ---------------- */
  function openVideo(key) {
    const url = cfg(key);
    if (!url) { toast(`لم يُضبط رابط المقطع بعد (${key} في slides.json)`); return; }
    const m = $("#videoModal");
    // local / direct video files play in a native player (works offline too)
    $(".frame", m).innerHTML = /\.(mp4|webm|m4v)(\?|#|$)/i.test(url)
      ? `<video src="${esc(url)}" controls autoplay playsinline preload="auto"></video>`
      : `<iframe src="${esc(videoEmbed(url))}" title="مقطع فيديو" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    m.classList.add("open");
    $(".close", m).focus();
  }
  function closeVideo() {
    const m = $("#videoModal");
    if (!m || !m.classList.contains("open")) return false;
    m.classList.remove("open"); $(".frame", m).innerHTML = ""; return true;
  }

  /* ---------------- overview grid ---------------- */
  function buildOverview() {
    const wrap = $("#overview .thumbs");
    wrap.innerHTML = SLIDES.map((s, i) => `<div class="thumb" tabindex="0" data-go="${i}" role="button" aria-label="الانتقال إلى الشريحة ${i + 1}">
      <div class="mini static">${renderSlide(s, i)}</div>
      <div class="lbl"><b>${i + 1}</b><span>${esc(stripTags(s.title || s.kicker || ""))}</span></div></div>`).join("");
    $$("#overview .mini input, #overview .mini button, #overview .mini a").forEach((n) => { n.setAttribute("tabindex", "-1"); n.removeAttribute("id"); });
    $$("#overview .mini label").forEach((n) => n.removeAttribute("for"));
    $$("#overview .mini .slide").forEach((n) => n.setAttribute("aria-hidden", "true"));
  }
  function scaleMinis(root) {
    $$(".thumb, .pv-frame", root).forEach((t) => {
      const m = $(".mini", t); if (m) m.style.transform = `scale(${t.clientWidth / W})`;
    });
  }
  function toggleOverview(force) {
    const o = $("#overview");
    const open = force !== undefined ? force : !o.classList.contains("open");
    o.classList.toggle("open", open);
    if (open) {
      $$(".thumb", o).forEach((t, k) => t.classList.toggle("cur", k === idx));
      scaleMinis(o);
      const cur = $(".thumb.cur", o); cur && cur.focus();
    }
  }
  const stripTags = (s) => String(s).replace(/<[^>]+>/g, " ");

  /* ---------------- misc UI ---------------- */
  let toastT = 0;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2800);
  }
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
  }

  function isTyping(e) {
    const t = e.target;
    return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
  }

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTyping(e)) {
      if (e.key === "Escape" || e.key === "Enter") e.target.blur();
      return;
    }
    const code = e.code, key = e.key;
    const tg = e.target && e.target.closest && e.target.closest("button, a");
    if (tg && (key === "Enter" || key === " ")) return;   // let focused buttons/links act normally
    const send = (cmd) => IS_PRESENTER ? cmdOut(cmd) : null;

    if (key === "Escape") {
      if (closeVideo()) return;
      if ($("#overview").classList.contains("open")) return toggleOverview(false);
      if ($("#help").classList.contains("open")) return $("#help").classList.remove("open");
      if (narr.playing()) return narr.stop();
      if (document.body.classList.contains("toc-open")) return toggleMenu(false);
      if ($("#timer").classList.contains("open")) return timer.close();
      return;
    }
    if ($("#overview").classList.contains("open")) {
      if (key === "Enter" && document.activeElement && document.activeElement.dataset.go) {
        go(+document.activeElement.dataset.go); toggleOverview(false); e.preventDefault();
      } else if (code === "KeyG") toggleOverview(false);
      return;
    }
    const nextKeys = ["ArrowLeft", "ArrowDown", "PageDown", "Enter"];
    const prevKeys = ["ArrowRight", "ArrowUp", "PageUp", "Backspace"];
    if (code === "Space" || key === " ") { e.preventDefault(); return IS_PRESENTER ? send(e.shiftKey ? "prev" : "next") : (e.shiftKey ? prev() : next()); }
    if (nextKeys.includes(key) || code === "KeyN") { e.preventDefault(); return IS_PRESENTER ? send("next") : next(); }
    if (prevKeys.includes(key)) { e.preventDefault(); return IS_PRESENTER ? send("prev") : prev(); }
    if (key === "Home") return IS_PRESENTER ? cmdOut("go", { idx: 0 }) : go(0);
    if (key === "End") return IS_PRESENTER ? cmdOut("go", { idx: SLIDES.length - 1 }) : go(SLIDES.length - 1);
    if (IS_PRESENTER) {
      if (code === "KeyB" || key === ".") cmdOut("blackout");
      return;
    }
    if (code === "KeyP") return openPresenter();
    if (code === "KeyT") return timer.toggleOpen();
    if (code === "KeyG") return toggleOverview();
    if (code === "KeyD") return toggleTheme();
    if (code === "KeyM") return toggleMenu();
    if (code === "KeyL") return narr.toggle();
    if (key === "+" || key === "=" || code === "NumpadAdd") return setFz(fzLevel + 1);
    if (key === "-" || key === "_" || code === "NumpadSubtract") return setFz(fzLevel - 1);
    if (code === "KeyF") return fullscreen();
    if (code === "KeyB" || key === "." || code === "Period") return stage().classList.toggle("blackout");
    if (key === "?" || code === "KeyH") return $("#help").classList.toggle("open");
    if (/^Digit[1-9]$/.test(code) && $("#timer").classList.contains("open")) return;
  }

  function bindStage() {
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", () => { fit(); if ($("#overview").classList.contains("open")) scaleMinis($("#overview")); });

    // clicks inside slides
    stage().addEventListener("click", (e) => {
      const b = e.target.closest("[data-timer]");
      if (b) { b.blur(); timer.open(+b.dataset.timer, true); return; }
      const v = e.target.closest("[data-video]");
      if (v) { v.blur(); openVideo(v.dataset.video); return; }
    });

    // score inputs (game 5S)
    stage().addEventListener("input", (e) => {
      const inp = e.target.closest(".round input"); if (!inp) return;
      inp.value = inp.value.replace(/[^\d٠-٩]/g, "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
      inp.closest(".round").classList.toggle("filled", inp.value !== "");
      try { localStorage.setItem("ed640-" + inp.id, inp.value); } catch (er) { }
    });
    $$(".round input").forEach((inp) => {
      try { const v = localStorage.getItem("ed640-" + inp.id); if (v) { inp.value = v; inp.closest(".round").classList.add("filled"); } } catch (er) { }
    });

    // timer controls
    $("#timer").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.preset) timer.set(+b.dataset.preset);
      else if (b.dataset.t === "toggle") timer.running ? timer.pause() : timer.start();
      else if (b.dataset.t === "reset") timer.reset();
      else if (b.dataset.t === "close") timer.close();
    });

    // video modal
    $("#videoModal").addEventListener("click", (e) => { if (e.target.closest(".close") || e.target.id === "videoModal") closeVideo(); });

    // overview
    $("#overview").addEventListener("click", (e) => {
      const t = e.target.closest("[data-go]");
      if (t) { go(+t.dataset.go); toggleOverview(false); }
      else if (e.target.closest("[data-close]")) toggleOverview(false);
    });
    $("#help").addEventListener("click", () => $("#help").classList.remove("open"));
    $("#menu").addEventListener("click", (e) => {
      const a = e.target.closest("[data-go]");
      if (a) { e.preventDefault(); go(+a.dataset.go); if (innerWidth <= 900) toggleMenu(false); return; }
      const h = e.target.closest("section h3");
      if (h) { h.parentElement.classList.toggle("fold"); return; }
      if (e.target.closest("[data-close]")) toggleMenu(false);
    });

    // nav buttons
    $("#nav").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      ({ next, prev, grid: () => toggleOverview(), menu: () => toggleMenu(), theme: toggleTheme, fs: fullscreen, timer: () => timer.toggleOpen(), presenter: openPresenter, help: () => $("#help").classList.toggle("open") })[b.dataset.a]();
    });

    $("#tools").addEventListener("click", (e) => {
      const b = e.target.closest("[data-tool]"); if (!b) return;
      ({ theme: toggleTheme, "fz-": () => setFz(fzLevel - 1), "fz+": () => setFz(fzLevel + 1) })[b.dataset.tool]();
    });
    $("#tocBtn").addEventListener("click", () => toggleMenu());
    $("#narr").addEventListener("click", (e) => { e.currentTarget.blur(); narr.toggle(); });

    // swipe (RTL: swipe right = next)
    let sx = 0, sy = 0, st = 0;
    $("#viewport").addEventListener("touchstart", (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
    $("#viewport").addEventListener("touchend", (e) => {
      if (isTyping(e)) return;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Date.now() - st < 800 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) dx > 0 ? next() : prev();
    }, { passive: true });

    // hide cursor when idle
    let idleT = 0;
    const wake = () => { document.body.classList.remove("idle"); clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.add("idle"), 2500); };
    document.addEventListener("mousemove", wake); wake();

    window.addEventListener("hashchange", () => { const n = parseInt(location.hash.slice(1), 10); if (n && n - 1 !== idx) show(n - 1, 0, { noHash: true }); });
  }

  /* ---------------- theme (D) ---------------- */
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    const tb = $('#tools [data-tool="theme"]');
    if (tb) { tb.innerHTML = icon(t === "dark" ? "sun" : "moon"); tb.setAttribute("aria-label", t === "dark" ? "الوضع النهاري (D)" : "الوضع الليلي (D)"); }
    try { localStorage.setItem("ed640-theme", t); } catch (e) { }
  }
  function toggleTheme() {
    const t = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(t);
    toast(t === "dark" ? "الوضع الليلي" : "الوضع النهاري");
  }
  // print always uses the light theme
  let themeBeforePrint = null;
  window.addEventListener("beforeprint", () => { themeBeforePrint = document.documentElement.getAttribute("data-theme"); document.documentElement.setAttribute("data-theme", "light"); });
  window.addEventListener("afterprint", () => { if (themeBeforePrint) document.documentElement.setAttribute("data-theme", themeBeforePrint); });

  /* ---------------- side menu (M) ---------------- */
  function buildMenu() {
    const secs = (DECK.sections || []).map((sec) => ({ ...sec, start: SLIDES.findIndex((s) => s.id === sec.from) }))
      .filter((sec) => sec.start >= 0).sort((a, b) => a.start - b.start);
    const html = secs.map((sec, k) => {
      const end = k + 1 < secs.length ? secs[k + 1].start : SLIDES.length;
      const items = SLIDES.slice(sec.start, end).map((s, j) => {
        const i = sec.start + j;
        const label = stripTags(s.title || s.kicker || s.statement || "").trim();
        const au = s.audio ? `<span class="au" title="فيها شرح صوتي">${icon("volume-2")}</span>` : "";
        return `<a href="#${i + 1}" data-go="${i}"><b>${i + 1}</b><span>${bidi(esc(label))}</span>${au}</a>`;
      }).join("");
      return `<section data-from="${sec.start}" data-to="${end - 1}"><h3>${bidi(esc(sec.title))}</h3><div class="items"><div>${items}</div></div></section>`;
    }).join("");
    $("#menu .sections").innerHTML = html;
  }
  function toggleMenu(force) {
    const b = document.body;
    const open = force !== undefined ? force : !b.classList.contains("toc-open");
    b.classList.toggle("toc-open", open);
    $("#tocBtn").setAttribute("aria-expanded", String(open));
    try { localStorage.setItem("ed640-toc", open ? "1" : "0"); } catch (e) { }
    // re-fit the slide every frame while the panel slides
    const t0 = performance.now();
    (function loop(t) { fit(); if (t - t0 < 520) requestAnimationFrame(loop); })(t0);
    if (open) { const c = $("#menu a.cur"); c && c.scrollIntoView({ block: "center" }); }
  }
  function syncMenu(i) {
    $$("#menu [data-go]").forEach((a) => a.classList.toggle("cur", +a.dataset.go === i));
    $$("#menu section").forEach((sec) => {
      const here = i >= +sec.dataset.from && i <= +sec.dataset.to;
      sec.classList.toggle("here", here);
      if (here) { sec.classList.remove("fold"); $("#tocNow").textContent = stripTags($("h3", sec).textContent); }
    });
    $("#menu .meter i").style.width = `${((i + 1) / SLIDES.length) * 100}%`;
    const c = $("#menu a.cur");
    if (c && document.body.classList.contains("toc-open")) c.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  /* ---------------- reading size (A− / A+) ---------------- */
  const FZ = [0.9, 1, 1.1, 1.2, 1.3];
  let fzLevel = 1;
  function setFz(l, quiet) {
    fzLevel = Math.max(0, Math.min(FZ.length - 1, l));
    stage().style.setProperty("--fz", FZ[fzLevel]);
    $("#tools .fzv").textContent = `${Math.round(FZ[fzLevel] * 100)}%`;
    $('#tools [data-tool="fz-"]').disabled = fzLevel === 0;
    $('#tools [data-tool="fz+"]').disabled = fzLevel === FZ.length - 1;
    try { localStorage.setItem("ed640-fz", fzLevel); } catch (e) { }
    const cur = $$("#stage > .slide")[idx];
    if (cur) fitText(cur);
    if (!quiet) toast(`حجم الخط ${Math.round(FZ[fzLevel] * 100)}%`);
  }
  // Larger text must never push content off the 1920×1080 canvas: shrink the body block only as much as needed.
  function fitText(slide) {
    const inner = $(".slide-inner", slide), body = $(".body", slide);
    if (!inner || !body) return;
    body.style.zoom = "";
    for (let n = 0; n < 3; n++) {
      const over = inner.scrollHeight - inner.clientHeight;
      if (over <= 1) break;
      const z = (parseFloat(body.style.zoom) || 1) * Math.max(0.7, 1 - over / body.scrollHeight);
      body.style.zoom = z.toFixed(3);
    }
  }

  /* ---------------- count-up for statistics ---------------- */
  function countUp(slide) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    $$(".v-stats .big", slide).forEach((el, k) => {
      const hid = el.closest("[data-step]");
      if (hid && !hid.classList.contains("shown")) return;
      if (slide.matches && slide.matches("[data-step]")) k = 0;
      const final = el.dataset.final || (el.dataset.final = el.innerHTML);
      const nums = [];
      const tpl = final.replace(/\d+(?:[.,]\d+)?/g, (m) => {
        const v = parseFloat(m.replace(",", ""));
        if (/^(19|20)\d\d$/.test(m) || /s$/.test(final)) { nums.push(null); return m; }  // years stay put
        nums.push({ v, dec: (m.split(".")[1] || "").length, comma: m.includes(",") });
        return `\u0000${nums.length - 1}\u0000`;
      });
      if (!nums.some(Boolean)) return;
      const delay = 350 + k * 120, dur = 1300, t0 = performance.now() + delay;
      const ease = (t) => 1 - Math.pow(2, -10 * t);
      el.innerHTML = tpl.replace(/\u0000(\d+)\u0000/g, (m, j) => nums[j] ? "0" : m);
      (function frame(now) {
        if (!slide.classList.contains("active")) { el.innerHTML = final; return; }
        const t = Math.min(1, Math.max(0, (now - t0) / dur)), e = ease(t);
        el.innerHTML = tpl.replace(/\u0000(\d+)\u0000/g, (m, j) => {
          const n = nums[j]; const val = n.v * e;
          let s = n.dec ? val.toFixed(n.dec) : String(Math.round(val));
          if (n.comma) s = Number(s).toLocaleString("en-US");
          return s;
        });
        if (t < 1) requestAnimationFrame(frame); else el.innerHTML = final;
      })(performance.now());
    });
  }

  /* ---------------- narration (ElevenLabs audio per slide) ---------------- */
  const narr = (() => {
    const audio = new Audio();
    audio.preload = "none";
    let cur = null;
    const btn = () => $("#narr");
    const C = 2 * Math.PI * 20;
    function paint() {
      const b = btn(); if (!b) return;
      const playing = !audio.paused && !audio.ended;
      b.classList.toggle("playing", playing);
      $(".ico", b).innerHTML = icon(playing ? "pause" : "play");
      $(".lbl", b).textContent = playing ? "إيقاف" : (audio.currentTime > 0 && !audio.ended ? "متابعة" : "استمع");
      const p = audio.duration ? audio.currentTime / audio.duration : 0;
      $(".fg", b).style.strokeDashoffset = String(C * (1 - p));
    }
    ["play", "pause", "ended", "timeupdate", "loadedmetadata"].forEach((ev) => audio.addEventListener(ev, paint));
    audio.addEventListener("ended", () => { audio.currentTime = 0; paint(); });
    audio.addEventListener("error", () => { if (cur) toast("تعذّر تحميل الشرح الصوتي"); });
    return {
      bind(s) {
        cur = s.audio || null;
        btn().classList.toggle("has", !!cur);
        if (cur) { audio.src = cur; audio.load(); }
        else audio.removeAttribute("src");
        paint();
      },
      toggle() {
        if (!cur) { toast("لا يوجد شرح صوتي لهذه الشريحة"); return; }
        if (audio.paused) audio.play().catch(() => toast("اضغط مرة أخرى لتشغيل الصوت")); else audio.pause();
      },
      stop() { audio.pause(); if (audio.src) audio.currentTime = 0; paint(); },
      playing: () => !audio.paused,
    };
  })();

  /* ---------------- presenter window ---------------- */
  let pvStart = null, pvPaused = 0, pvPauseAt = null;
  function cmdOut(cmd, extra = {}) {
    if (window.opener && !window.opener.closed) window.opener.postMessage(Object.assign({ ed640: "cmd", cmd }, extra), "*");
    else {   // standalone presenter (no audience window): drive itself
      if (cmd === "next") presenterLocal(1); else if (cmd === "prev") presenterLocal(-1); else if (cmd === "go") presenterShow(extra.idx, 0);
    }
  }
  function presenterLocal(dir) {
    const cs = $("#pvCur .slide"), n = cs ? steps(cs).length : (SLIDES[idx].quote ? 1 : 0);
    if (dir > 0) { if (step < n) presenterShow(idx, step + 1); else presenterShow(Math.min(idx + 1, SLIDES.length - 1), 0); }
    else { if (step > 0) presenterShow(idx, step - 1); else presenterShow(Math.max(idx - 1, 0), 0); }
  }
  const mmss = (sec) => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const plannedUntil = (i) => SLIDES.slice(0, i + 1).reduce((a, s) => a + (s.minutes || 0), 0);

  function presenterShow(i, st) {
    idx = i; step = st;
    const s = SLIDES[i], n = SLIDES[i + 1];
    $("#pvCur").innerHTML = `<div class="mini">${renderSlide(s, i)}</div>`;
    $("#pvNext").innerHTML = n ? `<div class="mini static">${renderSlide(n, i + 1)}</div>` : "";
    const curSlide = $("#pvCur .slide"); curSlide.classList.add("active");
    steps(curSlide).forEach((el, k) => el.classList.toggle("shown", k < st));
    const total = steps(curSlide).length;
    $("#pvStepInfo").textContent = total ? `خطوات داخل الشريحة: ${st} / ${total}` : "";
    const warns = [];
    if (s.url && !cfg(s.url)) warns.push(s.url);
    (s.emails || []).forEach((k) => { if (!cfg(k)) warns.push(k); });
    $("#pvNotes").innerHTML = `${esc(s.notes || "")}${warns.length ? `<span class="warn">قيم غير مضبوطة في slides.json: ${warns.join("، ")}</span>` : ""}`;
    const c = s.cues;
    $("#pvCues").innerHTML = c ? `<div class="pv-stage">${esc(c.stage)}</div><ul>${c.items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "";
    $("#pvNum").textContent = `${i + 1} / ${SLIDES.length}`;
    $("#pvPlan").textContent = mmss((s.minutes || 0) * 60);
    $("#pvPlanCum").textContent = mmss(plannedUntil(i) * 60);
    if (pvStart === null && i > 0) pvStart = Date.now();
    $("#pvNextLbl").textContent = n ? `التالية: ${n.title ? stripTags(n.title) : n.kicker}` : "نهاية العرض";
    document.title = `المقدّم · ${i + 1}/${SLIDES.length}`;
    requestAnimationFrame(() => scaleMinis($("#presenter")));
  }

  function presenterTick() {
    const now = Date.now();
    const el = pvStart === null ? 0 : ((pvPauseAt || now) - pvStart - pvPaused) / 1000;
    $("#pvElapsed").textContent = mmss(el);
    $("#pvClock").textContent = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    const planned = plannedUntil(idx) * 60;
    const box = $("#pvElapsed").parentElement;
    box.classList.toggle("warn", el > planned + 15);
    box.classList.toggle("ok", el <= planned);
    const remain = DECK.deck.duration_minutes * 60 - el;
    $("#pvRemain").textContent = (remain < 0 ? "−" : "") + mmss(Math.abs(remain));
  }

  function initPresenter() {
    document.body.classList.add("presenter");
    $("#presenter").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const a = b.dataset.a;
      if (a === "next" || a === "prev") cmdOut(a);
      else if (a === "t20") cmdOut("timer", { seconds: 20 });
      else if (a === "t30") cmdOut("timer", { seconds: 30 });
      else if (a === "reset") { pvStart = Date.now(); pvPaused = 0; pvPauseAt = null; }
      else if (a === "pause") {
        if (pvStart === null) { pvStart = Date.now(); return; }
        if (pvPauseAt) { pvPaused += Date.now() - pvPauseAt; pvPauseAt = null; b.textContent = "إيقاف المؤقت"; }
        else { pvPauseAt = Date.now(); b.textContent = "استئناف المؤقت"; }
      }
    });
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", () => scaleMinis($("#presenter")));
    setInterval(presenterTick, 500);
    presenterShow(0, 0);
    if (window.opener) window.opener.postMessage({ ed640: "hello" }, "*");
  }

  /* ---------------- boot ---------------- */
  async function load() {
    if (window.DECK_DATA) return window.DECK_DATA;
    const r = await fetch("slides.json", { cache: "no-store" });
    return r.json();
  }

  load().then((data) => {
    DECK = data; SLIDES = data.slides; CFG = data.config || {};
    // URL overrides: ?VIDEO_URL_1=... (handy for testing without editing the file)
    new URLSearchParams(location.search).forEach((v, k) => { if (k in CFG) CFG[k] = v; });

    $$("[data-icon]").forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
    if (IS_PRESENTER) { initPresenter(); return; }

    applyTheme(localStorage.getItem("ed640-theme") || "light");
    stage().insertAdjacentHTML("afterbegin", SLIDES.map(renderSlide).join(""));
    buildMenu();
    buildOverview();
    setFz(+(localStorage.getItem("ed640-fz") ?? 1), true);
    if (localStorage.getItem("ed640-toc") === "1" && innerWidth > 900) document.body.classList.add("toc-open"), $("#tocBtn").setAttribute("aria-expanded", "true");
    // keep the slide sized to the visible area whatever changes it (docked TOC, restore, window)
    if (window.ResizeObserver) new ResizeObserver(() => fit()).observe($("#viewport"));
    fit();
    bindStage();
    const n = parseInt(location.hash.slice(1), 10);
    show(n ? n - 1 : 0, 0, { force: true });
    document.fonts && document.fonts.ready.then(() => { fit(); const c = $$("#stage > .slide")[idx]; if (c) fitText(c); });
  }).catch((err) => {
    document.body.innerHTML = `<pre style="color:#fff;padding:40px;font-size:20px;direction:ltr">Failed to load slides: ${esc(err)}\nRun: python build.py (creates slides.js) or serve the folder over http.</pre>`;
  });

  // expose for debugging/tests
  window.ED640 = { next, prev, go, get idx() { return idx; }, get step() { return step; }, timer };
})();
