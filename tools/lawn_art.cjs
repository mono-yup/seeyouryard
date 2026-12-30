// Draws the lawn plan graphics for clients with no photo: a cutaway of the lawn, grass on top and soil below.
// Six pictures in lawn-plan/stock/: healthy|repair - good|better|best. What's shown as taken care of matches
// netlify/lib/lawn-plan.mjs, so change both together. Written for a 3rd grader (Jose): few words, one label beside each thing,
// green smile = taken care of, orange frown = still a problem. Run: node tools/lawn_art.cjs [out folder]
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
  if (s.fed) for (const [x, y] of [[620, 545], [760, 505], [900, 515], [1040, 505], [1150, 570], [1150, 705], [600, 680], [450, 670], [530, 790], [650, 830]]) // plant food
    add(`<g transform="translate(${x} ${y})"><circle r="27" fill="#ffd23c" stroke="#7a5a00" stroke-width="4"/><path d="M-13 13C-16 -8 0 -16 15 -14C16 4 6 16 -13 13ZM-13 13L5 -5" fill="#2f8136" stroke="#1d5a24" stroke-width="3" stroke-linejoin="round"/></g>`);
  if (!s.bugs) for (const [x, y, k] of [[760, 640, 1], [1010, 640, -1]]) // bugs
    add(`<g transform="translate(${x} ${y}) scale(${1.75 * k} 1.75)"><path d="M-34 14A34 34 0 1 1 30 20" fill="none" stroke="#3b281c" stroke-width="40" stroke-linecap="round"/><path d="M-34 14A34 34 0 1 1 30 20" fill="none" stroke="#f6ecd2" stroke-width="31" stroke-linecap="round"/><path d="M-26 -12l12 8M-8 -30l4 14M14 -28l-6 13" stroke="#cdb98d" stroke-width="4"/><circle cx="30" cy="20" r="21" fill="#c8641f" stroke="#3b281c" stroke-width="4"/><circle cx="23" cy="15" r="5.5" fill="#fff"/><circle cx="37" cy="15" r="5.5" fill="#fff"/><circle cx="23" cy="16" r="2.6"/><circle cx="37" cy="16" r="2.6"/><path d="M22 29q8 -6 16 0" stroke="#3b281c" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>`);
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
  if (!s.weeds) for (const x of [105, 262]) add(`<g transform="translate(${x} ${base}) scale(1.25)"><path d="M0 0C-20 -34 -58 -44 -84 -36C-60 -24 -32 -6 0 0C20 -34 58 -44 84 -36C60 -24 32 -6 0 0Z" fill="#3e6b2f"/><path d="M0 0Q-6 -80 4 -138" stroke="#5f8a38" stroke-width="8" fill="none"/>${Array.from({ length: 14 }, (_, i) => `<ellipse cx="4" cy="-160" rx="7" ry="20" fill="#f5c518" transform="rotate(${i * 25.7} 4 -142)"/>`).join("")}<circle cx="4" cy="-142" r="13" fill="#dd9f0a"/></g>`);
  // mower, with the uncut grass still in front of it
  add(`<g transform="translate(965 ${base - 104})"><path d="M-62 -34L-196 -168M-196 -168h-44" stroke="#2b2b2b" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M-92 0v-26q0 -20 22 -20H70q34 0 44 46v18H-92Z" fill="#b04f29"/><rect x="-34" y="-84" width="84" height="42" rx="9" fill="#33302c"/><rect x="-20" y="-98" width="54" height="16" rx="6" fill="#55504a"/><circle cx="-66" cy="16" r="33" fill="#26231f"/><circle cx="-66" cy="16" r="13" fill="#d9d3c7"/><circle cx="86" cy="16" r="33" fill="#26231f"/><circle cx="86" cy="16" r="13" fill="#d9d3c7"/></g>`);
  // labels: x is the left edge, right edge or middle
  const label = (x, y, ok, text, at = "start") => add(`<foreignObject x="${at === "end" ? x - 800 : at === "center" ? x - 400 : x}" y="${y}" width="800" height="96"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;justify-content:${at}"><span class="${ok ? "y" : "n"}"><svg width="58" height="58" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="${ok ? "#fff" : "#d9541e"}"/><g fill="none" stroke="${ok ? "#256b2d" : "#fff"}" stroke-width="2.4" stroke-linecap="round"><path d="M8.3 8.6v1.2M15.7 8.6v1.2"/><path d="${ok ? "M6.8 13.6q5.2 6 10.4 0" : "M7.2 17.2q4.8 -5 9.6 0"}"/></g></svg>${text}</span></div></foreignObject>`);
  label(24, 22, s.weeds, s.weeds ? "Weeds stopped" : "Weeds");
  label(W - 24, 22, 1, "Grass cut", "end");
  if (s.bare) { label(505, 140, 1, ["", "New seed", "New grass", "Thick grass"][s.bare], "center"); add(`<path d="M545 240v44M527 268l18 20l18 -20" fill="none" stroke="#256b2d" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`); }
  label(24, 476, s.thatch, s.thatch ? "Dead grass gone" : "Old dead grass");
  label(24, 624, s.loose, s.loose ? "Soft dirt" : "Hard dirt");
  label(24, 772, s.fed, s.fed ? "Plant food" : s.bare ? "Needs more food" : "Needs food");
  label(W - 24, 772, s.bugs, s.bugs ? "Bugs stopped" : "Bugs eat roots", "end");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${o.join("")}</svg>`;
}
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H } });
  for (const [name, s] of Object.entries(SCENES)) {
    await p.setContent(`<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&display=block" rel="stylesheet"><style>body{margin:0}svg{display:block}span{font:700 66px/86px "Barlow Condensed","Arial Narrow",sans-serif;padding:0 24px 0 16px;border-radius:12px;display:inline-flex;gap:14px;align-items:center;white-space:nowrap}.y{background:#256b2d;color:#fff}.n{background:#fff;color:#2b2622}</style>${scene(s)}`);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(OUT, name + ".png") });
  }
  await b.close();
})();
