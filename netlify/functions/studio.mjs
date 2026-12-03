// /api/studio : the phone design studio's data API.
// Private actions (POST, need the STUDIO_PASSCODE set in Netlify): check, list, get, create, pick.
// Public reads (GET, by unguessable job id, used by the client page /design/): ?share=, ?img=, ?photo=
// Public write (POST action "favorite", by unguessable job id): the homeowner taps the design they like
// to ask for its price. Saved in choice/<id> and sent to GHL_FAVORITE_WEBHOOK (a GHL Inbound Webhook) if set.
// The slow work (AI plan + pictures) runs in studio-work-background.mjs.
import { store, getJson, setJson, readStatus, patchStatus, authOk, newId, validId } from "../lib/studio-store.mjs";
import { TIERS, LABEL, ranges } from "../lib/studio-prompts.mjs";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function current(status, tier) {
  const s = status[tier];
  return s && s.current ? `/api/studio?img=${s.current}` : null;
}

async function fullJob(id) {
  const meta = await getJson(`meta/${id}`);
  if (!meta) return null;
  const status = await readStatus(id);
  return {
    ...meta,
    photo: `/api/studio?photo=${id}`,
    ranges: meta.plan ? ranges(meta.plan.tiers) : null,
    favorite: await getJson(`choice/${id}`),
    status,
    images: Object.fromEntries(TIERS.map((t) => [t, current(status, t)])),
  };
}

async function serveBlob(key) {
  const res = await store().getWithMetadata(key, { type: "arrayBuffer" });
  if (!res || !res.data) return new Response("Not found", { status: 404 });
  return new Response(res.data, {
    headers: { "content-type": (res.metadata && res.metadata.type) || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" },
  });
}

export default async (req) => {
  const url = new URL(req.url);

  if (req.method === "GET") {
    const img = url.searchParams.get("img");
    if (img) {
      const [id, name] = img.split("/");
      if (!validId(id) || !/^(good|better|best)-\d{1,3}$/.test(name || "")) return new Response("Not found", { status: 404 });
      return serveBlob(`img/${id}/${name}`);
    }
    const photo = url.searchParams.get("photo");
    if (photo) return validId(photo) ? serveBlob(`photo/${photo}`) : new Response("Not found", { status: 404 });
    const share = url.searchParams.get("share");
    if (share && validId(share)) {
      const job = await fullJob(share);
      if (!job || !job.plan || !TIERS.every((t) => job.images[t])) return json(404, { error: "This design isn't ready yet." });
      // Only what the homeowner should see: no notes and no prices. They pick a favorite to ask for its price.
      return json(200, {
        client: (job.client || "").split(" ")[0],
        side: job.side,
        photo: job.photo,
        images: job.images,
        favorite: job.favorite ? job.favorite.tier : null,
        pitch: job.plan.pitch || {},
        items: Object.fromEntries(TIERS.map((t) => [t, (job.plan.tiers[t] || []).map((l) => l.name)])),
      });
    }
    return json(400, { error: "Nothing asked." });
  }

  if (req.method !== "POST") return json(405, { error: "POST only" });
  let body;
  try { body = await req.json(); } catch { return json(400, { error: "Send JSON." }); }
  if (body.action === "favorite") return favorite(req, body);
  if (!String(process.env.STUDIO_PASSCODE || "").trim()) return json(503, { error: "This deploy doesn't have STUDIO_PASSCODE yet. In Netlify, give it a value for Deploy Previews (or all contexts) with Functions scope, then redeploy." });
  if (!authOk(req.headers.get("x-studio-pass"))) return json(401, { error: "Wrong passcode." });

  switch (body.action) {
    case "check":
      return json(200, { ok: true, gemini: Boolean(process.env.GEMINI_API_KEY), claude: Boolean(process.env.ANTHROPIC_API_KEY) });

    case "list": {
      const { blobs } = await store().list({ prefix: "meta/" });
      const metas = (await Promise.all(blobs.map((b) => getJson(b.key)))).filter(Boolean);
      metas.sort((a, b) => (a.created < b.created ? 1 : -1));
      // Every client stays saved (no expiry, no delete). Search by name or job title, 30 at a time.
      const q = String(body.q || "").trim().toLowerCase().slice(0, 60);
      const found = q ? metas.filter((m) => `${m.client} ${m.plan ? m.plan.title : ""} ${m.notes || ""}`.toLowerCase().includes(q)) : metas;
      const offset = Math.max(0, Number(body.offset) || 0);
      const page = found.slice(offset, offset + 30);
      const jobs = await Promise.all(page.map(async (m) => {
        const [good, fav] = await Promise.all([getJson(`status/${m.id}/good`), getJson(`choice/${m.id}`)]);
        return { favorite: fav ? fav.tier : null, id: m.id, client: m.client, created: m.created, title: m.plan ? m.plan.title : "", thumb: good && good.current ? `/api/studio?img=${good.current}` : `/api/studio?photo=${m.id}` };
      }));
      return json(200, { jobs, total: found.length, all: metas.length });
    }

    case "get": {
      if (!validId(body.id)) return json(400, { error: "Bad job id." });
      const job = await fullJob(body.id);
      return job ? json(200, { job }) : json(404, { error: "Job not found." });
    }

    case "create": {
      const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(body.photo || ""));
      if (!m) return json(400, { error: "Add a yard photo first." });
      const bytes = Buffer.from(m[2], "base64");
      if (bytes.length > 4_500_000) return json(413, { error: "That photo is too big. Try another one." });
      const id = newId();
      await store().set(`photo/${id}`, bytes, { metadata: { type: `image/${m[1]}` } });
      const meta = {
        id,
        created: new Date().toISOString(),
        client: String(body.client || "").trim().slice(0, 60) || "New client",
        side: body.side === "front" ? "front" : "back",
        styles: (Array.isArray(body.styles) ? body.styles : []).map((s) => String(s).slice(0, 40)).slice(0, 8),
        notes: String(body.notes || "").slice(0, 1500),
        likes: (Array.isArray(body.likes) ? body.likes : []).map((s) => String(s).slice(0, 40)).slice(0, 6),
        dislikes: (Array.isArray(body.dislikes) ? body.dislikes : []).map((s) => String(s).slice(0, 40)).slice(0, 6),
        budget: String(body.budget || "").slice(0, 40),
        photoW: Number(body.w) || 1600,
        photoH: Number(body.h) || 1200,
        plan: null,
      };
      await setJson(`meta/${id}`, meta);
      return json(200, { id });
    }

    // Go back to an earlier version of one picture (every version is kept).
    case "pick": {
      if (!validId(body.id) || !TIERS.includes(body.tier)) return json(400, { error: "Bad request." });
      const s = await getJson(`status/${body.id}/${body.tier}`);
      const want = `${body.id}/${body.tier}-${Number(body.v)}`;
      if (!s || !(s.versions || []).some((v) => v.key === want)) return json(404, { error: "That version isn't there." });
      await patchStatus(body.id, body.tier, { current: want });
      return json(200, { ok: true });
    }

    default:
      return json(400, { error: "Unknown action." });
  }
};

// The homeowner's pick on /design/. No passcode: the long random job id is the key, same as the page itself.
async function favorite(req, body) {
  if (!validId(body.id) || !TIERS.includes(body.tier)) return json(400, { error: "Bad request." });
  const job = await fullJob(body.id);
  if (!job || !job.plan || !TIERS.every((t) => job.images[t])) return json(404, { error: "This design isn't ready yet." });
  const prev = job.favorite;
  if (prev && prev.tier === body.tier) return json(200, { ok: true, tier: body.tier });
  const at = new Date().toISOString();
  const history = [...((prev && prev.history) || []), { tier: body.tier, at }].slice(-20);
  await setJson(`choice/${body.id}`, { tier: body.tier, at, history });

  const hook = String(process.env.GHL_FAVORITE_WEBHOOK || "").trim();
  if (/^https:\/\//.test(hook)) {
    const origin = new URL(req.url).origin;
    const r = job.ranges ? job.ranges[body.tier] : null;
    const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
    try {
      await fetch(hook, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          event: "design_favorite",
          client: job.client,
          first_name: (job.client || "").split(" ")[0],
          favorite: LABEL[body.tier],
          changed_from: prev ? LABEL[prev.tier] : "",
          range_low: r ? r[0] : null,
          range_high: r ? r[1] : null,
          range_text: r ? `${money(r[0])}–${money(r[1])}` : "",
          design_title: job.plan.title || "",
          design_link: `${origin}/design/?id=${job.id}`,
          studio_link: `${origin}/studio/#job=${job.id}`,
          at,
        }),
        signal: AbortSignal.timeout(5000),
      });
    } catch (e) {
      console.log("favorite webhook failed", e && e.message);
    }
  }
  return json(200, { ok: true, tier: body.tier });
}

export const config = { path: "/api/studio" };
