/* ED640 – trainee handout (ملف المتدرّب). Renders from window.DECK_DATA (slides.js),
   so the handout always matches the deck. Text here is only reading glue:
   reflection questions, trimmed explanations (presenter directions removed), tool links. */
(() => {
  "use strict";
  const DECK = window.DECK_DATA;
  const S = Object.fromEntries(DECK.slides.map((s) => [s.id, s]));
  const CFG = (() => {
    const c = { ...(DECK.config || {}) };
    const q = new URLSearchParams(location.search);
    Object.keys(c).forEach((k) => { if (q.get(k)) c[k] = q.get(k); });
    return c;
  })();
  const cfg = (k) => (k && CFG[k] ? String(CFG[k]).trim() : "");
  const $ = (s, r = document) => r.querySelector(s);
  const icon = (n) => window.ICONS && ICONS[n]
    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>` : "";
  function bidiText(s) {
    return s
      .replace(/(^|[^A-Za-z0-9À-ɏ])([A-Za-zÀ-ɏ][A-Za-z0-9À-ɏ .,&\-'’]*(?:\([^)؀-ۿ]*\))?)/g,
        (m, pre, run) => { const t = run.replace(/[\s.,]+$/, ""); if (!t) return m; return `${pre}<bdi dir="ltr">${t}</bdi>${run.slice(t.length)}`; })
      .replace(/\d+–\d+|\d+\(\d+\)/g, (m) => `<bdi dir="ltr">${m}</bdi>`);
  }
  const bidi = (s) => (s ? String(s).split(/(<[^>]+>)/).map((p) => (p.startsWith("<") ? p : bidiText(p))).join("") : "");
  const strip = (s) => String(s || "").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "");

  /* ---------- reading glue ---------- */
  // Explanations: the presenter notes with stage directions removed (wording otherwise unchanged).
  const MORE = {
    hook: "المشكلة أننا نبحث عن الموهبة في الدرجات والاختبارات التحريرية، فنرى الإعاقة أولاً ونتوقف عندها.",
    masking: "هذه أهم فكرة في المحاضرة: ظاهرة الحجب. في الحالة الأولى يعوّض الطالب إعاقته بذكائه فيبدو عادياً. في الثانية نرى الإعاقة فقط. وفي الثالثة تتعادل الموهبة والإعاقة فيبدو الطالب متوسطاً، وهذه أخطر حالة لأنه لا يحال لأي خدمة.",
    atools: "المبدأ: نختار الأداة حسب العائق لا حسب التشخيص. معظم هذه الأدوات مجانية ومدمجة في الأجهزة، مثل الإملاء الصوتي وقارئ الشاشة في الآيباد والويندوز. فالمعلم لا يحتاج ميزانية كبيرة ليبدأ.",
    closing: "الموهبة موجودة، ودورنا أن نراها ونزيل ما يحجبها. نكشف بأدلة متعددة، ونزيل العائق بالتقنية، وننمي الموهبة، ونوثق رقمياً.",
  };
  const EXERCISES = [
    { id: "paper", title: "العبور عبر ورقة A4", use: "لافتتاح حصة أو اجتماع عن تغيير طريقة النظر إلى الطالب.",
      steps: [
        "ارفع ورقة A4 واسأل: من يستطيع أن يعبر بجسمه كاملاً من خلال هذه الورقة؟ واترك 30 ثانية للتفكير.",
        "اطوِ الورقة طولياً، وقصّ شقوقاً متناوبة من جهة الطيّ ومن الجهة المقابلة دون الوصول إلى الحافة.",
        "افتح الحلقة واعبر منها.",
        "الخلاصة: الورقة لم تتغير، الذي تغيّر هو طريقة التعامل معها. وكذلك الطالب: ما بدا مستحيلاً كان بسبب الأداة التي نراه بها، وهي الدرجات.",
      ] },
    { id: "game5s", title: "لعبة الأرقام 5S", use: "لتجربة أثر البيئة المنظمة على الأداء بأنفسنا.",
      steps: [
        "الجولة 1: عشرون ثانية لشطب الأرقام من 1 إلى 49 بالترتيب في ورقة أرقامها مبعثرة ومعها مشتتات.",
        "الجولة 2: المهمة نفسها في جدول مرتب بلا مشتتات، ثم قارن النتيجتين.",
        "الجولة 3: من يجد الرقمين المفقودين في الجدول يرفع يده (وهما 9 و33).",
        "الخلاصة: لم يصبح أحد أذكى بين الجولتين، البيئة هي التي تغيّرت. حذف المشتتات يشبه إزالة العائق بالتكنولوجيا المساعدة، والجدول المنظم يشبه التصميم الشامل للتعلم.",
      ] },
  ];
  // Reading sections (follow the lecture's six themes) + one reflection question each.
  const PARTS = [
    { title: "المفهوم والمصطلحات", icon: "book-open", ids: ["hook", "concept", "terms"],
      q: "فكّر في طالب درّسته: هل كان يتحدث بذكاء ويكتب بصعوبة، أو يتألق في مجال ويتعثّر في آخر؟ ماذا لاحظت فيه؟" },
    { title: "ظاهرة الحجب والخصائص", icon: "eye-off", ids: ["masking", "types", "traits"],
      q: "أيّ حالات الحجب الثلاث تظن أنها الأكثر حضوراً في مدرستك؟ ولماذا؟" },
    { title: "الانتشار والواقع العُماني", icon: "chart-column", ids: ["prevalence", "oman"],
      q: "ما البيانات التي تسجّلها مدرستك عن الطالب اليوم؟ وما الذي ينقصها حتى نرى هذه الفئة؟" },
    { title: "التكنولوجيا المساعدة وتنمية الموهبة", icon: "accessibility", ids: ["whytech", "atools", "talenttools", "sporttech", "ai"],
      q: "اختر طالباً وعائقاً واحداً لديه، واكتب أداة واحدة من الدليل ستجرّبها معه هذا الأسبوع." },
    { title: "التحديات والنماذج الملهمة", icon: "medal", ids: ["challenges", "models"],
      q: "أيّ تحدٍّ من التحديات الستة تستطيع أنت، لا المنظومة، أن تخفّفه في صفك؟ وكيف؟" },
    { title: "دور المعلم ونموذج تطبيقي", icon: "graduation-cap", ids: ["teacher", "school", "ahmed"],
      q: "ما الخطوة الأولى التي ستنفذها هذا الأسبوع لترى موهبة طالب لم يرها أحد؟" },
  ];
  // Official pages of tools named in the lecture.
  const LINKS = {
    "NVDA": "https://www.nvaccess.org",
    "VoiceOver": "https://www.apple.com/accessibility/vision/",
    "GeoGebra": "https://www.geogebra.org",
    "Scratch": "https://scratch.mit.edu",
    "Tinkercad": "https://www.tinkercad.com",
    "OpenCap": "https://www.opencap.ai",
  };
  const linkify = (html) => html.replace(/<bdi dir="ltr">(NVDA|VoiceOver|GeoGebra|Scratch|Tinkercad|OpenCap)<\/bdi>/g,
    (m, k) => `<a href="${LINKS[k]}" target="_blank" rel="noopener"><bdi dir="ltr">${k}</bdi></a>`);

  /* ---------- renderers ---------- */
  const src = (s) => (s.source ? `<p class="src">${icon("book-marked")}<span><b>المصدر:</b> ${bidi(s.source)}</span></p>` : "");
  function cardsHTML(s) {
    if (s.items) return `<ul class="rows">${s.items.map((it) => `<li>${icon(it.icon)}<div><b>${bidi(it.key)}</b><span>${bidi(it.text)}</span></div></li>`).join("")}</ul>`;
    if (!s.cards) return "";
    const stats = s.variant === "stats";
    return `<div class="grid ${stats ? "stats" : ""}">${s.cards.map((c) => `
      <div class="c${c.hot ? " hot" : ""}">
        ${stats && c.n ? `<div class="big">${bidi(c.n)}</div>` : c.icon ? `<div class="ic">${icon(c.icon)}</div>` : ""}
        ${c.tag ? `<div class="tag">${bidi(c.tag)}</div>` : ""}
        <h4>${bidi(c.title)}</h4>
        ${c.text ? `<p>${bidi(c.text)}</p>` : ""}
        ${c.bullets ? `<ul>${c.bullets.map((b) => `<li>${bidi(b)}</li>`).join("")}</ul>` : ""}
      </div>`).join("")}</div>`;
  }
  function topic(id) {
    const s = S[id];
    if (!s) return "";
    const title = s.title || strip(s.statement);
    const more = MORE[id] || s.notes;
    return `<article class="topic" id="t-${id}">
      <div class="kick">${bidi(s.kicker || "")}</div>
      <h3>${bidi(title)}</h3>
      ${s.intro ? `<p class="intro">${bidi(s.intro)}</p>` : ""}
      ${cardsHTML(s)}
      ${s.note ? `<p class="note">${icon("triangle-alert")}<span>${bidi(s.note)}</span></p>` : ""}
      ${src(s)}
      ${more ? `<details><summary>اقرأ المزيد</summary><p>${bidi(more)}</p></details>` : ""}
    </article>`;
  }
  const reflect = (key, q) => `<div class="reflect">
      <div class="rh">${icon("pencil-line")}<b>سؤال للتأمّل</b></div>
      <p>${bidi(q)}</p>
      <textarea data-k="${key}" rows="3" placeholder="اكتب إجابتك هنا… (تُحفظ على جهازك فقط)"></textarea>
    </div>`;

  function toolGuide() {
    const a = S.atools, t = S.talenttools, sp = S.sporttech, ai = S.ai;
    const card = (c) => `<div class="c${c.hot ? " hot" : ""}"><div class="ic">${icon(c.icon)}</div><h4>${linkify(bidi(c.title))}</h4><p>${linkify(bidi(c.text))}</p></div>`;
    return `<section class="part" id="tools">
      <div class="ph"><span class="pn">${icon("gift")}</span><div><div class="kick">الهدية</div><h2>دليل الأدوات: أداة لكل عائق</h2></div></div>
      <p class="principle">${icon("lightbulb")}<span>${bidi(MORE.atools)}</span></p>
      <h3 class="sub">التكنولوجيا المساعدة: تزيل العائق</h3>
      <div class="grid">${a.cards.map(card).join("")}</div>${src(a)}
      <h3 class="sub">${bidi(t.title)}</h3>
      <div class="grid">${t.cards.map(card).join("")}</div>${src(t)}
      <h3 class="sub">في الرياضة: ${bidi(sp.title)}</h3>
      <div class="grid">${sp.cards.map(card).join("")}</div>${src(sp)}
      <h3 class="sub">الذكاء الاصطناعي: ${bidi(ai.title)}</h3>
      ${cardsHTML(ai)}${src(ai)}
    </section>`;
  }

  function render() {
    const c = S.cover, cl = S.closing, r = S.refs, ct = S.contact;
    document.title = `ملف المتدرّب · ${strip(c.title)}`;
    const mails = (ct.emails || []).map(cfg);
    const toc = [
      ["tools", "دليل الأدوات حسب العائق"],
      ...PARTS.map((p, i) => [`p${i + 1}`, `${i + 1}. ${p.title}`]),
      ["ex", "تمارين تكرّرها مع طلابك أو زملائك"],
      ["end", "الخلاصة"],
      ["refs", "المراجع"],
    ];
    $("#app").innerHTML = `
    <header class="hero">
      <div class="venn" aria-hidden="true"><i></i><i></i></div>
      <div class="kick lite">ملف المتدرّب · هدية ختامية</div>
      <h1>${bidi(c.title)}</h1>
      <p class="subt">${bidi(c.subtitle)}</p>
      <div class="badges">${c.badges.map((b) => `<span>${bidi(b)}</span>`).join("")}</div>
      <p class="foot">${bidi(c.kicker)} · ${bidi(c.footer)}</p>
    </header>

    <main>
      <section class="howto">
        <p>${icon("book-open-text")}<span>هذا الملف نسخة القراءة من المحاضرة: يبدأ بالهدية (دليل الأدوات حسب العائق)، ثم ملخص المحاور الستة، وفي كل محور زر «اقرأ المزيد» وسؤال للتأمّل تُحفظ إجابتك عنه على جهازك. ويمكنك حفظه PDF من زر الطباعة.</span></p>
      </section>
      <nav class="toc" aria-label="المحتويات"><b>المحتويات</b><ol>${toc.map(([id, t]) => `<li><a href="#${id}">${bidi(t)}</a></li>`).join("")}</ol></nav>

      ${toolGuide()}

      ${PARTS.map((p, i) => `<section class="part" id="p${i + 1}">
        <div class="ph"><span class="pn">${i + 1}</span><div><div class="kick">المحور ${i + 1}</div><h2>${bidi(p.title)}</h2></div></div>
        ${p.ids.map(topic).join("")}
        ${reflect("q" + (i + 1), p.q)}
      </section>`).join("")}

      <section class="part" id="ex">
        <div class="ph"><span class="pn">${icon("sparkles")}</span><div><div class="kick">جرّبها بنفسك</div><h2>تمارين تكرّرها مع طلابك أو زملائك</h2></div></div>
        ${EXERCISES.map((e) => {
          const s = S[e.id];
          return `<article class="topic ex">
          <h3>${bidi(e.title)}</h3>
          <p class="use">${bidi(e.use)}</p>
          <ol class="steps">${e.steps.map((st) => `<li>${bidi(st)}</li>`).join("")}</ol>
          ${s.quote ? `<blockquote>${bidi(s.quote)}</blockquote>` : ""}
          ${src(s)}
        </article>`;
        }).join("")}
      </section>

      <section class="part end" id="end">
        <div class="kick lite">${bidi(cl.kicker)}</div>
        <p class="statement">${bidi(cl.statement)}</p>
        <div class="chips">${cl.chips.map((x) => `<span>${icon("check")}${bidi(x)}</span>`).join("")}</div>
      </section>

      <section class="part" id="refs">
        <div class="ph"><span class="pn">${icon("library")}</span><div><div class="kick">${bidi(r.subtitle)}</div><h2>${bidi(r.title)}</h2></div></div>
        <ol class="refs">${[...r.ar, ...r.en].map((x) => `<li${/[؀-ۿ]/.test(strip(x).slice(0, 8)) ? "" : ' dir="ltr"'}>${/[؀-ۿ]/.test(strip(x).slice(0, 8)) ? bidi(x) : x}</li>`).join("")}</ol>
      </section>
    </main>

    <footer class="ft">
      <div class="names">${ct.names.map((n, i) => `<div><b>${bidi(n)}</b>${mails[i] ? `<a href="mailto:${mails[i]}" dir="ltr">${mails[i]}</a>` : ""}</div>`).join("")}</div>
      <p>${bidi(c.footer)} · <a href="./">العودة إلى العرض</a></p>
    </footer>`;

    // reflection answers: kept in this browser only
    document.querySelectorAll("textarea[data-k]").forEach((t) => {
      const k = "ed640-handout-" + t.dataset.k;
      try { t.value = localStorage.getItem(k) || ""; } catch (e) { }
      t.addEventListener("input", () => { try { localStorage.setItem(k, t.value); } catch (e) { } });
    });
  }

  /* ---------- toolbar ---------- */
  function setTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("ed640-theme", t); } catch (e) { }
  }
  let openBefore = [];
  window.addEventListener("beforeprint", () => {
    openBefore = [...document.querySelectorAll("details")].map((d) => d.open);
    document.querySelectorAll("details").forEach((d) => (d.open = true));
  });
  window.addEventListener("afterprint", () => document.querySelectorAll("details").forEach((d, i) => (d.open = !!openBefore[i])));

  document.addEventListener("DOMContentLoaded", () => {
    let t = "light";
    try { t = localStorage.getItem("ed640-theme") || "light"; } catch (e) { }
    setTheme(t);
    render();
    document.querySelectorAll("[data-icon]").forEach((b) => (b.innerHTML = icon(b.dataset.icon) + b.innerHTML));
    $("#bTheme").addEventListener("click", () => setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark"));
    $("#bPrint").addEventListener("click", () => window.print());
    $("#bOpen").addEventListener("click", () => {
      const all = [...document.querySelectorAll("details")];
      const open = !all.every((d) => d.open);
      all.forEach((d) => (d.open = open));
    });
    if (location.hash) { const el = document.getElementById(location.hash.slice(1)); el && el.scrollIntoView(); }
  });
})();
