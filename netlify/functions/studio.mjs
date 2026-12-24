// /api/studio : the phone design studio's data API.
// Private actions (POST, need the STUDIO_PASSCODE set in Netlify): check, list, get, create, import, replan, pick,
// rate, lessons, setLessons (the 1-10 rating loop; studio-learn-background.mjs turns ratings into lessons).
// Public reads (GET, by unguessable job id, used by the client page /design/): ?share=, ?img=, ?photo=
// Public write (POST action "favorite", by unguessable job id): the homeowner taps the design they like
// to ask for its price, then can star it (1-5) and leave a comment on it. Saved in choice/<id> and sent to GHL_FAVORITE_WEBHOOK (a GHL Inbound Webhook) if set.
// Public write (POST action "opened"): the client page counts each open in views/<id> and alerts Jose on the first open
// (and again after 12+ quiet hours). Private action "sent": "Copy client link" marks the link sent (sent/<id>), which starts
// the 24-hour checks in studio-nudges.mjs. Jose's own "Open client page" link adds &me=1 and isn't counted.
// Landscaper handoff: private action "handoff" saves Jose's internal notes + prices to offer and makes an unguessable
// link /handoff/?t=<token>. Public reads ?handoff=<token>, ?himg=<token>/<tier>, ?hphoto=<token> show the landscaper the
// three designs, the homeowner's pick, stars and comment, the line items with ranges, and Jose's notes. No job id,
// and the client's full name and mobile only if Jose ticks "Show client contact". "New link" kills the old token.
// Yard assessment: /design/ also shows a written assessment (lib/studio-assess.mjs, Blobs assessment/<id>). ?share= starts one
// in studio-assess-background.mjs when it's missing or was written for an older plan; ?plant=<id> serves the plant photos.
// Landscaper samples: Jose marks one or more jobs as samples A, B, C… (private action "setSample", Blobs config/samples,
// meta.sample) to test which works best. Each company link /sample/?l=<company> sticks to one sample (ltags/<tag>.sample):
// picked when Jose makes the link, or the sample with the fewest links so far (a sheet link gets one the first time it's opened).
// The page shows no client name, favorites aren't saved, and each open is logged per company in lopens/<tag> with a
// "landscaper_opened" alert. "landscaperLinks" lists links with per-sample totals; "markReplied" ticks a company that replied.
// Landscaper jobs (the /landscape/ page, meta.kind "job", see lib/studio-job.mjs): a finished job from a landscaper's own site
// or Facebook, with a simpler version and an upgrade beside it. Same private actions with kind: "job" on list, create, import,
// lessons and setLessons, plus "putPicture" (use a picture made elsewhere). The landscaper's page is /your-job/?id=<id>:
// public read ?job=<id> and public write "wantOne" (they ask for the same on a bid, saved in choice/<id>).
// The slow work (AI plan + pictures) runs in studio-work-background.mjs.
import { store, getJson, setJson, readStatus, patchStatus, authOk, newId, validId, newToken, validToken } from "../lib/studio-store.mjs";
import { TIERS, LABEL, ranges } from "../lib/studio-prompts.mjs";
import { sendAlert, money, firstName } from "../lib/studio-alerts.mjs";
import { assessmentView, needsAssessment, planHash } from "../lib/studio-assess.mjs";
import { isJob, DRAWN, DEFAULT_AREA, cleanIdea } from "../lib/studio-job.mjs";
import { plantById, commonsThumb } from "../lib/assessment-library.mjs";

// Company name -> link tag, e.g. "Reno Rock & Turf" -> "reno-rock-turf". Same rule as the sheet formula.
const slugTag = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const tagName = (tag) => tag.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
const sampleLink = (origin, tag) => `${origin}/sample/${tag ? `?l=${tag}` : ""}`;
// [{ id, letter }] in the order they were added. Before several samples existed, config/sample held one id.
async function samplesList() {
  const c = await getJson("config/samples");
  if (Array.isArray(c)) return c.filter((x) => x && validId(x.id));
  const old = await getJson("config/sample");
  return old && validId(old.id) ? [{ id: old.id, letter: "A" }] : [];
}
async function allTags() {
  const { blobs } = await store().list({ prefix: "ltags/" });
  return (await Promise.all(blobs.map((b) => getJson(b.key)))).filter(Boolean);
}
// The sample with the fewest company links, so a test stays even.
function leastUsed(samples, tags) {
  const n = Object.fromEntries(samples.map((x) => [x.id, 0]));
  for (const t of tags) if (t.sample in n) n[t.sample]++;
  return samples.reduce((a, b) => (n[b.id] < n[a.id] ? b : a)).id;
}
// Which sample job a company's link shows. A link with no saved sample (e.g. made in the sheet) gets one now and keeps it.
async function sampleFor(l) {
  const samples = await samplesList();
  if (!samples.length) return null;
  const tag = slugTag(l);
  if (!tag) return samples[0].id;
  const t = await getJson(`ltags/${tag}`);
  if (t && samples.some((x) => x.id === t.sample)) return t.sample;
  // A link made before there were several samples (no sample saved) keeps showing the first one, as it did.
  const id = t && !t.sample ? samples[0].id : leastUsed(samples, await allTags());
  await setJson(`ltags/${tag}`, { tag, name: t ? t.name : tagName(tag), created: t ? t.created : new Date().toISOString(), ...(t || {}), sample: id });
  return id;
}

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
    ranges: meta.plan && !isJob(meta) ? ranges(meta.plan.tiers, meta.tierFrom) : null,
    favorite: await getJson(`choice/${id}`),
    views: await getJson(`views/${id}`),
    sent: await getJson(`sent/${id}`),
    assessment: assessStatus(await getJson(`assessment/${id}`), meta),
    handoffViews: await getJson(`handoffviews/${id}`),
    status,
    images: Object.fromEntries(TIERS.map((t) => [t, current(status, t)])),
  };
}

async function serveBlob(key, cache = "public, max-age=31536000, immutable") {
  const res = await store().getWithMetadata(key, { type: "arrayBuffer" });
  if (!res || !res.data) return new Response("Not found", { status: 404 });
  return new Response(res.data, {
    headers: { "content-type": (res.metadata && res.metadata.type) || "image/jpeg", "cache-control": cache },
  });
}

// For the Studio card: is there an assessment for the current plan, and is one being written?
function assessStatus(rec, meta) {
  if (!rec) return null;
  return { state: rec.state, at: rec.at, error: rec.error || null, current: Boolean(rec.data && meta.plan && rec.planHash === planHash(meta)), any: Boolean(rec.data),
    changes: (rec.changes || []).slice(-5), view: assessmentView(rec, meta) };
}

// Start writing a client's assessment in the background (server to server, with the Studio passcode from the environment).
async function kickAssessment(origin, id) {
  const pass = String(process.env.STUDIO_PASSCODE || "").trim();
  if (!pass) return false;
  try {
    const r = await fetch(`${origin}/.netlify/functions/studio-assess-background`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass, id }) });
    return r.ok || r.status === 202;
  } catch { return false; }
}

// The written assessment for a public page. Missing or written for an older plan: start one now. Returns [record, being written?].
async function ensureAssessment(origin, id, meta) {
  const rec = await getJson(`assessment/${id}`);
  let assessing = Boolean(rec && rec.state === "working" && (Date.now() - new Date(rec.at)) / 6e4 < 15);
  if (needsAssessment(rec, meta)) {
    await setJson(`assessment/${id}`, { ...(rec || {}), state: "working", error: null, at: new Date().toISOString(), workingFor: planHash(meta) });
    assessing = await kickAssessment(origin, id);
    if (!assessing) await setJson(`assessment/${id}`, { ...(rec || {}), state: "error", error: "Couldn't start the assessment.", at: new Date().toISOString() });
  }
  return [rec, assessing];
}

const decodeImage = (d) => {
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(d || ""));
  return m ? { type: `image/${m[1]}`, bytes: Buffer.from(m[2], "base64") } : null;
};

// Save a picture made elsewhere as the next version of one option (older versions are kept).
async function addPicture(id, tier, img, note) {
  const cur = (await getJson(`status/${id}/${tier}`)) || { versions: [] };
  const v = (cur.versions || []).reduce((m, x) => Math.max(m, x.v), 0) + 1;
  const key = `${id}/${tier}-${v}`;
  await store().set(`img/${key}`, img.bytes, { metadata: { type: img.type } });
  await patchStatus(id, tier, { state: "done", error: null, current: key, versions: [...(cur.versions || []), { v, key, note, at: new Date().toISOString() }] });
}

// What sets a landscaper job apart from a homeowner design.
const jobFields = (body) => (body.kind === "job" ? {
  kind: "job",
  area: String(body.area || "").trim().slice(0, 60) || DEFAULT_AREA,
  source: /^https?:\/\//.test(String(body.source || "").trim()) ? String(body.source).trim().slice(0, 300) : "",
} : {});
const kindOf = (body) => (body.kind === "job" ? "job" : "home");

// Plant photos for the assessment: fetched from Wikimedia Commons once, then served from our own store.
// <id> = the full-grown photo, <id>-young = the just-planted one (where there is one).
async function servePlant(name) {
  const young = /-young$/.test(name);
  const p = plantById[name.replace(/-young$/, "")];
  const photo = p && (young ? p.young : p.photo);
  if (!photo) return new Response("Not found", { status: 404 });
  const key = `plants/${name}`;
  const have = await store().getWithMetadata(key, { type: "arrayBuffer" });
  if (!have || !have.data || (have.metadata && have.metadata.file !== photo.file)) {
    // Wikimedia rate-limits bursts (a page asks for 10+ photos at once), so wait and try again a couple of times.
    let r = null;
    for (let i = 0; i < 3; i++) {
      r = await fetch(commonsThumb(photo), { headers: { "user-agent": "SeeYourYardReno/1.0 (https://seeyouryardreno.com) yard assessment plant photos" } });
      if (r.ok || (r.status !== 429 && r.status < 500)) break;
      await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
    }
    if (!r.ok) return new Response("Try again", { status: 503, headers: { "cache-control": "no-store", "retry-after": "3" } });
    const type = r.headers.get("content-type") || "image/jpeg";
    if (!/^image\//.test(type)) return new Response("Not found", { status: 404 });
    await store().set(key, Buffer.from(await r.arrayBuffer()), { metadata: { type, file: photo.file } });
  }
  return serveBlob(key, "public, max-age=604800");
}

// token -> job id, only while that token is still the job's current handoff link.
async function handoffJobId(token) {
  if (!validToken(token)) return null;
  const h = await getJson(`handoff/${token}`);
  if (!h || !validId(h.id)) return null;
  const meta = await getJson(`meta/${h.id}`);
  return meta && meta.handoff && meta.handoff.token === token ? h.id : null;
}

function cleanHandoff(b, prev) {
  const offer = Object.fromEntries(TIERS.map((t) => [t, String((b.offer && b.offer[t]) || "").trim().slice(0, 80)]));
  return {
    ...(prev || {}),
    notes: String(b.notes || "").replace(/\s+$/, "").slice(0, 3000),
    offer,
    landscaper: String(b.landscaper || "").trim().slice(0, 60),
    showContact: Boolean(b.showContact),
    saved: new Date().toISOString(),
  };
}

// What the landscaper sees. Prices are estimates from the plan; offer = what Jose suggests they offer.
function handoffView(job, token) {
  const h = job.handoff || {};
  const fav = job.favorite;
  const contact = Boolean(h.showContact);
  const img = (t) => (job.images[t] ? `/api/studio?himg=${token}/${t}&v=${encodeURIComponent(job.images[t].split("/").pop())}` : null);
  return {
    client: contact ? job.client || "" : (job.client || "").split(" ")[0],
    phone: contact ? job.phone || "" : "",
    side: job.side,
    title: (job.plan && job.plan.title) || "",
    created: job.created,
    landscaper: h.landscaper || "",
    notes: h.notes || "",
    offer: h.offer || {},
    asked: { styles: job.styles || [], likes: job.likes || [], dislikes: job.dislikes || [], budget: job.budget || "" },
    photo: `/api/studio?hphoto=${token}`,
    images: Object.fromEntries(TIERS.map((t) => [t, img(t)])),
    favorite: fav ? { tier: fav.tier, at: fav.at, stars: fav.stars || 0, comment: fav.comment || "", changes: (fav.history || []).map((x) => ({ tier: x.tier, at: x.at })) } : null,
    opened: job.views ? { count: job.views.count || 0, last: job.views.last } : null,
    tierFrom: job.tierFrom || {},
    ranges: job.ranges,
    pitch: (job.plan && job.plan.pitch) || {},
    assumptions: (job.plan && job.plan.assumptions) || [],
    items: Object.fromEntries(TIERS.map((t) => [t, ((job.plan && job.plan.tiers[t]) || []).map((l) => ({ name: l.name, qty: l.qty, unit: l.unit, range: l.range, price: l.price }))])),
  };
}

function cleanPlan(p) {
  p = p || {};
  const num = (v) => Math.max(0, Math.round(Number(v) || 0));
  const tiers = Object.fromEntries(TIERS.map((t) => [t, (Array.isArray(p.tiers && p.tiers[t]) ? p.tiers[t] : []).slice(0, 20).map((l) => {
    const range = Array.isArray(l.range) && l.range.length === 2 ? [num(l.range[0]), num(l.range[1])] : null;
    return {
      id: null, name: String(l.name || "Item").slice(0, 80), unit: String(l.unit || "job").slice(0, 16), group: "Custom",
      qty: num(l.qty) || 1, rate: num(l.rate), price: num(l.price) || (range ? Math.round((range[0] + range[1]) / 2) : 0),
      range, look: l.look ? String(l.look).slice(0, 400) : null, where: l.where ? String(l.where).slice(0, 300) : undefined,
    };
  })]));
  return {
    tiers, title: String(p.title || "").slice(0, 60), area: null,
    assumptions: (Array.isArray(p.assumptions) ? p.assumptions : []).slice(0, 6).map((s) => String(s).slice(0, 160)),
    pitch: Object.fromEntries(TIERS.map((t) => [t, String((p.pitch && p.pitch[t]) || "").slice(0, 160)])),
    picture: Object.fromEntries(TIERS.map((t) => [t, String((p.picture && p.picture[t]) || "").slice(0, 1200)])),
    scene: String(p.scene || "").slice(0, 800),
  };
}
// Which picture each option is drawn from, e.g. { better: "photo", best: "good" } (see baseOf in studio-prompts.mjs).
const cleanFrom = (f) => Object.fromEntries(["better", "best"].filter((t) => f && ["photo", ...TIERS].includes(f[t])).map((t) => [t, f[t]]));
const cleanNotes = (n) => Object.fromEntries(TIERS.map((t) => [t, String((n && n[t]) || "").slice(0, 1500)]));

export default async (req) => {
  const url = new URL(req.url);

  if (req.method === "GET") {
    const img = url.searchParams.get("img");
    if (img) {
      const [id, name] = img.split("/");
      if (!validId(id) || !/^(good|better|best)-\d{1,3}$/.test(name || "")) return new Response("Not found", { status: 404 });
      return serveBlob(`img/${id}/${name}`);
    }
    const plant = url.searchParams.get("plant");
    if (plant) return servePlant(plant);
    const photo = url.searchParams.get("photo");
    if (photo) return validId(photo) ? serveBlob(`photo/${photo}`) : new Response("Not found", { status: 404 });
    // Landscaper handoff (by handoff token, never the job id).
    const hi = url.searchParams.get("himg");
    if (hi) {
      const [tok, tier] = hi.split("/");
      const id = TIERS.includes(tier) ? await handoffJobId(tok) : null;
      const s = id ? await getJson(`status/${id}/${tier}`) : null;
      return s && s.current ? serveBlob(`img/${s.current}`, "private, max-age=86400") : new Response("Not found", { status: 404 });
    }
    const hp = url.searchParams.get("hphoto");
    if (hp) {
      const id = await handoffJobId(hp);
      return id ? serveBlob(`photo/${id}`, "private, max-age=86400") : new Response("Not found", { status: 404 });
    }
    const ho = url.searchParams.get("handoff");
    if (ho) {
      const id = await handoffJobId(ho);
      const job = id ? await fullJob(id) : null;
      if (!job || !job.plan) return json(404, { error: "This link isn't active." });
      if (url.searchParams.get("me") !== "1") {
        const prev = job.handoffViews;
        await setJson(`handoffviews/${id}`, { first: prev ? prev.first : new Date().toISOString(), last: new Date().toISOString(), count: ((prev && prev.count) || 0) + 1 });
      }
      return json(200, handoffView(job, ho));
    }
    // The landscaper's page /your-job/?id=<id>: their job, a simpler version, an upgrade, and the bid assessment. No prices or notes.
    const jid = url.searchParams.get("job");
    if (jid) {
      const job = validId(jid) ? await fullJob(jid) : null;
      if (!job || !isJob(job) || !job.plan || !TIERS.every((t) => job.images[t])) return json(404, { error: "This page isn't ready yet." });
      const meta = await getJson(`meta/${jid}`);
      const [rec, assessing] = await ensureAssessment(url.origin, jid, meta);
      return json(200, { company: job.client, side: job.side, images: job.images, pitch: job.plan.pitch || {}, assessment: assessmentView(rec, meta), assessing, wants: Boolean(job.favorite) });
    }
    let share = url.searchParams.get("share");
    if (share === "sample") share = await sampleFor(url.searchParams.get("l"));
    if (share && validId(share)) {
      const job = await fullJob(share);
      if (!job || isJob(job) || !job.plan || !TIERS.every((t) => job.images[t])) return json(404, { error: "This design isn't ready yet." });
      // The written yard assessment (no prices). Missing or written for an older plan: start one now.
      const meta = await getJson(`meta/${share}`);
      const [rec, assessing] = await ensureAssessment(url.origin, share, meta);
      // Only what the homeowner should see: no notes and no prices. They pick a favorite to ask for its price.
      // The landscaper sample shows no name and no pick.
      const sample = Boolean(meta.sample);
      return json(200, {
        sample,
        assessment: assessmentView(rec, meta),
        assessing,
        client: sample ? "" : (job.client || "").split(" ")[0],
        side: job.side,
        photo: job.photo,
        images: job.images,
        favorite: !sample && job.favorite ? job.favorite.tier : null,
        stars: !sample && job.favorite ? job.favorite.stars || 0 : 0,
        comment: !sample && job.favorite ? job.favorite.comment || "" : "",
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
  if (body.action === "wantOne") return wantOne(req, body);
  if (body.action === "opened") return opened(req, body);
  if (!String(process.env.STUDIO_PASSCODE || "").trim()) return json(503, { error: "This deploy doesn't have STUDIO_PASSCODE yet. In Netlify, give it a value for Deploy Previews (or all contexts) with Functions scope, then redeploy." });
  if (!authOk(req.headers.get("x-studio-pass"))) return json(401, { error: "Wrong passcode." });

  switch (body.action) {
    case "check":
      return json(200, { ok: true, gemini: Boolean(process.env.GEMINI_API_KEY), claude: Boolean(process.env.ANTHROPIC_API_KEY) });

    case "list": {
      const { blobs } = await store().list({ prefix: "meta/" });
      const metas = (await Promise.all(blobs.map((b) => getJson(b.key)))).filter((m) => m && (isJob(m) ? "job" : "home") === kindOf(body));
      metas.sort((a, b) => (a.created < b.created ? 1 : -1));
      // Every client stays saved (no expiry, no delete). Search by name or job title, 30 at a time.
      const q = String(body.q || "").trim().toLowerCase().slice(0, 60);
      const found = q ? metas.filter((m) => `${m.client} ${m.plan ? m.plan.title : ""} ${m.notes || ""}`.toLowerCase().includes(q)) : metas;
      const offset = Math.max(0, Number(body.offset) || 0);
      const page = found.slice(offset, offset + 30);
      const jobs = await Promise.all(page.map(async (m) => {
        const [good, fav, views] = await Promise.all([getJson(`status/${m.id}/good`), getJson(`choice/${m.id}`), isJob(m) ? getJson(`views/${m.id}`) : null]);
        return { opens: views ? views.count || 0 : 0, wants: Boolean(isJob(m) && fav), favorite: fav && !isJob(m) ? fav.tier : null, favNote: Boolean(fav && fav.comment), id: m.id, client: m.client, created: m.created, title: m.plan ? m.plan.title : "", pick: Boolean(m.ideas && !m.plan), thumb: good && good.current && !isJob(m) ? `/api/studio?img=${good.current}` : `/api/studio?photo=${m.id}` };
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
        ...jobFields(body),
      };
      await setJson(`meta/${id}`, meta);
      // A landscaper job's middle option is the photo itself.
      if (isJob(meta)) await addPicture(id, "better", { bytes, type: `image/${m[1]}` }, "Their photo");
      return json(200, { id });
    }

    // Add a client in one go with a hand-written plan (line items + ranges + per-option picture notes),
    // and optionally the three finished pictures. It then works like any studio client (retry, client link).
    case "import": {
      const photo = decodeImage(body.photo);
      const imgs = Object.fromEntries(TIERS.map((t) => [t, decodeImage(body.images && body.images[t])]));
      if (body.kind === "job") imgs.better = photo; // the middle option is always their own photo
      // Pictures are optional: without them the studio draws them from the plan (start the worker after this).
      const withPictures = TIERS.every((t) => imgs[t]);
      if (!photo) return json(400, { error: "Send the yard photo." });
      const id = newId();
      await store().set(`photo/${id}`, photo.bytes, { metadata: { type: photo.type } });
      const at = new Date().toISOString();
      for (const t of TIERS) {
        if (!withPictures && !(body.kind === "job" && t === "better")) { await setJson(`status/${id}/${t}`, { state: "idle", versions: [], at }); continue; }
        const key = `${id}/${t}-1`;
        await store().set(`img/${key}`, imgs[t].bytes, { metadata: { type: imgs[t].type } });
        await setJson(`status/${id}/${t}`, { state: "done", current: key, versions: [{ v: 1, key, note: "Imported", at }], at });
      }
      await setJson(`status/${id}/plan`, { state: "done", versions: [], at });
      await setJson(`meta/${id}`, {
        id, created: at,
        client: String(body.client || "").trim().slice(0, 60) || "New client",
        side: body.side === "front" ? "front" : "back",
        styles: (Array.isArray(body.styles) ? body.styles : []).map((s) => String(s).slice(0, 40)).slice(0, 8),
        notes: String(body.notes || "").slice(0, 1500),
        budget: String(body.budget || "").slice(0, 40),
        photoW: Number(body.w) || 1600, photoH: Number(body.h) || 1200,
        // Standing picture instructions per option, used on every draw of that option (retry notes add on top).
        tierNotes: cleanNotes(body.tierNotes),
        tierFrom: cleanFrom(body.tierFrom),
        plan: cleanPlan(body.plan),
        ...jobFields(body),
      });
      return json(200, { id });
    }

    // Swap an existing client's plan for a hand-written one (line items + ranges + per-option picture notes).
    // The old plan is kept in meta.oldPlans and every picture version stays. Then start the worker for new pictures.
    case "replan": {
      if (!validId(body.id)) return json(400, { error: "Bad job id." });
      const meta = await getJson(`meta/${body.id}`);
      if (!meta) return json(404, { error: "Job not found." });
      if (meta.plan) meta.oldPlans = [...(meta.oldPlans || []), meta.plan].slice(-10);
      meta.plan = cleanPlan(body.plan);
      meta.tierNotes = cleanNotes(body.tierNotes);
      meta.tierFrom = cleanFrom(body.tierFrom);
      await setJson(`meta/${body.id}`, meta);
      await patchStatus(body.id, "plan", { state: "done", error: null });
      return json(200, { ok: true });
    }

    // Jose copied the client link to text it: this starts the 24-hour checks (the first copy's time counts).
    case "sent": {
      const meta = validId(body.id) ? await getJson(`meta/${body.id}`) : null;
      if (!meta) return json(400, { error: "Bad request." });
      // Client's mobile (optional): sent with every alert so GHL can match the contact and text them.
      if ("phone" in body) {
        const d = String(body.phone || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
        const phone = d.length === 10 ? "+1" + d : "";
        if (phone !== (meta.phone || "")) await setJson(`meta/${body.id}`, { ...meta, phone });
      }
      const prev = await getJson(`sent/${body.id}`);
      const now = new Date().toISOString();
      const next = prev ? { ...prev, last: now, copies: (prev.copies || 1) + 1 } : { at: now, last: now, copies: 1 };
      await setJson(`sent/${body.id}`, next);
      return json(200, { ok: true, sent: next });
    }

    // Landscaper handoff: save Jose's notes / offer prices / contact switch, and make the link if there isn't one.
    // newLink: true makes a fresh token; the old link stops working at once.
    case "handoff": {
      const meta = validId(body.id) ? await getJson(`meta/${body.id}`) : null;
      if (!meta) return json(400, { error: "Bad request." });
      const prev = meta.handoff || null;
      const next = cleanHandoff(body, prev);
      if (!prev || !prev.token || body.newLink) {
        next.token = newToken();
        next.created = new Date().toISOString();
        await setJson(`handoff/${next.token}`, { id: body.id, at: next.created });
        if (prev && prev.token) await store().delete(`handoff/${prev.token}`);
        await setJson(`handoffviews/${body.id}`, null);
      }
      await setJson(`meta/${body.id}`, { ...meta, handoff: next });
      return json(200, { handoff: next });
    }

    // Clear a client's open count (e.g. Jose opened the link himself by mistake).
    // Add this job to the landscaper samples (on) as the next letter, or take it out (off). Links that showed a
    // removed sample move to another one the next time they're opened.
    case "setSample": {
      const meta = validId(body.id) ? await getJson(`meta/${body.id}`) : null;
      if (!meta) return json(400, { error: "Bad request." });
      let samples = (await samplesList()).filter((x) => x.id !== body.id);
      if (body.on) {
        const used = new Set(samples.map((x) => x.letter));
        const letter = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").find((c) => !used.has(c)) || "?";
        samples = [...samples, { id: body.id, letter }];
      }
      await setJson("config/samples", samples);
      await setJson(`meta/${body.id}`, { ...meta, sample: Boolean(body.on) });
      const me = samples.find((x) => x.id === body.id);
      return json(200, { ok: true, sample: Boolean(body.on), letter: me ? me.letter : null });
    }

    // Save a company's link with the sample it shows ("auto" or missing = the sample with the fewest links).
    case "addLandscaper": {
      const name = String(body.name || "").trim().slice(0, 80);
      const tag = slugTag(name);
      if (!tag) return json(400, { error: "Type the company name first." });
      const samples = await samplesList();
      if (!samples.length) return json(400, { error: "Set a landscaper sample first: open a client and tap “Use as landscaper sample”." });
      const prev = await getJson(`ltags/${tag}`);
      const picked = samples.find((x) => x.id === body.sample);
      const keep = prev ? (samples.some((x) => x.id === prev.sample) ? prev.sample : !prev.sample ? samples[0].id : null) : null;
      const sample = picked ? picked.id : keep || leastUsed(samples, await allTags());
      await setJson(`ltags/${tag}`, { ...(prev || {}), tag, name: prev ? prev.name : name, created: prev ? prev.created : new Date().toISOString(), sample });
      const letter = samples.find((x) => x.id === sample).letter;
      return json(200, { tag, name: prev ? prev.name : name, letter, existed: Boolean(prev), link: sampleLink(new URL(req.url).origin, tag) });
    }

    // Tick (or untick) that a company replied, so each sample shows its reply rate.
    case "markReplied": {
      const tag = slugTag(body.tag);
      if (!tag) return json(400, { error: "Bad request." });
      const prev = await getJson(`ltags/${tag}`);
      await setJson(`ltags/${tag}`, { tag, name: tagName(tag), created: new Date().toISOString(), ...(prev || {}), replied: body.on ? new Date().toISOString() : null });
      return json(200, { ok: true });
    }

    // Every company link: who opened the sample, how often, and when. Opened ones first, latest open on top.
    case "landscaperLinks": {
      const origin = new URL(req.url).origin;
      const [samples, tags, opensL] = await Promise.all([samplesList(), allTags(), store().list({ prefix: "lopens/" })]);
      const letterOf = Object.fromEntries(samples.map((x) => [x.id, x.letter]));
      const rows = {};
      for (const t of tags) rows[t.tag] = { tag: t.tag, name: t.name, created: t.created, sample: t.sample, replied: t.replied || null };
      for (const o of (await Promise.all(opensL.blobs.map((b) => getJson(b.key)))).filter(Boolean)) {
        rows[o.tag] = { ...(rows[o.tag] || { tag: o.tag, name: o.name, sample: o.sample }), opens: { first: o.first, last: o.last, count: o.count } };
      }
      const list = Object.values(rows).map((r) => ({ ...r, letter: letterOf[r.sample] || "", link: sampleLink(origin, r.tag === "no-name" ? "" : r.tag) }));
      list.sort((a, b) => (a.opens ? 0 : 1) - (b.opens ? 0 : 1) || String((b.opens && b.opens.last) || b.created || "").localeCompare(String((a.opens && a.opens.last) || a.created || "")));
      // Per-sample totals for the test (company links only, not the no-name link).
      const stats = await Promise.all(samples.map(async (x) => {
        const meta = await getJson(`meta/${x.id}`);
        const mine = list.filter((r) => r.sample === x.id && r.tag !== "no-name");
        return { id: x.id, letter: x.letter, client: meta ? meta.client : "", title: meta && meta.plan ? meta.plan.title : "",
          links: mine.length, opened: mine.filter((r) => r.opens).length, replied: mine.filter((r) => r.replied).length };
      }));
      return json(200, { samples: stats, links: list });
    }

    case "resetLandscaperOpens": {
      const tag = slugTag(body.tag);
      if (!tag) return json(400, { error: "Bad request." });
      await setJson(`lopens/${tag}`, null);
      return json(200, { ok: true });
    }

    case "resetViews": {
      if (!validId(body.id)) return json(400, { error: "Bad request." });
      await setJson(`views/${body.id}`, null);
      return json(200, { ok: true });
    }

    // Use a picture made elsewhere (e.g. drawn by hand) as the new version of one option.
    case "putPicture": {
      const meta = validId(body.id) ? await getJson(`meta/${body.id}`) : null;
      if (!meta || !TIERS.includes(body.tier) || (isJob(meta) && !DRAWN.includes(body.tier))) return json(400, { error: "Bad request." });
      const img = decodeImage(body.photo);
      if (!img) return json(400, { error: "Add a picture first." });
      if (img.bytes.length > 4_500_000) return json(413, { error: "That picture is too big. Try another one." });
      await addPicture(body.id, body.tier, img, "Your own picture");
      await setJson(`meta/${body.id}`, { ...meta, picsRev: (meta.picsRev || 0) + 1 });
      return json(200, { ok: true });
    }

    // The upgrade Jose picked, edited or wrote himself (landscaper jobs). The worker draws it next.
    case "chooseIdea": {
      const meta = validId(body.id) ? await getJson(`meta/${body.id}`) : null;
      const chosen = cleanIdea(body.idea);
      if (!isJob(meta) || !chosen.what) return json(400, { error: "Pick an idea or write your own first." });
      await setJson(`meta/${body.id}`, { ...meta, ideas: { list: [], ...meta.ideas, chosen } });
      return json(200, { ok: true });
    }

    // Go back to an earlier version of one picture (every version is kept).
    case "pick": {
      if (!validId(body.id) || !TIERS.includes(body.tier)) return json(400, { error: "Bad request." });
      const s = await getJson(`status/${body.id}/${body.tier}`);
      const want = `${body.id}/${body.tier}-${Number(body.v)}`;
      if (!s || !(s.versions || []).some((v) => v.key === want)) return json(404, { error: "That version isn't there." });
      await patchStatus(body.id, body.tier, { current: want });
      const meta = await getJson(`meta/${body.id}`);
      if (isJob(meta) && want !== s.current) await setJson(`meta/${body.id}`, { ...meta, picsRev: (meta.picsRev || 0) + 1 });
      return json(200, { ok: true });
    }

    // Jose rates one picture version 1-10 (+ optional note). Saved on the version and in ratings/<id>/<tier>-<v>
    // with the prompt that drew it, so studio-learn-background.mjs can learn what scores high and low.
    case "rate": {
      if (!validId(body.id) || !TIERS.includes(body.tier)) return json(400, { error: "Bad request." });
      const score = Math.round(Number(body.score));
      if (!(score >= 1 && score <= 10)) return json(400, { error: "Pick a score from 1 to 10." });
      const note = String(body.note || "").trim().slice(0, 500);
      const s = await getJson(`status/${body.id}/${body.tier}`);
      const v = Number(body.v);
      const ver = s && (s.versions || []).find((x) => x.v === v);
      if (!ver) return json(404, { error: "That version isn't there." });
      const meta = await getJson(`meta/${body.id}`);
      const at = new Date().toISOString();
      await patchStatus(body.id, body.tier, { versions: s.versions.map((x) => (x.v === v ? { ...x, score, rating: note } : x)) });
      await setJson(`${isJob(meta) ? "job-ratings" : "ratings"}/${body.id}/${body.tier}-${v}`, {
        id: body.id, tier: body.tier, v, score, note, at,
        client: meta ? meta.client : "", side: meta ? meta.side : "",
        likes: (meta && meta.likes) || [], dislikes: (meta && meta.dislikes) || [],
        items: meta && meta.plan ? (meta.plan.tiers[body.tier] || []).map((l) => l.look || l.name).slice(0, 20) : [],
        retryNote: ver.note || "", prompt: ver.prompt || "",
      });
      return json(200, { ok: true });
    }

    // What the studio has learned so far, plus how many ratings it learned from.
    case "lessons": {
      const { blobs } = await store().list({ prefix: body.kind === "job" ? "job-ratings/" : "ratings/" });
      return json(200, { lessons: (await getJson(body.kind === "job" ? "learn/job-lessons" : "learn/lessons")) || null, ratings: blobs.length });
    }

    // Hand-edit the lessons (from the studio page or a Claude session). Old ones are kept in learn/history/.
    case "setLessons": {
      const clean = (a) => (Array.isArray(a) ? a : []).map((x) => String(x).trim().slice(0, 240)).filter(Boolean).slice(0, 10);
      const l = body.lessons || {};
      const key = body.kind === "job" ? "learn/job-lessons" : "learn/lessons";
      const old = await getJson(key);
      if (old) await setJson(`${body.kind === "job" ? "learn/job-history" : "learn/history"}/${old.at || Date.now()}`, old);
      const next = { all: clean(l.all), good: clean(l.good), better: clean(l.better), best: clean(l.best), at: new Date().toISOString(), by: "hand", from: old ? old.from || 0 : 0 };
      await setJson(key, next);
      return json(200, { lessons: next });
    }

    default:
      return json(400, { error: "Unknown action." });
  }
};

// The homeowner's pick on /design/. No passcode: the long random job id is the key, same as the page itself.
async function favorite(req, body) {
  if (!validId(body.id) || !TIERS.includes(body.tier)) return json(400, { error: "Bad request." });
  const job = await fullJob(body.id);
  if (!job || isJob(job) || !job.plan || !TIERS.every((t) => job.images[t])) return json(404, { error: "This design isn't ready yet." });
  // The landscaper sample: a tap is only a try-out, nothing is saved or sent.
  if (job.sample) return json(200, { ok: true, tier: body.tier, stars: 0, comment: "", sample: true });
  const prev = job.favorite;
  const same = Boolean(prev && prev.tier === body.tier);
  // Stars and comment belong to the design they picked; switching designs starts them fresh.
  const stars = "stars" in body ? Math.max(0, Math.min(5, Math.round(Number(body.stars) || 0))) : same ? prev.stars || 0 : 0;
  const comment = "comment" in body ? String(body.comment || "").replace(/\s+$/, "").slice(0, 800) : same ? prev.comment || "" : "";
  if (same && stars === (prev.stars || 0) && comment === (prev.comment || "")) return json(200, { ok: true, tier: body.tier, stars, comment });
  const at = new Date().toISOString();
  const history = same ? prev.history || [] : [...((prev && prev.history) || []), { tier: body.tier, at }].slice(-20);
  await setJson(`choice/${body.id}`, { tier: body.tier, at, stars, comment, history });

  const first = firstName(job);
  job.favorite = { tier: body.tier, stars, comment };
  const r = job.ranges ? job.ranges[body.tier] : null;
  const msg = same
    ? `${first} ${stars ? `gave ${LABEL[body.tier]} ${stars}/5 stars` : `updated their note on ${LABEL[body.tier]}`}${comment ? `: "${comment}"` : ""}`
    : `${first} picked ${LABEL[body.tier]}${r ? ` (est. ${money(r[0])}–${money(r[1])})` : ""}${prev ? `, changed from ${LABEL[prev.tier]}` : ""}. Send the price text.`;
  await sendAlert(new URL(req.url).origin, job, same ? "design_comment" : "design_favorite", msg, { changed_from: prev && !same ? LABEL[prev.tier] : "" });
  return json(200, { ok: true, tier: body.tier, stars, comment });
}

// The client page was opened (not by Jose: his preview link has &me=1). Counts every open; alerts on the first one,
// and again when they come back after 12+ quiet hours.
async function opened(req, body) {
  if (body.id === "sample") body.id = await sampleFor(body.l);
  if (!validId(body.id)) return json(400, { error: "Bad request." });
  const job = await fullJob(body.id);
  if (!job || !job.plan) return json(404, { error: "Not found." });
  // Jose's own opens (a browser that's signed in to the Studio sends the passcode) aren't counted.
  if (authOk(body.pass)) return json(200, { ok: true, me: true });
  if (job.sample) return landscaperOpened(req, body);
  const now = new Date();
  const prev = job.views;
  const quietMin = prev ? (now - new Date(prev.last)) / 6e4 : Infinity;
  await setJson(`views/${body.id}`, { first: prev ? prev.first : now.toISOString(), last: now.toISOString(), count: ((prev && prev.count) || 0) + 1 });
  const first = firstName(job);
  const origin = new URL(req.url).origin;
  if (isJob(job)) {
    const count = ((prev && prev.count) || 0) + 1;
    if (quietMin >= 10) await jobAlert(origin, job, "landscaper_opened", `${job.client} ${prev ? `opened their job page again (${count} times).` : "just opened their job page."}`, count);
    return json(200, { ok: true });
  }
  // Alert on every open, except a reload within 10 minutes of the last one.
  if (!prev) await sendAlert(origin, job, "design_opened", `${first} just opened their yard designs.`, { open_count: 1 });
  else if (quietMin >= 10) await sendAlert(origin, job, "design_opened", `${first} opened their yard designs again (${prev.count + 1} times)${job.favorite ? `, picked ${LABEL[job.favorite.tier]}` : ", no pick yet"}.`, { open_count: prev.count + 1 });
  return json(200, { ok: true });
}

// Alerts about a landscaper's own job page. Same fields as the sample link alerts.
const jobAlert = (origin, job, event, message, count) => sendAlert(origin, { client: job.client, id: "" }, event, message, {
  landscaper: job.client, first_name: "", open_count: count,
  design_link: `${origin}/your-job/?id=${job.id}`, studio_link: `${origin}/landscape/#job=${job.id}`,
});

// The landscaper tapped "Do this for my next bid" on /your-job/, and maybe left a note. No passcode: the long random id is the key.
async function wantOne(req, body) {
  const job = validId(body.id) ? await fullJob(body.id) : null;
  if (!job || !isJob(job) || !job.plan) return json(404, { error: "This page isn't ready yet." });
  if (authOk(body.pass)) return json(200, { ok: true, me: true }); // Jose trying it out
  const comment = String(body.comment || "").trim().slice(0, 800);
  const prev = job.favorite;
  if (prev && (!comment || comment === prev.comment)) return json(200, { ok: true });
  await setJson(`choice/${body.id}`, { wants: true, at: new Date().toISOString(), comment: comment || (prev && prev.comment) || "" });
  await jobAlert(new URL(req.url).origin, job, "landscaper_interested", `${job.client} ${prev ? "added a note" : "wants 3 options for their next bid"}${comment ? `: "${comment}"` : "."}`, (job.views && job.views.count) || 0);
  return json(200, { ok: true });
}

export const config = { path: "/api/studio" };

// A landscaper opened the sample (/sample/?l=<company>). Logged per company; alert unless it's a reload within 10 minutes.
async function landscaperOpened(req, body) {
  const tag = slugTag(body.l) || "no-name";
  const known = tag === "no-name" ? null : await getJson(`ltags/${tag}`);
  const name = known ? known.name : tag === "no-name" ? "Someone (link with no company name)" : tagName(tag);
  const prev = await getJson(`lopens/${tag}`);
  const now = new Date();
  const count = ((prev && prev.count) || 0) + 1;
  await setJson(`lopens/${tag}`, { tag, name, sample: body.id, first: prev ? prev.first : now.toISOString(), last: now.toISOString(), count });
  if (prev && (now - new Date(prev.last)) / 6e4 < 10) return json(200, { ok: true });
  const origin = new URL(req.url).origin;
  const letter = ((await samplesList()).find((x) => x.id === body.id) || {}).letter;
  const which = letter ? `sample ${letter}` : "your sample yard preview";
  const msg = count === 1 ? `${name} just opened ${which}.` : `${name} opened ${which} again (${count} times).`;
  await sendAlert(origin, { client: name, id: "" }, "landscaper_opened", msg, {
    landscaper: name, landscaper_tag: tag, first_name: "", open_count: count, sample: letter || "",
    design_link: sampleLink(origin, tag === "no-name" ? "" : tag), studio_link: `${origin}/studio/`,
  });
  return json(200, { ok: true });
}
