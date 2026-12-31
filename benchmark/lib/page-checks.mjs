// Measurements taken in the rendered page by the benchmark itself. None of this calls the plugin's own check code
// (window.poster.check): it reads the DOM geometry directly, so it can disagree with the plugin.
//
// measurePage runs inside the browser (page.evaluate); it must be self-contained.
export function measurePage() {
  const poster = document.querySelector(".poster");
  if (!poster) return { error: "no .poster element" };
  const R = (r) => ({ x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom });
  const PR = poster.getBoundingClientRect();
  const pageW = PR.width, pageH = PR.height, pageArea = pageW * pageH;
  const TOL = 2.5;
  const snippet = (s) => String(s).replace(/\s+/g, " ").trim().slice(0, 60);

  /* ---- panels and reading order ---- */
  const panelEls = [...poster.querySelectorAll("main.grid > .band > .panel")];
  const titleOf = (p) => (p.querySelector(":scope > h2")?.textContent || "").replace(/^\s*\d+\s*/, "").trim();
  const panels = panelEls.map((p, i) => {
    const r = p.getBoundingClientRect(), body = p.querySelector(":scope > .panel-body") || p, br = body.getBoundingClientRect(), cs = getComputedStyle(body);
    return { index: i, title: titleOf(p), num: (p.querySelector(":scope > h2 .num")?.textContent || "").trim(), rect: R(r),
      inner: { x: br.left + parseFloat(cs.paddingLeft), y: br.top + parseFloat(cs.paddingTop), w: br.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h: br.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) },
      scroll: { overH: Math.max(0, body.scrollHeight - body.clientHeight, p.scrollHeight - p.clientHeight), overW: Math.max(0, body.scrollWidth - body.clientWidth) },
      background: getComputedStyle(p).backgroundColor };
  });
  // Visual order: rows by top edge then left to right, or columns left to right then top to bottom under data-flow="cols".
  const grid = poster.querySelector("main.grid");
  const colFlow = grid?.dataset.flow === "cols";
  const visual = [...panels].sort((a, b) => colFlow
    ? (Math.abs(a.rect.x - b.rect.x) > 8 ? a.rect.x - b.rect.x : a.rect.y - b.rect.y)
    : (Math.abs(a.rect.y - b.rect.y) > 8 ? a.rect.y - b.rect.y : a.rect.x - b.rect.x)).map((p) => p.index);
  const order = { dom: panels.map((p) => p.title), visualMatchesDom: visual.every((v, i) => v === i), numbers: panels.map((p) => p.num), numbersSequential: panels.every((p, i) => parseInt(p.num, 10) === i + 1) };
  const bands = [...poster.querySelectorAll("main.grid > .band")].map((b) => b.querySelectorAll(":scope > .panel").length);
  const tracks = { flow: colFlow ? "cols" : "rows", rows: grid ? grid.style.getPropertyValue("--rows").trim() : "", cols: [...poster.querySelectorAll("main.grid > .band")].map((b) => b.style.getPropertyValue("--cols").trim()), scale: document.body.style.getPropertyValue("--scale").trim() };

  /* ---- every line of text: where it is, what clips it ---- */
  const BLOCK = "p, li, td, th, h1, h2, h3, figcaption, caption, .stat-value, .stat-label, .node, .callout, math, pre, dt, dd, .bars > span";
  const clipBoxes = new Map(); // element -> its padding box, if it clips
  const clipsOf = (el) => {
    const out = [];
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      if (!clipBoxes.has(a)) {
        const cs = getComputedStyle(a), clips = cs.overflowX !== "visible" || cs.overflowY !== "visible";
        if (clips) { const r = a.getBoundingClientRect(); clipBoxes.set(a, { x: r.left + a.clientLeft, y: r.top + a.clientTop, r: r.left + a.clientLeft + a.clientWidth, b: r.top + a.clientTop + a.clientHeight }); }
        else clipBoxes.set(a, null);
      }
      const box = clipBoxes.get(a); if (box) out.push(box);
      if (a === poster) break;
    }
    return out;
  };
  const lines = []; // { block, panel, rect (as drawn), vis (after clipping) }
  const blockIds = new Map(); const blocks = [];
  const walker = document.createTreeWalker(poster, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let clipped = [], offPage = [], outOfPanel = [];
  const fontSizes = []; // { px, words, where, kind }
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement; if (!el || el.closest(".ap-tools, .ap-grip, .ap-report, script, style")) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none") continue;
    const block = el.closest(BLOCK) || el;
    if (!blockIds.has(block)) { blockIds.set(block, blocks.length); blocks.push({ el: block, text: snippet(block.textContent), panel: panelEls.indexOf(block.closest(".panel")) }); }
    const bi = blockIds.get(block), pIndex = blocks[bi].panel;
    const px = parseFloat(cs.fontSize);
    const words = (n.textContent.match(/[A-Za-z0-9\u00C0-\u024F]+/g) || []).length + (n.textContent.match(/[\u3400-\u9FFF]/g) || []).length / 2;
    fontSizes.push({ px, words, where: `${block.tagName.toLowerCase()}${block.className && typeof block.className === "string" ? "." + block.className.trim().split(/\s+/).join(".") : ""}: ${snippet(n.textContent).slice(0, 30)}`,
      small: !!el.closest("math, sub, sup, .node .k"), body: !!el.closest(".panel-body") && !el.closest(".note, .stat, figcaption, table, .lede, .flow, .chain, .bars, math, sub, sup, .callout"), inPanel: pIndex >= 0 });
    range.selectNodeContents(n);
    const clips = clipsOf(el);
    for (const r0 of range.getClientRects()) {
      if (r0.width < 1 || r0.height < 1) continue;
      let rect = { x: r0.left, y: r0.top, r: r0.right, b: r0.bottom };
      // Inside a formula the rectangle of a piece of text is its font's full ascent and descent, and a maths font
      // (STIX Math: 1.6 em) reserves far more than any glyph fills, so that rectangle reaches over the line above
      // while nothing is drawn there. What is drawn is the box of the token element itself (<mi>, <mo>, <mn>),
      // which the browser sizes to the glyph: that box is used. (Found on the hosted runner: 14 scenarios reported a
      // paragraph and the formula under it as drawn over each other; the pictures show clear space between them.
      // First corrected by cutting to the whole formula's box; the second review showed that misses ink a formula
      // draws outside its own box, as a fraction in <mpadded height="0">. See docs/audit/cross-environment.md.)
      const token = el.closest("mi, mo, mn, mtext, ms") || el.closest("math");
      if (token) { const q = token.getBoundingClientRect(); rect = { x: q.left, y: q.top, r: q.right, b: q.bottom }; if (rect.r - rect.x < 1 || rect.b - rect.y < 1) continue; }
      // Clipped: part of the line lies outside an ancestor that hides its overflow.
      let vis = { ...rect }, cut = 0;
      for (const c of clips) {
        cut = Math.max(cut, c.x - rect.x, rect.r - c.r, c.y - rect.y, rect.b - c.b);
        vis = { x: Math.max(vis.x, c.x), y: Math.max(vis.y, c.y), r: Math.min(vis.r, c.r), b: Math.min(vis.b, c.b) };
      }
      const inMath = !!el.closest("math");
      if (cut > TOL + (inMath ? 3 : 0)) clipped.push({ text: snippet(n.textContent), px: +cut.toFixed(1), panel: pIndex >= 0 ? panels[pIndex].title : "(outside panels)", where: block.tagName.toLowerCase() });
      const off = Math.max(PR.left - rect.x, rect.r - PR.right, PR.top - rect.y, rect.b - PR.bottom);
      if (off > TOL) offPage.push({ text: snippet(n.textContent), px: +off.toFixed(1) });
      if (pIndex >= 0) { const q = panels[pIndex].rect; const out = Math.max(q.x - rect.x, rect.r - q.r, q.y - rect.y, rect.b - q.b); if (out > TOL) outOfPanel.push({ text: snippet(n.textContent), px: +out.toFixed(1), panel: panels[pIndex].title }); }
      if (vis.r - vis.x > 1 && vis.b - vis.y > 1) lines.push({ block: bi, panel: pIndex, rect, vis, math: inMath });
    }
  }
  // Horizontal spill inside a block that does not clip: a cell or split half whose content is wider than it.
  const spills = [];
  for (const el of poster.querySelectorAll(".split > *, td, th, .flow > .node, .stats > .stat, .panel-body > p, .panel-body > ul, .panel-body > ol, .panel-body > table, .callout")) {
    const dw = el.scrollWidth - el.clientWidth, dh = el.scrollHeight - el.clientHeight;
    if (dw > 3 || dh > 8) spills.push({ el: `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/)[0] : ""}`, dw, dh, panel: titleOf(el.closest(".panel") || poster), text: snippet(el.textContent) });
  }

  /* ---- text set too narrow to read: several lines of two or three words each ---- */
  const cramped = [];
  blocks.forEach((b, bi) => {
    if (!b.el.matches("p, li, td, th, figcaption") || b.panel < 0) return;
    const text = b.el.textContent.replace(/\s+/g, " ").trim(); if (text.length < 40) return;
    const tops = new Set(lines.filter((l) => l.block === bi).map((l) => Math.round(l.rect.y / 4)));
    const units = [...text].reduce((t, ch) => t + (/[\u3400-\u9FFF\uFF00-\uFFEF]/.test(ch) ? 2 : 1), 0);
    if (tops.size >= 4 && units / tops.size < 16) cramped.push({ panel: panels[b.panel].title, where: b.el.tagName.toLowerCase(), lines: tops.size, charsPerLine: +(units / tops.size).toFixed(1), text: snippet(text) });
  });

  /* ---- overlap: lines of different blocks drawn on top of each other ---- */
  const overlaps = [];
  const contains = (a, b) => a.el.contains(b.el) || b.el.contains(a.el);
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const a = lines[i], b = lines[j];
    if (a.block === b.block) continue;
    const w = Math.min(a.vis.r, b.vis.r) - Math.max(a.vis.x, b.vis.x), h = Math.min(a.vis.b, b.vis.b) - Math.max(a.vis.y, b.vis.y);
    if (w <= 3 || h <= 3) continue;
    // A line box is taller than its glyphs: require the overlap to be a real share of the smaller line.
    const minH = Math.min(a.vis.b - a.vis.y, b.vis.b - b.vis.y);
    if (h < 0.35 * minH) continue;
    if (contains(blocks[a.block], blocks[b.block])) continue;
    if (a.math && b.math) continue;
    overlaps.push({ a: blocks[a.block].text, b: blocks[b.block].text, w: +w.toFixed(1), h: +h.toFixed(1), panel: a.panel >= 0 ? panels[a.panel].title : "(outside panels)" });
    if (overlaps.length >= 60) break;
  }
  // Panels over each other, and panels outside the page.
  const panelOverlaps = [];
  for (let i = 0; i < panels.length; i++) for (let j = i + 1; j < panels.length; j++) {
    const a = panels[i].rect, b = panels[j].rect, w = Math.min(a.r, b.r) - Math.max(a.x, b.x), h = Math.min(a.b, b.b) - Math.max(a.y, b.y);
    if (w > 2 && h > 2) panelOverlaps.push({ a: panels[i].title, b: panels[j].title, w: +w.toFixed(1), h: +h.toFixed(1) });
  }
  const panelsOffPage = panels.filter((p) => p.rect.x < PR.left - TOL || p.rect.r > PR.right + TOL || p.rect.y < PR.top - TOL || p.rect.b > PR.bottom + TOL).map((p) => p.title);
  const footer = poster.querySelector(".colophon"), mast = poster.querySelector(".masthead");
  const fr = footer ? footer.getBoundingClientRect() : null, mr = mast ? mast.getBoundingClientRect() : null, gr = grid ? grid.getBoundingClientRect() : null;
  const structure = {
    mastheadPctOfPage: mr ? +(100 * mr.height / pageH).toFixed(2) : null,
    gridPctOfPage: gr ? +(100 * gr.height / pageH).toFixed(2) : null,
    gridOverflowPx: grid ? Math.max(0, grid.scrollHeight - grid.clientHeight) : 0,
    footerInsidePage: fr ? fr.bottom <= PR.bottom + TOL && fr.top >= PR.top : null,
    gridOverFooterPx: fr && gr ? Math.max(0, Math.round(gr.bottom - fr.top)) : 0,
    docScroll: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight, vw: innerWidth, vh: innerHeight },
  };

  /* ---- figures ---- */
  const figures = [...poster.querySelectorAll("img")].map((img) => {
    const r = img.getBoundingClientRect(), cs = getComputedStyle(img), nw = img.naturalWidth, nh = img.naturalHeight;
    const loaded = img.complete && nw > 0;
    let drawn = { w: r.width, h: r.height, x: r.left, y: r.top };
    const fit = cs.objectFit;
    if (loaded && (fit === "contain" || fit === "scale-down")) { const k = Math.min(r.width / nw, r.height / nh); drawn = { w: nw * k, h: nh * k, x: r.left + (r.width - nw * k) / 2, y: r.top + (r.height - nh * k) / 2 }; }
    const boxAspect = r.height ? r.width / r.height : 0, natural = nh ? nw / nh : 0;
    // How far the drawn picture departs from its own shape: 1 means none.
    const stretch = !loaded || !natural ? null : fit === "fill" ? boxAspect / natural : 1;
    // The visible part of the drawn picture after every clipping ancestor.
    let vis = { x: drawn.x, y: drawn.y, r: drawn.x + drawn.w, b: drawn.y + drawn.h };
    for (const c of clipsOf(img)) vis = { x: Math.max(vis.x, c.x), y: Math.max(vis.y, c.y), r: Math.min(vis.r, c.r), b: Math.min(vis.b, c.b) };
    const visArea = Math.max(0, vis.r - vis.x) * Math.max(0, vis.b - vis.y);
    const panel = img.closest(".panel");
    return { src: img.getAttribute("src"), alt: img.getAttribute("alt") || "", loaded, natural: [nw, nh], box: R(r), drawn, objectFit: fit, stretch,
      hiddenPct: drawn.w * drawn.h > 0 ? +(100 * (1 - visArea / (drawn.w * drawn.h))).toFixed(1) : null,
      hPct: +(100 * drawn.h / pageH).toFixed(2), wPct: +(100 * drawn.w / pageW).toFixed(2),
      letterboxPctOfPage: +(100 * Math.max(0, r.width * r.height - drawn.w * drawn.h) / pageArea).toFixed(2),
      inFigure: !!img.closest(".fig"), panel: panel ? titleOf(panel) : null, panelIndex: panelEls.indexOf(panel), remote: /^https?:/i.test(img.getAttribute("src") || ""), dataUrl: /^data:/i.test(img.getAttribute("src") || "") };
  });
  // Text drawn over a picture.
  const textOverFigure = [];
  for (const f of figures) { if (!f.loaded) continue; for (const l of lines) {
    const w = Math.min(l.vis.r, f.drawn.x + f.drawn.w) - Math.max(l.vis.x, f.drawn.x), h = Math.min(l.vis.b, f.drawn.y + f.drawn.h) - Math.max(l.vis.y, f.drawn.y);
    if (w > 4 && h > 4 && h >= 0.35 * (l.vis.b - l.vis.y)) { textOverFigure.push({ figure: f.src, text: blocks[l.block].text, w: +w.toFixed(1), h: +h.toFixed(1) }); if (textOverFigure.length > 20) break; }
  } }

  /* ---- how full each panel is ---- */
  for (const p of panels) {
    const mine = lines.filter((l) => l.panel === p.index), figs = figures.filter((f) => f.panelIndex === p.index && f.loaded);
    const body = panelEls[p.index].querySelector(":scope > .panel-body") || panelEls[p.index];
    const bottoms = [...mine.map((l) => l.vis.b), ...figs.map((f) => f.drawn.y + f.drawn.h)];
    const bodyText = (body.innerText || "").trim();
    p.chars = bodyText.length; p.figures = figs.length;
    p.empty = bodyText.length === 0 && figs.length === 0 && !body.querySelector("svg, table, math");
    p.bottomGapPctOfPage = bottoms.length ? +(100 * Math.max(0, p.inner.y + p.inner.h - Math.max(...bottoms)) * p.inner.w / pageArea).toFixed(2) : +(100 * p.inner.w * p.inner.h / pageArea).toFixed(2);
    p.areaPctOfPage = +(100 * p.rect.w * p.rect.h / pageArea).toFixed(2);
  }

  /* ---- type ---- */
  const pt = (px) => +(px * 0.75).toFixed(1);
  const real = fontSizes.filter((f) => !f.small);
  const minReal = real.reduce((m, f) => (f.px < m.px ? f : m), { px: Infinity, where: "" });
  const bodySizes = []; for (const f of fontSizes) if (f.body) for (let i = 0; i < Math.max(1, Math.round(f.words)); i++) bodySizes.push(f.px);
  bodySizes.sort((a, b) => a - b);
  const type = { minPt: isFinite(minReal.px) ? pt(minReal.px) : null, minWhere: minReal.where, minAnyPt: fontSizes.length ? pt(Math.min(...fontSizes.map((f) => f.px))) : null, bodyPt: bodySizes.length ? pt(bodySizes[Math.floor(bodySizes.length / 2)]) : null,
    sizesPt: [...new Set(real.map((f) => pt(f.px)))].sort((a, b) => a - b) };

  /* ---- text, numbers, references ---- */
  const claims = [...poster.querySelectorAll("[data-claim]")].map((el) => ({ id: el.dataset.claim, text: el.textContent.trim(), edited: el.dataset.edited === "true" }));
  const text = poster.innerText;
  const panelText = panelEls.map((p) => p.innerText).join("\n");
  // Each block of text with the place it has on the page, from this file's own list of blocks (BLOCK, above) and its
  // own walk over the text. inspect.mjs then asks of the PDF: are this block's words printed where the page shows
  // the block? Formulas and raised or lowered characters are left out, and the text is cut where one stood.
  const textBlocks = [];
  for (const e of poster.querySelectorAll(BLOCK)) {
    if (e.matches("math") || e.closest("math") || !e.getClientRects().length) continue;
    if ([...e.querySelectorAll(BLOCK)].some((c) => !c.matches("math") && !c.closest("math"))) continue; // a block that holds blocks
    const parts = []; let cur = "";
    const w2 = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = w2.nextNode(); n; n = w2.nextNode()) {
      const host = n.parentElement;
      if (host.closest("math, sup, sub, rt, rp, .num") && e.contains(host.closest("math, sup, sub, rt, rp, .num"))) { if (cur.trim()) parts.push(cur.replace(/\s+/g, " ").trim()); cur = ""; continue; }
      cur += n.textContent;
    }
    if (cur.trim()) parts.push(cur.replace(/\s+/g, " ").trim());
    const r = e.getBoundingClientRect();
    if (parts.join("").replace(/[^\p{L}\p{N}]/gu, "").length >= 3) textBlocks.push({ tag: e.tagName.toLowerCase(), panel: titleOf(e.closest(".panel") || poster), parts, text: parts.join(" "), rect: { x: r.left - PR.left, y: r.top - PR.top, w: r.width, h: r.height } });
  }
  return { page: { w: pageW, h: pageH, x: PR.left, y: PR.top }, board: document.body.dataset.board, panels, bands, tracks, order, structure,
    clipped: clipped.slice(0, 40), clippedCount: clipped.length, offPage: offPage.slice(0, 20), offPageCount: offPage.length, outOfPanel: outOfPanel.slice(0, 20), outOfPanelCount: outOfPanel.length,
    spills: spills.slice(0, 20), cramped: cramped.slice(0, 12), crampedCount: cramped.length, overlaps: overlaps.slice(0, 30), overlapCount: overlaps.length, panelOverlaps, panelsOffPage, textOverFigure,
    figures, type, claims, text, panelText, textBlocks, title: document.title, lang: document.documentElement.lang,
    toolbar: !!document.querySelector(".ap-tools"), editable: document.querySelectorAll("[contenteditable]").length,
    hasCjk: /[\u3400-\u9FFF]/.test(text), hasMath: !!poster.querySelector("math") };
}

// A structural fingerprint of the poster's content: every element with its attributes and own text, in order.
// Used to show that an edit changed one thing only. Runs in the browser.
export function fingerprint() {
  const poster = document.querySelector(".poster"); const out = [];
  const walk = (el, path) => {
    const attrs = [...el.attributes].filter((a) => !["contenteditable", "data-snug", "data-original"].includes(a.name) && !(a.name === "style" && el.matches(".fig img"))).map((a) => `${a.name}=${a.value}`).sort().join(";");
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("|").replace(/\s+/g, " ").trim();
    out.push({ path, tag: el.tagName.toLowerCase(), attrs, text: own });
    let i = 0; for (const c of el.children) { if (c.matches(".ap-tools, .ap-grip, .ap-report")) continue; walk(c, `${path}/${c.tagName.toLowerCase()}[${i++}]`); }
  };
  walk(poster, "poster");
  return { nodes: out, bodyAttrs: [...document.body.attributes].filter((a) => a.name !== "class").map((a) => `${a.name}=${a.name === "style" ? a.value.replace(/\s*height:[^;]+;?/, "").trim() : a.value}`).sort() };
}
