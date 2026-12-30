// /api/lawn : lawn care plans. Jose makes them at /lawn/ (Studio passcode), clients see /lawn-plan/?id=<id>.
// Public, by unguessable id: GET ?plan=<id>, GET ?img=<id>/<slot>-<v>, POST pick, POST opened.
// Private (x-studio-pass): list, get, create, save, putPicture, undoPicture, setDefaults. Drawing runs in lawn-draw-background.mjs.
import { authOk, newId, validId } from "../lib/studio-store.mjs";
import { sendAlert } from "../lib/studio-alerts.mjs";
import { TIERS, LABEL, KINDS, cleanKind, stockUrl, cleanPrices } from "../lib/lawn-plan.mjs";
import { store, SLOTS, getJson, setJson, getPic, patchPic, addPic } from "../lib/lawn-store.mjs";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const first = (m) => (m.client || "").split(" ")[0];
const imgUrl = (id, p) => (p.current ? `/api/lawn?img=${id}/${p.current}` : null);

function cleanPhone(v) {
  const d = String(v || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return d.length === 10 ? "+1" + d : "";
}
function decode(d) {
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(d || ""));
  if (!m) return null;
  const bytes = Buffer.from(m[2], "base64");
  return bytes.length && bytes.length <= 4_500_000 ? { type: `image/${m[1]}`, bytes } : null;
}
async function pictures(id) {
  return Object.fromEntries(await Promise.all(SLOTS.map(async (s) => {
    const p = await getPic(id, s);
    return [s, { first: p.versions.findIndex((x) => x.name === p.current) === 0, state: p.state, error: p.error || null, url: imgUrl(id, p), versions: p.versions.length, at: p.at || null }];
  })));
}
async function full(id) {
  const meta = await getJson(`meta/${id}`);
  if (!meta) return null;
  const [pics, pick, views] = await Promise.all([pictures(id), getJson(`pick/${id}`), getJson(`views/${id}`)]);
  const plan = { ...meta, pics, pick, views };
  return { ...plan, see: shown(plan) };
}
// The pictures a client sees: their own once all four are there. A plan started without a photo (meta.stock) shows the
// ready-made set instead, with no Today picture, and Jose can still swap in one of his own. null = not ready yet.
function shown(plan) {
  if (SLOTS.every((s) => plan.pics[s].url)) return { images: Object.fromEntries(SLOTS.map((s) => [s, plan.pics[s].url])), example: [] };
  if (!plan.stock) return null;
  const own = (t) => (plan.pics.today.url ? null : plan.pics[t].url);
  return { images: Object.fromEntries(TIERS.map((t) => [t, own(t) || stockUrl(plan.kind, t)])), example: TIERS.filter((t) => !own(t)) };
}
const alert = (req, plan, event, message) => {
  const origin = new URL(req.url).origin;
  return sendAlert(origin, { id: plan.id, client: plan.client, phone: plan.phone, favorite: plan.pick ? { tier: plan.pick.tier } : null }, event, message, {
    design_title: "Lawn care plan", design_link: `${origin}/lawn-plan/?id=${plan.id}`, studio_link: `${origin}/lawn/#${plan.id}`,
  });
};

export default async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET") {
    const img = url.searchParams.get("img");
    if (img) {
      const m = /^([a-z0-9]{12,24})\/((?:today|good|better|best)-\d{1,3})$/.exec(img);
      const r = m && (await store().getWithMetadata(`img/${m[1]}/${m[2]}`, { type: "arrayBuffer" }));
      if (!r || !r.data) return new Response("Not found", { status: 404 });
      return new Response(r.data, { headers: { "content-type": (r.metadata && r.metadata.type) || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
    }
    const id = url.searchParams.get("plan");
    const plan = validId(id) ? await full(id) : null;
    const see = plan && plan.see;
    if (!see) return json(404, { error: "This plan isn't ready yet." });
    // Only what the client should see: no phone, no last name.
    return json(200, {
      client: first(plan), each: cleanPrices(plan.each, plan.kind), w: plan.w, h: plan.h, pick: plan.pick ? plan.pick.tier : null,
      ...see, ...KINDS[cleanKind(plan.kind)],
    });
  }
  if (req.method !== "POST") return json(405, { error: "POST only" });
  let b;
  try { b = await req.json(); } catch { return json(400, { error: "Send JSON." }); }

  if (b.action === "pick" || b.action === "opened") {
    const plan = validId(b.id) ? await full(b.id) : null;
    if (!plan || !plan.see) return json(404, { error: "Not found." });
    const at = new Date().toISOString();
    if (b.action === "pick") {
      if (!TIERS.includes(b.tier)) return json(400, { error: "Bad request." });
      const prev = plan.pick;
      if (prev && prev.tier === b.tier) return json(200, { ok: true });
      // The prices they saw are saved with the pick, so a later price change doesn't rewrite what they agreed to.
      plan.pick = { tier: b.tier, at, each: cleanPrices(plan.each, plan.kind) };
      await setJson(`pick/${b.id}`, plan.pick);
      await alert(req, plan, "lawn_plan_pick", `${first(plan) || "A client"} picked the ${LABEL[b.tier]} lawn plan${prev ? `, changed from ${LABEL[prev.tier]}` : ""}. Text them to set the first visit.`);
      return json(200, { ok: true });
    }
    if (authOk(b.pass)) return json(200, { ok: true, me: true }); // Jose's own opens aren't counted
    const v = plan.views;
    await setJson(`views/${b.id}`, { first: v ? v.first : at, last: at, count: ((v && v.count) || 0) + 1 });
    if (!v || Date.now() - new Date(v.last) > 6e5) await alert(req, plan, "lawn_plan_opened", `${first(plan) || "A client"} opened their lawn care plan${v ? " again" : ""}.`);
    return json(200, { ok: true });
  }

  if (!String(process.env.STUDIO_PASSCODE || "").trim()) return json(503, { error: "This deploy doesn't have STUDIO_PASSCODE set in Netlify." });
  if (!authOk(req.headers.get("x-studio-pass"))) return json(401, { error: "Wrong passcode." });
  // Saved usual prices are shared by both kinds of plan: mowing and fertilizer cost the same on either one.
  const usual = async () => (await getJson("config/prices")) || {};
  const defaults = async () => { const u = await usual(); return Object.fromEntries(Object.keys(KINDS).map((k) => [k, cleanPrices(u, k)])); };
  const kinds = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, { label: v.label, services: v.services }]));

  if (b.action === "list") {
    const { blobs } = await store().list({ prefix: "meta/" });
    const metas = (await Promise.all(blobs.map((x) => getJson(x.key)))).filter(Boolean).sort((x, y) => (x.created < y.created ? 1 : -1));
    const plans = await Promise.all(metas.map(async (m) => {
      const [today, pick, views] = await Promise.all([getPic(m.id, "today"), getJson(`pick/${m.id}`), getJson(`views/${m.id}`)]);
      return { id: m.id, client: m.client, created: m.created, thumb: imgUrl(m.id, today) || (m.stock ? stockUrl(m.kind, "best") : null), pick: pick ? pick.tier : null, opens: views ? views.count : 0 };
    }));
    return json(200, { plans, kinds, defaults: await defaults() });
  }
  if (b.action === "setDefaults") {
    await setJson("config/prices", { ...(await usual()), ...cleanPrices(b.each, b.kind) });
    return json(200, { defaults: await defaults() });
  }
  if (b.action === "create") {
    const photo = decode(b.photo);
    if (b.photo && !photo) return json(400, { error: "That photo didn't work. Try a JPG or PNG." });
    const id = newId(), kind = cleanKind(b.kind);
    if (photo) await addPic(id, "today", photo.bytes, photo.type, "photo");
    await setJson(`meta/${id}`, { id, kind, stock: !photo, created: new Date().toISOString(), client: String(b.client || "").trim().slice(0, 60) || "New client", phone: cleanPhone(b.phone),
      each: cleanPrices({ ...(await usual()), ...(b.each || {}) }, kind), w: Number(b.w) || 1600, h: Number(b.h) || 1200 });
    return json(200, { id });
  }

  const meta = validId(b.id) ? await getJson(`meta/${b.id}`) : null;
  if (!meta) return json(404, { error: "Plan not found." });
  if (b.action === "save") {
    const kind = cleanKind(b.kind || meta.kind);
    await setJson(`meta/${b.id}`, { ...meta, kind, client: String(b.client || "").trim().slice(0, 60) || meta.client, phone: cleanPhone(b.phone), each: cleanPrices(b.each, kind) });
  } else if (b.action === "putPicture") {
    const photo = decode(b.photo);
    if (!SLOTS.includes(b.slot) || !photo) return json(400, { error: "That picture didn't work. Try a JPG or PNG." });
    await addPic(b.id, b.slot, photo.bytes, photo.type, "yours");
    if (b.slot === "today") await setJson(`meta/${b.id}`, { ...meta, w: Number(b.w) || meta.w, h: Number(b.h) || meta.h });
  } else if (b.action === "undoPicture") {
    if (!SLOTS.includes(b.slot)) return json(400, { error: "Bad request." });
    const p = await getPic(b.id, b.slot);
    const i = p.versions.findIndex((x) => x.name === p.current);
    // First of his own pictures on a plan with ready-made ones: undo goes back to the ready-made one.
    if (i === 0 && meta.stock && b.slot !== "today") await patchPic(b.id, b.slot, { current: null, state: "idle", error: null });
    else if (i < 1) return json(400, { error: "There's no earlier picture." });
    else await patchPic(b.id, b.slot, { current: p.versions[i - 1].name, state: "done", error: null });
  } else if (b.action !== "get") return json(400, { error: "Unknown action." });
  return json(200, { plan: await full(b.id), kinds, defaults: await defaults() });
};

export const config = { path: "/api/lawn" };
