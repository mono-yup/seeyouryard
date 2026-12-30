// Lawn care plans (/lawn/ makes them, /lawn-plan/?id= shows them): what's in Good / Better / Best, the year calendar
// for Reno/Sparks cool-season lawns, the price math, and the picture prompts. One place to change any of it.
// Jose, Dec 30 2026: good = mowing, better = fertilizer every 6 to 8 weeks, charged per treatment and separately from mowing
// (not a full-year plan, no monthly price), best = aeration, dethatching, preventative weed
// care and preventative insect care for ONE payment a year. Each plan includes the one before it.
export const TIERS = ["good", "better", "best"];
export const LABEL = { good: "Good", better: "Better", best: "Best" };

// "each" = starting price each time, "unit" = how it reads after the price. Starting prices are the "From" prices on the
// Spanish Springs Lawn Care site. The yearly line adds up aeration $65, dethatching $65, seeding $25, weed prevention $35
// and insect prevention $35 (a guess, the site has no price for it).
const SERVICES = [
  { id: "mow", tier: "good", name: "Weekly mowing", unit: "a visit", detail: "Mowed, edged and swept up. April to October.", each: 20 },
  { id: "feed", tier: "better", name: "Fertilizer", unit: "a treatment", detail: "Every 6 to 8 weeks while the grass is growing. Charged only when we do it.", each: 25 },
  { id: "yearly", tier: "best", name: "Lawn renovation and damage prevention for the whole year", short: "Renovation and damage prevention", unit: "a year", detail: "Dethatching, aeration and new seed in early fall. Weed prevention in spring. Insect prevention in May. One payment.", each: 225 },
];

// Timing, researched Dec 30 2026. Fertilizer: Moana Nursery (Reno): mid April, June 1, mid September, late October, plus a light
// one in early August only if the lawn fades (UNR Extension: no feeding in summer heat). Weed prevention: Reno companies do it
// February to March. Dethatching and aeration are paired with seed and fertilizer (Jose), which puts them in early fall:
// weed prevention also stops grass seed, so seed can't go down with it in spring, and there is no fall weed treatment
// in a seeding year. Insect prevention (chlorantraniliprole) works from mid April to early June.
const CALENDAR = [
  { month: "March", jobs: [["yearly", "Weed prevention"]] },
  { month: "April", jobs: [["mow", "Weekly mowing starts"], ["feed", "Fertilizer 1, mid April"]] },
  { month: "May", jobs: [["mow", "Weekly mowing"], ["yearly", "Insect prevention"]] },
  { month: "June", jobs: [["mow", "Weekly mowing"], ["feed", "Fertilizer 2, early June"]] },
  { month: "July", jobs: [["mow", "Weekly mowing, cut taller for the heat"]] },
  { month: "August", jobs: [["mow", "Weekly mowing, cut taller for the heat"], ["feed", "Fertilizer 3, light, only if the lawn needs it"]] },
  { month: "September", jobs: [["yearly", "Dethatching, aeration and new seed, early September"], ["feed", "Fertilizer 4, with the seed"], ["mow", "Weekly mowing, once the new seed is up"]] },
  { month: "October", jobs: [["mow", "Weekly mowing, last cut of the year"], ["feed", "Fertilizer 5, late October"]] },
  { month: "Nov to Feb", jobs: [] },
];

// ---------- repair: a lawn with brown or dead spots ----------
// Jose, Dec 30 2026: this lawn needs the renovation in spring, so it's in every option. How it's done (Colorado State and
// University of Minnesota Extension): find the cause, cut low, dethatch, aerate, seed, starter fertilizer, water lightly every day.
// Reno seeding window is about April 4 to June 2 (soil over 50 F). No weed prevention the first year: it stops grass seed
// (Colorado State: wait a year), and no weed killer until the new grass has been mowed 5 to 6 times. Early fall is the better
// seeding time, so Best seeds the thin spots again in September.
// Starting prices from the site: renovation = Seasonal Lawn Renovation $100 (dethatch, aerate, fertilizer) + seeding $25;
// yearly = aeration $65 + seeding $25 + weed control $20 + insects $35 (a guess).
const REPAIR_SERVICES = [
  { id: "reno", tier: "good", name: "Spring lawn renovation", unit: "one time", detail: "We find what's killing the grass, then dethatch, aerate, plant new seed and add starter fertilizer. All in April.", each: 125 },
  { id: "mow", tier: "good", name: "Weekly mowing", unit: "a visit", detail: "Mowed, edged and swept up. Starts in May, once the new grass is tall enough, and runs to October.", each: 20 },
  { id: "feed", tier: "better", name: "Fertilizer", unit: "a treatment", detail: "Every 6 to 8 weeks after the starter fertilizer, while the grass is growing. Charged only when we do it.", each: 25 },
  { id: "recover", tier: "best", name: "Fall reseeding and damage prevention for the whole year", short: "Fall reseeding and damage prevention", unit: "a year", detail: "Insect prevention in May, weed treatment in summer, then aeration and new seed on any thin spots in September. One payment.", each: 145 },
];
const REPAIR_CALENDAR = [
  { month: "March", jobs: [["reno", "Check sprinklers, soil and bugs to find the cause"]] },
  { month: "April", jobs: [["reno", "Dethatching and aeration"], ["reno", "New seed and starter fertilizer"]] },
  { month: "May", jobs: [["mow", "Weekly mowing starts, once the new grass is 3 inches"], ["recover", "Insect prevention"]] },
  { month: "June", jobs: [["mow", "Weekly mowing"], ["feed", "Fertilizer 1, early June"], ["recover", "Weed treatment, after 6 mowings"]] },
  { month: "July", jobs: [["mow", "Weekly mowing, cut taller for the heat"]] },
  { month: "August", jobs: [["mow", "Weekly mowing, cut taller for the heat"], ["feed", "Fertilizer 2, light, only if the lawn needs it"]] },
  { month: "September", jobs: [["recover", "Aeration and new seed on thin spots, early September"], ["feed", "Fertilizer 3, mid September"], ["mow", "Weekly mowing"]] },
  { month: "October", jobs: [["mow", "Weekly mowing, last cut of the year"], ["feed", "Fertilizer 4, late October"]] },
  { month: "Nov to Feb", jobs: [] },
];

// The two kinds of plan. Plans made before there were two have no kind and are "healthy".
export const KINDS = {
  healthy: {
    label: "Doing okay", services: SERVICES, calendar: CALENDAR, note: "",
    head: { good: "Neat and mowed", better: "Everything in Good, plus fertilizer", best: "Everything in Better, plus renovation and prevention" },
    cap: { today: "Your lawn today.", good: "Good: cut, edged and cleaned up. Mowing keeps it neat, but the thin spots and weeds stay.", better: "Better: regular fertilizer brings deeper color and helps thin spots fill in.", best: "Best: thick and even, with fewer weeds and less bug damage." },
    artCap: { good: "Good: the grass is cut and edged. The soil underneath isn't touched.", better: "Better: the soil gets fed too, so the grass is greener and the roots grow deeper.", best: "Best: the dead layer is cleared, packed soil is loosened, and weeds and insects are prevented." },
    fine: "Mowing and fertilizer are paid each time. Renovation and damage prevention is one payment a year.",
  },
  repair: {
    label: "Brown or dead spots", services: REPAIR_SERVICES, calendar: REPAIR_CALENDAR,
    note: "Your part: new seed has to stay damp. Water lightly 2 to 3 times a day for the first 3 weeks, and keep kids and pets off until we've mowed it a few times.",
    head: { good: "Dead spots seeded, then mowed", better: "Everything in Good, plus fertilizer", best: "Everything in Better, plus fall reseeding and prevention" },
    cap: { today: "Your lawn today.", good: "Good: new grass comes up in the dead spots. It starts out thinner and lighter than the rest.", better: "Better: regular fertilizer helps the new grass thicken and blend in.", best: "Best: thin spots get seeded again in fall, for a thick, even lawn." },
    artCap: { good: "Good: bare spots get new seed, the dead layer is cleared and packed soil is loosened.", better: "Better: the soil gets fed all season, so the new grass fills in.", best: "Best: bare spots are seeded again in fall, and weeds and insects are taken care of." },
    fine: "Spring renovation is paid one time. Mowing and fertilizer are paid each time. Fall reseeding and damage prevention is one payment a year.",
  },
};
// Graphics for a client with no lawn photo (Jose, Dec 30 2026): one set per kind, no Today picture. A cutaway of the lawn
// and soil that shows what each option takes care of. Drawn by tools/lawn_art.cjs; keep both in step.
export const stockUrl = (kind, tier) => `/lawn-plan/stock/${cleanKind(kind)}-${tier}.png`;
export const cleanKind = (k) => (Object.hasOwn(KINDS, k || "") ? k : "healthy");

// Prices Jose types in; anything blank or odd falls back to the starting price.
export function cleanPrices(each, kind) {
  each = each || {};
  return Object.fromEntries(KINDS[cleanKind(kind)].services.map((s) => {
    const n = Number(each[s.id]);
    return [s.id, each[s.id] !== "" && each[s.id] != null && n >= 0 && n <= 5000 ? Math.round(n * 100) / 100 : s.each];
  }));
}

// ---------- pictures ----------
// Only the grass may change. Good is drawn from the photo, Better from Good, Best from Better.
const KEEP = `Edit this photo. It must stay the same photo: same camera angle, framing, zoom, sunlight and shadows, season, sky, house, trees, shrubs, planting beds, rock, edging, driveway, sidewalk, street and vehicles, all exactly where they are and exactly as they look now. The lawn keeps its exact outline and size: grass never spreads past the bed edging into beds, rock, gravel or bare ground, no new beds, plants, rock or concrete, no people, tools, signs or text. Changing anything other than the lawn surface is a critical error.`;
const WHAT = {
  good: `Change only the condition of the lawn to show it right after a basic mowing visit: grass cut to one even height of about 3 inches, clean crisp edges along concrete and beds, grass growing in sidewalk cracks trimmed off, fallen leaves and debris on the lawn and concrete cleaned up. Mowing does not feed the lawn or kill weeds, so the grass keeps the SAME color it has now, including the tan or faded areas, the thin spots, and the patches of weeds or clover, only cut short. Making the grass greener or thicker is a critical error.`,
  better: `Change only the lawn to show the same lawn after a season of regular feeding: a clearly healthier, even medium green across the whole lawn, the tan and faded areas greened up, thin spots partly filled in. It is still a normal home lawn: a few small patches of clover or weeds remain and it is not perfectly dense. Same height and same clean edges. Natural grass color, not neon.`,
  best: `Change only the lawn to show the same lawn after a full year of feeding, aeration, dethatching and weed prevention: thick, dense, uniform deep green turf with no weeds, no clover, no bare or thin spots, and faint mowing stripes. Same height and same clean edges. It must look like real, well kept grass in this exact light, not artificial turf and not neon green.`,
};
const WHAT_REPAIR = {
  good: `Change only the lawn to show the same lawn about two months after a spring renovation (dead grass cleared, new seed planted) and mowing: the brown, dead and bare spots have grown in with young new grass that is thinner, finer and a lighter fresh green than the old grass around it, so you can still tell where the spots were. A little soil shows through in the thinnest places and a few weeds remain. Even height of about 3 inches, clean edges, no leaves or debris. Real, not perfect, and not neon.`,
  better: `Change only the lawn to show the same lawn after a season of regular feeding: the new grass in the old dead spots has thickened and nearly matches the grass around it, an even healthy medium green, only slightly thinner in a few places, with a few small weeds. Same height and clean edges. Natural grass color, not neon.`,
  best: WHAT.best.replace("feeding, aeration, dethatching and weed prevention", "feeding, a second seeding, aeration and weed and insect care"),
};
export const picturePrompt = (tier, note, kind) => `${KEEP}\n\n${(cleanKind(kind) === "repair" ? WHAT_REPAIR : WHAT)[tier]}${note ? `\n\nExtra instructions from the owner, follow them exactly: ${note}` : ""}`;
export const baseTier = (tier) => ({ good: "photo", better: "good", best: "better" })[tier];
