// Lawn care plans (/lawn/ makes them, /lawn-plan/?id= shows them): what's in Good / Better / Best, the year calendar
// for Reno/Sparks cool-season lawns, the price math, and the picture prompts. One place to change any of it.
// Jose, Dec 30 2026: good = mowing, better = fertilizer every 6 to 8 weeks, charged per treatment and separately from mowing
// (not a full-year plan, no monthly price), best = aeration, dethatching, preventative weed
// care and preventative insect care for ONE payment a year. Each plan includes the one before it.
export const TIERS = ["good", "better", "best"];
export const LABEL = { good: "Good", better: "Better", best: "Best" };

// "each" = starting price each time, "unit" = how it reads after the price. Starting prices are the "From" prices on the
// Spanish Springs Lawn Care site. The yearly package adds up aeration $65, dethatching $65, weed prevention $35 twice and
// insect prevention $35 (a guess, the site has no price for it).
export const SERVICES = [
  { id: "mow", tier: "good", name: "Weekly mowing", unit: "a visit", detail: "Mowed, edged and swept up. April to October.", each: 20 },
  { id: "feed", tier: "better", name: "Fertilizer", unit: "a treatment", detail: "Every 6 to 8 weeks while the grass is growing. Charged only when we do it.", each: 25 },
  { id: "yearly", tier: "best", name: "Lawn renovation and damage prevention for the whole year", unit: "a year", detail: "Aeration, dethatching, weed prevention in spring and fall, and insect prevention. One payment.", each: 235 },
];

// Timing, researched Dec 30 2026. Fertilizer: Moana Nursery (Reno): mid April, June 1, mid September, late October, plus a light
// one in early August only if the lawn fades (UNR Extension: no feeding in summer heat). Weed prevention: Reno companies do it
// February to March. Dethatch and aerate first, then weed prevention, so the barrier isn't broken. Insect prevention
// (chlorantraniliprole) works from mid April to early June. So the yearly package is one payment but three visits:
// "whole year" (Jose's wording) needs the fall weed treatment too, for winter weeds like cheatgrass (October to early November).
export const CALENDAR = [
  { month: "March", jobs: [["yearly", "Dethatching and aeration"], ["yearly", "Spring weed prevention, right after"]] },
  { month: "April", jobs: [["mow", "Weekly mowing starts"], ["feed", "Fertilizer 1, mid April"]] },
  { month: "May", jobs: [["mow", "Weekly mowing"], ["yearly", "Insect prevention"]] },
  { month: "June", jobs: [["mow", "Weekly mowing"], ["feed", "Fertilizer 2, early June"]] },
  { month: "July", jobs: [["mow", "Weekly mowing, cut taller for the heat"]] },
  { month: "August", jobs: [["mow", "Weekly mowing, cut taller for the heat"], ["feed", "Fertilizer 3, light, only if the lawn needs it"]] },
  { month: "September", jobs: [["mow", "Weekly mowing"], ["feed", "Fertilizer 4, mid September"]] },
  { month: "October", jobs: [["mow", "Weekly mowing, last cut of the year"], ["yearly", "Fall weed prevention"], ["feed", "Fertilizer 5, late October"]] },
  { month: "Nov to Feb", jobs: [] },
];

export const defaultPrices = () => Object.fromEntries(SERVICES.map((s) => [s.id, s.each]));
export const includes = (tier, serviceTier) => TIERS.indexOf(serviceTier) <= TIERS.indexOf(tier);

// Prices Jose types in; anything blank or odd falls back to the starting price.
export function cleanPricing(p) {
  const each = (p && p.each) || {};
  return { each: Object.fromEntries(SERVICES.map((s) => {
    const n = Number(each[s.id]);
    return [s.id, each[s.id] !== "" && each[s.id] != null && n >= 0 && n <= 5000 ? Math.round(n * 100) / 100 : s.each];
  })) };
}

// ---------- pictures ----------
// Only the grass may change. Good is drawn from the photo, Better from Good, Best from Better.
const KEEP = `Edit this photo. It must stay the same photo: same camera angle, framing, zoom, sunlight and shadows, season, sky, house, trees, shrubs, planting beds, rock, edging, driveway, sidewalk, street and vehicles, all exactly where they are and exactly as they look now. The lawn keeps its exact outline and size: grass never spreads past the bed edging into beds, rock, gravel or bare ground, no new beds, plants, rock or concrete, no people, tools, signs or text. Changing anything other than the lawn surface is a critical error.`;
const WHAT = {
  good: `Change only the condition of the lawn to show it right after a basic mowing visit: grass cut to one even height of about 3 inches, clean crisp edges along concrete and beds, grass growing in sidewalk cracks trimmed off, fallen leaves and debris on the lawn and concrete cleaned up. Mowing does not feed the lawn or kill weeds, so the grass keeps the SAME color it has now, including the tan or faded areas, the thin spots, and the patches of weeds or clover, only cut short. Making the grass greener or thicker is a critical error.`,
  better: `Change only the lawn to show the same lawn after a season of regular feeding: a clearly healthier, even medium green across the whole lawn, the tan and faded areas greened up, thin spots partly filled in. It is still a normal home lawn: a few small patches of clover or weeds remain and it is not perfectly dense. Same height and same clean edges. Natural grass color, not neon.`,
  best: `Change only the lawn to show the same lawn after a full year of feeding, aeration, dethatching and weed prevention: thick, dense, uniform deep green turf with no weeds, no clover, no bare or thin spots, and faint mowing stripes. Same height and same clean edges. It must look like real, well kept grass in this exact light, not artificial turf and not neon green.`,
};
export const picturePrompt = (tier, note) => `${KEEP}\n\n${WHAT[tier]}${note ? `\n\nExtra instructions from the owner, follow them exactly: ${note}` : ""}`;
export const baseTier = (tier) => ({ good: "photo", better: "good", best: "better" })[tier];
