// أدوات الواجهة المشتركة
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export function toast(msg, type = "ok") {
  let box = $("#toasts"); if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.append(box); }
  const t = document.createElement("div"); t.className = "toast " + type; t.textContent = msg; box.append(t);
  setTimeout(() => t.classList.add("out"), 3200); setTimeout(() => t.remove(), 3600);
}
export function modal(html, { wide, onClose } = {}) {
  const w = document.createElement("div"); w.className = "modal-bg";
  w.innerHTML = `<div class="modal ${wide ? "wide" : ""}"><button class="x" aria-label="إغلاق">×</button>${html}</div>`;
  const close = () => { w.remove(); onClose?.(); };
  w.addEventListener("mousedown", (e) => { if (e.target === w) close(); }); w.querySelector(".x").onclick = close;
  document.body.append(w); return { el: w.querySelector(".modal"), close };
}
export const fmtDate = (iso, time) => !iso ? "" : new Date(iso).toLocaleString("ar-EG", time ? { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" });
export const fmtDur = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
export const rid = (n = 8) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
export const LOGO_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b6cff"/><stop offset="1" stop-color="#5b3df5"/></linearGradient></defs><rect x="2" y="6" width="44" height="32" rx="9" fill="url(#lg)"/><path d="M20 15.5v13l11-6.5z" fill="#fff"/><circle cx="39" cy="11" r="6" fill="#ff5a5f" stroke="#fff" stroke-width="2.5"/><path d="M16 44h16" stroke="#8b6cff" stroke-width="3.5" stroke-linecap="round"/></svg>`;
export const brandHTML = (sub = "") => `<a href="index.html" class="brand">${LOGO_SVG}<span><b>حصّتي</b> لايف</span>${sub ? `<small>${sub}</small>` : ""}</a>`;
export async function copy(text, msg = "اتنسخ ✓") { try { await navigator.clipboard.writeText(text); toast(msg); } catch { prompt("انسخ الرابط:", text); } }
