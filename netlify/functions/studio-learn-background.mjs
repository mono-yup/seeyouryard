// Learning loop for the phone design studio: turns Jose's 1-10 picture ratings into short lessons
// that every new picture prompt follows (see lessonsText in studio-prompts.mjs).
// POST /.netlify/functions/studio-learn-background  { pass, kind? }
// kind "job" = the landscaper side (/landscape/): its own ratings (job-ratings/) and lessons (learn/job-lessons), so
// lessons about upgrading a finished job never leak into homeowner designs, or the other way round.
// The studio page calls it after each rating. It reads the latest ratings (score, note, the prompt that drew
// the picture, and the best and worst pictures themselves), asks Claude to update the lessons, and saves them
// in learn/lessons (old versions in learn/history/<time>).
// Needs in Netlify: ANTHROPIC_API_KEY, STUDIO_PASSCODE.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { store, getJson, setJson, authOk } from "../lib/studio-store.mjs";

const MODEL = "claude-opus-5-5";
const MAX_RATINGS = 80; // newest first
const MAX_PICTURES = 6; // the best and worst rated pictures are shown to Claude
const MAX_PIC_BYTES = 3_500_000;

const Lessons = z.object({
  all: z.array(z.string()),
  good: z.array(z.string()),
  better: z.array(z.string()),
  best: z.array(z.string()),
  summary: z.string(),
});

const INSTRUCTIONS = `You improve the picture prompts of a landscape design studio in Reno/Sparks, Nevada.
A designer (Jose) photographs a homeowner's yard, and an image model (Gemini) draws three options from it:
Good (what local landscapers usually install), Better (Good plus more detail and work), Best (Better plus the most).
Better is drawn from the Good picture and Best from the Better picture, each adding only its own items.
Jose rates each picture 1-10, sometimes with a note. 8-10 = ready to send to the homeowner; 5-7 = usable with fixes; 1-4 = wrong.

Your job: write the short list of LESSONS that gets added to every future picture prompt, so pictures score higher.
- Reinforce what high-scoring pictures and prompts did; tell the model to avoid what low scores and notes complain about.
- Each lesson is one plain imperative sentence starting with "Do" or "Avoid", concrete and visual
  (materials, placement, realism, what must stay unchanged), under 30 words.
- "all" holds lessons for every option; "good", "better", "best" hold lessons for that option only.
- At most 8 lessons in "all" and 6 per option. Keep a current lesson unless newer ratings contradict it. Merge duplicates.
- Never write a lesson about one client's specific items (their plan already lists those); only lessons that generalize.
- Never tell the model to add features that aren't on the client's list: unlisted extras are a critical error because each option is priced.
- If there is too little evidence for a lesson, leave it out. Fewer, surer lessons beat many guesses.
- "summary": one or two sentences for Jose on what changed and why.`;

const JOB_INSTRUCTIONS = INSTRUCTIONS.replace(/A designer \(Jose\)[\s\S]*?each adding only its own items\./, `A designer (Jose) takes a landscaper's photo of a FINISHED job, and an image model (Gemini) draws two versions of it, both from that photo:
Good (a simpler, lower-cost version of the same job) and Best (the same job with upgrades added). Better is the landscaper's own photo and is never drawn, so leave "better" empty.`)
  .replace("ready to send to the homeowner", "ready to send to the landscaper");

async function picture(key) {
  const res = await store().getWithMetadata(`img/${key}`, { type: "arrayBuffer" });
  if (!res || !res.data || res.data.byteLength > MAX_PIC_BYTES) return null;
  const type = (res.metadata && res.metadata.type) || "image/png";
  if (!/^image\/(png|jpeg|webp|gif)$/.test(type)) return null;
  return { type: "image", source: { type: "base64", media_type: type, data: Buffer.from(res.data).toString("base64") } };
}

export default async (req) => {
  let body;
  try { body = await req.json(); } catch { return; }
  if (!authOk(body.pass)) return;

  const job = body.kind === "job";
  const lessonsKey = job ? "learn/job-lessons" : "learn/lessons";
  const historyKey = job ? "learn/job-history" : "learn/history";
  const { blobs } = await store().list({ prefix: job ? "job-ratings/" : "ratings/" });
  let ratings = (await Promise.all(blobs.map((b) => getJson(b.key)))).filter(Boolean);
  if (!ratings.length) return;
  ratings.sort((a, b) => (a.at < b.at ? 1 : -1));
  ratings = ratings.slice(0, MAX_RATINGS);

  const old = await getJson(lessonsKey);
  const line = (r, i) => `#${i + 1} ${r.tier.toUpperCase()} ${r.side === "front" ? "front yard" : "backyard"}, score ${r.score}/10` +
    (r.note ? `, Jose's note: "${r.note}"` : ", no note") +
    (r.retryNote ? `. Retry instructions used: "${r.retryNote}"` : "") +
    (r.items && r.items.length ? `. Items drawn: ${r.items.join("; ")}` : "");

  // Show the extremes in full (picture + prompt), the rest as one line each.
  const byScore = [...ratings].sort((a, b) => b.score - a.score);
  const picks = [...new Set([...byScore.slice(0, MAX_PICTURES / 2), ...byScore.slice(-MAX_PICTURES / 2)])];
  const content = [{ type: "text", text:
    `${job ? JOB_INSTRUCTIONS : INSTRUCTIONS}\n\nCURRENT LESSONS:\n${old ? JSON.stringify({ all: old.all, good: old.good, better: old.better, best: old.best }, null, 1) : "(none yet)"}\n\n` +
    `RATINGS, newest first (${ratings.length}):\n${ratings.map(line).join("\n")}\n\nThe highest and lowest rated pictures follow, each with the prompt that drew it.` }];
  for (const r of picks) {
    const img = await picture(`${r.id}/${r.tier}-${r.v}`);
    content.push({ type: "text", text: `\n--- ${r.tier.toUpperCase()}, score ${r.score}/10${r.note ? `, note: "${r.note}"` : ""}. Prompt:\n${String(r.prompt || "(not saved)").slice(0, 3000)}` });
    if (img) content.push(img);
  }

  let out;
  try {
    const res = await new Anthropic().messages.parse({
      model: MODEL,
      max_tokens: 8000,
      output_config: { effort: "medium", format: zodOutputFormat(Lessons) },
      messages: [{ role: "user", content }],
    });
    out = res.parsed_output;
  } catch (e) {
    await setJson("learn/last-error", { at: new Date().toISOString(), error: String(e.message || e).slice(0, 300) });
    return;
  }
  if (!out) return;

  const clean = (a, n) => (a || []).map((x) => String(x).trim().slice(0, 240)).filter(Boolean).slice(0, n);
  if (old) await setJson(`${historyKey}/${old.at || Date.now()}`, old);
  await setJson(lessonsKey, {
    all: clean(out.all, 8), good: clean(out.good, 6), better: clean(out.better, 6), best: clean(out.best, 6),
    summary: String(out.summary || "").slice(0, 400), at: new Date().toISOString(), by: "ratings", from: ratings.length,
  });
};
