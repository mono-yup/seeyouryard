// The homeowner's written yard assessment, shown under the three pictures on /design/.
// Claude looks at the yard photo and the client's plan and writes: the yard today, what each option includes and why,
// which materials are used where, 10 Reno-hardy plants for this yard, and upkeep + water per option.
// Materials and plants are picked by id from lib/assessment-library.mjs, so names, photos and facts are never invented.
// No prices anywhere (the client link never shows prices; they pick a favorite to get the estimate).
//
// Saved in Blobs assessment/<id>: { state: "working" | "done" | "error", at, error, planHash, data }.
// planHash ties it to the plan it was written for; a changed plan makes the client page ask for a new one.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { createHash } from "node:crypto";
// Landscaper jobs (/landscape/, meta.kind "job") get a different assessment, written for the landscaper: see studio-job.mjs.
import { store, getJson, setJson } from "./studio-store.mjs";
import { TIERS } from "./studio-prompts.mjs";
import { isJob, JobAssessment, jobAssessPrompt, tidyJobAssessment } from "./studio-job.mjs";
import { PLANTS, PLANT_IDS, MATERIALS, MATERIAL_IDS, plantById, materialById, plantView } from "./assessment-library.mjs";

const MODEL = "claude-opus-5-5";
export const PLANT_COUNT = 10;

const Include = z.object({ what: z.string(), why: z.string() });
const Option = z.object({ summary: z.string(), includes: z.array(Include) });
const Care = z.object({ upkeep: z.string(), water: z.string() });
const Assessment = z.object({
  today: z.object({ summary: z.string(), sun: z.string(), slope: z.string(), keep: z.array(z.string()), fix: z.array(z.string()) }),
  options: z.object({ good: Option, better: Option, best: Option }),
  materials: z.array(z.object({ id: z.enum(MATERIAL_IDS), where: z.string() })),
  plants: z.array(z.object({ id: z.enum(PLANT_IDS), where: z.string() })),
  care: z.object({ good: Care, better: Care, best: Care }),
});

// Changes whenever what the options contain changes (not when only a picture is redrawn).
export function planHash(meta) {
  const p = meta.plan || {};
  const tiers = Object.fromEntries(TIERS.map((t) => [t, ((p.tiers && p.tiers[t]) || []).map((l) => [l.name, l.qty, l.unit, l.look || "", l.where || ""])]));
  return createHash("sha1").update(JSON.stringify({ tiers, from: meta.tierFrom || {}, side: meta.side, scene: p.scene || "",
    // A landscaper job's assessment describes the pictures, so a new picture needs a new one too.
    ...(meta.kind === "job" ? { pics: meta.picsRev || 0 } : {}) })).digest("hex").slice(0, 16);
}

const RULES = `You write a free "yard assessment" for a homeowner in Reno / Sparks, Nevada (high desert: hot dry summers,
cold windy winters, alkaline soil, about 7 inches of rain a year, water restrictions). IMAGE 1 is their yard today.
A designer already made three options for it (Good, Better, Best), listed below. The homeowner sees AI pictures of each,
and your assessment goes right under the pictures to help them understand their yard and choose an option.

Voice: friendly, plain words a homeowner understands, short sentences, no jargon, no hype, no exclamation marks.
Talk to them as "you" and "your yard". Never mention prices, costs, dollars or budgets: they get price ranges separately.
Never mention AI, the designer's notes, the price book or line items. Never promise results.

Write:
- today: what you see in the photo. summary (2-3 sentences), sun (sun and shade as far as the photo shows; say
  "looks like" when unsure, and use the side of the house if it's clear), slope (slope and drainage: where water goes,
  any low spots or runoff), keep (2-4 things worth keeping, e.g. a healthy tree, a good walk), fix (2-4 problem spots,
  e.g. bare dirt, a thirsty lawn, weeds, runoff onto the sidewalk).
- options: for good, better and best, a one-sentence summary and 3-6 includes. Each include = what (the area or work,
  with material and place in this yard, e.g. "Tan DG over the old lawn, from the sidewalk to the porch") and why (one
  sentence on the benefit for this yard). Better and Best: say what they add or change compared with the option before
  (follow the plan: an option drawn from the photo replaces the earlier material; otherwise it adds on).
- materials: every ground material the three options use, from the materials list only, 1-6 of them, each with where
  (which option(s) and where in this yard, one sentence). Don't add materials the plan doesn't use.
- plants: exactly ${PLANT_COUNT} different plants from the plant list only, chosen for this yard's sun and shade,
  the look of the design, pets or kids if mentioned, and a mix of shrubs, perennials, grasses and groundcovers. Each with
  where (one sentence: where it would go in this yard, e.g. "In groups of three along the sunny driveway edge").
  Plants in a plan's line items come first if they're on the list. If the plan has no plants, still suggest ${PLANT_COUNT}
  that would suit the yard and say where they'd fit.
- care: for good, better and best: upkeep (rough yearly upkeep in plain words, e.g. "About 4-6 hours a year: pull weeds
  in spring and blow out leaves in fall") and water (rough water use compared with a typical Reno lawn of the same size,
  e.g. "About 70-80% less water than lawn once plants are rooted (about 2 years)"). Use ranges and "about"; if an option keeps or adds
  lawn, say so honestly.`;

function describePlan(meta) {
  const p = meta.plan || {};
  const lines = [`${meta.side === "front" ? "Front" : "Back"} yard. Plan title: ${p.title || "(none)"}.`];
  if (p.scene) lines.push(`What the designer saw: ${p.scene}`);
  if (meta.notes) lines.push(`Designer's job notes: ${meta.notes}`);
  if (meta.styles && meta.styles.length) lines.push(`Homeowner wants: ${meta.styles.join(", ")}.`);
  if (meta.likes && meta.likes.length) lines.push(`Looks they liked: ${meta.likes.join(", ")}.`);
  if (meta.dislikes && meta.dislikes.length) lines.push(`Looks they didn't like: ${meta.dislikes.join(", ")}.`);
  for (const t of TIERS) {
    const from = t === "good" ? "photo" : (meta.tierFrom && meta.tierFrom[t]) || (t === "better" ? "good" : "better");
    const how = t === "good" ? "" : from === "photo" ? " (replaces the earlier options: a different main material, drawn fresh)" : ` (everything in ${from}, plus)`;
    lines.push(`\n${t.toUpperCase()}${how}:`);
    if (p.pitch && p.pitch[t]) lines.push(`Pitch: ${p.pitch[t]}`);
    for (const l of (p.tiers && p.tiers[t]) || []) lines.push(`- ${l.name}, ${l.qty} ${l.unit}${l.look ? `; looks: ${l.look}` : ""}${l.where ? `; where: ${l.where}` : ""}`);
  }
  return lines.join("\n");
}

function promptText(meta, request, current) {
  const mats = MATERIALS.map((m) => `${m.id} | ${m.name} | ${m.use}`).join("\n");
  const plants = PLANTS.map((p) => `${p.id} | ${p.name} | ${p.kind} | ${p.size} | water ${p.water} | ${p.sun} | ${p.bloom}`).join("\n");
  let text = `${RULES}\n\nMaterials list (id | name | used for):\n${mats}\n\nPlant list (id | name | type | size | water | sun | bloom):\n${plants}\n\nThe yard and its three options:\n${describePlan(meta)}`;
  if (request && current) {
    text += `\n\nThe current assessment:\n${JSON.stringify(current)}\n\nThe designer asks for this change:\n"""${String(request).slice(0, 1000)}"""\n` +
      "Apply that change (it wins over the rules above where they differ, except: never mention prices, and plants and materials still come only from the lists). Keep everything else exactly as it is.";
  }
  return text;
}

// No dollar amounts on the client page, even if the model slips one in.
const clean = (s, n = 400) => String(s || "").replace(/\$\s?\d[\d,.]*(\s?(k|K))?/g, "").replace(/\s{2,}/g, " ").trim().slice(0, n);

function tidy(out) {
  const seenP = new Set(), seenM = new Set();
  const plants = (out.plants || []).filter((p) => plantById[p.id] && !seenP.has(p.id) && seenP.add(p.id)).map((p) => ({ id: p.id, where: clean(p.where, 200) }));
  // Always 10: top up with dependable sun plants if the model came back short.
  for (const id of ["russian-sage", "penstemon", "blue-fescue", "catmint", "yarrow", "blanket-flower", "sulphur-buckwheat", "lavender", "agastache", "creeping-thyme", "apache-plume", "sedum"]) {
    if (plants.length >= PLANT_COUNT) break;
    if (!seenP.has(id)) { seenP.add(id); plants.push({ id, where: "" }); }
  }
  const opt = (o) => ({ summary: clean(o && o.summary, 300), includes: ((o && o.includes) || []).slice(0, 8).map((i) => ({ what: clean(i.what, 200), why: clean(i.why, 240) })) });
  const care = (c) => ({ upkeep: clean(c && c.upkeep, 240), water: clean(c && c.water, 240) });
  const list = (a, n) => (Array.isArray(a) ? a : []).slice(0, n).map((s) => clean(s, 200)).filter(Boolean);
  return {
    today: { summary: clean(out.today.summary, 600), sun: clean(out.today.sun, 300), slope: clean(out.today.slope, 300), keep: list(out.today.keep, 5), fix: list(out.today.fix, 5) },
    options: Object.fromEntries(TIERS.map((t) => [t, opt(out.options[t])])),
    materials: (out.materials || []).filter((m) => materialById[m.id] && !seenM.has(m.id) && seenM.add(m.id)).slice(0, 8).map((m) => ({ id: m.id, where: clean(m.where, 240) })),
    plants: plants.slice(0, PLANT_COUNT),
    care: Object.fromEntries(TIERS.map((t) => [t, care(out.care[t])])),
  };
}

async function photoBlock(key) {
  const res = await store().getWithMetadata(key, { type: "arrayBuffer" });
  if (!res || !res.data) throw new Error("A picture is missing.");
  return { type: "image", source: { type: "base64", media_type: (res.metadata && res.metadata.type) || "image/jpeg", data: Buffer.from(res.data).toString("base64") } };
}

// What to ask Claude: the homeowner's yard assessment, or the landscaper's bid assessment (which looks at all three pictures).
async function assessRequest(id, meta, change, prev) {
  if (!isJob(meta)) {
    return { schema: Assessment, tidy, content: [await photoBlock(`photo/${id}`), { type: "text", text: promptText(meta, change, change ? prev.data : null) }] };
  }
  const pics = [];
  for (const t of ["good", "best"]) {
    const s = await getJson(`status/${id}/${t}`);
    if (!s || !s.current) throw new Error("Both pictures need to be ready first.");
    pics.push(await photoBlock(`img/${s.current}`));
  }
  // Jose's typed changes keep applying when a picture is redrawn; "Rewrite from scratch" drops them.
  const requests = [...((prev && prev.changes) || []).map((c) => c.request), ...(change ? [change] : [])];
  return { schema: JobAssessment, tidy: tidyJobAssessment, content: [await photoBlock(`photo/${id}`), ...pics, { type: "text", text: jobAssessPrompt(meta, { requests, current: change ? prev.data : null }) }] };
}

// Writes (or rewrites) the assessment for one client. Safe to call from any background function.
// request (optional): Jose's change to the current assessment, e.g. "swap the plants for shade plants".
// fresh: start over without the changes typed so far (landscaper jobs otherwise keep following them).
export async function writeAssessment(id, request, fresh = false) {
  const meta = await getJson(`meta/${id}`);
  if (!meta || !meta.plan) return null;
  const hash = planHash(meta);
  const old = await getJson(`assessment/${id}`);
  const prev = old && fresh ? { ...old, changes: [] } : old;
  const change = request && prev && prev.data && prev.planHash === hash ? String(request).trim().slice(0, 1000) : "";
  await setJson(`assessment/${id}`, { ...(prev || {}), state: "working", error: null, at: new Date().toISOString(), workingFor: hash });
  try {
    const client = new Anthropic();
    const ask = await assessRequest(id, meta, change, prev);
    const res = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium", format: zodOutputFormat(ask.schema) },
      messages: [{ role: "user", content: ask.content }],
    });
    if (!res.parsed_output) throw new Error("The AI didn't return an assessment. Try again.");
    const next = {
      state: "done", error: null, at: new Date().toISOString(), planHash: hash, data: ask.tidy(res.parsed_output),
      // Every earlier version is kept (last 10), with the change that replaced it.
      history: old && old.data ? [...(old.history || []), { at: old.at, data: old.data, changes: old.changes || [] }].slice(-10) : [],
      changes: change ? [...((prev && prev.planHash === hash && prev.changes) || []), { at: new Date().toISOString(), request: change.slice(0, 300) }].slice(-20) : isJob(meta) ? (prev && prev.changes) || [] : [],
    };
    await setJson(`assessment/${id}`, next);
    return next;
  } catch (e) {
    const msg = e instanceof Anthropic.APIError ? "The AI service had a problem writing the assessment. Try again." : e.message || "Something went wrong.";
    // Keep the last good assessment (if any) so the client page still has something to show.
    await setJson(`assessment/${id}`, { ...(prev || {}), state: "error", error: msg, at: new Date().toISOString() });
    return null;
  }
}

// What the client page gets: the stored assessment with plant and material facts filled in. Null if none fits this plan.
export function assessmentView(rec, meta) {
  if (!rec || !rec.data || rec.planHash !== planHash(meta)) return null;
  if (isJob(meta)) return rec.data;
  const d = rec.data;
  return {
    today: d.today,
    options: d.options,
    materials: d.materials.map((m) => ({ ...materialById[m.id], img: materialById[m.id].img ? `/design/img/${materialById[m.id].img}` : null, where: m.where })),
    plants: d.plants.map((p) => plantView(plantById[p.id], p.where)),
    care: d.care,
  };
}

// Should a client-page open start a (re)write? Yes when there's none for this plan and nothing is running.
export function needsAssessment(rec, meta) {
  if (!meta || !meta.plan) return false;
  const hash = planHash(meta);
  if (rec && rec.planHash === hash && rec.data) return false;
  const ageMin = rec ? (Date.now() - new Date(rec.at)) / 6e4 : Infinity;
  if (rec && rec.state === "working" && rec.workingFor === hash && ageMin < 15) return false;
  if (rec && rec.state === "error" && ageMin < 30) return false; // don't hammer the API on every open after a failure
  return true;
}
