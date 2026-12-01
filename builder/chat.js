// "Describe the job" chat for the proposal builder.
// Runs in the browser with no AI service: it reads plain words ("full backyard, turf, about 1100 sq ft, wants a fire pit")
// and turns them into Good / Better / Best line items priced from the landscaper's own rates.
// It also understands follow-ups: "add lights to best", "remove bark", "move fire pit to better",
// "make turf 800 sq ft", "fire pit $5,500", "start over".
const CHAT = (function () {
  // Words that point at each catalog item. Checked in this order; each match is blanked out so
  // "river rock" isn't also read as "rock" and "patio cover" isn't read as "patio".
  const WORDS = [
    ["gas_fire_insert", /gas (fire )?insert/],
    ["gas_line", /gas line/],
    ["fire_pit", /fire ?pits?|fire feature|fire bowl/],
    ["pergola", /pergola|patio cover|shade structure|shade cover/],
    ["grill_counter", /outdoor kitchen|grill|bbq|barbecue/],
    ["water_feature", /fountain|water feature|waterfall/],
    ["dry_creek", /dry creek|creek bed|dry river/],
    ["retaining_wall", /retaining walls?|stone walls?|block walls?/],
    ["flagstone_path", /flagstone|stepping ?stones?/],
    ["paver_path", /walkways?|paths?\b|pathway/],
    ["paver_patio", /patios?|pavers?/],
    ["turf", /turf|artificial|fake grass|synthetic/],
    ["sod", /\bsod\b|real grass|new lawn|\bgrass\b/],
    ["dg", /\bdg\b|decomposed granite/],
    ["river_rock_border", /river ?rock/],
    ["rock", /\brocks?\b|gravel|xeriscap\w*|desert ?scap\w*|rockscap\w*/],
    ["bark", /bark|mulch|wood chips/],
    ["steel_edge", /steel( edg\w*)?|metal edg\w*/],
    ["curb", /curbs?|curbing|edging|border/],
    ["boulders", /boulders?/],
    ["trees", /\btrees?\b/],
    ["accent_plants", /evergreens?|accent plants?/],
    ["shrubs", /shrubs?|plants?\b|plantings?|grasses|flowers|bushes/],
    ["drip", /\bdrip\b/],
    ["sprinkler_zone", /sprinklers?/],
    ["controller", /controller|smart timer|\btimer\b/],
    ["lights", /lights?\b|lighting/],
    ["haul", /haul|clean ?up/],
    ["remove_grade", /tear ?out|demo\b|demolition|grading|\bgrade\b|remove (the )?(old )?(lawn|grass|dirt|weeds)/],
  ];
  const GROUND = ["turf", "sod", "rock", "dg"];
  // Extra ideas when the usual suggestions are already in the job.
  const FILL = {
    better: ["shrubs", "boulders", "drip", "paver_patio", "river_rock_border", "flagstone_path", "controller"],
    best: ["fire_pit", "lights", "accent_plants", "water_feature", "dry_creek", "trees", "pergola"],
  };
  const TIER_WORD = /\b(good|better|best)\b/;

  function find(text) {
    let t = " " + text.toLowerCase() + " ";
    const hits = [];
    WORDS.forEach(([id, re]) => {
      const g = new RegExp(re.source, "g");
      let m;
      while ((m = g.exec(t))) { hits.push({ id, at: m.index }); t = t.slice(0, m.index) + " ".repeat(m[0].length) + t.slice(m.index + m[0].length); g.lastIndex = m.index + m[0].length; }
    });
    return hits.sort((a, b) => a.at - b.at);
  }

  // Numbers: "1,100 sq ft", "30x40", "30 by 40", "$5,500", "8".
  function numbers(clause) {
    const out = [];
    let c = clause.toLowerCase();
    c = c.replace(/(\d[\d,.]*)\s*(?:x|by|×)\s*(\d[\d,.]*)\s*(?:ft|feet|')?/g, (_, a, b) => { out.push({ n: num(a) * num(b), kind: "area" }); return " "; });
    c = c.replace(/\$\s*(\d[\d,.]*)\s*(k\b)?/g, (_, a, k) => { out.push({ n: num(a) * (k ? 1000 : 1), kind: "money" }); return " "; });
    c.replace(/(\d[\d,.]*)\s*(k\b)?\s*(sq\.?\s*ft|sqft|square feet|square foot|sf\b|ft\b|feet|foot|linear|lf\b|zones?)?/g, (_, a, k, u) => {
      const kind = !u ? "count" : /sq|square|sf/.test(u) ? "area" : /zone/.test(u) ? "count" : "length";
      out.push({ n: num(a) * (k ? 1000 : 1), kind });
    });
    return out.filter((x) => x.n > 0);
  }
  const num = (s) => Number(String(s).replace(/,/g, "")) || 0;
  const clauses = (text) => text.split(/,(?!\d{3})|[;\n+]|\band\b|\bwith\b|\bplus\b|\balso\b|\.\s/i).map((s) => s.trim()).filter(Boolean);
  const round10 = (n) => Math.max(10, Math.round(n / 10) * 10);
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  // Read every clause: which items, how many, which tier, any price.
  function read(text) {
    const items = [];
    let area = null;
    clauses(text).forEach((cl) => {
      const hits = find(cl).filter((h, i, a) => a.findIndex((x) => x.id === h.id) === i), nums = numbers(cl);
      const tierM = cl.toLowerCase().match(TIER_WORD);
      const tier = tierM ? tierM[1] : /upgrade|option|if they want|nice to have/.test(cl.toLowerCase()) ? "better" : null;
      if (!hits.length) { const a = nums.find((x) => x.kind === "area"); if (a) area = a.n; return; }
      hits.forEach((h, i) => {
        const mine = hits.length === 1 ? nums : i === hits.length - 1 ? nums.slice(i) : [];
        const qty = mine.find((x) => x.kind !== "money");
        const money = mine.find((x) => x.kind === "money");
        items.push({ id: h.id, qty: qty ? qty.n : null, price: money ? money.n : null, tier });
        if (qty && qty.kind === "area" && GROUND.includes(h.id)) area = area || qty.n;
      });
    });
    return { items, area };
  }

  function sizeFrom(text, front) {
    const t = text.toLowerCase();
    if (/\b(tiny|very small)\b/.test(t)) return 300;
    if (/\bsmall\b/.test(t)) return 500;
    if (/\b(medium|average|normal)\b/.test(t)) return 900;
    if (/\b(huge|acre|very big|very large)\b/.test(t)) return 2500;
    if (/\b(large|big)\b/.test(t)) return 1500;
    return front ? 600 : 1000;
  }

  // Sensible starting quantity for an item in a yard of this size.
  function defaultQty(id, area) {
    const edge = round10(Math.sqrt(area) * 3.5);
    switch (id) {
      case "remove_grade": return area;
      case "turf": case "sod": return round10(area * 0.7);
      case "rock": case "dg": return round10(area * 0.6);
      case "bark": return round10(area * 0.25);
      case "curb": case "steel_edge": return edge;
      case "river_rock_border": return round10(area * 0.12);
      case "paver_patio": return clamp(round10(area * 0.25), 150, 600);
      case "paver_path": case "flagstone_path": return clamp(round10(area * 0.06), 40, 150);
      case "retaining_wall": return clamp(round10(Math.sqrt(area) * 2), 40, 200);
      case "dry_creek": return clamp(round10(Math.sqrt(area)), 20, 60);
      case "shrubs": return clamp(Math.round(area / 110), 4, 30);
      case "accent_plants": return clamp(Math.round(area / 300), 2, 8);
      case "trees": return clamp(Math.round(area / 600), 1, 5);
      case "boulders": return clamp(Math.round(area / 350), 2, 7);
      case "lights": return clamp(Math.round(area / 130), 4, 16);
      default: return 1;
    }
  }

  function scopeOf(text) {
    const t = text.toLowerCase();
    if (/front ?yard|curb appeal/.test(t)) return "front";
    if (/(full|whole|entire|complete|total|new)\s+(back)?yard|back ?yard (makeover|redo|remodel|renovation|overhaul)|makeover|redo the (back)?yard|from scratch|backyard\b/.test(t)) return "full";
    if (/side ?yard/.test(t)) return "side";
    return null;
  }

  // Build all three tiers from a description. make(id, qty, price) returns a priced line.
  function build(text, make, suggestions) {
    const scope = scopeOf(text);
    const r = read(text);
    const area = r.area || sizeFrom(text, scope === "front");
    const tiers = { good: [], better: [], best: [] };
    const used = new Set();
    const put = (tier, id, qty, price) => { if (used.has(id)) return; used.add(id); tiers[tier].push(make(id, qty || defaultQty(id, area), price)); };

    // Ground cover: what they said, or the usual for that yard.
    const said = r.items.map((i) => i.id);
    let ground = said.find((id) => GROUND.includes(id));
    if (!ground && scope) ground = scope === "front" || scope === "side" ? "rock" : "turf";

    if (scope) {
      put("good", "remove_grade", area);
      if (ground) { const g = r.items.find((i) => i.id === ground); put(g && g.tier || "good", ground, g && g.qty, g && g.price); }
    }
    // Everything they named goes where they said, or in Good (Good = what the client asked for).
    r.items.forEach((i) => put(i.tier || "good", i.id, i.qty, i.price));
    if (scope) {
      if (!["curb", "steel_edge", "river_rock_border"].some((id) => used.has(id))) put("good", ground === "rock" ? "steel_edge" : "curb");
      if (ground !== "rock" && ground !== "dg") put("good", "bark");
      if (scope === "front" || scope === "side") put("good", "shrubs");
    }
    if (tiers.good.length) put("good", "haul", 1);

    // Better and Best: suggestions for the main item, then general ones to fill in.
    const key = [ground, ...tiers.good.map((l) => l.id)].find((id) => id && suggestions[id]) || "_default";
    ["better", "best"].forEach((t) => {
      const list = suggestions[key][t].concat(suggestions._default[t], FILL[t].map((id) => [id]));
      let n = 0;
      list.forEach(([id]) => { if (n < 4 && !used.has(id)) { put(t, id); n++; } });
      if (tiers[t].some((l) => l.id === "fire_pit") || tiers.good.some((l) => l.id === "fire_pit")) {
        if (tiers[t].some((l) => l.id === "grill_counter") && !used.has("gas_line")) put(t, "gas_line", 1);
      }
    });
    return { tiers, scope, area, ground, named: said };
  }

  // Follow-up messages once there are items.
  function command(text, S, make) {
    const t = text.toLowerCase().trim();
    if (/^(start over|reset|clear|new job|start again)\b/.test(t)) return { reset: true };
    const hits = find(t).map((h) => h.id).filter((v, i, a) => a.indexOf(v) === i);
    const tierM = t.match(/\b(?:to|in|into|for|on)\s+(good|better|best)\b/) || t.match(TIER_WORD);
    const tier = tierM ? tierM[1] : null;
    const where = (id) => ["good", "better", "best"].find((k) => S.tiers[k].some((l) => l.id === id));
    const changed = [];

    if (/\b(remove|delete|drop|take out|take off|no|without|skip|get rid of)\b/.test(t) && hits.length) {
      hits.forEach((id) => { const k = where(id); if (k) { S.tiers[k] = S.tiers[k].filter((l) => l.id !== id); changed.push(`took ${name(id)} out of ${cap(k)}`); } });
      return { changed: changed.length ? changed : ["couldn't find that in any option"] };
    }
    if (/\bmove\b/.test(t) && hits.length && tier) {
      hits.forEach((id) => { const k = where(id); if (k && k !== tier) { const l = S.tiers[k].find((x) => x.id === id); S.tiers[k] = S.tiers[k].filter((x) => x.id !== id); S.tiers[tier].push(l); changed.push(`moved ${name(id)} to ${cap(tier)}`); } });
      return { changed: changed.length ? changed : ["it's already there"] };
    }
    if (!hits.length) return null;
    const r = read(t);
    hits.forEach((id) => {
      const said = r.items.find((i) => i.id === id) || {};
      const k = where(id);
      if (k && (!tier || tier === k)) {
        const l = S.tiers[k].find((x) => x.id === id);
        if (said.qty) { l.qty = said.qty; l.price = Math.round(l.rate * l.qty); }
        if (said.price) l.price = said.price;
        changed.push(said.qty || said.price ? `${name(id)} in ${cap(k)} is now ${said.qty ? l.qty + " " + l.unit + ", " : ""}$${Math.round(l.price).toLocaleString("en-US")}` : `${name(id)} is already in ${cap(k)}`);
      } else {
        if (k) S.tiers[k] = S.tiers[k].filter((x) => x.id !== id);
        const area = Number((S.tiers.good.find((l) => l.id === "remove_grade") || {}).qty) || 1000;
        const to = tier || said.tier || "good";
        S.tiers[to].push(make(id, said.qty || defaultQty(id, area), said.price));
        changed.push(`${k ? "moved" : "added"} ${name(id)} to ${cap(to)}`);
      }
    });
    return { changed };
  }

  let byId = {};
  const name = (id) => (byId[id] ? byId[id].name.replace(/ \(.*\)|,.*$/g, "").toLowerCase() : id);
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  function init(catalog) { byId = Object.fromEntries(catalog.items.map((i) => [i.id, i])); }

  return { init, build, command, scopeOf, find, name };
})();
if (typeof window !== "undefined") window.CHAT = CHAT;
if (typeof module !== "undefined") module.exports = CHAT;
