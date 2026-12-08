// Picture prompts for the phone design studio (/studio/).
// Ported from proposal-builder/make_previews.py so phone designs follow the same rules:
// Good is drawn from the yard photo, Better from the Good picture, Best from the Better picture,
// each adding only its own items. Jose's "special instructions" on a retry are added on top.

export const TIERS = ["good", "better", "best"];
export const LABEL = { good: "Good", better: "Better", best: "Best" };

// The 6 looks homeowners vote on in the site form (Love it / Not me). Same names as the form and GHL
// (yard_likes, yard_dislikes), each with what the look means so the plan and pictures can follow it.
export const LOOKS = {
  "Modern desert": "clean straight lines, gray and tan crushed rock, a few medium boulders, hardy yucca, red yucca, blue fescue and feather reed grass, black steel edging, concrete pavers",
  "Mountain natural": "Sierra feel: weathered granite boulders, irregular flagstone, native bunch grasses and sage, spruce and aspen, a river-rock dry creek, relaxed organic shapes",
  "Clean and simple": "simple geometric layout, large square pavers in gravel, a tidy rectangle of turf or DG, few plants in neat rows, uncluttered",
  "Cottage flowers": "curvy beds full of flowering perennials (lavender, salvia, roses, coneflower, yarrow), stepping stones, bark mulch, soft and colorful",
  "Green and lush": "green lawn with curved edges, full shrub borders, shade trees, layered green planting",
  "Outdoor living": "a big usable patio with a pergola, grill counter, fire pit seating and string lights",
};
const lookList = (names) => (names || []).filter((n) => LOOKS[n]);
export function tasteText(meta, forPicture) {
  const likes = lookList(meta && meta.likes), dislikes = lookList(meta && meta.dislikes);
  const parts = [];
  if (likes.length) parts.push(forPicture
    ? `Overall look the homeowner likes, so the listed items' materials, plants and edges should match it (style only: add no features that are not on the list): ${likes.map((n) => `${n} (${LOOKS[n]})`).join("; ")}.`
    : `Looks they like: ${likes.map((n) => `${n} (${LOOKS[n]})`).join("; ")}. Pick materials and plants in that style.`);
  if (dislikes.length) parts.push(forPicture
    ? `Looks they do NOT like, so avoid them: ${dislikes.join(", ")}.`
    : `Looks they do NOT like (avoid): ${dislikes.map((n) => `${n} (${LOOKS[n]})`).join("; ")}.`);
  return parts.join(" ");
}

// Where things go when the item doesn't say (same defaults as catalog.js).
const DEFAULT_WHERE = {
  paver_patio: "attached to the existing patio nearest the camera (or to the house if there is none), same pavers, keeping the lawn one open shape",
  paver_path: "connecting the patio to the feature it leads to",
  flagstone_path: "from the patio edge to a seating area or gate",
  retaining_wall: "along the back bed, in front of the fence",
  fire_pit: "on the outer edge of the patio, seat wall facing the yard",
  pergola: "over part of the patio, on the side nearest the house",
  grill_counter: "on the patio, under the pergola if there is one",
  water_feature: "in a planting bed where it can be seen from the patio, never in the middle of the lawn",
  boulders: "in the planting beds, in small groups",
  dry_creek: "through a side planting bed",
  lights: "along the patio edge and paths",
  trees: "in the planting beds along the fence, spaced out",
};
const PAVING = new Set(["paver_patio", "paver_path", "flagstone_path", "dg"]);

function footprint(sqft) {
  const short = Math.max(4, Math.round(Math.sqrt(sqft / 2)));
  return `${short} x ${Math.round(sqft / short)} feet`;
}

export function describe(line) {
  const look = line.look, qty = Number(line.qty) || 0, unit = line.unit || "";
  if (!look) return null;
  let text = look;
  if ((unit === "sq ft" || unit === "face sq ft") && qty >= 20) {
    text += `, about ${qty} square feet` + (PAVING.has(line.id) ? ` (roughly ${footprint(qty)})` : "");
  } else if (unit === "ft" && qty >= 10) text += `, about ${qty} linear feet`;
  else if (unit === "each" && qty > 1) text += `, ${qty} of them`;
  const where = line.where || DEFAULT_WHERE[line.id];
  if (where) text += `. Placed: ${where}`;
  return text;
}

export const bullets = (lines) => (lines || []).map(describe).filter(Boolean);
const hasPlaced = (lines) => (lines || []).some((l) => l.look && DEFAULT_WHERE[l.id]);

const LAYOUT_RULES =
  "Placement rules: put each item where its 'Placed' note says. New paving attaches to the existing patio or " +
  "the house and uses simple straight or gently curved edges, sized close to the numbers given. Paving never " +
  "floats on its own in the lawn and never runs edge to edge across the yard. The lawn stays one open, usable " +
  "shape with no thin leftover strips. Features sit on or beside the patio, or in planting beds, never in the " +
  "middle of the lawn.\n\n";

// Lessons learned from Jose's 1-10 ratings (written by studio-learn-background.mjs, stored in learn/lessons).
// { all: [..], good: [..], better: [..], best: [..] }, each a short "Do ..." or "Avoid ..." line.
export function lessonsText(lessons, tier) {
  if (!lessons) return "";
  const list = [...(lessons.all || []), ...(lessons[tier] || [])].map((x) => String(x).trim()).filter(Boolean).slice(0, 16);
  return list.length
    ? "Lessons from earlier designs the designer rated (follow them unless the list above or the special instructions say otherwise):\n" +
      list.map((x) => `- ${x}`).join("\n") + "\n\n"
    : "";
}

function special(note) {
  const n = String(note || "").trim().slice(0, 2100);
  return n
    ? `\n\nSPECIAL INSTRUCTIONS from the designer for this picture (follow these exactly; where they conflict with the list above, these win):\n${n}`
    : "";
}

// Standing rules learned from Jose's ratings (lawn replacement test, 2026-12-07, rated 4/10 without them).
const FIT_RULES =
  "New rock, gravel and stone use colors taken from this house (its stone veneer, trim and roof), so they look " +
  "like they belong with it and with the existing beds, never brighter or off-color. Keep the porch and anything on " +
  "it (decorations, pots, signs), cars and neighboring houses exactly as in the photo. Add no boulders unless the " +
  "list includes them. When the designer names an existing material in the photo (\"the same rock as along the sidewalk\"), " +
  "match its color, size and shape exactly.\n\n";
const LAWN_EDGE_RULES =
  "Where the lawn is replaced, the old lawn edging (any thin metal, plastic or concrete strip that bordered the lawn) " +
  "is pulled out: the ground runs continuously across where it was, and showing that strip is a critical error. New rock meets the planting beds with a natural, irregular edge " +
  "(rock tucks around plants), never a hard straight border. No boulders anywhere unless the list above includes them. New decomposed granite " +
  "(DG) next to existing DG of the same color flows into it as one continuous surface with no border or color line.\n\n";

// Which picture each option is drawn from. Default is the chain good <- photo, better <- good, best <- better.
// A plan can set e.g. { better: "photo", best: "good" } when Better is a different material instead of an add-on.
export function baseOf(tier, tierFrom) {
  const want = tierFrom && tierFrom[tier];
  if (tier === "good") return "photo";
  if (want === "photo" || (TIERS.includes(want) && TIERS.indexOf(want) < TIERS.indexOf(tier))) return want;
  return TIERS[TIERS.indexOf(tier) - 1];
}

export function generationPrompt({ side, tiers, tier, note, taste, lessons, tierFrom, scene }) {
  const yard = side === "front" ? "front yard" : "backyard";
  const lines = tiers[tier] || [];
  const list = bullets(lines);
  const items = list.length ? list.map((b) => `- ${b}`).join("\n") : "- (no new visible items; only follow the special instructions below)";
  const layout = hasPlaced(lines) ? LAYOUT_RULES : "";
  const base = baseOf(tier, tierFrom);
  if (base === "photo") {
    const removal = lines.some((l) => l.id === "remove_grade" || (/remov|replac/i.test(l.name) && /lawn|grass|turf|sod/i.test(l.name)))
      ? "The existing lawn, artificial turf or bare dirt in the work area is removed and replaced by the items above.\n\n"
      : "";
    return (
      `IMAGE 1 is a real photo of a residential ${yard} in Reno/Sparks, Nevada (semi-arid high desert).\n\n` +
      (scene ? `What is where in IMAGE 1: ${scene}\n\n` : "") +
      `Generate a hyper-realistic photograph of the SAME ${yard} after this landscaping work is installed:\n${items}\n\n` +
      removal + (removal ? LAWN_EDGE_RULES : "") + FIT_RULES + layout +
      (taste ? `${taste}\n\n` : "") +
      lessonsText(lessons, tier) +
      "Keep the house walls, roofline, windows, doors, fence, existing trees, existing concrete and pavers, and the camera angle " +
      "and framing exactly as in IMAGE 1. Same daylight and season. Fit the work to the yard's real size. " +
      "Planting beds and any soil left uncovered are raked clean, with no weeds or dry grass.\n\n" +
      "Add nothing that is not on the list: no patio, fire pit, pergola, fountain, lights, furniture or other " +
      "features unless listed. This picture shows a priced option, so anything extra is a critical error." +
      special(note)
    );
  }
  const prev = LABEL[base];
  return (
    `IMAGE 1 is an approved design picture of a ${yard} (the ${prev} option). IMAGE 2 is the original photo of ` +
    "the same yard, for reference only.\n\n" +
    "Generate a hyper-realistic photograph that keeps EVERYTHING in IMAGE 1 exactly as it is (same camera angle " +
    "and framing, same house, same fence, same lawn or turf shape, same borders, same plants, same materials) and " +
    `adds ONLY these items, fitted into the existing yard:\n${items}\n\n` +
    layout + FIT_RULES +
    lessonsText(lessons, tier) +
    "Do not remove, move, resize or restyle anything already in IMAGE 1, and add nothing else. If you find yourself " +
    "redesigning the yard instead of adding to it, you have made a critical error." +
    special(note)
  );
}

const RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"];
export function nearestRatio(w, h) {
  const r = w / h;
  return RATIOS.reduce((best, x) => {
    const [a, b] = x.split(":").map(Number);
    const [c, d] = best.split(":").map(Number);
    return Math.abs(a / b - r) < Math.abs(c / d - r) ? x : best;
  }, "4:3");
}

// Estimate range per option, cumulative (Better includes Good, Best includes both), rounded to $100.
export function ranges(tiers, tierFrom) {
  const sum = (lines) => (lines || []).reduce((acc, l) => {
    const p = Number(l.price) || 0;
    const [lo, hi] = Array.isArray(l.range) ? l.range : [p * 0.85, p * 1.15];
    return [acc[0] + lo, acc[1] + hi];
  }, [0, 0]);
  // An add-on option costs what it builds on plus its own items; an alternative (drawn from the photo) stands alone.
  const raw = {};
  for (const t of TIERS) {
    const s = sum(tiers[t]);
    const base = baseOf(t, tierFrom);
    raw[t] = base === "photo" ? s : [raw[base][0] + s[0], raw[base][1] + s[1]];
  }
  return Object.fromEntries(TIERS.map((t) => [t, [Math.floor(raw[t][0] / 100) * 100, Math.ceil(raw[t][1] / 100) * 100]]));
}
