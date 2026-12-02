// src/schemas/adminSchema.js — validation (zod) de tous les formulaires du back-office
import { z } from "zod";
import { ACTION_GROUPS, MAX_DELIVERY_FEE, ROLE_VALUES } from "../config/admin";
import { fmtDate, plusDays, toInputDate } from "../utils/adminUtils";

/* ---------- Utilisateur : changement de rôle ---------- */
export const roleSchema = z.object({
  role: z.enum(ROLE_VALUES, { message: "Choisissez un rôle dans la liste." }),
});

/* ---------- Catégorie ---------- */
// parent_id = valeur du <select> ("" = catégorie principale)
export const categorySchema = z.object({
  nom: z.string().trim().min(2, "Saisissez au moins 2 caractères.").max(60, "60 caractères maximum."),
  parent_id: z.string().optional(),
  icone_url: z.string().optional(),
});

/** Valeurs du formulaire → corps de requête API. */
export const toCategoryPayload = (values, { creating = false, siblings = 0 } = {}) => {
  const parent = values.parent_id ? Number(values.parent_id) : null;
  const base = { nom: values.nom.trim(), icone_url: values.icone_url || undefined };
  return creating ? { ...base, ...(parent ? { parent_id: parent } : {}), ordre_affichage: siblings + 1 } : { ...base, parent_id: parent };
};

/* ---------- Promotion globale ---------- */
export const promotionSchema = z
  .object({
    code: z.string().trim().regex(/^[A-Za-z0-9]{4,20}$/, "Indiquez un code de 4 à 20 caractères (lettres et chiffres, sans espace)."),
    pct: z.union([z.string(), z.number()]).refine((v) => { const n = Number(v); return String(v).trim() !== "" && Number.isInteger(n) && n >= 1 && n <= 90; }, "Saisissez un pourcentage entier entre 1 et 90."),
    start: z.string().min(1, "Choisissez une date de début."),
    end: z.string().min(1, "Choisissez une date de fin."),
  })
  .superRefine((d, ctx) => {
    if (d.start && d.end && d.end <= d.start) ctx.addIssue({ code: "custom", path: ["end"], message: `La fin doit être après le début (${fmtDate(d.start)}).` });
  });

export const emptyPromotion = () => ({ code: "", pct: "", start: toInputDate(), end: plusDays(30) });
export const toPromotionPayload = (v) => ({ code: v.code.trim().toUpperCase(), pct: Number(v.pct), start: v.start, end: v.end });

/* ---------- Paramètres du site ---------- */
const amount = z.union([z.string(), z.number()]).refine((v) => {
  const n = Number(v);
  return String(v).trim() !== "" && Number.isFinite(n) && n >= 0 && n <= MAX_DELIVERY_FEE;
}, `Saisissez un montant positif, entre 0 et ${MAX_DELIVERY_FEE.toLocaleString("fr-FR")} FCFA.`);

const legalDoc = z.object({ html: z.string(), requireAccept: z.boolean(), version: z.number().optional(), publishedAt: z.string().optional() });

export const settingsSchema = z
  .object({
    fees: z.array(z.object({ id: z.string(), city: z.string().trim().min(1, "Indiquez le nom de la ville."), amount, custom: z.boolean().optional() })),
    docs: z.object({ cgu: legalDoc, mentions: legalDoc, confidentialite: legalDoc }),
  })
  .superRefine((d, ctx) => {
    const seen = new Map();
    d.fees.forEach((f, i) => {
      const key = f.city.trim().toLowerCase();
      if (!key) return;
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: ["fees", i, "city"], message: "Cette ville est déjà dans la liste." });
      seen.set(key, i);
    });
  });

const blankDoc = { html: "", requireAccept: false };
export const emptySettings = { fees: [], docs: { cgu: { ...blankDoc }, mentions: { ...blankDoc }, confidentialite: { ...blankDoc } } };
export const toSettingsPayload = (values) => ({ ...values, fees: values.fees.map((f) => ({ ...f, amount: Number(f.amount) })) });

/* ---------- Journal des modérateurs : filtres ---------- */
export const logFilterSchema = z.object({
  moderator: z.string(), from: z.string(), to: z.string(),
  group: z.enum(ACTION_GROUPS.map((g) => g.id)), page: z.number().int().min(1),
});

export const defaultLogFilters = ({ demo = false } = {}) => {
  if (demo) return { moderator: "", from: "2026-10-27", to: "2026-10-28", group: "toutes", page: 1 };
  const t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1);
  return { moderator: "", from: toInputDate(y), to: toInputDate(t), group: "toutes", page: 1 };
};

/** Applique un changement partiel en gardant des filtres cohérents (début ≤ fin, retour à la page 1). */
export function mergeLogFilters(current, patch) {
  const next = { ...current, ...patch, page: patch.page ?? 1 };
  if (next.from && next.to && next.from > next.to) { if ("from" in patch) next.to = next.from; else next.from = next.to; }
  const parsed = logFilterSchema.safeParse(next);
  return parsed.success ? parsed.data : current;
}


/* ---------- Modération d'une annonce : décision ---------- */
export const moderationDecisionSchema = z
  .object({
    decision: z.enum(["valider", "rejeter"], { message: "Choisissez une décision." }),
    motif: z.string().trim().max(500, "500 caractères maximum."),
  })
  .superRefine((d, ctx) => {
    if (d.decision === "rejeter" && d.motif.length < 10) ctx.addIssue({ code: "custom", path: ["motif"], message: "Indiquez un motif d’au moins 10 caractères : il sera communiqué au vendeur." });
  });

export const toModerationPayload = (v) => ({ decision: v.decision, ...(v.motif ? { motif: v.motif.trim() } : {}) });
