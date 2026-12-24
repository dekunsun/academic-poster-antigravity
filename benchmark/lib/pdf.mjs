// What the exported PDF really is, read with Poppler's tools and nothing from the plugin.
import { readFileSync, rmSync } from "node:fs";
import { runTool } from "./common.mjs";
import { decodePng } from "./png.mjs";

export function pdfFacts(pdf) {
  const info = runTool("pdfinfo", [pdf]);
  if (info.code !== 0) return { ok: false, error: info.err.trim().split("\n")[0] };
  const get = (k) => (info.out.match(new RegExp(`^${k}:\\s*(.*)$`, "m")) || [])[1] || null;
  const size = (get("Page size") || "").match(/([\d.]+) x ([\d.]+) pts/);
  const fonts = runTool("pdffonts", [pdf]).out.split("\n").slice(2).filter(Boolean).map((l) => { const m = l.match(/^(\S+)\s+(.*?)\s+(Identity-H|WinAnsi|Custom|Builtin|MacRoman|Identity-V|\S+)\s+(yes|no)\s+(yes|no)\s+(yes|no)/); return m ? { name: m[1].replace(/^[A-Z]{6}\+/, ""), type: m[2].trim(), embedded: m[4] === "yes" } : { name: l.trim().split(/\s+/)[0], type: "?", embedded: null }; });
  const images = runTool("pdfimages", ["-list", pdf]).out.split("\n").slice(2).filter((l) => /\bimage\b/.test(l)).length;
  return { ok: true, pages: parseInt(get("Pages") || "0", 10), sizePt: size ? [parseFloat(size[1]), parseFloat(size[2])] : null, sizeMm: size ? [+(parseFloat(size[1]) / 72 * 25.4).toFixed(2), +(parseFloat(size[2]) / 72 * 25.4).toFixed(2)] : null,
    title: get("Title"), author: get("Author"), creator: get("Creator"), producer: get("Producer"), fonts, images };
}
export const pdfText = (pdf) => runTool("pdftotext", ["-enc", "UTF-8", pdf, "-"]).out;

// The first page as pixels, at a given width.
export function pdfRaster(pdf, widthPx, sizePt, tmpStem) {
  const r = runTool("pdftoppm", ["-png", "-singlefile", "-scale-to-x", String(widthPx), "-scale-to-y", String(Math.round((widthPx * sizePt[1]) / sizePt[0])), "-f", "1", "-l", "1", pdf, tmpStem]);
  if (r.code !== 0) return null;
  try { const img = decodePng(readFileSync(`${tmpStem}.png`)); rmSync(`${tmpStem}.png`, { force: true }); return img; } catch { return null; }
}

// Text for comparing a page with its PDF: one stream of characters with no spaces, hyphen breaks or presentation
// forms, so line breaks and ligatures do not count as differences.
export const squash = (s) => String(s).normalize("NFKC").replace(/[\u00ad\u200b\u2060\ufeff]/g, "").replace(/[\u2212\u2012\u2013\u2014\u2010\u2011]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, "").toLowerCase();
// Is each block of the page's text printed where the page shows it? A question about place, not only about words:
// the PDF's words are read with their boxes (pdftotext -bbox), the block's rectangle on the page is turned into
// points (1 CSS px = 0.75 pt, plus the bleed), and the words whose centre lies in that rectangle are put in
// reading order (lines top to bottom, left to right). A block is missing when fewer than half of its runs (two
// neighbouring words; three neighbouring characters for Chinese; a lone word is one run) are in that stretch.
// So a caption that was pushed out of its panel in print is missing though its words occur elsewhere, and so is a
// block that moved, which a comparison of words alone cannot see. This shares the tool (Poppler) with the
// plugin's own check and nothing else: not the list of blocks, not the order of the text, not the matching.
export const pdfTextDrawn = (pdf) => runTool("pdftotext", ["-raw", "-enc", "UTF-8", pdf, "-"]).out;
const unent = (t) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
export function pdfWords(pdf) {
  const out = runTool("pdftotext", ["-bbox", "-enc", "UTF-8", pdf, "-"]).out || "";
  return [...out.matchAll(/<word xMin="([-\d.]+)" yMin="([-\d.]+)" xMax="([-\d.]+)" yMax="([-\d.]+)">([^<]*)<\/word>/g)].map((m) => ({ x0: +m[1], y0: +m[2], x1: +m[3], y1: +m[4], t: unent(m[5]) }));
}
const fold = (t) => squash(t).toUpperCase().toLowerCase();
export function blocksMissing(blocks, words, bleedMm = 0) {
  const out = [], off = (bleedMm / 25.4) * 72, PAD = 5;
  for (const b of blocks || []) {
    if (!b.rect) continue;
    const x0 = b.rect.x * 0.75 + off - PAD, y0 = b.rect.y * 0.75 + off - PAD, x1 = (b.rect.x + b.rect.w) * 0.75 + off + PAD, y1 = (b.rect.y + b.rect.h) * 0.75 + off + PAD;
    const inside = words.filter((w) => { const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2; return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1; });
    // Lines: a word joins the line above it when its centre lies within that line's height.
    inside.sort((a, c) => (a.y0 + a.y1) - (c.y0 + c.y1));
    const lines = [];
    for (const w of inside) { const cy = (w.y0 + w.y1) / 2, L = lines[lines.length - 1]; if (L && cy < L.y1 && cy > L.y0 - (L.y1 - L.y0) * 0.5) { L.words.push(w); L.y1 = Math.max(L.y1, w.y1); } else lines.push({ y0: w.y0, y1: w.y1, words: [w] }); }
    const there = lines.map((L) => L.words.sort((a, c) => a.x0 - c.x0).map((w) => fold(w.t)).join("")).join("");
    const runs = [];
    for (const part of b.parts || [b.text]) {
      const latin = [];
      const flush = () => { for (let i = 0; i + 2 <= latin.length; i++) runs.push(latin[i] + latin[i + 1]); if (latin.length === 1) runs.push(latin[0]); latin.length = 0; };
      for (const w of String(part).normalize("NFKC").split(/\s+/).filter(Boolean)) {
        if (/[\u3400-\u9FFF]/.test(w)) { flush(); const k = fold(w).replace(/[^\u3400-\u9FFF]/g, ""); for (let i = 0; i + 3 <= k.length; i += 2) runs.push(k.slice(i, i + 3)); if (k.length && k.length < 3) runs.push(k); }
        else latin.push(fold(w));
      }
      flush();
    }
    const real = runs.filter((r) => /[\p{L}\p{N}]/u.test(r));
    if (!real.length) continue;
    const found = real.filter((r) => there.includes(r)).length;
    if (found / real.length < 0.5) out.push({ tag: b.tag, panel: b.panel, text: b.text.slice(0, 80), runs: real.length, found, words_in_its_place: inside.length });
  }
  return out;
}
export function textRecall(pageText, pdfTextRaw) {
  const hay = squash(pdfTextRaw);
  const words = String(pageText).normalize("NFKC").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  let found = 0; const missing = [];
  // A long token can wrap, and the PDF's text then carries the two halves apart (another column's line between
  // them). Such a token counts as present when its pieces are: every part between / _ - . for Latin text; four in
  // five pairs of neighbouring characters for Chinese, which has no spaces and wraps anywhere.
  const pieces = (k) => (/[\u3400-\u9FFF]/.test(k) ? Array.from({ length: Math.max(1, k.length - 1) }, (_, i) => k.slice(i, i + 2)) : k.split(/[\/_\-.]+/).filter(Boolean));
  for (const w of words) { const k = squash(w); if (!k || hay.includes(k) || (k.length > 5 && pieces(k).filter((x) => hay.includes(x)).length >= (/[\u3400-\u9FFF]/.test(k) ? 0.8 : 1) * pieces(k).length)) found++; else if (missing.length < 25) missing.push(w); }
  const cjk = [...String(pageText)].filter((ch) => /[\u3400-\u9FFF]/.test(ch)), cjkFound = cjk.filter((ch) => hay.includes(ch)).length;
  return { words: words.length, found, recall: words.length ? +(found / words.length).toFixed(4) : 1, missing, cjkChars: cjk.length, cjkRecall: cjk.length ? +(cjkFound / cjk.length).toFixed(4) : null };
}
