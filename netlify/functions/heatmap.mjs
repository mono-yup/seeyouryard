// /api/heatmap : the Google Maps rank heat map at /heatmap/.
// Private actions (POST, need STUDIO_PASSCODE): check, find, start, points, get, list.
// Public read (GET ?r=<scan id>, unguessable): the report page a landscaper opens.
// A scan is one paid lookup per pin. The page asks for a few pins at a time, so no single request runs long,
// and a pin that is already saved is never paid for twice.
// Blobs store "heatmap": scan/<id> the settings and summary, pin/<id>/<n> one pin's result.
import { getStore } from "@netlify/blobs";
import { authOk, newId, validId } from "../lib/studio-store.mjs";
import { SIZES, gridPoints, findBusiness, rankAt, summarize, hasKey, LookupError } from "../lib/heatmap.mjs";

const store = () => getStore({ name: "heatmap", consistency: "strong" });
const read = async (key) => (await store().get(key, { type: "json" })) || null;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const text = (v, max) => String(v || "").replace(/\s+/g, " ").trim().slice(0, max);
const BATCH = 7;

async function fullScan(id) {
  const scan = validId(id) ? await read(`scan/${id}`) : null;
  if (!scan) return null;
  const pins = await Promise.all(scan.points.map((_, i) => read(`pin/${id}/${i}`)));
  return { ...scan, pins, summary: summarize(pins, scan.biz.placeId) };
}

export default async (req) => {
  if (req.method === "GET") {
    const scan = await fullScan(new URL(req.url).searchParams.get("r"));
    return scan ? json(200, scan) : json(404, { error: "This report wasn't found." });
  }
  if (req.method !== "POST") return json(405, { error: "Not allowed." });
  let b;
  try { b = await req.json(); } catch { return json(400, { error: "Bad request." }); }
  if (!b || !authOk(b.pass)) return json(401, { error: "Wrong passcode." });

  try {
    if (b.action === "check") return json(200, { ok: true, connected: hasKey() });

    if (b.action === "find") {
      const q = text(b.q, 150);
      if (!q) return json(400, { error: "Type a business name and city." });
      return json(200, { results: await findBusiness(q) });
    }

    if (b.action === "start") {
      const keyword = text(b.keyword, 80);
      const size = Number(b.size), spacing = Number(b.spacing);
      const lat = Number(b.center && b.center.lat), lng = Number(b.center && b.center.lng);
      const placeId = text(b.biz && b.biz.placeId, 200), name = text(b.biz && b.biz.name, 120);
      if (!keyword || !placeId || !name) return json(400, { error: "Pick a business and type a search." });
      if (!SIZES.includes(size) || !(spacing >= 0.25 && spacing <= 10) || !(Math.abs(lat) > 0 && Math.abs(lat) < 80) || !(Math.abs(lng) > 0 && Math.abs(lng) <= 180)) return json(400, { error: "Check the map area." });
      if (!hasKey()) return json(400, { error: "The ranking data account isn't connected yet." });
      const id = newId();
      const center = { lat, lng };
      await store().setJSON(`scan/${id}`, { id, at: new Date().toISOString(), biz: { placeId, name }, keyword, size, spacing, center, points: gridPoints(center, size, spacing) });
      return json(200, { id });
    }

    if (b.action === "points") {
      const scan = validId(b.id) ? await read(`scan/${b.id}`) : null;
      if (!scan) return json(404, { error: "Scan not found." });
      const want = [...new Set(Array.isArray(b.idx) ? b.idx : [])].filter((i) => Number.isInteger(i) && i >= 0 && i < scan.points.length).slice(0, BATCH);
      let fatal = null, error = null;
      const pins = {};
      await Promise.all(want.map(async (i) => {
        const key = `pin/${b.id}/${i}`;
        const saved = await read(key);
        if (saved) { pins[i] = saved; return; }
        try {
          const pin = await rankAt(scan.points[i], scan.keyword, scan.biz.placeId);
          await store().setJSON(key, pin);
          pins[i] = pin;
        } catch (e) {
          if (!(e instanceof LookupError)) throw e;
          error = e.message;
          if (e.fatal) fatal = e.message;
        }
      }));
      return json(200, { pins, error, fatal });
    }

    if (b.action === "get") {
      const scan = await fullScan(b.id);
      if (!scan) return json(404, { error: "Scan not found." });
      // Kept on the scan so the list doesn't have to read every pin.
      const { pins, ...rest } = scan;
      if (scan.summary) await store().setJSON(`scan/${b.id}`, rest);
      return json(200, scan);
    }

    if (b.action === "list") {
      const { blobs } = await store().list({ prefix: "scan/" });
      const scans = (await Promise.all(blobs.map((x) => read(x.key)))).filter(Boolean);
      return json(200, { scans: scans.sort((x, y) => y.at.localeCompare(x.at)).slice(0, 100).map(({ points, summary, ...s }) => ({ ...s, total: points.length, summary: summary && { pins: summary.pins, avg: summary.avg, top3: summary.top3 } })) });
    }
  } catch (e) {
    if (e instanceof LookupError) return json(502, { error: e.message });
    console.error("heatmap", e);
    return json(500, { error: "Something went wrong. Try again." });
  }
  return json(400, { error: "Bad request." });
};

export const config = { path: "/api/heatmap" };
