// POST /api/quote  ->  Good / Better / Best line items from one plain-words description.
// Body: { description } for a new job, or { request, current } to change the current options;
//       plus { rates } (the landscaper's own rates) and { area } (e.g. "Reno / Sparks, NV").
// Needs ANTHROPIC_API_KEY in the Netlify site's environment variables (never in a file).
// Install once in the site folder: npm i @anthropic-ai/sdk zod
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { getStore } from "@netlify/blobs";
// Static imports so Netlify's esbuild bundler packs the builder's shared files into the function.
import CATALOG from "../../builder/catalog.js";
import AIQUOTE from "../../builder/ai-quote.js";

// Server-side limits (the free-draft counters in the pages are browser-only).
// demo = the free generator on /pros/; everything else = the builder.
const LIMITS = { demoPerIp: 3, perIp: 40, globalPerDay: 400 };
const MODELS = { demo: "claude-haiku-5-5", builder: "claude-opus-5-5" };

async function overLimit(context, demo) {
  try {
    const store = getStore("quote-limits");
    const day = new Date().toISOString().slice(0, 10);
    const ip = (context && context.ip) || "unknown";
    const keys = [`${day}/all`, `${day}/ip/${ip}`].concat(demo ? [`${day}/demo/${ip}`] : []);
    const caps = [LIMITS.globalPerDay, LIMITS.perIp].concat(demo ? [LIMITS.demoPerIp] : []);
    const counts = await Promise.all(keys.map(async (k) => Number(await store.get(k)) || 0));
    const hit = counts.findIndex((c, i) => c >= caps[i]);
    if (hit !== -1) return hit === 0 ? "Lots of people are using this today. Try again tomorrow." : demo ? "That's all the free drafts for today. Press Begin now to keep going." : "You've hit today's limit. Try again tomorrow or text Jose.";
    await Promise.all(keys.map((k, i) => store.set(k, String(counts[i] + 1))));
  } catch (e) {
    // If the counter store is unavailable, don't block paying users; demo calls still fail closed.
    if (demo) return "The free generator is busy. Try again in a minute.";
  }
  return null;
}

const Item = z.object({
  id: z.string().nullable(),
  name: z.string(),
  qty: z.number(),
  unit: z.string(),
  unit_price: z.number(),
  low: z.number(),
  high: z.number(),
  look: z.string().nullable(),
});
const Tier = z.object({ pitch: z.string(), items: z.array(Item) });
const Quote = z.object({
  title: z.string(),
  area_sqft: z.number().nullable(),
  assumptions: z.array(z.string()),
  tiers: z.object({ good: Tier, better: Tier, best: Tier }),
});

const client = new Anthropic();
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export default async (req, context) => {
  if (req.method !== "POST") return json(405, { error: "POST only" });
  let body;
  try { body = await req.json(); } catch { return json(400, { error: "Send JSON." }); }

  // Only numbers for known items are accepted as rates; everything else comes from the catalog.
  const rates = Object.fromEntries(CATALOG.items.map((i) => {
    const r = Number(body.rates && body.rates[i.id]);
    return [i.id, isFinite(r) && r >= 0 && r < 100000 ? r : i.rate];
  }));
  const area = String(body.area || "").slice(0, 60);
  let prompt;
  if (body.request && body.current) prompt = AIQUOTE.editPrompt({ request: body.request, current: body.current, catalog: CATALOG, rates, area });
  else if (body.description && String(body.description).trim().length >= 3) prompt = AIQUOTE.buildPrompt({ description: body.description, catalog: CATALOG, rates, area });
  else return json(400, { error: "Describe the job first." });

  const demo = body.demo === true && !body.request;
  if (demo && String(body.description).length > 600) return json(400, { error: "Keep it to a sentence or two." });
  const limited = await overLimit(context, demo);
  if (limited) return json(429, { error: limited });

  try {
    const response = await client.messages.parse({
      model: demo ? MODELS.demo : MODELS.builder,
      max_tokens: 16000,
      output_config: { effort: "low", format: zodOutputFormat(Quote) },
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return json(422, { error: "Couldn't build options from that. Try describing the job differently." });
    }
    return json(200, { quote: response.parsed_output, usage: response.usage });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json(429, { error: "Busy right now. Try again in a minute." });
    if (err instanceof Anthropic.APIError) return json(502, { error: "The AI service had a problem. Try again." });
    return json(500, { error: "Something went wrong." });
  }
};

export const config = { path: "/api/quote" };
