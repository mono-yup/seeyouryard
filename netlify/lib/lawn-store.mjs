// Storage for lawn care plans, Netlify Blobs store "lawn":
//   meta/<id>            client, phone, prices, photo size
//   pics/<id>/<slot>     { state, error, current, versions } for "today", "good", "better", "best"
//   img/<id>/<slot>-<v>  every picture version, kept
//   pick/<id>            the plan the client tapped; views/<id> how often they opened the link
//   config/prices        Jose's own starting prices for new plans
import { getStore } from "@netlify/blobs";
import { TIERS } from "./lawn-plan.mjs";

export const store = () => getStore({ name: "lawn", consistency: "strong" });
export const SLOTS = ["today", ...TIERS];
export const getJson = async (key) => (await store().get(key, { type: "json" })) || null;
export const setJson = (key, value) => store().setJSON(key, value);
export const getPic = async (id, slot) => (await getJson(`pics/${id}/${slot}`)) || { state: "idle", current: null, versions: [] };
export async function patchPic(id, slot, patch) {
  await setJson(`pics/${id}/${slot}`, { ...(await getPic(id, slot)), ...patch, at: new Date().toISOString() });
}
export async function addPic(id, slot, bytes, type, by) {
  const p = await getPic(id, slot);
  const v = p.versions.reduce((m, x) => Math.max(m, x.v), 0) + 1;
  const name = `${slot}-${v}`;
  await store().set(`img/${id}/${name}`, bytes, { metadata: { type } });
  await patchPic(id, slot, { state: "done", error: null, current: name, versions: [...p.versions, { v, name, by }] });
}
