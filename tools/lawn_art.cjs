// Draws the lawn plan graphics for clients with no photo: a cutaway of the lawn, grass on top and soil below.
// Six pictures in lawn-plan/stock/: healthy|repair - good|better|best. What's shown as taken care of matches
// netlify/lib/lawn-plan.mjs, so change both together. Run: node tools/lawn_art.cjs [out folder]
const path = require("path");
const { chromium } = require("playwright");
const OUT = process.argv[2] || path.join(__dirname, "../lawn-plan/stock");
const W = 1200, H = 900, G = 420; // G = ground line

const SCENES = {
  "healthy-good": { grass: 0, mowed: 1 },
  "healthy-better": { grass: 1, mowed: 1, fed: 1 },
  "healthy-best": { grass: 2, mowed: 1, fed: 1, loose: 1, thatch: 1, weeds: 1, bugs: 1 },
  "repair-good": { grass: 0, mowed: 1, loose: 1, thatch: 1, bare: 1 },
  "repair-better": { grass: 1, mowed: 1, fed: 1, loose: 1, thatch: 1, bare: 2 },
  "repair-best": { grass: 2, mowed: 1, fed: 1, loose: 1, thatch: 1, weeds: 1, bugs: 1, bare: 3 },
};
const GRASS = [["#7f9e4e", "#94b05c", "#a9bf70"], ["#4f8f38", "#64a546", "#7ab757"], ["#22692b", "#2f8136", "#459a45"]];
const GAP = [400, 690]; // where the bare spot is on the repair set

function scene(s) {
  let seed = 7; const R = (a = 1, b = 0) => { seed = (seed * 16807) % 2147483647; return b + (seed / 2147483647) * (a - b); };
  const o = [], add = (x) => o.push(x);
  add(`<rect width="${W}" height="${H}" fill="#dcebee"/><circle cx="1090" cy="80" r="0" fill="#fff"/>`);
  // soil
  const soil = s.loose ? "#6b4a33" : "#94765a";
  add(`<rect y="${G}" width="${W}" height="${H - G}" fill="${soil}"/><rect y="${H - 90}" width="${W}" height="90" fill="${s.loose ? "#54382a" : "#7b6049"}"/>`);
  if (s.loose) for (let i = 0; i < 420; i++) add(`<circle cx="${R(W)}" cy="${R(H, G + 24)}" r="${R(9, 3)}" fill="${["#7d5a40", "#5a3d2a", "#8a664a"][i % 3]}"/>`);
  else { // packed: flat stones pressed together, with cracks
    for (let y = G + 60; y < H; y += 34) for (let x = R(0, -40); x < W; x += R(100, 62)) add(`<rect x="${x}" y="${y}" width="${R(74, 48)}" height="24" rx="9" fill="${["#a5876a", "#86694f", "#9c7d60"][Math.floor(R(3))]}"/>`);
  }
  if (s.loose) for (const x of [150, 330, 545, 760, 960, 1110]) add(`<rect x="${x - 17}" y="${G - 4}" width="34" height="165" rx="16" fill="#38241a"/><rect x="${x - 7}" y="${G + 8}" width="7" height="125" rx="3.5" fill="#5b4030"/>`);
  // roots
  const depth = [80, 150, 300][s.grass];
  for (let x = 25; x < W; x += [58, 44, 30][s.grass]) {
    const gap = s.bare && x > GAP[0] && x < GAP[1], d = (gap ? [0, 45, 110, 260][s.bare] : depth) * R(1.1, 0.7); let p = `M${x} ${G}`, cx = x;
    for (let y = G; y < G + d; y += 28) { const nx = cx + R(16, -16); p += ` Q${cx + R(14, -14)} ${y + 14} ${nx} ${y + 28}`; cx = nx; }
    add(`<path d="${p}" fill="none" stroke="#f1e3c6" stroke-width="${s.grass === 2 ? 4.5 : 3.5}" stroke-linecap="round" opacity=".85"/>`);
  }
  if (s.fed) for (let i = 0; i < 26; i++) { // plant food
    const x = 40 + (i * 1130) / 26 + R(14, -14), y = G + 70 + ((i * 97) % 300);
    add(`<g transform="translate(${x} ${y})"><circle r="17" fill="#f2c230"/><path d="M-8 0H8M0 -8V8" stroke="#5a4200" stroke-width="4.5" stroke-linecap="round"/></g>`);
  }
  if (!s.bugs) for (const [x, y, r] of [[700, 640, 0], [905, 590, 40], [1085, 655, -30], [600, 800, 20]]) // grubs
    add(`<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-34 14 A34 34 0 1 1 30 20" fill="none" stroke="#3b281c" stroke-width="38" stroke-linecap="round"/><path d="M-34 14 A34 34 0 1 1 30 20" fill="none" stroke="#f6ecd2" stroke-width="30" stroke-linecap="round"/><circle cx="30" cy="20" r="16" fill="#c8641f"/><path d="M-26 -12l12 8M-8 -30l4 14M14 -28l-6 13" stroke="#cdb98d" stroke-width="4"/></g>`);
  // dead layer between grass and soil
  if (!s.thatch) { add(`<rect y="${G - 14}" width="${W}" height="52" fill="#c9a35a"/>`); for (let i = 0; i < 330; i++) { const x = R(W), y = R(G + 36, G - 14); add(`<path d="M${x} ${y}q${R(20, 8)} ${R(9, -9)} ${R(44, 24)} ${R(6, -6)}" stroke="${["#a37c35", "#e2c27c", "#8c6a2c"][i % 3]}" stroke-width="3.5" fill="none"/>`); } }
  else add(`<rect y="${G - 6}" width="${W}" height="16" fill="#4a3222"/>`);
  // grass, back to front
  const base = s.thatch ? G + 4 : G - 8, C = GRASS[s.grass];
  const blade = (x, h, w, c) => { const l = R(16, -16); add(`<path d="M${x - w} ${base}Q${x - w * 0.6 + l * 0.3} ${base - h * 0.6} ${x + l} ${base - h}Q${x + w * 0.8 + l * 0.3} ${base - h * 0.5} ${x + w} ${base}Z" fill="${c}"/>`); };
  for (let row = 0; row < 3; row++) for (let x = -10; x < W + 10; x += [13, 9.5, 6.5][s.grass]) {
    const gap = s.bare && x > GAP[0] && x < GAP[1];
    if (gap && s.bare < 3 && R() > [0, 0.42, 0.75][s.bare]) continue;
    const young = gap && s.bare < 3, h = (young ? [0, 52, 84][s.bare] : 106) * R(1.04, 0.92) - row * 9;
    blade(x + R(5, -5), x > 1085 ? h * 1.75 : h, young ? 4 : 6.5, young ? ["#8fce4f", "#a4dc63", "#7cc043"][row] : C[row]);
  }
  if (s.bare === 1) for (let i = 0; i < 34; i++) add(`<ellipse cx="${R(GAP[1] - 8, GAP[0] + 8)}" cy="${G + R(9, -3)}" rx="7" ry="3.6" fill="#f3dfa4"/>`);
  if (!s.weeds) for (const [x, k] of [[95, 1], [330, 0], [745, 1]]) add(k // dandelion or clover
    ? `<g transform="translate(${x} ${base})"><path d="M0 0C-20 -34 -58 -44 -84 -36C-60 -24 -32 -6 0 0C20 -34 58 -44 84 -36C60 -24 32 -6 0 0Z" fill="#3e6b2f"/><path d="M0 0Q-6 -80 4 -138" stroke="#7fa04f" stroke-width="7" fill="none"/>${Array.from({ length: 14 }, (_, i) => `<ellipse cx="4" cy="-160" rx="7" ry="20" fill="#f5c518" transform="rotate(${i * 25.7} 4 -142)"/>`).join("")}<circle cx="4" cy="-142" r="13" fill="#dd9f0a"/></g>`
    : `<g transform="translate(${x} ${base})">${[-34, 4, 40].map((d, i) => `<path d="M0 0Q${d * 0.4} -60 ${d} -${108 + i * 10}" stroke="#3e6b2f" stroke-width="5" fill="none"/>${[0, 120, 240].map((a) => `<circle cx="${d}" cy="-${124 + i * 10}" r="14" fill="#357a45" stroke="#cfe6c0" stroke-width="2" transform="rotate(${a} ${d} -${110 + i * 10})"/>`).join("")}`).join("")}</g>`);
  // mower, with the uncut grass still in front of it
  add(`<g transform="translate(965 ${base - 104})"><path d="M-62 -34L-196 -168M-196 -168h-44" stroke="#2b2b2b" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M-92 0v-26q0 -20 22 -20H70q34 0 44 46v18H-92Z" fill="#b04f29"/><rect x="-34" y="-84" width="84" height="42" rx="9" fill="#33302c"/><rect x="-20" y="-98" width="54" height="16" rx="6" fill="#55504a"/><circle cx="-66" cy="16" r="33" fill="#26231f"/><circle cx="-66" cy="16" r="13" fill="#d9d3c7"/><circle cx="86" cy="16" r="33" fill="#26231f"/><circle cx="86" cy="16" r="13" fill="#d9d3c7"/></g>`);
  // labels: green check = taken care of, gray = not in this plan
  const label = (x, y, ok, yes, no, right) => add(`<foreignObject x="${right ? x - 700 : x}" y="${y}" width="700" height="72"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;justify-content:${right ? "flex-end" : "flex-start"}"><span class="${ok ? "y" : "n"}">${ok ? `<svg width="38" height="38" viewBox="0 0 24 24"><path d="M4 13l5 5L20 6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ""}${ok ? yes : no}</span></div></foreignObject>`);
  label(28, 24, 1, "Mowed and edged");
  if (s.bare) label(28, 106, 1, s.bare === 3 ? "Bare spots seeded twice" : "Bare spots seeded");
  label(W - 28, 24, s.weeds, s.bare ? "Weeds treated" : "Weeds prevented", s.bare ? "Weeds not treated" : "Weeds not prevented", 1);
  label(28, 478, s.thatch, "Dead layer (thatch) cleared", "Dead layer (thatch) stays");
  label(28, 584, s.loose, "Packed soil loosened", "Soil still packed");
  label(28, 690, s.fed, "Soil fed", s.bare ? "Starter food only" : "Soil not fed");
  label(28, 796, s.bugs, "Insects prevented", "Insects not prevented");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${o.join("")}</svg>`;
}
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H } });
  for (const [name, s] of Object.entries(SCENES)) {
    await p.setContent(`<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&display=block" rel="stylesheet"><style>body{margin:0}svg{display:block}span{font:700 50px/68px "Barlow Condensed","Arial Narrow",sans-serif;padding:0 20px;border-radius:12px;display:inline-flex;gap:12px;align-items:center;white-space:nowrap}.y{background:#256b2d;color:#fff}.n{background:#f1efea;color:#5c564f}</style>${scene(s)}`);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(OUT, name + ".png") });
  }
  await b.close();
})();
