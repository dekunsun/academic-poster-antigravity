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
