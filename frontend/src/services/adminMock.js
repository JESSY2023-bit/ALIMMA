// src/services/adminMock.js — données de démonstration (écrans sans endpoint dans l'API)
// Utilisé uniquement quand le flag correspondant de MOCK (src/config/admin.js) vaut true.
import { ACTION_META, MAX_DELIVERY_FEE } from "../config/admin";
import { fakeApiError, plusDays } from "../utils/adminUtils";

const wait = (value, ms = 350) => new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms));
const wave = (i, amp) => Math.round(amp * Math.sin(i * 0.9) + amp * 0.5 * Math.cos(i * 2.3));

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const WEEKDAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

/* ===================== Tableau de bord ===================== */
function buildSeries(period) {
  const now = new Date();
  if (period === "12m") {
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1);
      return { label: MONTHS[d.getMonth()], value: 1500 + i * 140 + wave(i, 260) };
    });
  }
  const n = period === "7j" ? 7 : 30;
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i));
    const label = period === "7j" ? WEEKDAYS[d.getDay()] : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    return { label, value: Math.max(8, 62 + Math.round(i * 0.8) + wave(i, 14)) };
  });
}

const KPI_BY_PERIOD = {
  "7j": { users: [8420, 1.8], ads: [3112, 0.9], revenue: ["2,9", 4.2] },
  "30j": { users: [8420, 6.4], ads: [3112, 3.1], revenue: ["12,4", 8.7] },
  "12m": { users: [8420, 41.5], ads: [3112, 27.3], revenue: ["138,6", 33.9] },
};

export function dashboard(period = "30j") {
  const series = buildSeries(period);
  const total = series.reduce((s, d) => s + d.value, 0);
  const k = KPI_BY_PERIOD[period] ?? KPI_BY_PERIOD["30j"];
  return wait({
    kpis: {
      utilisateurs: { value: k.users[0], delta: k.users[1] },
      annonces: { value: k.ads[0], delta: k.ads[1] },
      commandes: { value: total, delta: period === "12m" ? 22.4 : -2.3 },
      chiffre_affaires: { value: k.revenue[0], unit: "M", delta: k.revenue[1] },
    },
    series,
    total,
    payments: [
      { label: "Orange Money", share: 54, tone: "gold" },
      { label: "MTN Mobile Money", share: 38, tone: "primary" },
      { label: "Paiement à la livraison", share: 8, tone: "soft" },
      { label: "Carte bancaire", soon: true, tone: "soft" },
    ],
    alerts: { annonces_moderation: 12, signalements: 5, litiges: 2 },
    orders: [
      { id: "#CMD-24817", buyer: "Marie Ngo Bassong", seller: "TechZone Douala", amount: 185000, payment: "Orange Money", status: "confirmee" },
      { id: "#CMD-24816", buyer: "Eric Fotso", seller: "Mode Bamenda", amount: 24500, payment: "MTN MoMo", status: "expediee" },
      { id: "#CMD-24815", buyer: "Sandrine Mvondo", seller: "Maison Plus", amount: 96000, payment: "Orange Money", status: "livree" },
      { id: "#CMD-24814", buyer: "Joël Kamga", seller: "AutoPièces 237", amount: 310000, payment: "À la livraison", status: "litige" },
      { id: "#CMD-24813", buyer: "Aïcha Bello", seller: "Beauté Yaoundé", amount: 12000, payment: "MTN MoMo", status: "en_attente" },
      { id: "#CMD-24812", buyer: "Patrick Essomba", seller: "TechZone Douala", amount: 58000, payment: "Orange Money", status: "annulee" },
    ],
  });
}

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

/* ===================== Journal des modérateurs ===================== */
const MODERATORS = [
  { id: 1, nom: "Aïcha Mbarga", actif: true },
  { id: 2, nom: "Paul Tchoua", actif: true },
  { id: 3, nom: "Ghislain Ndzi", actif: false },
];
export const fetchModerators = () => wait(MODERATORS, 150);

const TITLES = ["iPhone 13 128 Go", "Canapé 3 places", "Toyota Corolla 2012", "HP Pavilion 15", "Robe wax taille M", "Réfrigérateur Samsung", "Galaxy A54", "VTT 26 pouces", "Machine à laver LG", "Moto Yamaha 125"];
const NAMES = ["Eric Fotso", "Sandrine Mvondo", "Joël Kamga", "Aïcha Bello"];
const PATTERN = ["annonce_validee", "annonce_validee", "annonce_rejetee", "annonce_validee", "compte_suspendu", "signalement_traite", "annonce_retiree", "signalement_classe", "annonce_validee", "compte_reactive"];
const REASONS = ["Photos non conformes", "Prix incohérent avec la description", "Produit interdit à la vente", "Coordonnées dans la description"];

const LOG = Array.from({ length: 38 }, (_, i) => {
  const action = PATTERN[(i * 7) % PATTERN.length];
  const day = i < 21 ? "27" : "28";
  const hour = 8 + ((i * 5) % 11);
  const minute = (i * 13) % 60;
  const moderator = MODERATORS[i % 5 === 4 ? 2 : i % 2];
  const group = ACTION_META[action].group;
  return {
    id: i + 1,
    at: `2026-10-${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`,
    moderator_id: moderator.id,
    action,
    cible: group === "annonces" ? `Annonce #${4100 + i} · ${TITLES[i % TITLES.length]}` : group === "comptes" ? `Compte de ${NAMES[i % NAMES.length]}` : `Signalement #${300 + i}`,
    detail: action === "annonce_rejetee" ? REASONS[i % REASONS.length] : null,
  };
}).sort((a, b) => b.at.localeCompare(a.at));

export function moderationLog({ moderator, from, to, group, page = 1 }, perPage = 15) {
  const rows = LOG.filter((e) => {
    const day = e.at.slice(0, 10);
    return (!moderator || String(e.moderator_id) === String(moderator))
      && (!from || day >= from) && (!to || day <= to)
      && (!group || group === "toutes" || ACTION_META[e.action].group === group);
  });
  const total_pages = Math.max(1, Math.ceil(rows.length / perPage));
  const data = rows.slice((page - 1) * perPage, page * perPage).map((e) => ({ ...e, moderator: MODERATORS.find((m) => m.id === e.moderator_id) }));
  return wait({ data, pagination: { page, par_page: perPage, total: rows.length, total_pages } }, 300);
}

/* ===================== Paramètres du site ===================== */
const doc = (title, version) => ({
  html: `<h2>${title}</h2><p>Ce document décrit les règles applicables à l’utilisation de la plateforme ALIMMA.</p><p>Remplacez ce texte de démonstration par le contenu officiel validé par votre conseil juridique.</p><ul><li>Premier point important</li><li>Second point important</li></ul>`,
  requireAccept: version === 3,
  version,
  publishedAt: "2026-10-12T09:00:00",
});

let settings = {
  fees: [
    { id: "douala", city: "Douala", amount: 1500 },
    { id: "yaounde", city: "Yaoundé", amount: 1500 },
    { id: "bafoussam", city: "Bafoussam", amount: 2500 },
    { id: "garoua", city: "Garoua", amount: 3500 },
  ],
  docs: { cgu: doc("Conditions générales d’utilisation", 3), mentions: doc("Mentions légales", 1), confidentialite: doc("Politique de confidentialité", 2) },
};

export const fetchSettings = () => wait(settings, 400);

export async function saveSettings(payload) {
  await wait(null, 600);
  if (payload.fees.some((f) => Number(f.amount) > MAX_DELIVERY_FEE)) throw fakeApiError(422, "Montant de livraison trop élevé.");
  const now = new Date().toISOString().slice(0, 19);
  const docs = Object.fromEntries(
    Object.entries(payload.docs).map(([key, d]) => {
      const before = settings.docs[key];
      const changed = d.html !== before.html || d.requireAccept !== before.requireAccept;
      return [key, changed ? { ...d, version: (before.version ?? 0) + 1, publishedAt: now } : { ...d, version: before.version, publishedAt: before.publishedAt }];
    }),
  );
  settings = { fees: payload.fees, docs };
  return structuredClone(settings);
}
