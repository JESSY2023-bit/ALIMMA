// src/schemas/adminSchema.js — validation (zod) de tous les formulaires du back-office
import { z } from "zod";
import { ROLE_VALUES } from "../config/admin";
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
    usageMax: z.union([z.string(), z.number()]).optional()
      .refine((v) => v === undefined || String(v).trim() === "" || (Number.isInteger(Number(v)) && Number(v) >= 1), "Saisissez un nombre entier, au moins 1, ou laissez vide."),
  })
  .superRefine((d, ctx) => {
    if (d.start && d.end && d.end <= d.start) ctx.addIssue({ code: "custom", path: ["end"], message: `La fin doit être après le début (${fmtDate(d.start)}).` });
  });

export const emptyPromotion = () => ({ code: "", pct: "", start: toInputDate(), end: plusDays(30), usageMax: "" });
export const toPromotionPayload = (v) => ({
  code: v.code.trim().toUpperCase(), pct: Number(v.pct), start: v.start, end: v.end,
  usageMax: String(v.usageMax ?? "").trim() ? Number(v.usageMax) : undefined,
});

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
