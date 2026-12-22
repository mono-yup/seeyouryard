// The landscaper side of the Design Studio (/landscape/): jobs with meta.kind === "job".
// Jose adds a finished job from a landscaper's own website or Facebook. It uses the same three slots as a homeowner job:
//   good   = a simpler version, for a client with a smaller budget
//   better = the job they built (their own photo, never redrawn)
//   best   = an upgraded version, for a client with more to spend
// The landscaper sees it at /your-job/?id=<id> with an assessment written for them: how each version helps win the bid.
// We never know their prices, or whether the job was won or lost, so nothing here states either.
// This file holds what is different from homeowner jobs: the plan, the picture prompts and the assessment.
import { z } from "zod";
import { bullets, lessonsText } from "./studio-prompts.mjs";

export const isJob = (meta) => Boolean(meta && meta.kind === "job");
export const JOB_LABEL = { good: "Simpler", better: "Their job", best: "Upgrade" };
export const DRAWN = ["good", "best"]; // better is always the landscaper's own photo
export const DEFAULT_AREA = "Reno / Sparks, Nevada";
const areaOf = (meta) => meta.area || DEFAULT_AREA;
const yardOf = (meta) => (meta.side === "front" ? "front yard" : "backyard");

// ---------- plan ----------
const Item = z.object({ name: z.string(), qty: z.number(), unit: z.string(), look: z.string().nullable(), where: z.string().nullable() });
const Version = z.object({ pitch: z.string(), picture: z.string(), items: z.array(Item) });
export const JobPlan = z.object({
  title: z.string(), scene: z.string(), assumptions: z.array(z.string()),
  built: z.object({ pitch: z.string(), items: z.array(Item) }),
  simpler: Version, upgrade: Version,
});

const PLAN_RULES = `IMAGE 1 is a finished landscaping job, from the landscaper's own website or Facebook page. Plan two more versions
of this same yard, so the landscaper can see what else they could offer a client on a job like this:
- SIMPLER: costs the client clearly less than what was built, but still looks finished and is worth building.
  Swap or drop the most expensive part (e.g. turf becomes the same rock with a few plants). Never just an empty yard.
- UPGRADE: keeps everything that was built and adds 2 to 4 things a client with more to spend would really use or value.

The designer's directions come first. If they say what the simpler version or the upgrade should be, follow them exactly.

Write:
- title: a short plain name for the job, e.g. "Front yard turf and rock".
- scene: 2-4 sentences naming where things are as seen from the camera: house, porch, door, walks, beds, materials, trees.
- built: pitch (one plain sentence on what was built) and items: only what you can see in IMAGE 1.
- simpler and upgrade: pitch (one plain sentence), items (simpler: what goes in instead, and what comes out;
  upgrade: only what is added) and picture.
- For visible items write look (material, color, size) and where (exactly where in this photo). Removal and prep have look null.
- picture: 2-5 sentences telling an image model what changes, where, and what must stay exactly as it is.
- assumptions: guesses you made about size or materials. Quantities are whole numbers, estimated from the photo.

Design rules:
- Every path must lead somewhere people go (door, gate, seating). An upgrade must be something the client would use there.
- Seating goes where people would really sit. If the photo shows a covered porch, patio cover or overhang, put it right there:
  pave the ground under and just in front of the cover, joined to the house, and set the seating on it. Never a patio or
  seat wall out in the open yard when a covered spot is there. With no cover, put it against the house by a door.
- Seating faces something worth looking at (the yard, a fire pit, a garden bed), with its back to the house or a wall.
  It never faces a blank wall, the driveway or parked cars, and never sits at a random angle. Say in "picture" where it is and which way it faces.
- Loose furniture is only staging, not part of the job: never list it as an item. Say "room for 2 chairs", never "2 chairs".
- Reuse the materials already on site (same rock, same stone color) so the new parts belong with the job.
- Pick plants that are hardy in this area, drawn at planting-day size, in loose odd-number groups, never rows.
- Keep the house, trees, cars, street and neighbors exactly as they are.
- Never write prices, costs or dollar amounts.`;

function jobText(meta) {
  return [`${meta.side === "front" ? "Front" : "Back"} yard, in ${areaOf(meta)}.`,
    meta.notes ? `Designer's directions (follow these): ${meta.notes}` : ""].filter(Boolean).join("\n");
}

// have = the versions whose picture is already made ("good" / "best"); their images follow the photo in that order.
export function jobPlanPrompt({ meta, have, request, current }) {
  let text = `${PLAN_RULES}\n\nThe job:\n${jobText(meta)}`;
  have.forEach((t, i) => {
    text += `\n\nIMAGE ${i + 2} is the finished picture of the ${t === "good" ? "SIMPLER" : "UPGRADE"} version. It is already made and will not be redrawn, ` +
      "so describe exactly what it shows compared with IMAGE 1, and nothing it doesn't show.";
  });
  if (request && current) {
    text += `\n\nThe current plan:\n${JSON.stringify(current)}\n\nThe designer asks for this change:\n"""${String(request).slice(0, 1000)}"""\n` +
      "Apply that change (it wins over the current plan) and keep the rest the same.";
  }
  return text;
}

// Claude's plan -> the studio's line format, with no prices.
export function toJobPlan(out) {
  const s = (v, n) => String(v || "").trim().slice(0, n);
  const items = (a) => (a || []).slice(0, 20).map((i) => ({
    id: null, name: s(i.name, 80) || "Item", unit: s(i.unit, 16) || "job", group: "Custom",
    qty: Math.max(1, Math.round(Number(i.qty) || 1)), rate: 0, price: 0, range: null,
    look: i.look ? s(i.look, 400) : null, where: i.where ? s(i.where, 300) : undefined,
  }));
  return {
    title: s(out.title, 60), scene: s(out.scene, 800), area: null,
    assumptions: (out.assumptions || []).slice(0, 6).map((x) => s(x, 160)),
    tiers: { good: items(out.simpler.items), better: items(out.built.items), best: items(out.upgrade.items) },
    pitch: { good: s(out.simpler.pitch, 160), better: s(out.built.pitch, 160), best: s(out.upgrade.pitch, 160) },
    picture: { good: s(out.simpler.picture, 1200), better: "", best: s(out.upgrade.picture, 1200) },
  };
}

// ---------- pictures ----------
// Both are drawn straight from the landscaper's photo, so neither depends on the other.
export function jobPicturePrompt({ meta, tier, note, lessons }) {
  const list = bullets(meta.plan.tiers[tier]);
  const removed = meta.plan.tiers[tier].filter((l) => !l.look).map((l) => l.name);
  const simpler = tier === "good";
  return (
    `IMAGE 1 is a real photo of a finished residential ${yardOf(meta)} in ${areaOf(meta)}.\n\n` +
    (meta.plan.scene ? `What is where in IMAGE 1: ${meta.plan.scene}\n\n` : "") +
    (simpler
      ? "Edit this photo into a hyper-realistic photograph of the SAME yard built in a simpler, lower-cost way.\n"
      : "Edit this photo into a hyper-realistic photograph of the SAME yard with ONLY these upgrades added. Everything already built stays exactly where it is.\n") +
    (list.length ? `${simpler ? "What is there instead" : "Added"}:\n${list.map((b) => `- ${b}`).join("\n")}\n\n` : "\n") +
    (simpler && removed.length ? `Work done to get there: ${removed.join("; ")}. No trace of anything removed is left: every piece of its border or edging is gone too, and showing one is a critical error. The new ground and the existing beds of the same material are one continuous surface, with the exact same color and no visible line between them.\n\n` : "") +
    "Keep the house, roofline, windows, doors, porch, walls, fences, existing trees, concrete, street, cars and neighbors, " +
    "and the camera angle and framing exactly as in IMAGE 1. Same daylight and season. New rock and stone match the color and size " +
    "of what is already on site. New plants are the size they are on planting day, not mature. Any company yard sign is gone. " +
    "Any seating sits on paving joined to the house, under the existing porch or overhang if there is one, squared up with the house and facing out to the yard. " +
    "Counts are exact: if the list says 3 of something, draw exactly 3. Add nothing that is not listed: anything extra is a critical error.\n\n" +
    lessonsText(lessons, tier) +
    (note ? `SPECIAL INSTRUCTIONS from the designer for this picture (follow these exactly; where they conflict with the list above, these win):\n${String(note).slice(0, 2100)}` : "")
  );
}

// ---------- assessment ----------
const Change = z.object({ what: z.string(), why: z.string() });
const Side = z.object({ client: z.string(), summary: z.string(), changes: z.array(Change), keeps: z.string(), win: z.string(), say: z.string() });
export const JobAssessment = z.object({
  built: z.object({ summary: z.string(), strengths: z.array(z.string()) }),
  simpler: Side, upgrade: Side,
  compare: z.array(z.object({ part: z.string(), simpler: z.string(), built: z.string(), upgrade: z.string() })),
});

const ASSESS_RULES = `You write a short bid assessment for the owner of a landscaping company. IMAGE 1 is a job they finished, from their
own website or Facebook. IMAGE 2 is the same yard done a simpler, lower-cost way. IMAGE 3 is the same yard with upgrades.
Describe only what the three images show; if the plan below disagrees with an image, the image is right.

The point to get across: with one price, a client can only say yes or no. With three versions, a client with a smaller
budget still has something to say yes to, and a client with more to spend can choose more.

Voice: one tradesperson to another. Very plain words (3rd to 5th grade reading level), short sentences, respectful of their work.
No hype, no jargon, no exclamation marks. Say "you" and "your job".

Never state or guess: prices, dollar amounts, percentages, profit, what this job cost or earned, how many bids they win,
or whether this job was won or lost. You don't know any of that. Say "could" and "a client who", never "you lost" or "you missed".
Loose chairs and tables in a picture are only staging: say "room for 2 chairs", never that chairs are included.
Never criticize what they built. Never mention AI, the plan or the designer.

Write:
- built: summary (1-2 sentences on what they built and why it works) and strengths (2-3 short things done well that you can see).
- simpler: how this same job could still be won when the client can't afford the version they built.
  client (one sentence: the client this is for), summary (one sentence: what this version is),
  changes (2-4: what = what is swapped or left out; why = why that brings the cost down for the client, without numbers),
  keeps (one sentence: what still looks good, so it isn't a cheap-looking job),
  win (1-2 sentences: how offering this keeps the job alive instead of ending in a no, and what work the landscaper still gets),
  say (1-2 sentences they could say to the client, in quotes-ready plain speech, without a price).
- upgrade: the better version for a client with a larger budget. Same fields: client, summary,
  changes (2-4: what = what is added; why = what the client gets out of it every day),
  keeps (one sentence: what stays from the job they built),
  win (1-2 sentences: why it's worth offering, e.g. more work at the same address while the crew is already there),
  say (1-2 sentences they could say to the client, without a price).
- compare: 3-5 rows comparing the three versions side by side, a few words per cell. part = the area or feature
  (e.g. "Main area", "Plants", "Seating", "Upkeep"). No row about price.`;

function planText(meta) {
  const p = meta.plan || { tiers: {} };
  const rows = (t) => (p.tiers[t] || []).map((l) => `- ${l.name}${l.look ? `; looks: ${l.look}` : ""}${l.where ? `; where: ${l.where}` : ""}`).join("\n") || "- (nothing listed)";
  return `${jobText(meta)}\n\nWHAT THEY BUILT:\n${rows("better")}\n\nSIMPLER VERSION:\n${rows("good")}\n\nUPGRADE (added to what they built):\n${rows("best")}`;
}

// requests = every change Jose has typed so far. They still apply after a picture is redrawn.
export function jobAssessPrompt(meta, { requests = [], current = null } = {}) {
  let text = `${ASSESS_RULES}\n\nThe plan:\n${planText(meta)}`;
  if (requests.length) {
    text += `\n\nThe designer's changes to this assessment, oldest first (follow them; they win over the rules above, except: never state prices, earnings, or whether the job was won or lost):\n${requests.map((r) => `- ${r}`).join("\n")}`;
  }
  if (current) text += `\n\nThe current assessment:\n${JSON.stringify(current)}\n\nApply the last change above and keep everything else exactly as it is.`;
  return text;
}

// No dollar amounts, even if the model slips one in.
const clean = (s, n) => String(s || "").replace(/\$\s?\d[\d,.]*(\s?k\b)?/gi, "").replace(/\s{2,}/g, " ").trim().slice(0, n);

export function tidyJobAssessment(out) {
  const side = (o) => ({
    client: clean(o.client, 240), summary: clean(o.summary, 300), keeps: clean(o.keeps, 300), win: clean(o.win, 400),
    say: clean(o.say, 400).replace(/^["“]+|["”]+$/g, ""),
    changes: (o.changes || []).slice(0, 5).map((c) => ({ what: clean(c.what, 160), why: clean(c.why, 240) })),
  });
  return {
    built: { summary: clean(out.built.summary, 500), strengths: (out.built.strengths || []).slice(0, 4).map((s) => clean(s, 160)).filter(Boolean) },
    simpler: side(out.simpler), upgrade: side(out.upgrade),
    compare: (out.compare || []).slice(0, 6).map((r) => ({ part: clean(r.part, 40), simpler: clean(r.simpler, 90), built: clean(r.built, 90), upgrade: clean(r.upgrade, 90) })),
  };
}
