// Google Maps rank heat map: grid math, DataForSEO lookups and the summary numbers.
const MILES_PER_LAT = 69;

export const SIZES = [3, 5, 7, 9];
export const NOT_FOUND = 21; // a pin where the business isn't in the top 20 counts as 21 in the average

// size x size pins, `spacing` miles apart, centered on the point. Row by row from the northwest corner.
export function gridPoints(center, size, spacing) {
  const half = (size - 1) / 2;
  const dLat = spacing / MILES_PER_LAT;
  const dLng = spacing / (MILES_PER_LAT * Math.cos((center.lat * Math.PI) / 180));
  const out = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    out.push({ lat: +(center.lat + (half - r) * dLat).toFixed(6), lng: +(center.lng + (c - half) * dLng).toFixed(6) });
  }
  return out;
}

export class LookupError extends Error {
  constructor(message, fatal) { super(message); this.fatal = fatal; }
}

export const hasKey = () => Boolean(process.env.DATAFORSEO_LOGIN && process.env.DATAFORSEO_PASSWORD);

// One Google Maps search. Returns the organic listings in order (ads are left out).
export async function mapsSearch(task) {
  if (!hasKey()) throw new LookupError("The ranking data account isn't connected yet. Add DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD in Netlify.", true);
  const auth = Buffer.from(`${process.env.DATAFORSEO_LOGIN.trim()}:${process.env.DATAFORSEO_PASSWORD.trim()}`).toString("base64");
  let body;
  try {
    const res = await fetch("https://api.dataforseo.com/v3/serp/google/maps/live/advanced", {
      method: "POST",
      headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
      // DataForSEO reads % and + in a keyword as URL encoding.
      body: JSON.stringify([{ language_code: "en", ...task, keyword: task.keyword.replace(/%/g, "%25").replace(/\+/g, "%2B") }]),
      signal: AbortSignal.timeout(22000),
    });
    body = await res.json();
  } catch {
    throw new LookupError("The ranking lookup didn't answer in time.", false);
  }
  const t = (body.tasks && body.tasks[0]) || body;
  const code = t.status_code;
  if (code === 40102) return []; // Google showed no results here
  if (code !== 20000) {
    if (code >= 40100 && code < 40200) throw new LookupError("DataForSEO refused the login. Check DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD in Netlify.", true);
    if (code >= 40200 && code < 40300) throw new LookupError(`DataForSEO stopped the search: ${t.status_message}`, true);
    throw new LookupError(`Ranking lookup failed: ${t.status_message || code}`, false);
  }
  const items = (t.result && t.result[0] && t.result[0].items) || [];
  return items.filter((x) => x.type === "maps_search");
}

export async function findBusiness(q) {
  const items = await mapsSearch({ keyword: q, location_code: 2840, depth: 10 });
  return items.filter((x) => x.place_id).slice(0, 6).map((x) => ({
    placeId: x.place_id, name: x.title, address: x.address || "",
    rating: (x.rating && x.rating.value) || null, reviews: (x.rating && x.rating.votes_count) || 0,
    lat: x.latitude ?? null, lng: x.longitude ?? null,
  }));
}

// The search as someone standing at this pin would see it.
export async function rankAt(point, keyword, placeId) {
  const items = await mapsSearch({
    keyword, location_coordinate: `${point.lat},${point.lng},14z`, device: "mobile", os: "android", depth: 20, search_this_area: false,
  });
  return pinResult(items, placeId);
}

export function pinResult(items, placeId) {
  const top = items.slice(0, 20);
  const i = top.findIndex((x) => x.place_id === placeId);
  return { rank: i < 0 ? null : i + 1, top: top.map((x) => ({ id: x.place_id, name: x.title, reviews: (x.rating && x.rating.votes_count) || 0, stars: (x.rating && x.rating.value) || null })) };
}

export function summarize(pins, placeId) {
  const done = pins.filter(Boolean);
  if (!done.length) return null;
  const avg = (n) => Math.round((n / done.length) * 10) / 10;
  const pct = (n) => Math.round((n / done.length) * 100);
  const by = new Map();
  for (const p of done) p.top.forEach((x, i) => {
    const b = by.get(x.id) || { id: x.id, name: x.name, reviews: x.reviews, stars: x.stars, top3: 0, seen: 0, sum: 0 };
    b.seen++; b.sum += i + 1; if (i < 3) b.top3++;
    by.set(x.id, b);
  });
  const rows = [...by.values()].map((b) => ({
    id: b.id, name: b.name, reviews: b.reviews, stars: b.stars, me: b.id === placeId,
    top3: pct(b.top3), avg: avg(b.sum + (done.length - b.seen) * NOT_FOUND),
  })).sort((a, b) => b.top3 - a.top3 || a.avg - b.avg);
  return {
    pins: done.length,
    avg: avg(done.reduce((s, p) => s + (p.rank || NOT_FOUND), 0)),
    top3: pct(done.filter((p) => p.rank && p.rank <= 3).length),
    top20: pct(done.filter((p) => p.rank).length),
    leaders: rows.filter((b, i) => i < 5 || b.me), // the top five, plus this business if it's lower
  };
}
