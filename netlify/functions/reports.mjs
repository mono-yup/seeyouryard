// Private report links with open tracking (/r/<id>) and the page where Jose sees who opened them (/reports/).
// This repo is public, so report pages are never committed: Jose uploads the finished HTML on /reports/ and it lives in
// the Netlify Blobs store "reports":
//   report/<id>            { id, name, created, updated, off }
//   html/<id>              the page itself
//   settings               { book, learn } where the report's buttons go (a report marks them href="#book" and href="#learn")
//   visit/<id>/<session>   one visit: when, device, seconds, seconds per section, calculator numbers, buttons tapped, mine
// GET  /r/<id>             the report plus the small tracker below (no sign-in; the id is long and random)
// POST /api/reports        public action "track" (from the tracker), or with the Studio passcode: list, save, settings, setOff, setMine
// The first look, and each later one after 10 quiet minutes, sends a "landscaper_opened" alert to GHL_FAVORITE_WEBHOOK,
// the same alert as the landscaper sample links, and so does the first tap on Book a call in a visit. Jose's own opens (a browser signed in to the Studio, or ?me=1) aren't counted.
import { getStore } from "@netlify/blobs";
import { authOk } from "../lib/studio-store.mjs";
import { sendAlert } from "../lib/studio-alerts.mjs";

const db = () => getStore({ name: "reports", consistency: "strong" });
const read = (key) => db().get(key, { type: "json" });
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const DEFAULTS = { book: "", learn: "https://sparksdigitalco.com/seo/" };
const MAX_HTML = 4e6; // Netlify functions take about 6 MB per request
const MAX_VISITS = 1000;
const validId = (id) => typeof id === "string" && /^[a-z0-9-]{14,60}$/.test(id);
const validSession = (s) => typeof s === "string" && /^[a-z0-9]{16}$/.test(s);
const link = (u) => { try { const x = new URL(String(u || "").trim()); return ["https:", "tel:"].includes(x.protocol) ? x.href : ""; } catch (e) { return ""; } };
const attr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const text = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const secs = (n) => Math.min(36000, Math.max(0, Math.round(Number(n) || 0)));

function newId(name) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(14)), (b) => (b % 36).toString(36)).join("");
  return slug ? `${slug}-${rand}` : rand;
}

// Runs inside the report. Counts time only while the page is on screen and the reader has moved in the last minute.
function tracker(id) {
  if (new URLSearchParams(location.search).get("me") === "1" || navigator.webdriver) return;
  const s = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => (b % 36).toString(36)).join("");
  const parts = [...document.querySelectorAll("h1,h2")].map((el) => ({ el, t: el.textContent.trim(), s: 0 }));
  const calc = {}, taps = {};
  let total = 0, active = Date.now(), sent = "";
  let pass = "";
  try { pass = localStorage.getItem("studioPass") || ""; } catch (e) { /* storage blocked */ }
  const send = () => {
    if (total < 2) return; // skips link previews and instant closes
    const body = JSON.stringify({ action: "track", id, s, secs: total, parts: parts.map(({ t, s }) => ({ t, s })), calc, taps, pass });
    if (body === sent) return;
    sent = body;
    fetch("/api/reports", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
  };
  for (const e of ["scroll", "pointerdown", "pointermove", "keydown"]) addEventListener(e, () => { active = Date.now(); }, { passive: true });
  document.addEventListener("input", (e) => {
    if (e.target.type !== "number") return;
    const label = e.target.labels && e.target.labels[0];
    calc[(label ? label.textContent : e.target.id).trim()] = e.target.value;
  });
  document.addEventListener("change", (e) => { if (e.target.type === "number") send(); });
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("[data-tap]");
    if (!a) return;
    taps[a.dataset.tap] = (taps[a.dataset.tap] || 0) + 1;
    total = Math.max(total, 2);
    send();
  });
  setInterval(() => {
    if (document.visibilityState !== "visible" || Date.now() - active > 60000) return;
    total++;
    // The part being read: the last heading above the lower third of the screen.
    const here = parts.filter((p) => p.el.getBoundingClientRect().top < innerHeight * 0.66).pop();
    if (here) here.s++;
    if (total === 2 || total % 15 === 0) send();
  }, 1000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") send(); });
  addEventListener("pagehide", send);
}

async function show(id) {
  const headers = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "x-content-type-options": "nosniff", "x-frame-options": "SAMEORIGIN", "referrer-policy": "strict-origin-when-cross-origin" };
  const [report, page, settings] = validId(id) ? await Promise.all([read(`report/${id}`), db().get(`html/${id}`), read("settings")]) : [];
  let html = page;
  if (!report || report.off || !html) {
    return new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>Not found</title><p style="font:18px system-ui;padding:24px">This report isn\'t available. Please ask us for a new link.</p>', { status: 404, headers });
  }
  for (const k of ["book", "learn"]) {
    const to = (settings || DEFAULTS)[k];
    // No link saved yet: leave the button out instead of showing one that goes nowhere.
    html = html.replaceAll(`href="#${k}"`, to ? `href="${attr(to)}" data-tap="${k}"${to.startsWith("tel:") ? "" : ' target="_blank" rel="noopener"'}` : "hidden");
  }
  const extra = `<p style="margin:0;padding:14px 20px;text-align:center;font-size:14px"><a href="/privacy/#reports" style="color:inherit">Privacy: what we see when you open this report</a></p><script>(${tracker})(${JSON.stringify(id)})</script>`;
  const at = html.lastIndexOf("</body>");
  return new Response(at < 0 ? html + extra : html.slice(0, at) + extra + html.slice(at), { headers });
}

async function visitsOf(id) {
  const { blobs } = await db().list({ prefix: `visit/${id}/` });
  return (await Promise.all(blobs.map((b) => read(b.key)))).filter(Boolean).sort((a, b) => b.last.localeCompare(a.last));
}

async function track(req, body) {
  if (!validId(body.id) || !validSession(body.s)) return json(400, { error: "Bad request." });
  if (authOk(body.pass)) return json(200, { ok: true, me: true });
  const report = await read(`report/${body.id}`);
  if (!report || report.off) return json(404, { error: "Not found." });
  const key = `visit/${body.id}/${body.s}`;
  const prev = await read(key);
  const now = new Date();
  const before = prev ? [] : await visitsOf(body.id);
  if (before.length >= MAX_VISITS) return json(200, { ok: true });
  const parts = (Array.isArray(body.parts) ? body.parts : []).slice(0, 25).map((p) => ({ t: text(p && p.t, 90), s: secs(p && p.s) }));
  const calc = Object.fromEntries(Object.entries(body.calc && typeof body.calc === "object" ? body.calc : {}).slice(0, 8).map(([k, v]) => [text(k, 90), text(v, 20)]));
  const device = /iPad|Tablet/i.test(req.headers.get("user-agent") || "") ? "tablet" : /Mobi|Android|iPhone/i.test(req.headers.get("user-agent") || "") ? "phone" : "computer";
  // Requests can land out of order, so a shorter one never replaces a longer one.
  if (prev && prev.secs > secs(body.secs)) return json(200, { ok: true });
  const n = (k) => Math.min(99, Math.max(0, Math.round(Number(body.taps && body.taps[k]) || 0)));
  const taps = { book: n("book"), learn: n("learn") };
  const origin = new URL(req.url).origin;
  const alert = (msg, count) => sendAlert(origin, { client: report.name, id: "" }, "landscaper_opened", msg, {
    landscaper: report.name, landscaper_tag: body.id, first_name: "", open_count: count, sample: "report",
    design_link: `${origin}/r/${body.id}`, studio_link: `${origin}/reports/`,
  });
  await db().setJSON(key, { s: body.s, first: prev ? prev.first : now.toISOString(), last: now.toISOString(), device: prev ? prev.device : device, secs: secs(body.secs), parts, calc, taps, mine: Boolean(prev && prev.mine) });
  if (taps.book && !(prev && prev.taps.book)) {
    await alert(`${report.name} tapped "Book a call" on their report. Check your calendar.`, before.filter((v) => !v.mine).length + 1);
    return json(200, { ok: true });
  }
  if (prev) return json(200, { ok: true });
  const others = before.filter((v) => !v.mine);
  if (others.length && now - new Date(others[0].last) < 10 * 6e4) return json(200, { ok: true });
  const count = others.length + 1;
  await alert(count === 1 ? `${report.name} just opened their report on a ${device}.` : `${report.name} opened their report again on a ${device} (${count} times).`, count);
  return json(200, { ok: true });
}

export default async (req) => {
  const url = new URL(req.url);
  if (url.pathname.startsWith("/r/")) return show(url.pathname.slice(3).replace(/\/$/, ""));
  if (req.method !== "POST") return json(405, { error: "POST only." });
  let body;
  try { body = await req.json(); } catch (e) { return json(400, { error: "Bad request." }); }
  if (!body || typeof body !== "object") return json(400, { error: "Bad request." });
  if (body.action === "track") return track(req, body);
  if (!authOk(body.pass)) return json(401, { error: "Wrong passcode." });

  if (body.action === "list") {
    const { blobs } = await db().list({ prefix: "report/" });
    const reports = (await Promise.all(blobs.map((b) => read(b.key)))).filter(Boolean);
    const rows = await Promise.all(reports.map(async (r) => ({ ...r, link: `${url.origin}/r/${r.id}`, visits: await visitsOf(r.id) })));
    const latest = (r) => (r.visits.find((v) => !v.mine) || {}).last || r.created;
    return json(200, { settings: (await read("settings")) || DEFAULTS, reports: rows.sort((a, b) => latest(b).localeCompare(latest(a))) });
  }
  if (body.action === "settings") {
    const next = {};
    for (const k of ["book", "learn"]) {
      const raw = String(body[k] || "").trim();
      next[k] = link(raw);
      if (raw && !next[k]) return json(400, { error: `The ${k === "book" ? "booking" : "learn more"} link must start with https://` });
    }
    await db().setJSON("settings", next);
    return json(200, next);
  }
  // A new report, or a new version of one (same link, visits kept) when an id is sent.
  if (body.action === "save") {
    const html = String(body.html || "");
    if (!/<html[\s>]/i.test(html)) return json(400, { error: "That file isn't a web page (.html)." });
    if (html.length > MAX_HTML) return json(400, { error: "That file is too big (4 MB at most)." });
    const prev = body.id ? validId(body.id) && (await read(`report/${body.id}`)) : null;
    if (body.id && !prev) return json(404, { error: "Report not found." });
    const name = prev ? prev.name : text(body.name, 80);
    if (!name) return json(400, { error: "Type the company name first." });
    const now = new Date().toISOString();
    const report = prev ? { ...prev, updated: now } : { id: newId(name), name, created: now, updated: now, off: false };
    await db().set(`html/${report.id}`, html);
    await db().setJSON(`report/${report.id}`, report);
    return json(200, { ...report, link: `${url.origin}/r/${report.id}` });
  }
  if (body.action === "setOff" || body.action === "setMine") {
    const key = validId(body.id) && (body.action === "setOff" ? `report/${body.id}` : validSession(body.s) && `visit/${body.id}/${body.s}`);
    const cur = key ? await read(key) : null;
    if (!cur) return json(404, { error: "Not found." });
    await db().setJSON(key, { ...cur, [body.action === "setOff" ? "off" : "mine"]: Boolean(body.on) });
    return json(200, { ok: true });
  }
  return json(400, { error: "Unknown action." });
};

export const config = { path: ["/api/reports", "/r/*"] };
