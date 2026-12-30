// Draws the Good / Better / Best lawn pictures with Gemini (background function, up to 15 minutes; /lawn/ polls /api/lawn).
// POST { pass, id, tiers: ["good","better","best"], note }. Good is drawn from the photo, Better from Good, Best from Better.
// The note goes to the first picture in the list; the ones after it build on that picture.
import { authOk, validId } from "../lib/studio-store.mjs";
import { nearestRatio } from "../lib/studio-prompts.mjs";
import { TIERS, LABEL, picturePrompt, baseTier } from "../lib/lawn-plan.mjs";
import { store, getJson, getPic, patchPic, addPic } from "../lib/lawn-store.mjs";

const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3-pro-image-preview";

async function draw(prompt, image, aspectRatio) {
  const key = String(process.env.GEMINI_API_KEY || "").trim();
  if (!key) throw new Error("GEMINI_API_KEY isn't set on this Netlify site.");
  let last = "No picture came back. Try again.";
  for (let n = 1; n <= 4; n++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inlineData: image }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio } } }),
    });
    const out = await res.json().catch(() => ({}));
    const parts = out.candidates?.[0]?.content?.parts || [];
    const img = parts.find((p) => p.inlineData && p.inlineData.data);
    if (res.ok && img) return img.inlineData;
    if (!res.ok && res.status !== 429 && res.status < 500) throw new Error(`Google said: ${(out.error && out.error.message) || res.status}`.slice(0, 200));
    if (!res.ok) last = "Google is busy right now. Try again in a minute.";
    await new Promise((r) => setTimeout(r, 4000 * n));
  }
  throw new Error(last);
}

export default async (req) => {
  let b;
  try { b = await req.json(); } catch { return; }
  if (!authOk(b.pass) || !validId(b.id)) return;
  const meta = await getJson(`meta/${b.id}`);
  if (!meta) return;
  const tiers = TIERS.filter((t) => Array.isArray(b.tiers) && b.tiers.includes(t));
  for (const t of tiers) await patchPic(b.id, t, { state: "working", error: null });
  for (let i = 0; i < tiers.length; i++) {
    const tier = tiers[i];
    try {
      const from = baseTier(tier) === "photo" ? "today" : baseTier(tier);
      const base = await getPic(b.id, from);
      if (!base.current) throw new Error(`Make the ${LABEL[from] || "Today"} picture first.`);
      const r = await store().getWithMetadata(`img/${b.id}/${base.current}`, { type: "arrayBuffer" });
      const img = await draw(picturePrompt(tier, i === 0 ? String(b.note || "").slice(0, 600) : "", meta.kind), { data: Buffer.from(r.data).toString("base64"), mimeType: (r.metadata && r.metadata.type) || "image/jpeg" }, nearestRatio(meta.w, meta.h));
      await addPic(b.id, tier, Buffer.from(img.data, "base64"), img.mimeType || "image/png", "drawn");
    } catch (e) {
      await patchPic(b.id, tier, { state: "error", error: e.message || "Something went wrong." });
      for (const t of tiers.slice(i + 1)) await patchPic(b.id, t, { state: "error", error: `Waiting on ${LABEL[tier]}. Redraw it first.` });
      return;
    }
  }
};
