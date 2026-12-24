// Background worker for the phone design studio (runs up to 15 minutes; the page polls /api/studio for progress).
// POST /.netlify/functions/studio-work-background
//   { pass, id, plan: "ideas" | "build" | "change" | undefined, request, tiers: ["good","better","best"], note }
// 1. Plan: Claude turns the client's wishes into Good / Better / Best line items with typical price ranges
//    (same prompt and model as /api/quote and the builder).
// 2. Pictures: Gemini draws each option, chained like make_previews.py: Good from the yard photo,
//    Better from the current Good picture, Best from the current Better picture.
//    "note" (Jose's special instructions) applies to the first picture in the list; the ones after it build on that.
// Landscaper jobs (/landscape/, meta.kind "job") plan and draw differently: see lib/studio-job.mjs. For them,
// plan "ideas" only brainstorms upgrades into meta.ideas; nothing is drawn until Jose picks one (action chooseIdea).
// Needs in Netlify: ANTHROPIC_API_KEY, GEMINI_API_KEY, STUDIO_PASSCODE.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import CATALOG from "../../builder/catalog.js";
import { store, getJson, setJson, patchStatus, authOk, validId } from "../lib/studio-store.mjs";
import { TIERS, LABEL, generationPrompt as basePrompt, nearestRatio, tasteText, baseOf } from "../lib/studio-prompts.mjs";
import { StudioPlan, planPrompt, toStudioPlan } from "../lib/studio-plan.mjs";
import { writeAssessment } from "../lib/studio-assess.mjs";
import { isJob, DRAWN, JobPlan, jobPlanPrompt, toJobPlan, jobPicturePrompt, JobIdeas, jobIdeasPrompt, tidyIdeas } from "../lib/studio-job.mjs";

const PLAN_MODEL = "claude-opus-5-5";
const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3-pro-image-preview";
const AREA = "Reno / Sparks, Nevada";

const RATES = Object.fromEntries(CATALOG.items.map((i) => [i.id, i.rate]));

// Claude looks at the yard photo and writes the plan: per option its items (with this yard's look and place),
// whether it adds to the option before it or replaces it, and the picture instructions (lib/studio-plan.mjs).
async function makePlan(meta, request, photo) {
  const client = new Anthropic();
  const current = request && meta.plan ? { scene: meta.plan.scene, tierFrom: meta.tierFrom, picture: meta.plan.picture,
    tiers: Object.fromEntries(TIERS.map((k) => [k, (meta.plan.tiers[k] || []).map((l) => ({ id: l.id, name: l.name, qty: l.qty, unit: l.unit, unit_price: l.rate, look: l.look, where: l.where }))])) } : null;
  const text = planPrompt({ meta: { ...meta, taste: tasteText(meta, false) }, catalog: CATALOG, rates: RATES, request, current });
  const content = [{ type: "image", source: { type: "base64", media_type: photo.mimeType, data: photo.data } }, { type: "text", text }];
  const res = await client.messages.parse({
    model: PLAN_MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(StudioPlan) },
    messages: [{ role: "user", content }],
  });
  if (!res.parsed_output) throw new Error("The AI couldn't build a plan from those notes. Add a little more detail and try again.");
  return toStudioPlan(res.parsed_output, CATALOG, RATES);
}

// Landscaper job (/landscape/): Claude plans a simpler version and an upgrade of the finished job, with no prices.
// Versions whose picture is already there (and isn't being redrawn) are shown to Claude, so the plan matches them.
async function makeJobPlan(meta, request, photo, drawing) {
  const have = [], pics = [];
  for (const t of DRAWN.filter((x) => !drawing.includes(x))) {
    const s = await getJson(`status/${meta.id}/${t}`);
    const pic = s && s.current ? await blobBase64(`img/${s.current}`) : null;
    if (pic) { have.push(t); pics.push(pic); }
  }
  const current = request && meta.plan ? { scene: meta.plan.scene, picture: meta.plan.picture, simpler: meta.plan.tiers.good, built: meta.plan.tiers.better, upgrade: meta.plan.tiers.best } : null;
  const res = await new Anthropic().messages.parse({
    model: PLAN_MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(JobPlan) },
    messages: [{ role: "user", content: [
      ...[photo, ...pics].map((p) => ({ type: "image", source: { type: "base64", media_type: p.mimeType, data: p.data } })),
      { type: "text", text: jobPlanPrompt({ meta, have, request, current }) },
    ] }],
  });
  if (!res.parsed_output) throw new Error("The AI couldn't plan this job. Add a note on what to simplify or upgrade and try again.");
  // Both versions are drawn from their photo.
  return { plan: toJobPlan(res.parsed_output), tierFrom: { good: "photo", better: "photo", best: "photo" } };
}

// Landscaper job, before anything is drawn: Claude reads the photo and brainstorms upgrades this homeowner would want.
// The idea Jose already chose stays in place until he picks another.
async function brainstorm(meta, request, photo) {
  const res = await new Anthropic().messages.parse({
    model: PLAN_MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(JobIdeas) },
    messages: [{ role: "user", content: [
      { type: "image", source: { type: "base64", media_type: photo.mimeType, data: photo.data } },
      { type: "text", text: jobIdeasPrompt(meta, { request, earlier: ((meta.ideas && meta.ideas.list) || []).map((i) => i.name) }) },
    ] }],
  });
  const ideas = res.parsed_output && tidyIdeas(res.parsed_output);
  if (!ideas || !ideas.list.length) throw new Error("No ideas came back for this photo. Try again, or write your own.");
  return ideas;
}

async function blobBase64(key) {
  const res = await store().getWithMetadata(key, { type: "arrayBuffer" });
  if (!res || !res.data) return null;
  return { data: Buffer.from(res.data).toString("base64"), mimeType: (res.metadata && res.metadata.type) || "image/jpeg" };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function draw(prompt, images, aspectRatio) {
  const key = String(process.env.GEMINI_API_KEY || "").trim(); // a pasted newline makes Google call the key invalid
  if (!key) throw new Error("GEMINI_API_KEY isn't set on this Netlify site. Add it in Site configuration > Environment variables, then redeploy.");
  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }, ...images.map((i) => ({ inlineData: i }))] }],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio } },
  });
  let last = "No picture came back.";
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${IMAGE_MODEL}:generateContent`, {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body,
    });
    const out = await res.json().catch(() => ({}));
    if (res.ok) {
      const parts = (out.candidates && out.candidates[0] && out.candidates[0].content && out.candidates[0].content.parts) || [];
      const img = parts.find((p) => p.inlineData && p.inlineData.data);
      if (img) return img.inlineData;
      last = "Google didn't send a picture back. Try again, maybe with simpler instructions.";
    } else if (res.status === 401 || res.status === 403 || /API key|API_KEY/i.test(JSON.stringify(out))) {
      const why = (out.error && out.error.message) || `error ${res.status}`;
      throw new Error(`Google refused the Gemini key (${why.slice(0, 160)}). Paste a fresh key from aistudio.google.com/apikey into GEMINI_API_KEY in Netlify.`);
    } else if (res.status === 402 || /billing|prepayment/i.test(JSON.stringify(out))) {
      throw new Error("Gemini credits ran out. Add credits in Google AI Studio (Billing), then retry.");
    } else if (res.status === 429 || res.status >= 500) {
      last = "Google is busy right now. Try again in a minute.";
    } else {
      throw new Error(`Google said: ${(out.error && out.error.message) || res.status}`.slice(0, 200));
    }
    await wait(4000 * attempt);
  }
  throw new Error(last);
}

export default async (req) => {
  let body;
  try { body = await req.json(); } catch { return; }
  if (!authOk(body.pass) || !validId(body.id)) return;
  const id = body.id;
  const metaKey = `meta/${id}`;
  let meta = await getJson(metaKey);
  if (!meta) return;
  // Every picture also follows the looks the homeowner liked / didn't like on the form,
  // and the lessons learned from Jose's 1-10 ratings of earlier pictures.
  const isLandscaper = isJob(meta);
  const lessons = await getJson(isLandscaper ? "learn/job-lessons" : "learn/lessons");
  const generationPrompt = (o) => isLandscaper ? jobPicturePrompt({ meta, tier: o.tier, note: o.note, lessons }) : basePrompt({ ...o, taste: tasteText(meta, true), lessons, tierFrom: meta.tierFrom, scene: meta.plan && meta.plan.scene });

  if (body.plan === "ideas") {
    if (!isLandscaper) return;
    await patchStatus(id, "ideas", { state: "working", error: null });
    try {
      const ideas = await brainstorm(meta, String(body.request || "").trim().slice(0, 500), await blobBase64(`photo/${id}`));
      const fresh = await getJson(metaKey);
      await setJson(metaKey, { ...fresh, ideas: { at: new Date().toISOString(), ...ideas, chosen: (fresh.ideas && fresh.ideas.chosen) || null } });
      await patchStatus(id, "ideas", { state: "done" });
    } catch (e) {
      await patchStatus(id, "ideas", { state: "error", error: e instanceof Anthropic.APIError ? "The AI service had a problem. Try again." : e.message });
    }
    return;
  }

  let tiers = (Array.isArray(body.tiers) ? body.tiers : []).filter((t) => TIERS.includes(t));
  const needPlan = body.plan === "build" || body.plan === "change" || !meta.plan;
  if (body.plan === "change") tiers = [...TIERS]; // new items mean new pictures
  tiers = TIERS.filter((t) => tiers.includes(t)); // always in Good -> Better -> Best order

  if (isLandscaper) tiers = tiers.filter((t) => DRAWN.includes(t)); // the middle picture is their own photo

  for (const t of tiers) await patchStatus(id, t, { state: "queued", error: null });

  const photo = await blobBase64(`photo/${id}`);
  // A new plan gets a new yard assessment for the client page; it's written while the pictures are drawn.
  let assessing = Promise.resolve();
  if (needPlan) {
    await patchStatus(id, "plan", { state: "working", error: null });
    try {
      if (meta.plan) meta.oldPlans = [...(meta.oldPlans || []), meta.plan].slice(-10);
      const request = body.plan === "change" ? String(body.request || "").slice(0, 1000) : "";
      const made = isLandscaper ? await makeJobPlan(meta, request, photo, tiers) : await makePlan(meta, request, photo);
      meta.plan = made.plan;
      meta.tierFrom = made.tierFrom;
      if (body.plan === "change") meta.planChanges = [...(meta.planChanges || []), String(body.request || "").slice(0, 200)];
      await setJson(metaKey, meta);
      await patchStatus(id, "plan", { state: "done" });
      if (!isLandscaper) assessing = writeAssessment(id); // a landscaper's is written from the finished pictures, below
    } catch (e) {
      const msg = e instanceof Anthropic.APIError ? "The AI service had a problem writing the plan. Try again." : e.message;
      await patchStatus(id, "plan", { state: "error", error: msg });
      for (const t of tiers) await patchStatus(id, t, { state: "error", error: "Plan failed, so no picture." });
      return;
    }
  }

  const aspect = nearestRatio(meta.photoW, meta.photoH);
  for (let i = 0; i < tiers.length; i++) {
    const tier = tiers[i];
    const note = i === 0 ? String(body.note || "").slice(0, 600) : "";
    const standing = (meta.tierNotes && meta.tierNotes[tier]) || "";
    await patchStatus(id, tier, { state: "working", error: null, note });
    try {
      let images = [photo];
      const base = baseOf(tier, meta.tierFrom);
      if (base !== "photo") {
        const prevTier = base;
        const prev = await getJson(`status/${id}/${prevTier}`);
        if (!prev || !prev.current) throw new Error(`Make the ${LABEL[prevTier]} picture first.`);
        images = [await blobBase64(`img/${prev.current}`), photo];
      }
      const prompt = generationPrompt({ side: meta.side, tiers: meta.plan.tiers, tier, note: [meta.plan.picture && meta.plan.picture[tier], standing, note].filter(Boolean).join("\n") });
      const img = await draw(prompt, images, aspect);
      const cur = (await getJson(`status/${id}/${tier}`)) || { versions: [] };
      const v = (cur.versions || []).reduce((m, x) => Math.max(m, x.v), 0) + 1;
      const key = `${id}/${tier}-${v}`;
      await store().set(`img/${key}`, Buffer.from(img.data, "base64"), { metadata: { type: img.mimeType || "image/png" } });
      await patchStatus(id, tier, { state: "done", current: key, versions: [...(cur.versions || []), { v, key, note, prompt: prompt.slice(0, 6000), lessonsAt: (lessons && lessons.at) || null, at: new Date().toISOString() }] });
    } catch (e) {
      await patchStatus(id, tier, { state: "error", error: e.message || "Something went wrong." });
      if (isLandscaper) continue; // the two pictures don't depend on each other
      // Later pictures build on this one, so stop here.
      for (const t of tiers.slice(i + 1)) await patchStatus(id, t, { state: "error", error: `Waiting on ${LABEL[tier]}. Retry it first.` });
      await assessing;
      return;
    }
  }
  await assessing;
  if (isLandscaper) {
    // New pictures or a new plan: note it, then write the assessment from what the pictures show.
    const fresh = await getJson(metaKey);
    await setJson(metaKey, { ...fresh, picsRev: (fresh.picsRev || 0) + 1 });
    const made = await Promise.all(DRAWN.map((t) => getJson(`status/${id}/${t}`)));
    if (made.every((s) => s && s.current && s.state !== "error")) await writeAssessment(id);
  }
};
