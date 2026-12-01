// One AI prompt for the proposal builder: the landscaper describes the job in plain words and Claude returns
// Good / Better / Best line items priced from the landscaper's own rates, plus a typical price range per item.
// Used in two places with the same prompt:
//   - the browser page (index.html), through the Netlify function or the claude.ai preview
//   - netlify/functions/quote.mjs, which calls the Claude API with Sparks' key
const AIQUOTE = (function () {
  function priceBook(catalog, rates) {
    return catalog.items.map((i) => `${i.id} | ${i.name} | per ${i.unit} | $${rates[i.id] ?? i.rate}`).join("\n");
  }

  const SHAPE = `{
  "title": "short job name, e.g. Full backyard makeover",
  "area_sqft": number or null,
  "assumptions": ["each guess you made, e.g. 'Yard is about 1,000 sq ft'"],
  "tiers": {
    "good":   { "pitch": "one sentence for the homeowner", "items": [ITEM, ...] },
    "better": { "pitch": "...", "items": [ITEM, ...] },
    "best":   { "pitch": "...", "items": [ITEM, ...] }
  }
}
ITEM = { "id": "price-book id or null for a custom item", "name": "line item name", "qty": number, "unit": "sq ft | ft | each | zone | job | ...",
         "unit_price": number, "low": number, "high": number, "look": "how it looks in a picture, or null if it can't be seen (haul-away, gas line, irrigation)" }`;

  function rules(area) {
    return `You price landscaping jobs for a landscaping company in ${area || "Reno / Sparks, Nevada"}.
Build three options the homeowner can choose between:
- GOOD = exactly what the client asked for, done properly. This is the job the landscaper would quote anyway (include prep/removal and haul-away when the job needs them).
- BETTER = only the ADDED items on top of Good (do not repeat Good's items): 3 to 5 upgrades that make the yard nicer to use and look at. Good + Better should come to about 1.3 to 1.6 times Good.
- BEST = only the ADDED items on top of Better: 3 to 5 bigger features. Good + Better + Best should come to about 1.8 to 2.5 times Good.
Pricing:
- Use the landscaper's price book below. When an item matches, use its id, name, unit and rate as unit_price. Only make a custom item (id null) when nothing matches.
- low and high are the typical per-unit price range local landscapers charge for that item in this area (unit_price normally sits inside it).
- If the description gives a size or a price, use it. Otherwise estimate realistic quantities for a typical yard of that kind and list each guess in assumptions.
- Quantities are whole numbers. Prices are numbers with no $ sign.
Never add an item that is already in a lower option. Put supporting work (gas lines, electrical, irrigation zones) in the same option as the feature it serves, or a later one, and name it for what it serves in that option (e.g. "Gas line to fire pit" if there is no grill yet). Keep names short and plain.`;
  }

  // First build: from the description.
  function buildPrompt({ description, catalog, rates, area }) {
    return `${rules(area)}

Price book (id | name | unit | landscaper's rate):
${priceBook(catalog, rates)}

The landscaper's description of the job:
"""${String(description).slice(0, 2000)}"""

Reply with only one JSON object in this shape:
${SHAPE}`;
  }

  // Follow-up: change the current options.
  function editPrompt({ request, current, catalog, rates, area }) {
    const slim = {};
    ["good", "better", "best"].forEach((k) => { slim[k] = (current[k] || []).map((l) => ({ id: l.id || null, name: l.name, qty: l.qty, unit: l.unit, unit_price: l.rate, price: l.price })); });
    return `${rules(area)}

Price book (id | name | unit | landscaper's rate):
${priceBook(catalog, rates)}

These are the current options (Better and Best list only what they add):
${JSON.stringify(slim)}

The landscaper asks for this change:
"""${String(request).slice(0, 1000)}"""

Apply only that change and keep everything else as it is (same quantities and prices unless the change affects them).
Reply with only one JSON object in this shape:
${SHAPE}`;
  }

  // Turn Claude's JSON into the builder's line format (the same one make_previews.py and build-proposal.js read).
  function toTiers(json, catalog, rates) {
    const byId = Object.fromEntries(catalog.items.map((i) => [i.id, i]));
    const n = (v) => { const x = Number(String(v ?? "").replace(/[$,]/g, "")); return isFinite(x) && x >= 0 ? x : 0; };
    const tiers = {};
    ["good", "better", "best"].forEach((k) => {
      const items = (json && json.tiers && json.tiers[k] && Array.isArray(json.tiers[k].items)) ? json.tiers[k].items : [];
      tiers[k] = items.slice(0, 20).map((it) => {
        const cat = it.id && byId[it.id];
        const qty = Math.max(0, Math.round(n(it.qty))) || 1;
        const rate = n(it.unit_price) || (cat ? (rates[cat.id] ?? cat.rate) : 0);
        const low = n(it.low), high = n(it.high);
        return {
          id: cat ? cat.id : null,
          name: String(it.name || (cat && cat.name) || "Item").slice(0, 80),
          unit: String(it.unit || (cat && cat.unit) || "each").slice(0, 16),
          group: cat ? cat.group : "Custom",
          qty, rate,
          price: Math.round(rate * qty),
          range: low && high && high >= low ? [Math.round(low * qty), Math.round(high * qty)] : null,
          look: cat ? cat.look : (it.look ? String(it.look).slice(0, 200) : null),
          where: cat ? cat.where : undefined,
        };
      });
    });
    return {
      tiers,
      title: json && json.title ? String(json.title).slice(0, 60) : "",
      area: json && n(json.area_sqft) ? n(json.area_sqft) : null,
      assumptions: (json && Array.isArray(json.assumptions) ? json.assumptions : []).slice(0, 6).map((s) => String(s).slice(0, 160)),
      pitch: Object.fromEntries(["good", "better", "best"].map((k) => [k, json && json.tiers && json.tiers[k] && json.tiers[k].pitch ? String(json.tiers[k].pitch).slice(0, 160) : ""])),
    };
  }

  return { buildPrompt, editPrompt, toTiers };
})();
if (typeof window !== "undefined") window.AIQUOTE = AIQUOTE;
if (typeof module !== "undefined") module.exports = AIQUOTE;
