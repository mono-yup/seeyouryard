// Item list and default rate sheet for the proposal builder.
// Default rates are GUESSES for Reno/Sparks (Nov 2026), to be replaced by each landscaper's own rates
// in the builder's "My rates" screen. "look" is the wording the AI preview uses for the item;
// items with no look (haul-away, gas lines, controllers) are priced but never drawn.
// "where" is the default placement for things that need one; the landscaper can change it per job.
const CATALOG = {
  items: [
    // Ground and lawn
    { id: "remove_grade", name: "Remove old lawn or dirt and grade", unit: "sq ft", rate: 3, group: "Ground and lawn", look: null },
    { id: "turf", name: "Artificial turf with base and infill", unit: "sq ft", rate: 9.5, group: "Ground and lawn", look: "realistic artificial turf, evenly green, filling the main open yard area" },
    { id: "sod", name: "Soil prep and new sod lawn", unit: "sq ft", rate: 3.5, group: "Ground and lawn", look: "a healthy, freshly laid green sod lawn in the main open yard area" },
    { id: "rock", name: "Weed fabric and 3/4\" rock ground cover", unit: "sq ft", rate: 4, group: "Ground and lawn", look: "clean 3/4 inch tan-gray landscape rock ground cover with no weeds" },
    { id: "dg", name: "Decomposed granite area", unit: "sq ft", rate: 4.5, group: "Ground and lawn", look: "compacted tan decomposed granite with a clean edge" },
    { id: "bark", name: "Fresh bark in beds", unit: "sq ft", rate: 2.5, group: "Ground and lawn", look: "fresh dark brown bark mulch in the planting beds" },
    // Borders
    { id: "curb", name: "Concrete curb border", unit: "ft", rate: 12, group: "Borders", look: "a smooth gray poured-concrete curb border separating lawn from beds" },
    { id: "steel_edge", name: "Steel edging", unit: "ft", rate: 14, group: "Borders", look: "thin dark steel edging separating lawn from beds" },
    { id: "river_rock_border", name: "River-rock border", unit: "sq ft", rate: 9, group: "Borders", look: "a band of smooth gray-brown river rock along the fence-side beds" },
    // Hardscape
    { id: "paver_patio", name: "Paver patio", unit: "sq ft", rate: 24, group: "Patios and paths", look: "a tan-and-gray paver patio with a charcoal paver border", where: "attached to the existing patio nearest the camera (or to the house if there is none), same pavers, keeping the lawn one open shape" },
    { id: "paver_path", name: "Paver walkway", unit: "sq ft", rate: 22, group: "Patios and paths", look: "a paver walkway matching the patio, connecting the patio to the yard", where: "connecting the patio to the feature it leads to" },
    { id: "flagstone_path", name: "Flagstone stepping-stone path", unit: "sq ft", rate: 26, group: "Patios and paths", look: "a flagstone stepping-stone path set in rock, leading from the patio into the yard", where: "from the patio edge to a seating area or gate" },
    { id: "retaining_wall", name: "Stacked-stone retaining wall", unit: "face sq ft", rate: 55, group: "Patios and paths", look: "a low stacked-stone retaining wall along the back bed", where: "along the back bed, in front of the fence" },
    // Features
    { id: "fire_pit", name: "Stone fire pit with curved seat wall", unit: "each", rate: 6400, group: "Features", look: "a round stacked-stone fire pit with a curved stacked-stone seat wall beside it", where: "on the outer edge of the patio, seat wall facing the yard" },
    { id: "gas_fire_insert", name: "Gas fire pit insert", unit: "each", rate: 1600, group: "Features", look: null },
    { id: "pergola", name: "Cedar pergola, about 12 x 14 ft", unit: "each", rate: 4800, group: "Features", look: "a natural cedar wood pergola about 12 by 14 feet", where: "over part of the patio, on the side nearest the house" },
    { id: "grill_counter", name: "Stone grill counter (grill not included)", unit: "each", rate: 5800, group: "Features", look: "an outdoor kitchen counter with a stacked-stone base, granite top and built-in grill, under the pergola", where: "on the patio, under the pergola if there is one" },
    { id: "gas_line", name: "Gas line to fire pit and grill", unit: "each", rate: 1300, group: "Features", look: null },
    { id: "water_feature", name: "3-column stone fountain with pump", unit: "each", rate: 4900, group: "Features", look: "a three-column basalt bubbling fountain set in a ring of dark river rock", where: "in a planting bed where it can be seen from the patio, never in the middle of the lawn" },
    { id: "boulders", name: "Accent boulders", unit: "each", rate: 350, group: "Features", look: "natural tan granite accent boulders set in the beds", where: "in the planting beds, in small groups" },
    { id: "dry_creek", name: "Dry creek bed", unit: "ft", rate: 45, group: "Features", look: "a winding dry creek bed of mixed river rock", where: "through a side planting bed" },
    // Plants
    { id: "shrubs", name: "Drought-tolerant shrubs and grasses", unit: "each", rate: 80, group: "Plants", look: "drought-tolerant shrubs and ornamental grasses spaced along the beds" },
    { id: "accent_plants", name: "Evergreen accents", unit: "each", rate: 180, group: "Plants", look: "upright evergreen accent shrubs" },
    { id: "trees", name: "New trees (15 gallon)", unit: "each", rate: 450, group: "Plants", look: "young ornamental trees in the beds", where: "in the planting beds along the fence, spaced out" },
    // Water and light
    { id: "drip", name: "Drip irrigation zone", unit: "zone", rate: 650, group: "Water and lights", look: null },
    { id: "sprinkler_zone", name: "New sprinkler zone", unit: "zone", rate: 900, group: "Water and lights", look: null },
    { id: "controller", name: "Smart irrigation controller", unit: "each", rate: 350, group: "Water and lights", look: null },
    { id: "lights", name: "Low-voltage landscape lights", unit: "each", rate: 250, group: "Water and lights", look: "small low-voltage path and accent lights along the patio edge and seat wall, shown in daylight", where: "along the patio edge and paths" },
    // Job
    { id: "haul", name: "Haul-away and final clean-up", unit: "job", rate: 650, group: "Job", look: null },
  ],

  // Upgrade ideas by the main item in Good. Quantities are starting points the landscaper changes.
  // Better adds to Good; Best adds to Better.
  suggestions: {
    turf: {
      better: [["paver_patio", 300], ["fire_pit", 1], ["shrubs", 6], ["boulders", 3]],
      best: [["pergola", 1], ["grill_counter", 1], ["gas_line", 1], ["water_feature", 1], ["lights", 8]],
    },
    sod: {
      better: [["steel_edge", 100], ["shrubs", 10], ["controller", 1], ["paver_patio", 200]],
      best: [["fire_pit", 1], ["boulders", 3], ["lights", 8], ["accent_plants", 4]],
    },
    rock: {
      better: [["river_rock_border", 150], ["boulders", 3], ["shrubs", 10], ["drip", 1]],
      best: [["dry_creek", 30], ["flagstone_path", 80], ["accent_plants", 4], ["lights", 6]],
    },
    dg: {
      better: [["boulders", 3], ["shrubs", 10], ["drip", 1], ["steel_edge", 80]],
      best: [["paver_patio", 200], ["fire_pit", 1], ["lights", 8], ["accent_plants", 4]],
    },
    paver_patio: {
      better: [["fire_pit", 1], ["lights", 6], ["shrubs", 6]],
      best: [["pergola", 1], ["grill_counter", 1], ["gas_line", 1], ["water_feature", 1]],
    },
    shrubs: {
      better: [["drip", 1], ["boulders", 3], ["bark", 200]],
      best: [["dry_creek", 30], ["accent_plants", 4], ["lights", 6], ["trees", 2]],
    },
    _default: {
      better: [["shrubs", 8], ["boulders", 3], ["drip", 1]],
      best: [["paver_patio", 200], ["fire_pit", 1], ["lights", 8]],
    },
  },
};
if (typeof window !== "undefined") window.CATALOG = CATALOG;
if (typeof module !== "undefined") module.exports = CATALOG;
