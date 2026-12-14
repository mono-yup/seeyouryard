// Fixed libraries for the homeowner's yard assessment (/design/). Claude only picks ids from these lists and writes
// where each one goes in this yard; names, sizes, water, bloom, pros/cons and photos come from here, so nothing is invented.
//
// Plant photos are real photos from Wikimedia Commons (licenses and authors below, credited on the page).
// /api/studio?plant=<id> fetches each one from Wikimedia once and keeps it in the Blobs store (plants/<id>),
// so client pages never hotlink Wikimedia.
import { createHash } from "node:crypto";

const P = (id, name, latin, kind, size, water, bloom, sun, note, file, w, artist, license) =>
  ({ id, name, latin, kind, size, water, bloom, sun, note, photo: { file, w, artist, license } });

export const PLANTS = [
  P("russian-sage", "Russian sage", "Salvia yangii", "Perennial", "3-4 ft tall, 3 ft wide", "Very low", "Jul-Oct, lavender blue", "Full sun",
    "Silvery stems and a long haze of blue. Deer and rabbits leave it alone.", "Russian_sage_by_RO_IV.jpg", 2418, "Rationalobserver", "CC BY-SA 4.0"),
  P("penstemon", "Rocky Mountain penstemon", "Penstemon strictus", "Perennial", "2-3 ft tall, 2 ft wide", "Very low", "May-Jun, blue purple", "Full sun",
    "Tall spikes of blue in early summer. Hummingbirds love it.", "Penstemon_strictus_-_Todd_Boland_01.jpg", 1360, "Todd Boland", "CC BY 4.0"),
  P("blue-flax", "Blue flax", "Linum lewisii", "Perennial", "1.5-2 ft tall, 1.5 ft wide", "Very low", "May-Jul, sky blue", "Full sun",
    "Airy native wildflower that reseeds lightly in rock and DG.", "Linum_lewisii,_blue_flax,_Albuquerque.JPG", 2627, "Skoch3", "CC BY-SA 3.0"),
  P("blanket-flower", "Blanket flower", "Gaillardia aristata", "Perennial", "1-2 ft tall, 2 ft wide", "Low", "Jun-Sep, red and yellow", "Full sun",
    "Blooms all summer in the hottest spots.", "Gaillardia_aristata_0059.JPG", 4000, "Walter Siegmund", "CC BY-SA 4.0"),
  P("yarrow", "Yarrow", "Achillea millefolium", "Perennial", "1.5-2.5 ft tall, 2 ft wide", "Low", "Jun-Sep, white (also yellow, pink)", "Full sun",
    "Tough, fern-like leaves and flat flower heads. Takes heat and poor soil.", "Achillea_millefolium_(bright).jpg", 3328, "SAplants", "CC BY-SA 4.0"),
  P("lavender", "English lavender", "Lavandula angustifolia", "Perennial", "1.5-2 ft tall, 2 ft wide", "Low", "Jun-Jul, purple", "Full sun",
    "Fragrant, evergreen-gray mounds that line a path well. Needs good drainage.", "Mostar Lavender bush.jpg", 2736, "Jiaminglimjm", "CC0"),
  P("catmint", "Catmint", "Nepeta × faassenii", "Perennial", "1.5-2 ft tall, 2-3 ft wide", "Low", "May-Sep, lavender blue", "Full sun to part shade",
    "Soft blue billows. Shear it after the first bloom and it flowers again.", "Nepeta_faassenii6.jpg", 1712, "KENPEI", "CC BY-SA 3.0"),
  P("apache-plume", "Apache plume", "Fallugia paradoxa", "Shrub", "3-5 ft tall, 4 ft wide", "Very low", "May-Sep, white, then pink feathery seed heads", "Full sun",
    "Desert shrub that looks soft and wispy all summer.", "Fallugia_paradoxa_2017.jpg", 1728, "Andrew Hart", "CC BY-SA 4.0"),
  P("rabbitbrush", "Rubber rabbitbrush", "Ericameria nauseosa", "Shrub", "3-5 ft tall, 4 ft wide", "Very low", "Aug-Oct, bright yellow", "Full sun",
    "Great Basin native that lights up in fall when little else blooms.", "Chrysothamnus_nauseosus_7991.jpg", 800, "Walter Siegmund", "CC BY 2.5"),
  P("fernbush", "Fernbush", "Chamaebatiaria millefolium", "Shrub", "4-6 ft tall, 4-5 ft wide", "Very low", "Jul-Sep, white", "Full sun",
    "Great Basin native with fragrant, fern-like leaves. Good screening shrub.", "Chamaebatiaria_millefolium_2.jpg", 1800, "Stan Shebs", "CC BY-SA 3.0"),
  P("blue-fescue", "Blue fescue", "Festuca glauca", "Grass", "8-12 in tall, 12 in wide", "Low", "Blue foliage all year", "Full sun",
    "Neat blue tufts that look sharp in rows or groups in rock and DG.", "Festuca_glauca_001_Tehran_Botanical_garden_2016.jpg", 5472, "Averater", "CC BY 4.0"),
  P("feather-reed-grass", "Feather reed grass 'Karl Foerster'", "Calamagrostis × acutiflora", "Grass", "4-5 ft tall, 2 ft wide", "Low to moderate", "Jun-Sep, tan plumes that stand all winter", "Full sun to part shade",
    "Upright grass that sways in the wind. Adds height along fences and walls.", "Calamagrostis_×_acutiflora_Overdam_2zz.jpg", 1000, "David J. Stang", "CC BY-SA 4.0"),
  P("yucca", "Soapweed yucca", "Yucca glauca", "Accent", "2-3 ft tall, 3 ft wide (4 ft flower spike)", "Very low", "Jun, creamy white", "Full sun",
    "Evergreen spiky accent. Keep it back from paths and play areas.", "Yucca_glauca_-_Coryn_Fox_Corvus_-_769481283.jpeg", 2048, "Coryn Fox Corvus", "CC BY 4.0"),
  P("sedum", "Showy stonecrop (sedum)", "Hylotelephium telephium", "Perennial", "1.5-2 ft tall, 2 ft wide", "Low", "Aug-Oct, pink to rust", "Full sun",
    "Fleshy leaves and late flowers. Bees love it and it looks good into winter.", "Sedum_telephium_240808e.jpg", 2055, "Bernd Haynold", "CC BY-SA 3.0"),
  P("ice-plant", "Hardy ice plant", "Delosperma", "Groundcover", "3-6 in tall, 2 ft wide", "Low", "Jun-Sep, magenta", "Full sun",
    "Low succulent carpet that spills over rock and wall edges.", "Delosperma_March_2015-2.jpg", 6859, "Alvesgaspar", "CC BY-SA 4.0"),
  P("creeping-thyme", "Creeping thyme", "Thymus serpyllum", "Groundcover", "2-4 in tall, 1.5 ft wide", "Low", "Jun-Jul, pink purple", "Full sun",
    "Fills the gaps between flagstones and takes light foot traffic.", "Thymus_serpyllum1.jpg", 800, "Wikimedia Commons contributor", "CC BY-SA 3.0"),
  P("sulphur-buckwheat", "Sulphur buckwheat", "Eriogonum umbellatum", "Perennial", "1 ft tall, 2 ft wide", "Very low", "Jun-Aug, yellow", "Full sun",
    "Nevada native mat with yellow pom-poms. Leaves turn red in winter.", "Eriogonum_umbellatum_4672.JPG", 2848, "Walter Siegmund", "CC BY-SA 3.0"),
  P("agastache", "Sunset hyssop", "Agastache rupestris", "Perennial", "1.5-2.5 ft tall, 1.5 ft wide", "Low", "Jul-Oct, orange and pink", "Full sun",
    "Licorice-scented leaves and a hummingbird magnet.", "Agastache_rupestris1_lg.jpg", 800, "Charlie McDonald", "Public domain"),
  P("four-oclock", "Desert four o'clock", "Mirabilis multiflora", "Perennial", "1.5 ft tall, 3-4 ft wide", "Very low", "Jun-Sep, magenta", "Full sun",
    "Big mound covered in flowers that open in the afternoon.", "Mirabilis_multiflora_2.jpg", 1600, "Stan Shebs", "CC BY-SA 3.0"),
  P("creeping-juniper", "Creeping juniper", "Juniperus horizontalis", "Groundcover", "6-12 in tall, 4-8 ft wide", "Low", "Evergreen", "Full sun",
    "Evergreen carpet for slopes and big areas. Green all winter.", "Creeping juniper Juniperus horizontalis Washington Island Wisconsin.jpg", 3510, "Joshua Mayer", "CC BY-SA 2.0"),
  P("golden-currant", "Golden currant", "Ribes aureum", "Shrub", "3-6 ft tall, 4 ft wide", "Low", "Apr, yellow and clove scented, then berries", "Full sun to part shade",
    "Native shrub with spring flowers, summer berries for birds and fall color.", "Ribes_aureum_var_aureum_4.jpg", 1200, "Stan Shebs", "CC BY-SA 3.0"),
  P("mountain-mahogany", "Curl-leaf mountain mahogany", "Cercocarpus ledifolius", "Small tree", "8-15 ft tall, 6-10 ft wide", "Very low", "Evergreen, feathery seeds in fall", "Full sun",
    "Native evergreen small tree. Shade and privacy with almost no water.", "Curl-leaf_mountain_mahogany_Cercocarpus_ledifolius_big_bush.jpg", 2592, "Dcrjsr", "CC BY-SA 3.0"),
  P("coneflower", "Purple coneflower", "Echinacea purpurea", "Perennial", "2-3 ft tall, 1.5 ft wide", "Low to moderate", "Jun-Sep, purple pink", "Full sun",
    "Classic summer flower. Leave the seed heads for finches in winter.", "Echinacea_purpurea_Grandview_Prairie.jpg", 2848, "Eric Hunt", "CC BY-SA 4.0"),
  P("black-eyed-susan", "Black-eyed Susan", "Rudbeckia fulgida", "Perennial", "2-3 ft tall, 2 ft wide", "Moderate", "Jul-Oct, golden yellow", "Full sun to part shade",
    "Cheerful late-summer color. Best near drip lines or a little extra water.", "Rudbeckia_fulgida.JPG", 2272, "Jerzy Opioła", "CC BY-SA 3.0"),
  P("hummingbird-trumpet", "Hummingbird trumpet", "Epilobium canum", "Perennial", "1-2 ft tall, 2-3 ft wide", "Very low", "Aug-Oct, orange red", "Full sun",
    "Late-season tubes of red-orange that hummingbirds find fast.", "Zauschneria_flowers-500px.jpg", 499, "Stan Shebs", "CC BY-SA 3.0"),
  P("blue-mist-spirea", "Blue mist spirea", "Caryopteris × clandonensis", "Shrub", "2-3 ft tall, 3 ft wide", "Low", "Aug-Sep, blue", "Full sun",
    "Small shrub covered in blue when summer flowers fade. Cut back each spring.", "Caryopteris_x_clandonensis_'Heavenly_Blue'_2016-09-04_01.jpg", 4250, "Agnieszka Kwiecień, Nova", "CC BY-SA 4.0"),
  P("creeping-oregon-grape", "Creeping Oregon grape", "Berberis repens", "Groundcover", "1 ft tall, 3 ft wide", "Low", "Apr-May, yellow, then blue berries", "Part shade to shade",
    "Evergreen for shady north sides and under trees. Turns burgundy in winter.", "Berberis_repens-_Anders_Hastings_01.jpg", 2048, "Anders Hastings", "CC BY 4.0"),
  P("coral-bells", "Coral bells", "Heuchera sanguinea", "Perennial", "1-1.5 ft tall, 1 ft wide", "Moderate", "May-Jul, coral red", "Part shade",
    "Little bells on thin stems for shady beds near the house.", "Heuchera sanguinea flowers.jpg", 2816, "Neelix", "Public domain"),
  P("daylily", "Stella de Oro daylily", "Hemerocallis 'Stella de Oro'", "Perennial", "1-1.5 ft tall, 1.5 ft wide", "Moderate", "May-Sep, golden yellow", "Full sun to part shade",
    "Reliable reblooming daylily. Easy along walks and entries.", "Hemerocallis Stella de Oro.jpg", 1024, "Wikimedia Commons contributor", "CC BY-SA 3.0"),
  P("evening-primrose", "Missouri evening primrose", "Oenothera macrocarpa", "Perennial", "6-12 in tall, 1.5-2 ft wide", "Low", "Jun-Aug, lemon yellow", "Full sun",
    "Big yellow cups on a low mound. Good at the front of rock beds.", "Oenothera_macrocarpa_Tennessee.jpg", 2644, "Mason Brock", "Public domain"),
  P("sagebrush", "Big sagebrush", "Artemisia tridentata", "Shrub", "2-6 ft tall, 3-5 ft wide", "Very low", "Silver foliage all year", "Full sun",
    "Nevada's state flower. Silver, fragrant and made for this climate.", "Sagebrushsjc.jpg", 480, "Peemus", "CC BY-SA 3.0"),
];
export const PLANT_IDS = PLANTS.map((p) => p.id);
export const plantById = Object.fromEntries(PLANTS.map((p) => [p.id, p]));

// Wikimedia thumbnail URL for a Commons file (500 px wide is one of Wikimedia's standard sizes).
export function commonsThumb(photo, width = 500) {
  const name = photo.file.replace(/ /g, "_");
  const md5 = createHash("md5").update(name).digest("hex");
  const enc = encodeURIComponent(name).replace(/'/g, "%27");
  if (photo.w <= width) return `https://upload.wikimedia.org/wikipedia/commons/${md5[0]}/${md5.slice(0, 2)}/${enc}`;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${md5[0]}/${md5.slice(0, 2)}/${enc}/${width}px-${enc}`;
}
export const commonsPage = (photo) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(photo.file.replace(/ /g, "_"))}`;

const LICENSE_URL = {
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY 2.5": "https://creativecommons.org/licenses/by/2.5/",
  "CC0": "https://creativecommons.org/publicdomain/zero/1.0/",
};

// Materials. img = a swatch in /design/img/ (cropped from real previews); color = fallback when there's no swatch.
const M = (id, name, img, color, use, pros, cons, upkeep) => ({ id, name, img, color, use, pros, cons, upkeep });
export const MATERIALS = [
  M("dg", "Decomposed granite (DG)", "sw-dg.jpg", "#c9a77c", "Paths, patios and main ground",
    "Natural, warm look. Firm to walk on. The lowest-cost finished surface.",
    "Loose DG can track indoors and wash out on slopes unless it's stabilized.",
    "Pull a few weeds once or twice a year. Top up thin spots every few years."),
  M("crushed-rock", "Crushed rock (3/4 inch)", "sw-tan.jpg", "#b59c7d", "Beds, side yards, around plants",
    "Drains fast, stays put and comes in tans, grays and browns to match the house.",
    "Not comfortable barefoot, and it holds heat in full sun.",
    "Blow out leaves in fall. Spot-pull weeds. Fabric underneath keeps most out."),
  M("lava-rock", "Lava rock", "sw-lava.jpg", "#7a3b2e", "Accent beds",
    "Light, porous and bold. Red or black contrasts nicely with tan DG.",
    "Rough to handle, and leaves are harder to rake out of it.",
    "Very little. Blow out leaves in fall."),
  M("river-cobble", "River cobble", "sw-cobble.jpg", "#9a948a", "Dry creek beds, downspouts, edges",
    "Smooth, rounded stones that carry roof runoff and look like water.",
    "Costs more than crushed rock and isn't for walking on.",
    "Clear leaves and debris once a year."),
  M("boulders", "Boulders", "sw-boulder.jpg", "#8d8173", "Focal points and slopes",
    "Anchor the design, add height and last forever.",
    "Need a machine to set them, so placement is done once.",
    "None."),
  M("flagstone", "Flagstone", "sw-flag.jpg", "#a88a6a", "Paths, stepping stones, patios",
    "Natural flat stone with a soft, organic shape. Lasts for decades.",
    "More labor than DG because each stone is set on a base.",
    "Sweep, and refill joint gravel or DG every few years."),
  M("pavers", "Concrete pavers", "sw-paver.jpg", "#9b9188", "Patios, fire pit areas, walkways",
    "Flat and even, great for furniture. A cracked one can be swapped out.",
    "The highest cost per square foot of these surfaces.",
    "Re-sand the joints every few years."),
  M("sod", "Lawn (sod)", "sw-sod.jpg", "#5f8a3a", "Play areas for kids and dogs",
    "Soft and cool underfoot. Nothing beats it for play.",
    "Uses the most water and needs weekly mowing in season.",
    "Mow weekly, water 2-3 days a week in summer, fertilize spring and fall."),
  M("artificial-turf", "Artificial turf", null, "#4f8a3c", "Play and dog areas",
    "Green all year with no water or mowing.",
    "Gets hot in full summer sun and costs more upfront.",
    "Rinse and brush now and then. Use an enzyme cleaner where dogs go."),
  M("pea-gravel", "Pea gravel", null, "#b7a891", "Dog runs, sitting areas, between stepping stones",
    "Small rounded stones that are comfortable underfoot and easy on paws.",
    "Shifts when you walk on it and wanders without a good edge.",
    "Rake it level now and then."),
  M("bark-mulch", "Bark mulch", null, "#6b4a33", "Around plants and under trees",
    "Keeps roots cool and moist and saves water around plants.",
    "Breaks down over time and can blow around in strong wind.",
    "Top up every year or two."),
];
export const MATERIAL_IDS = MATERIALS.map((m) => m.id);
export const materialById = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));

// What the client page gets for one plant (photo served from our own store).
export function plantView(p, where) {
  return {
    id: p.id, name: p.name, latin: p.latin, kind: p.kind, size: p.size, water: p.water, bloom: p.bloom, sun: p.sun, note: p.note,
    where: where || "",
    img: `/api/studio?plant=${p.id}`,
    credit: { artist: p.photo.artist, license: p.photo.license, licenseUrl: LICENSE_URL[p.photo.license] || null, page: commonsPage(p.photo) },
  };
}
