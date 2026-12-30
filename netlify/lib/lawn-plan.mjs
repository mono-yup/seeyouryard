// Lawn care plans (/lawn/ makes them, /lawn-plan/?id= shows them): what's in Good / Better / Best, the year calendar
// for Reno/Sparks cool-season lawns, the price math, and the picture prompts. One place to change any of it.
// Jose, Dec 30 2026: good = mowing, better = fertilizer every 6 to 8 weeks, charged per treatment and separately from mowing
// (not a full-year plan, no monthly price), best = aeration and dethatching with preventative weed and insect care.
// Each plan includes the one before it, and every service has its own price each time it's done.
export const TIERS = ["good", "better", "best"];
export const LABEL = { good: "Good", better: "Better", best: "Best" };

// "each" = starting price each time, "unit" = how it reads after the price. Mowing, feeding, aeration, dethatching and weed prevention are the "From" prices on
// the Spanish Springs Lawn Care site. Insect prevention has no price there, so it starts at the weed prevention price.
export const SERVICES = [
  { id: "mow", tier: "good", name: "Weekly mowing", unit: "a visit", detail: "Mowed, edged and swept up. April to October.", each: 20 },
  { id: "feed", tier: "better", name: "Fertilizer", unit: "a treatment", detail: "Every 6 to 8 weeks while the grass is growing. Charged only when we do it.", each: 25 },
  { id: "dethatch", tier: "best", name: "Dethatching", unit: "each time", detail: "Once, in spring. Pulls out the dead layer that blocks water.", each: 65 },
  { id: "aerate", tier: "best", name: "Aeration", unit: "each time", detail: "Once, in fall. Opens hard clay so water and food reach the roots.", each: 65 },
  { id: "weeds", tier: "best", name: "Weed prevention", unit: "a treatment", detail: "Spring and fall, before weed seeds sprout.", each: 35 },
  { id: "bugs", tier: "best", name: "Insect prevention", unit: "a treatment", detail: "Once, in May, before grubs and billbugs do damage.", each: 35 },
];

// Timing: fertilizer every 6 to 8 weeks (Jose), so about late April, mid June, early August (light, for the heat) and late
// September. The rest follows University of Nebraska Extension's western cool-season calendar (pre-emergent, aeration, grubs).
// Dethatching comes before the spring weed treatment, and aeration before the fall one, so neither breaks the barrier.
export const CALENDAR = [
  { month: "March", jobs: [] },
  { month: "April", jobs: [["dethatch", "Dethatching"], ["weeds", "Spring weed prevention"], ["mow", "Weekly mowing starts"], ["feed", "Fertilizer 1, late April"]] },
  { month: "May", jobs: [["mow", "Weekly mowing"], ["bugs", "Grub and billbug prevention"]] },
  { month: "June", jobs: [["mow", "Weekly mowing"], ["feed", "Fertilizer 2, mid June"]] },
  { month: "July", jobs: [["mow", "Weekly mowing, cut taller for the heat"]] },
  { month: "August", jobs: [["mow", "Weekly mowing, cut taller for the heat"], ["feed", "Fertilizer 3, early August, light for the heat"]] },
  { month: "September", jobs: [["mow", "Weekly mowing"], ["aerate", "Aeration"], ["weeds", "Fall weed prevention"], ["feed", "Fertilizer 4, late September"]] },
  { month: "October", jobs: [["mow", "Weekly mowing, last cut of the year"]] },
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
