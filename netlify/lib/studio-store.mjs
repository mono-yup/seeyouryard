// Shared storage helpers for the phone design studio (/studio/ and the client page /design/).
// Everything lives in the Netlify Blobs store "studio":
//   meta/<id>           job: client, side, notes, plan (line items), photo size
//                       (kind "job" = a landscaper's finished job from /landscape/, see studio-job.mjs; then choice/<id> = they asked for one)
//   photo/<id>          the yard photo (JPEG)
//   img/<id>/<tier>-<v> each generated picture, every version kept
//   status/<id>/<step>  progress of "ideas" (landscaper jobs only), "plan", "good", "better", "best"
//   choice/<id>         the homeowner's favorite from /design/ (tier, when, every change)
//   handoff/<token>     the landscaper link /handoff/?t=<token> -> { id } (meta.handoff holds Jose's notes and offer prices)
//   handoffviews/<id>   how often the landscaper opened it
//   config/samples      [{ id, letter }] the landscaper samples A, B… shown at /sample/ (each job's meta.sample is true; older config/sample = one id)
//   ltags/<tag>         a company's sample link (name, sample id, replied), lopens/<tag> how often and when they opened it
import { getStore } from "@netlify/blobs";
import { TIERS } from "./studio-prompts.mjs";

export const store = () => getStore({ name: "studio", consistency: "strong" });

export const STEPS = ["ideas", "plan", ...TIERS];

// Trimmed on both sides: a stray space or newline pasted into Netlify shouldn't lock Jose out.
export function authOk(pass) {
  const want = String(process.env.STUDIO_PASSCODE || "").trim();
  return Boolean(want) && typeof pass === "string" && pass.trim().length > 0 && pass.trim() === want;
}

export async function getJson(key) {
  return (await store().get(key, { type: "json" })) || null;
}
export async function setJson(key, value) {
  await store().setJSON(key, value);
}

export async function readStatus(id) {
  const out = {};
  await Promise.all(STEPS.map(async (s) => { out[s] = (await getJson(`status/${id}/${s}`)) || { state: "idle", versions: [] }; }));
  return out;
}

export async function patchStatus(id, step, patch) {
  const cur = (await getJson(`status/${id}/${step}`)) || { state: "idle", versions: [] };
  const next = { ...cur, ...patch, at: new Date().toISOString() };
  await setJson(`status/${id}/${step}`, next);
  return next;
}

// Job ids are random and long, so a job's client link and pictures can't be guessed.
export function newId() {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);
}
export const validId = (id) => typeof id === "string" && /^[a-z0-9]{12,24}$/.test(id);

// Landscaper handoff links get their own, longer token, so the landscaper never learns the client's job id
// (which would let them open /design/ and change the homeowner's pick).
export function newToken() {
  const a = new Uint8Array(24);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 32);
}
export const validToken = (t) => typeof t === "string" && /^[a-z0-9]{32}$/.test(t);
