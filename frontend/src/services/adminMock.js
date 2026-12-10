// src/services/adminMock.js — données de démonstration des promotions globales :
// l'API permet d'en créer (POST /v1/admin/promotions) mais pas de les lister.
// Utilisé uniquement quand MOCK.promotions (src/config/admin.js) vaut true.
import { fakeApiError, plusDays } from "../utils/adminUtils";

const wait = (value, ms = 350) => new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms));

/* ===================== Promotions ===================== */
let promoSeq = 5;
let promotions = [
  { id: 1, code: "BIENVENUE10", pct: 10, start: plusDays(-60), end: plusDays(60), uses: 412 },
  { id: 2, code: "RENTREE15", pct: 15, start: plusDays(-20), end: plusDays(10), uses: 187 },
  { id: 3, code: "NOEL20", pct: 20, start: plusDays(20), end: plusDays(35), uses: 0 },
  { id: 4, code: "OCTOBRE5", pct: 5, start: plusDays(-70), end: plusDays(-40), uses: 96 },
];

export const fetchPromotions = () => wait([...promotions].sort((a, b) => b.start.localeCompare(a.start)));

export async function createPromotion(payload) {
  await wait(null, 400);
  if (promotions.some((p) => p.code === payload.code)) throw fakeApiError(409, "Ce code existe déjà.");
  const created = { id: promoSeq++, uses: 0, ...payload };
  promotions = [created, ...promotions];
  return structuredClone(created);
}

export async function endPromotion(id) {
  await wait(null, 300);
  promotions = promotions.map((p) => (p.id === id ? { ...p, end: plusDays(-1) } : p));
  return null;
}

export async function deletePromotion(id) {
  await wait(null, 300);
  promotions = promotions.filter((p) => p.id !== id);
  return null;
}
