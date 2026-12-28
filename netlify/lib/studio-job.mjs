// The landscaper side of the Design Studio (/landscape/): jobs with meta.kind === "job".
// Jose adds a finished job from a landscaper's own website or Facebook. It uses the same three slots as a homeowner job:
//   good   = a simpler version, for a client with a smaller budget
//   better = the job they built (their own photo, never redrawn)
//   best   = an upgraded version, for a client with more to spend
// The landscaper sees it at /your-job/?id=<id> with an assessment written for them: how each version helps win the bid.
// We never know their prices, or whether the job was won or lost, so nothing here states either.
// This file holds what is different from homeowner jobs: the upgrade ideas, the plan, the picture prompts and the assessment.
import { z } from "zod";
import { bullets, lessonsText } from "./studio-prompts.mjs";

export const isJob = (meta) => Boolean(meta && meta.kind === "job");
export const JOB_LABEL = { good: "Simpler", better: "Their job", best: "Upgrade" };
export const DRAWN = ["good", "best"]; // better is always the landscaper's own photo
export const DEFAULT_AREA = "Reno / Sparks, Nevada";
const areaOf = (meta) => meta.area || DEFAULT_AREA;
const yardOf = (meta) => (meta.side === "front" ? "front yard" : "backyard");

// ---------- upgrade ideas ----------
// Before anything is drawn, Claude studies the finished yard and brainstorms upgrades this client would really say yes to.
// Jose sees them on the job page, and picks or edits one before the picture is made (meta.ideas, see cleanIdea).
const Idea = z.object({ name: z.string(), what: z.string(), sees: z.string(), why: z.string(), client: z.string() });
export const JobIdeas = z.object({
  yard: z.object({ has: z.array(z.string()), signs: z.array(z.string()), use: z.string(), paid_for: z.string(), gaps: z.array(z.string()) }),
  ideas: z.array(Idea),
  dropped: z.array(z.object({ idea: z.string(), why: z.string() })),
  best: z.number(), best_why: z.string(),
});

// Jose's rules for where things go. The idea step and the plan both follow them.
const SITE_RULES = `Design rules:
- Every path must lead somewhere people go (door, gate, seating). An upgrade must be something the client would use there.
- Seating goes where people would really sit. If the photo shows a covered porch, patio cover or overhang, put it right there:
  pave the ground under and just in front of the cover, joined to the house, and set the seating on it. Never a patio or
  seat wall out in the open yard when a covered spot is there. With no cover, put it against the house by a door.
- Seating faces something worth looking at (the yard, a fire pit, a garden bed), with its back to the house or a wall.
  It never faces a blank wall, the driveway or parked cars, and never sits at a random angle. Say where it is and which way it faces.
- Loose furniture is only staging, not part of the job: never list it as an item. Say "room for 2 chairs", never "2 chairs".
- Place everything by landmarks you can see in the photo (e.g. "from the brick wall out past the white porch posts to the edge
  of the turf, left of the front door"). Never build on a walk, floor or space you only guess is there, or that is cut
  off by the edge of the photo. Never cut a new walk through new turf, and never run one from the curb unless it goes
  straight to a door or gate you can see.`;

// What clients say yes to most, from Jose (2026-12-24). The brainstorm starts here.
const UPGRADE_MENU = `Any yard, front or back:
- Hardscape and pavers: a paver walk, patio, porch floor or driveway edge, steps, a low wall.
- Water feature: a bubbling boulder, a small recirculating fall, a fountain by the entry.
- Turf: a green area where there is bare ground, tired grass or too much rock.
- Rock or DG area with drought-tolerant plants: in place of bare ground, or grass that is hard to keep up.
Backyards can also take:
- Fireplace or fire pit with a place to sit.
- Larger pavers, or a bigger paver patio.
- Landscape lighting.
- Outdoor kitchen, with lighting.
- A bigger water feature.`;

const IDEA_RULES = `IMAGE 1 is a landscaping job a landscaper just finished for a homeowner. Work out the upgrade THIS homeowner would really
say yes to: the thing they'd think of themselves after living with this yard for a few weeks. Not a generic add-on.

Step 1, yard. Look before you think of ideas. Go over the photo from corner to corner:
- has: everything already there, with where. Check for each of these by name: lights (path lights are small and dark, look in
  the beds and along edges), seating, tables, umbrellas, shade covers, paths, gates, steps, walls, grill or kitchen, fire,
  water, trees, pots, edging, and what the ground is made of. An idea may never offer something on this list.
- signs: 1-4 clues to how people really live here: furniture and which spot they put it in, a closed umbrella, toys, pots
  they added, worn or yellow grass, water stains, a downspout that empties onto a walk, deep shade or hard sun, a
  covered-up grill, a door or gate with no clear way to it. These are the best source of ideas.
- use: how people use this space now. Where do they come in, walk, park, sit, look out from? What is the space for?
- paid_for: what the homeowner already put money into here, and what that says they care about (a green yard, less work,
  curb appeal, a place to be outside). They are happy with it.
- gaps: 2-4 things you can point to in the photo that are missing, awkward or unfinished for the people living there
  (e.g. a covered porch with nowhere to sit, a dark front walk, a patio in full sun, a gate you reach by walking on rock,
  a bare wall right where you look). Only what you can see. If you can't tell, don't claim it: don't say what the
  ground under a shaded porch is, what is behind a wall, or whether grass is real or turf, unless the photo clearly shows it.

Step 2, brainstorm at least 8 upgrades to yourself. Start from this menu, the upgrades homeowners say yes to most:
${UPGRADE_MENU}
Go through the menu line by line and ask what each would look like in THIS yard, given its size, the front or back, the gaps
and the signs. Add something that isn't on the menu (e.g. shade over seating that sits in full sun) only when the photo
clearly calls for it. Then test each one. Drop it if any answer is no:
- Would they use it every week, or see it every day?
- Does it fix one of the gaps, or make what they paid for work better?
- Does it keep what was just built? Nobody tears out new turf or new pavers; it may only trim an edge, or
  take over a strip of rock bed right next to the porch or patio it widens. Plain concrete, tired grass and bare ground that were left as they were may be upgraded.
- Does it really fit in the space you see, with room to walk, off the driveway and street, clear of utility boxes,
  hydrants and signs? In a front yard, nothing meant for lounging goes out in open view of the street.
- Will it show? Seen from this same camera, the change has to be plain to see at a glance, because the picture is what sells it.
  A new porch floor hidden behind shrubs does not show; the same pavers carried out past the posts to the edge of the lawn do.
- Does it suit the house, the style of the job and the climate here?
- Is it the right size? Big enough to be its own line on a bid that changes how the yard works or looks (a few shrubs or a
  row of edging is too small to be the main thing), and in proportion to the yard, the house and the job. A fireplace or
  outdoor kitchen needs a backyard with room for it. No pools, no additions to the house.
- Could this landscaper build it as part of this kind of job?
- Is it missing today? Never suggest something the yard already has.

Step 3, ideas: the 3 or 4 that are left, strongest first, each a DIFFERENT kind of upgrade for a different reason. One idea is one main thing, plus at most
two small things that belong with it (e.g. pavers under the porch, with low lights along the walk). Never a list of
unrelated extras, and never boulders or plants just to fill space.
- name: 2-6 plain words, e.g. "Shaded sitting spot under the porch".
- what: 1-3 sentences: what gets built, with which material, exactly where in this photo, and what it connects to.
  Specific enough to draw. Reuse the materials and colors already there.
- sees: one sentence: what in this photo points to it. State it as a fact, with no judgement of the work (say "the porch floor
  is bare concrete", never "plain", "unfinished", "sticks out" or "stands out next to the new yard").
- why: one or two sentences: what changes in the homeowner's daily life. Concrete, not "adds beauty" or "adds value".
- client: one sentence in the homeowner's own words, as they might say it, e.g. "It would be nice to sit out here in the evening."
  It says what they wish for, never that something in the job looks cheap, plain, empty or unfinished.

dropped: 2-3 ideas you tested and dropped, each with the plain reason. Talk about this yard only; never mention rules or instructions.
best: the number of the strongest idea (1 = first): the one with the clearest sign in the photo that this homeowner already wants
it, and the biggest change to an ordinary day. Lighting alone is the best one only when nothing else on the menu fits. best_why: one sentence on why it beats the others for this homeowner.

The designer's directions come first: if they name an upgrade, it is idea 1 and the best one.
Plain words, 5th grade reading level, no hype. Never write prices, costs or dollar amounts, and never say the job is missing
something because the landscaper did it wrong.

${SITE_RULES}`;

// request = Jose asked for different ideas; earlier = the names he has already seen.
export function jobIdeasPrompt(meta, { request = "", earlier = [] } = {}) {
  let text = `${IDEA_RULES}\n\nThe job:\n${jobText(meta)}`;
  if (earlier.length) text += `\n\nThe designer already saw these and wants different ones, so don't repeat them:\n${earlier.map((n) => `- ${n}`).join("\n")}`;
  if (request) text += `\n\nWhat the designer asks for this time (this comes first):\n"""${request}"""`;
  return text;
}

export function cleanIdea(i) {
  const s = (v, n) => String(v || "").trim().slice(0, n);
  return { name: s(i && i.name, 80), what: s(i && i.what, 700), sees: s(i && i.sees, 300), why: s(i && i.why, 400), client: s(i && i.client, 240) };
}

export function tidyIdeas(out) {
  const s = (v, n) => String(v || "").trim().slice(0, n);
  const list = (out.ideas || []).slice(0, 4).map(cleanIdea).filter((i) => i.name && i.what);
  const best = Math.round(Number(out.best)) - 1;
  return {
    yard: { has: (out.yard.has || []).slice(0, 20).map((g) => s(g, 160)), signs: (out.yard.signs || []).slice(0, 4).map((g) => s(g, 240)).filter(Boolean), use: s(out.yard.use, 400), paid_for: s(out.yard.paid_for, 400), gaps: (out.yard.gaps || []).slice(0, 4).map((g) => s(g, 240)).filter(Boolean) },
    list, best: list[best] ? best : 0, bestWhy: s(out.best_why, 300),
    dropped: (out.dropped || []).slice(0, 3).map((d) => ({ idea: s(d.idea, 120), why: s(d.why, 240) })),
  };
}

// The idea Jose picked, for the plan and the assessment.
const chosenIdea = (meta) => (meta.ideas && meta.ideas.chosen) || null;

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
- UPGRADE: keeps everything that was built and adds one main thing a client with more to spend would really use, plus at most
  two small things that belong with it. If a chosen upgrade is given below, build exactly that and add nothing else.

The designer's directions come first. If they say what the simpler version or the upgrade should be, follow them exactly.

Write:
- title: a short plain name for the job, e.g. "Front yard turf and rock".
- scene: 2-4 sentences naming where things are as seen from the camera: house, porch, door, walks, beds, materials, trees.
- built: pitch (one plain sentence on what was built) and items: only what you can see in IMAGE 1.
- simpler and upgrade: pitch (one plain sentence), items (simpler: what goes in instead, and what comes out;
  upgrade: only what is added) and picture.
- For visible items write look (material, color, size) and where (exactly where in this photo). Removal and prep have look null.
- picture: 3-6 sentences telling an image model what changes, where by landmarks on the left, right, front and back of it, and
  what must stay exactly as it is. The image model only sees the photo, so never name a part it can't find there.
- assumptions: guesses you made about size or materials. Quantities are whole numbers, estimated from the photo.

${SITE_RULES}
- Reuse the materials already on site (same rock, same stone color) so the new parts belong with the job.
- Pick plants that are hardy in this area, drawn at planting-day size, in loose odd-number groups, never rows.
- Keep the house, trees, cars, street and neighbors exactly as they are.
- Never write prices, costs or dollar amounts.`;

function jobText(meta) {
  return [`${meta.side === "front" ? "Front" : "Back"} yard, in ${areaOf(meta)}.`,
    meta.notes ? `Designer's directions (follow these): ${meta.notes}` : ""].filter(Boolean).join("\n");
}
const ideaText = (i) => [`${i.name}: ${i.what}`, i.sees && `What in the photo points to it: ${i.sees}`, i.why && `Why the homeowner wants it: ${i.why}`].filter(Boolean).join("\n");

// have = the versions whose picture is already made ("good" / "best"); their images follow the photo in that order.
export function jobPlanPrompt({ meta, have, request, current }) {
  let text = `${PLAN_RULES}\n\nThe job:\n${jobText(meta)}`;
  if (chosenIdea(meta) && !have.includes("best")) text += `\n\nThe chosen upgrade (build exactly this; it wins over the directions above):\n${ideaText(chosenIdea(meta))}`;
  have.forEach((t, i) => {
    text += `\n\nIMAGE ${i + 2} is the finished picture of the ${t === "good" ? "SIMPLER" : "UPGRADE"} version. It is already made and will not be redrawn, ` +
      "so describe exactly what it shows compared with IMAGE 1, and nothing it doesn't show.";
  });
  if (request && current) {
    text += `\n\nThe current plan:\n${JSON.stringify(current)}\n\nThe designer asks for this change:\n"""${String(request).slice(0, 1000)}"""\n` +
      "Apply that change (it wins over the current plan and the chosen upgrade) and keep the rest the same.";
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
    "Apart from the parts named above, keep the house, roofline, windows, doors, porch, walls, fences, existing trees, concrete, street, cars and neighbors, " +
    "and the camera angle and framing exactly as in IMAGE 1. Same daylight and season. New rock and stone match the color and size " +
    "of what is already on site. New plants are the size they are on planting day, not mature. Any company yard sign is gone. " +
    "Any seating sits on paving joined to the house, under the existing porch or overhang if there is one, squared up with the house and facing out to the yard. " +
    "New paving goes only in the exact place named above: no extra walk, no path across the lawn or out to the curb unless it is listed, and the lawn keeps its shape. " +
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
  simpler: Side, upgrade: Side.extend({ reason: z.string() }),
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
  reason (2 sentences: why this homeowner, with this yard, would want it. Start from something you can see in IMAGE 1, then say
  what changes in their day. Never "adds beauty" or "adds value"),
  changes (1-4: what = what is added; why = what the client gets out of it every day),
  keeps (one sentence: what stays from the job they built),
  win (1-2 sentences: why it's worth offering, e.g. more work at the same address while the crew is already there),
  say (1-2 sentences they could say to the client, without a price).
- compare: 3-5 rows comparing the three versions side by side, a few words per cell. part = the area or feature
  (e.g. "Main area", "Plants", "Seating", "Upkeep"). No row about price.`;

function planText(meta) {
  const p = meta.plan || { tiers: {} };
  const rows = (t) => (p.tiers[t] || []).map((l) => `- ${l.name}${l.look ? `; looks: ${l.look}` : ""}${l.where ? `; where: ${l.where}` : ""}`).join("\n") || "- (nothing listed)";
  return `${jobText(meta)}\n\nWHAT THEY BUILT:\n${rows("better")}\n\nSIMPLER VERSION:\n${rows("good")}\n\nUPGRADE (added to what they built):\n${rows("best")}` +
    (chosenIdea(meta) ? `\n\nTHE IDEA BEHIND THE UPGRADE (use it for "reason" where IMAGE 3 shows it):\n${ideaText(chosenIdea(meta))}` : "");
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
    simpler: side(out.simpler), upgrade: { ...side(out.upgrade), reason: clean(out.upgrade.reason, 400) },
    compare: (out.compare || []).slice(0, 6).map((r) => ({ part: clean(r.part, 40), simpler: clean(r.simpler, 90), built: clean(r.built, 90), upgrade: clean(r.upgrade, 90) })),
  };
}
