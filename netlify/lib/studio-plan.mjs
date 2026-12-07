// Planning prompt for the phone design studio. Unlike the landscaper builder's prompt (builder/ai-quote.js),
// Claude SEES the yard photo here and writes, per option, exactly what the picture must show in this yard.
// Why: with the builder prompt the studio ignored Jose's directions (2026-12-07, Kyle): Better/Best could only
// ADD upgrades on top of Good, the plan's own words were swapped for generic catalog looks, and the planner
// never saw the photo, so pictures didn't know where the lawn or the front door was.
import { z } from "zod";

const Item = z.object({
  id: z.string().nullable(), name: z.string(), qty: z.number(), unit: z.string(),
  unit_price: z.number(), low: z.number(), high: z.number(),
  look: z.string().nullable(), where: z.string().nullable(),
});
const Tier = z.object({ pitch: z.string(), from: z.enum(["photo", "good", "better"]), picture: z.string(), items: z.array(Item) });
export const StudioPlan = z.object({
  title: z.string(), area_sqft: z.number().nullable(), scene: z.string(), assumptions: z.array(z.string()),
  tiers: z.object({ good: Tier, better: Tier, best: Tier }),
});

function priceBook(catalog, rates) {
  return catalog.items.map((i) => `${i.id} | ${i.name} | per ${i.unit} | $${rates[i.id] ?? i.rate}`).join("\n");
}

const RULES = `You plan a free yard design for a homeowner in Reno / Sparks, Nevada (high desert). IMAGE 1 is their yard.
An image model will draw three options (Good, Better, Best) by editing this exact photo, using only what you write,
so every word must describe THIS yard as seen in the photo.

The designer's directions come first. If the job notes say what Good, Better or Best should be
(e.g. "Good = DG, Better = rock, Best = rock with a flagstone path to the door"), follow them exactly: same materials,
same order, nothing extra. Otherwise:
- GOOD = what local landscapers usually install for this request, done properly (the cheapest sensible option).
- BETTER and BEST = more detail and work, more value.

Each option is either an ADD-ON or an ALTERNATIVE:
- ADD-ON: it keeps everything in the option before it and adds items. Set "from" to that option ("good" or "better")
  and list ONLY the added items.
- ALTERNATIVE: it uses a different main material instead (e.g. rock instead of DG). Set "from" to "photo" and list ALL
  its items, including prep and removal, because it is drawn fresh from the photo and priced on its own.
Good is always from "photo".

Look at the photo and write "scene": 2-4 sentences naming where things are, as seen from the camera: the lawn or bare
area to change, the front door / porch / entrance, existing walks, beds and their materials (e.g. "dark gray rock along
the sidewalk", "tan DG bed on the right"), and anything temporary lying in the yard.

For every visible item write "look" (material, color, size, how it is finished) and "where" (exactly where it goes in
this photo, e.g. "the whole dead lawn in the center, from the sidewalk to the porch walk and the DG bed on the right").
Write "look" even when the item is in the price book; your words, not the book's, are drawn. Prep, removal,
haul-away and irrigation have look null.

"picture" (per option) is the instruction for the image model, 2-5 sentences: what changes, what the edges look like,
what must stay exactly as it is. Paths and walkways must lead to the real entrance you saw in the photo.

Picture rules learned from the designer's ratings:
- Lawn replacement: the old lawn edging (metal, plastic or concrete strip) is removed and must not show.
  New DG next to existing DG of the same color flows into it with no border. New rock meets beds with a natural,
  irregular edge, never a hard straight border.
- Reuse what is already on site: if the yard already has a rock or DG, the new area uses the same one
  (same color, size and shape) unless the notes say otherwise. Otherwise pick colors that complement the house.
- No boulders unless the notes ask for them. No features the notes don't ask for in Good.
- Keep the house, porch and anything on it, fences, trees, shrubs, walks, cars and neighbors exactly as they are.
- Temporary things lying in the work area (bags, deflated decorations, hoses, trash) are cleared away.

Pricing: use the price book when an item matches (its id, unit and rate as unit_price); otherwise id null.
low and high are the typical per-unit range local landscapers charge. Estimate quantities from the photo and list
each guess in assumptions. Whole numbers, no $ signs. Keep names short and plain.`;

function job(meta) {
  const lines = [`${meta.side === "front" ? "Front" : "Back"} yard.`];
  if (meta.notes) lines.push(`Job notes and directions (follow these): ${meta.notes}`);
  if (meta.styles && meta.styles.length) lines.push(`They want: ${meta.styles.join(", ")}.`);
  if (meta.taste) lines.push(meta.taste);
  if (meta.budget) lines.push(`Budget they mentioned: ${meta.budget}.`);
  return lines.join("\n");
}

export function planPrompt({ meta, catalog, rates, request, current }) {
  let text = `${RULES}\n\nPrice book (id | name | unit | rate):\n${priceBook(catalog, rates)}\n\nThe job:\n${job(meta)}`;
  if (request && current) {
    text += `\n\nThe current plan:\n${JSON.stringify(current)}\n\nThe designer asks for this change:\n"""${String(request).slice(0, 1000)}"""\n` +
      "Apply that change (it wins over the current plan) and keep the rest the same.";
  }
  return text;
}

// Claude's plan -> the studio's line format. The plan's own look/where always win over the catalog's generic ones.
export function toStudioPlan(out, catalog, rates) {
  const byId = Object.fromEntries(catalog.items.map((i) => [i.id, i]));
  const n = (v) => { const x = Number(v); return isFinite(x) && x >= 0 ? x : 0; };
  const T = ["good", "better", "best"];
  const tiers = {}, tierFrom = {}, picture = {}, pitch = {};
  for (const k of T) {
    const t = out.tiers[k];
    tierFrom[k] = k === "good" ? "photo" : (t.from === "photo" || T.indexOf(t.from) < T.indexOf(k) ? t.from : T[T.indexOf(k) - 1]);
    picture[k] = String(t.picture || "").slice(0, 1200);
    pitch[k] = String(t.pitch || "").slice(0, 160);
    tiers[k] = (t.items || []).slice(0, 20).map((it) => {
      const cat = it.id && byId[it.id];
      const qty = Math.max(1, Math.round(n(it.qty)));
      const rate = n(it.unit_price) || (cat ? (rates[cat.id] ?? cat.rate) : 0);
      const low = n(it.low), high = n(it.high);
      return {
        id: cat ? cat.id : null,
        name: String(it.name || (cat && cat.name) || "Item").slice(0, 80),
        unit: String(it.unit || (cat && cat.unit) || "each").slice(0, 16),
        group: cat ? cat.group : "Custom",
        qty, rate, price: Math.round(rate * qty),
        range: low && high && high >= low ? [Math.round(low * qty), Math.round(high * qty)] : null,
        look: it.look ? String(it.look).slice(0, 400) : (cat ? cat.look : null),
        where: it.where ? String(it.where).slice(0, 300) : (cat ? cat.where : undefined),
      };
    });
  }
  return {
    plan: {
      tiers, pitch, picture, scene: String(out.scene || "").slice(0, 800),
      title: String(out.title || "").slice(0, 60), area: n(out.area_sqft) || null,
      assumptions: (out.assumptions || []).slice(0, 6).map((s) => String(s).slice(0, 160)),
    },
    tierFrom,
  };
}
