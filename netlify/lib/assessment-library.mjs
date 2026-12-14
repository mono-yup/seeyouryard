// Fixed libraries for the homeowner's yard assessment (/design/). Claude only picks ids from these lists and writes
// where each one goes in this yard; names, sizes, water, bloom, pros/cons and photos come from here, so nothing is invented.
//
// Plant photos are real photos from Wikimedia Commons (licenses and authors below, credited on the page).
// /api/studio?plant=<id> fetches each one from Wikimedia once and keeps it in the Blobs store (plants/<id>),
// so client pages never hotlink Wikimedia.
import { createHash } from "node:crypto";

const P = (id, name, latin, kind, size, water, bloom, sun, note) => ({ id, name, latin, kind, size, water, bloom, sun, note });

export const PLANTS = [
  P("russian-sage", "Russian sage", "Salvia yangii", "Perennial", "3-4 ft tall, 3 ft wide", "Very low", "Jul-Oct, lavender blue", "Full sun",
    "Silvery stems and a long haze of blue. Deer and rabbits leave it alone."),
  P("penstemon", "Rocky Mountain penstemon", "Penstemon strictus", "Perennial", "2-3 ft tall, 2 ft wide", "Very low", "May-Jun, blue purple", "Full sun",
    "Tall spikes of blue in early summer. Hummingbirds love it."),
  P("blue-flax", "Blue flax", "Linum lewisii", "Perennial", "1.5-2 ft tall, 1.5 ft wide", "Very low", "May-Jul, sky blue", "Full sun",
    "Airy native wildflower that reseeds lightly in rock and DG."),
  P("blanket-flower", "Blanket flower", "Gaillardia aristata", "Perennial", "1-2 ft tall, 2 ft wide", "Low", "Jun-Sep, red and yellow", "Full sun",
    "Blooms all summer in the hottest spots."),
  P("yarrow", "Yarrow", "Achillea millefolium", "Perennial", "1.5-2.5 ft tall, 2 ft wide", "Low", "Jun-Sep, white (also yellow, pink)", "Full sun",
    "Tough, fern-like leaves and flat flower heads. Takes heat and poor soil."),
  P("lavender", "English lavender", "Lavandula angustifolia", "Perennial", "1.5-2 ft tall, 2 ft wide", "Low", "Jun-Jul, purple", "Full sun",
    "Fragrant, evergreen-gray mounds that line a path well. Needs good drainage."),
  P("catmint", "Catmint", "Nepeta × faassenii", "Perennial", "1.5-2 ft tall, 2-3 ft wide", "Low", "May-Sep, lavender blue", "Full sun to part shade",
    "Soft blue billows. Shear it after the first bloom and it flowers again."),
  P("apache-plume", "Apache plume", "Fallugia paradoxa", "Shrub", "3-5 ft tall, 4 ft wide", "Very low", "May-Sep, white, then pink feathery seed heads", "Full sun",
    "Desert shrub that looks soft and wispy all summer."),
  P("rabbitbrush", "Rubber rabbitbrush", "Ericameria nauseosa", "Shrub", "3-5 ft tall, 4 ft wide", "Very low", "Aug-Oct, bright yellow", "Full sun",
    "Great Basin native that lights up in fall when little else blooms."),
  P("fernbush", "Fernbush", "Chamaebatiaria millefolium", "Shrub", "4-6 ft tall, 4-5 ft wide", "Very low", "Jul-Sep, white", "Full sun",
    "Great Basin native with fragrant, fern-like leaves. Good screening shrub."),
  P("blue-fescue", "Blue fescue", "Festuca glauca", "Grass", "8-12 in tall, 12 in wide", "Low", "Blue foliage all year", "Full sun",
    "Neat blue tufts that look sharp in rows or groups in rock and DG."),
  P("feather-reed-grass", "Feather reed grass 'Karl Foerster'", "Calamagrostis × acutiflora", "Grass", "4-5 ft tall, 2 ft wide", "Low to moderate", "Jun-Sep, tan plumes that stand all winter", "Full sun to part shade",
    "Upright grass that sways in the wind. Adds height along fences and walls."),
  P("yucca", "Soapweed yucca", "Yucca glauca", "Accent", "2-3 ft tall, 3 ft wide (4 ft flower spike)", "Very low", "Jun, creamy white", "Full sun",
    "Evergreen spiky accent. Keep it back from paths and play areas."),
  P("sedum", "Showy stonecrop (sedum)", "Hylotelephium telephium", "Perennial", "1.5-2 ft tall, 2 ft wide", "Low", "Aug-Oct, pink to rust", "Full sun",
    "Fleshy leaves and late flowers. Bees love it and it looks good into winter."),
  P("ice-plant", "Hardy ice plant", "Delosperma", "Groundcover", "3-6 in tall, 2 ft wide", "Low", "Jun-Sep, magenta", "Full sun",
    "Low succulent carpet that spills over rock and wall edges."),
  P("creeping-thyme", "Creeping thyme", "Thymus serpyllum", "Groundcover", "2-4 in tall, 1.5 ft wide", "Low", "Jun-Jul, pink purple", "Full sun",
    "Fills the gaps between flagstones and takes light foot traffic."),
  P("sulphur-buckwheat", "Sulphur buckwheat", "Eriogonum umbellatum", "Perennial", "1 ft tall, 2 ft wide", "Very low", "Jun-Aug, yellow", "Full sun",
    "Nevada native mat with yellow pom-poms. Leaves turn red in winter."),
  P("agastache", "Sunset hyssop", "Agastache rupestris", "Perennial", "1.5-2.5 ft tall, 1.5 ft wide", "Low", "Jul-Oct, orange and pink", "Full sun",
    "Licorice-scented leaves and a hummingbird magnet."),
  P("four-oclock", "Desert four o'clock", "Mirabilis multiflora", "Perennial", "1.5 ft tall, 3-4 ft wide", "Very low", "Jun-Sep, magenta", "Full sun",
    "Big mound covered in flowers that open in the afternoon."),
  P("creeping-juniper", "Creeping juniper", "Juniperus horizontalis", "Groundcover", "6-12 in tall, 4-8 ft wide", "Low", "Evergreen", "Full sun",
    "Evergreen carpet for slopes and big areas. Green all winter."),
  P("golden-currant", "Golden currant", "Ribes aureum", "Shrub", "3-6 ft tall, 4 ft wide", "Low", "Apr, yellow and clove scented, then berries", "Full sun to part shade",
    "Native shrub with spring flowers, summer berries for birds and fall color."),
  P("mountain-mahogany", "Curl-leaf mountain mahogany", "Cercocarpus ledifolius", "Small tree", "8-15 ft tall, 6-10 ft wide", "Very low", "Evergreen, feathery seeds in fall", "Full sun",
    "Native evergreen small tree. Shade and privacy with almost no water."),
  P("coneflower", "Purple coneflower", "Echinacea purpurea", "Perennial", "2-3 ft tall, 1.5 ft wide", "Low to moderate", "Jun-Sep, purple pink", "Full sun",
    "Classic summer flower. Leave the seed heads for finches in winter."),
  P("black-eyed-susan", "Black-eyed Susan", "Rudbeckia fulgida", "Perennial", "2-3 ft tall, 2 ft wide", "Moderate", "Jul-Oct, golden yellow", "Full sun to part shade",
    "Cheerful late-summer color. Best near drip lines or a little extra water."),
  P("hummingbird-trumpet", "Hummingbird trumpet", "Epilobium canum", "Perennial", "1-2 ft tall, 2-3 ft wide", "Very low", "Aug-Oct, orange red", "Full sun",
    "Late-season tubes of red-orange that hummingbirds find fast."),
  P("blue-mist-spirea", "Blue mist spirea", "Caryopteris × clandonensis", "Shrub", "2-3 ft tall, 3 ft wide", "Low", "Aug-Sep, blue", "Full sun",
    "Small shrub covered in blue when summer flowers fade. Cut back each spring."),
  P("creeping-oregon-grape", "Creeping Oregon grape", "Berberis repens", "Groundcover", "1 ft tall, 3 ft wide", "Low", "Apr-May, yellow, then blue berries", "Part shade to shade",
    "Evergreen for shady north sides and under trees. Turns burgundy in winter."),
  P("coral-bells", "Coral bells", "Heuchera sanguinea", "Perennial", "1-1.5 ft tall, 1 ft wide", "Moderate", "May-Jul, coral red", "Part shade",
    "Little bells on thin stems for shady beds near the house."),
  P("daylily", "Stella de Oro daylily", "Hemerocallis 'Stella de Oro'", "Perennial", "1-1.5 ft tall, 1.5 ft wide", "Moderate", "May-Sep, golden yellow", "Full sun to part shade",
    "Reliable reblooming daylily. Easy along walks and entries."),
  P("evening-primrose", "Missouri evening primrose", "Oenothera macrocarpa", "Perennial", "6-12 in tall, 1.5-2 ft wide", "Low", "Jun-Aug, lemon yellow", "Full sun",
    "Big yellow cups on a low mound. Good at the front of rock beds."),
  P("sagebrush", "Big sagebrush", "Artemisia tridentata", "Shrub", "2-6 ft tall, 3-5 ft wide", "Very low", "Silver foliage all year", "Full sun",
    "Nevada's state flower. Silver, fragrant and made for this climate."),
];
// Photos show each plant growing in a garden or yard (not close-ups of flowers): "photo" = full grown,
// "young" = newly planted (only where Commons has a clear one). "grow" = how it starts and how long to full size.
// Picked by hand on Wikimedia Commons, Dec 2026.
const PHOTOS = {
 "russian-sage": {
  "photo": {
   "file": "Fulham Palace, London SW6 37.jpg",
   "w": 4608,
   "artist": "Edwardx",
   "license": "CC BY-SA 4.0"
  },
  "young": {
   "file": "Perovskia atriplicifolia botanical garden T.U.Delft in 2015 2.jpg",
   "w": 4928,
   "artist": "Natuur12",
   "license": "CC BY 4.0"
  },
  "grow": "Goes in at about 1 ft from a 1-gallon pot. Full size in 2-3 years."
 },
 "penstemon": {
  "photo": {
   "file": "Penstemon strictus plant1.JPG",
   "w": 3872,
   "artist": "JerryFriedman",
   "license": "CC BY-SA 3.0"
  },
  "young": null,
  "grow": "Goes in as a small leafy clump. Flower spikes in year 2, full size by year 2-3."
 },
 "blue-flax": {
  "photo": {
   "file": "Linum lewisii, blue flax, Albuquerque.JPG",
   "w": 2627,
   "artist": "Skoch3",
   "license": "CC BY-SA 3.0"
  },
  "young": null,
  "grow": "Goes in small and airy. Blooms the first spring after planting, full size in year 2."
 },
 "blanket-flower": {
  "photo": {
   "file": "Gaillardia aristata 1.jpg",
   "w": 2400,
   "artist": "Karelj",
   "license": "Public domain"
  },
  "young": null,
  "grow": "Goes in at about 6 in. Blooms the first summer, full size in year 2."
 },
 "yarrow": {
  "photo": {
   "file": "Раевский сквер, тысячелистник.jpg",
   "w": 3295,
   "artist": "Екатерина Борисова",
   "license": "CC BY-SA 4.0"
  },
  "young": null,
  "grow": "Goes in at about 6 in. Spreads to full size in 1-2 years."
 },
 "lavender": {
  "photo": {
   "file": "Lavandula - Lavender -Лаванда.JPG",
   "w": 1136,
   "artist": "Blagoj Nikolov",
   "license": "CC BY-SA 4.0"
  },
  "young": null,
  "grow": "Goes in at about 8 in. Full, rounded mounds in 2-3 years."
 },
 "catmint": {
  "photo": {
   "file": "Nepeta faassenii catmint Easton Lodge Gardens walled garden Little Easton Essex England 01.jpg",
   "w": 6241,
   "artist": "Acabashi",
   "license": "CC BY-SA 4.0"
  },
  "young": null,
  "grow": "Goes in at about 8 in. Fills out the first summer, full size in year 2."
 },
 "apache-plume": {
  "photo": {
   "file": "20180613 GGIGardens WaterSmart DSCN0089.jpg",
   "w": 4320,
   "artist": "Denver Botanic Gardens",
   "license": "CC0"
  },
  "young": null,
  "grow": "Goes in at about 1-2 ft from a 1- or 5-gallon pot. Full size in 3-4 years."
 },
 "rabbitbrush": {
  "photo": {
   "file": "NativeRabbitBush.JPG",
   "w": 1629,
   "artist": "Fred Bauder",
   "license": "CC BY-SA 3.0"
  },
  "young": {
   "file": "Ericameria nauseosa var. juncea kz16.jpg",
   "w": 3804,
   "artist": "Kenraiz",
   "license": "CC BY-SA 4.0"
  },
  "grow": "Goes in at about 1 ft. Full size in 3-4 years."
 },
 "fernbush": {
  "photo": {
   "file": "Chamaebatiaria millefolium fern bush.jpg",
   "w": 3928,
   "artist": "Dcrjsr",
   "license": "CC BY 3.0"
  },
  "young": {
   "file": "Chamaebatiaria millefolium ^ Lonicera hispida - Flickr - peganum.jpg",
   "w": 2448,
   "artist": "peganum",
   "license": "CC BY-SA 2.0"
  },
  "grow": "Goes in at about 1-2 ft. Full size in 3-5 years."
 },
 "blue-fescue": {
  "photo": {
   "file": "Festuca glauca 001 Tehran Botanical garden 2016.jpg",
   "w": 5472,
   "artist": "Averater",
   "license": "CC BY 4.0"
  },
  "young": {
   "file": "Festuca 'Elijah Blue' (20725004836).jpg",
   "w": 3648,
   "artist": "Chris Hunkeler",
   "license": "CC BY-SA 2.0"
  },
  "grow": "Goes in as a 4-6 in tuft. Full size by the end of the first year."
 },
 "feather-reed-grass": {
  "photo": {
   "file": "Calamagrostis x acutiflora 'Overdam' 6 2021 Feather Reed Grass- (51264786394).jpg",
   "w": 3264,
   "artist": "F. D. Richards",
   "license": "CC BY-SA 2.0"
  },
  "young": null,
  "grow": "Goes in at about 1 ft. Full height and plumes in year 2."
 },
 "yucca": {
  "photo": {
   "file": "20 bis 35 Jahre alte Exemplare der Gattung Yucca in der Sammlung von Fritz Hochstätter in Mannheim, Juli 2009 Y. rostrata, Y.baccata subsp. vespertina. Y. glauca etc. Feld 1 A.jpg",
   "w": 1037,
   "artist": "Rebou",
   "license": "CC BY-SA 3.0 de"
  },
  "young": {
   "file": "Yucca glauca by Nick.JPG",
   "w": 3872,
   "artist": "Nick",
   "license": "CC BY-SA 4.0"
  },
  "grow": "Goes in as a small rosette. Full size and flower spikes in 3-5 years."
 },
 "sedum": {
  "photo": {
   "file": "Große Fetthenne.jpg",
   "w": 2560,
   "artist": "Luis Linford Felger",
   "license": "Public domain"
  },
  "young": {
   "file": "Sedum Herbstfreude 1.jpg",
   "w": 1244,
   "artist": "Mark Pellegrini",
   "license": "CC BY-SA 2.5"
  },
  "grow": "Comes up as low green rosettes each spring. Full size and flowers by late summer."
 },
 "ice-plant": {
  "photo": {
   "file": "Delosperma cooperi (Délosperma rose) - 97.jpg",
   "w": 4641,
   "artist": "William Crochot (Medium69)",
   "license": "CC BY-SA 4.0"
  },
  "young": null,
  "grow": "Goes in as small plugs. Spreads into a carpet in 1-2 years."
 },
 "creeping-thyme": {
  "photo": {
   "file": "20250610 GreifswaldBotanischeGarten 03.jpg",
   "w": 2701,
   "artist": "WeeJeeVee",
   "license": "CC BY-SA 4.0"
  },
  "young": null,
  "grow": "Goes in as small plugs. Fills the gaps in 1-2 years."
 },
 "sulphur-buckwheat": {
  "photo": {
   "file": "EriogonumUmbellatum 2638.JPG",
   "w": 2702,
   "artist": "Davefoc",
   "license": "CC BY-SA 3.0"
  },
  "young": null,
  "grow": "Goes in small. Full size in 2-3 years."
 },
 "four-oclock": {
  "photo": {
   "file": "Mirabilis multiflora plant 2004-08-22.jpg",
   "w": 2272,
   "artist": "Curtis Clark",
   "license": "CC BY-SA 2.5"
  },
  "young": null,
  "grow": "Goes in small. Grows into a big mound in 2-3 years."
 },
 "agastache": {
  "photo": {
   "file": "Agastache rupestre.jpg",
   "w": 2304,
   "artist": "Atilin",
   "license": "Public domain"
  },
  "young": null,
  "grow": "Goes in at about 6-8 in. Blooms the first summer, full size in year 2."
 },
 "creeping-juniper": {
  "photo": {
   "file": "Ruhland, August-Bebel-Str. 1, Kriech-Wacholder im Vorgarten, Fläche, Frühling, 02.jpg",
   "w": 3648,
   "artist": "Wilhelm Zimmerling PAR",
   "license": "CC BY-SA 4.0"
  },
  "young": {
   "file": "Juniperus horizontalis 'Bar Harbor' - Christchurch Botanic Gardens - Christchurch, NZ - DSC02410.jpg",
   "w": 5472,
   "artist": "Daderot",
   "license": "CC0"
  },
  "grow": "Goes in at about 1-2 ft across. Spreads to full width in 4-6 years."
 },
 "golden-currant": {
  "photo": {
   "file": "Ribes aureum hedge Kultaherukka kukkii H3742 C.jpg",
   "w": 2272,
   "artist": "Anneli Salo",
   "license": "CC BY-SA 3.0"
  },
  "young": null,
  "grow": "Goes in at about 1-2 ft. Full size in 3-4 years."
 },
 "coneflower": {
  "photo": {
   "file": "Purple Coneflowers at the U.S. Botanic Garden (14652695821).jpg",
   "w": 3113,
   "artist": "DC Gardens",
   "license": "CC BY 2.0"
  },
  "young": null,
  "grow": "Goes in at about 8 in. Blooms the first summer, full size in year 2."
 },
 "mountain-mahogany": {
  "photo": {
   "file": "Curl-leaf mountain mahogany Cercocarpus ledifolius big bush.jpg",
   "w": 2592,
   "artist": "Dcrjsr",
   "license": "CC BY-SA 3.0"
  },
  "young": null,
  "grow": "Goes in at 2-3 ft from a 5-gallon pot. Slow: small-tree size in 8-10 years."
 },
 "black-eyed-susan": {
  "photo": {
   "file": "Ruhland, Jägerstr. 25, Gewöhnlicher Sonnenhut blühend im Vorgarten, Sommer, 01.jpg",
   "w": 3000,
   "artist": "Wilhelm Zimmerling PAR",
   "license": "CC BY-SA 4.0"
  },
  "young": null,
  "grow": "Goes in at about 8 in. Full size in year 2 and slowly spreads."
 },
 "hummingbird-trumpet": {
  "photo": {
   "file": "Epilobium canum kz3.jpg",
   "w": 3072,
   "artist": "Krzysztof Ziarnek, Kenraiz",
   "license": "CC BY-SA 4.0"
  },
  "young": null,
  "grow": "Goes in small. Spreads to full size in 2 years."
 },
 "blue-mist-spirea": {
  "photo": {
   "file": "Lamiaceae Caryopteris × clandonensis 'Blue Balloon'.jpg",
   "w": 6000,
   "artist": "NasserHalaweh",
   "license": "CC BY 4.0"
  },
  "young": {
   "file": "Caryopteris clandonensis Heavenly Blue 2020-06-23 0453.jpg",
   "w": 3832,
   "artist": "Salicyna",
   "license": "CC BY-SA 4.0"
  },
  "grow": "Goes in at about 1 ft. Full size in 2 years. Cut back each spring."
 },
 "creeping-oregon-grape": {
  "photo": {
   "file": "20180711 GGIGardens WoodlandMosaic DSCN0279.jpg",
   "w": 4320,
   "artist": "Denver Botanic Gardens",
   "license": "CC0"
  },
  "young": null,
  "grow": "Goes in at about 6-8 in. Spreads slowly over 3-4 years."
 },
 "coral-bells": {
  "photo": {
   "file": "Gardenology-IMG 4911 hunt10mar.jpg",
   "w": 1200,
   "artist": "Raffi Kojian",
   "license": "CC BY-SA 3.0"
  },
  "young": null,
  "grow": "Goes in as a small leafy clump. Full size in year 2."
 },
 "daylily": {
  "photo": {
   "file": "Hemerocallis Stella de Oro 2020-06-23 0005.jpg",
   "w": 4000,
   "artist": "Salicyna",
   "license": "CC BY-SA 4.0"
  },
  "young": {
   "file": "Botanischer Garten, Hemerocallis 'Stella de Oro', 2022 Stadtwäldchen.jpg",
   "w": 2272,
   "artist": "Globetrotter19",
   "license": "CC BY-SA 3.0"
  },
  "grow": "Goes in as a small clump. Full size and blooming in year 2."
 },
 "evening-primrose": {
  "photo": {
   "file": "190908 188 Chicago Botanic Gdn - Heritage Garden, Oenothera macrocarpa ssp fremontii 'Shimmer', Dichondra repens 'Silver Falls', Evolvulus glomeratus 'Blue Daze' (48861581956).jpg",
   "w": 3719,
   "artist": "cultivar413",
   "license": "CC BY 2.0"
  },
  "young": null,
  "grow": "Goes in small. Blooms the first summer, full size in year 2."
 },
 "sagebrush": {
  "photo": {
   "file": "Artemisia tridentata vaseyana (3300488998).jpg",
   "w": 1024,
   "artist": "Matt Lavin",
   "license": "CC BY-SA 2.0"
  },
  "young": null,
  "grow": "Goes in at about 1 ft. Full size in 3-5 years."
 }
};
for (const p of PLANTS) Object.assign(p, PHOTOS[p.id]);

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
  "CC BY-SA 2.5": "https://creativecommons.org/licenses/by-sa/2.5/",
  "CC BY-SA 3.0 de": "https://creativecommons.org/licenses/by-sa/3.0/de/",
  "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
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
const credit = (ph) => ({ artist: ph.artist, license: ph.license, licenseUrl: LICENSE_URL[ph.license] || null, page: commonsPage(ph) });
export function plantView(p, where) {
  return {
    id: p.id, name: p.name, latin: p.latin, kind: p.kind, size: p.size, water: p.water, bloom: p.bloom, sun: p.sun, note: p.note,
    grow: p.grow || "", where: where || "",
    img: `/api/studio?plant=${p.id}&v=2`,
    credit: credit(p.photo),
    young: p.young ? { img: `/api/studio?plant=${p.id}-young&v=2`, credit: credit(p.young) } : null,
  };
}
