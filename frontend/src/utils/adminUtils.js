// src/utils/adminUtils.js — fonctions pures du back-office (dates, erreurs API, tri, HTML)
import { formatDateShort } from "./format";

/* ===================== Dates (champs <input type="date"> = « AAAA-MM-JJ ») ===================== */
const pad = (n) => String(n).padStart(2, "0");

/** Date → « AAAA-MM-JJ » (heure locale). Sans argument : aujourd'hui. */
export const toInputDate = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Aujourd'hui + n jours, au format « AAAA-MM-JJ ». */
export const plusDays = (days, from = new Date()) => {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return toInputDate(d);
};

/** « 2026-10-27 » → « 27 oct. 2026 » (sans décalage de fuseau). */
export const fmtDate = (value) => {
  if (!value) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  return m ? formatDateShort(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : formatDateShort(value);
};

/** « 27 oct. 2026 · 14:05 » à partir d'une date ISO. */
export const fmtDateTime = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${formatDateShort(d)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Statut d'une promotion selon ses dates : « programmee » | « active » | « terminee ». */
export const promoStatus = (promo, today = toInputDate()) => {
  if (promo.actif === false) return "terminee";
  if (promo.start > today) return "programmee";
  if (promo.end < today) return "terminee";
  return "active";
};

/* ===================== Erreurs API ===================== */
/**
 * Message lisible à partir d'une erreur axios.
 * Format d'erreur de l'API : { code, message, details: { champ: ["…"] } }.
 */
export function apiMessage(error, fallback = "Une erreur est survenue. Réessayez dans un instant.") {
  if (!error?.response) return "Connexion impossible. Vérifiez votre réseau et réessayez.";
  const { status, data } = error.response;
  if (status >= 500) return fallback;
  if (status === 403) return "Vous n’avez pas les droits nécessaires pour cette action.";
  const firstDetail = data?.details && Object.values(data.details).flat().find((v) => typeof v === "string");
  if (status === 422 && firstDetail) return firstDetail;
  return (typeof data?.message === "string" && data.message) || fallback;
}

/** Erreur « façon axios » pour les données de démonstration. */
export const fakeApiError = (status, message) => Object.assign(new Error(message), { response: { status, data: { message } } });

/* ===================== Catégories ===================== */
export const byOrder = (a, b) => (a.ordre_affichage ?? 0) - (b.ordre_affichage ?? 0) || a.id - b.id;

/**
 * Déplace l'élément `id` à la position `toIndex` parmi ses frères.
 * Retourne l'élément et la liste minimale des changements d'ordre [{ id, ordre_affichage }] (1, 2, 3…).
 */
export function computeReorder(siblings, id, toIndex) {
  const list = [...siblings].sort(byOrder);
  const from = list.findIndex((c) => c.id === id);
  const item = list[from];
  const target = Math.max(0, Math.min(list.length - 1, toIndex));
  if (from === -1 || from === target) return { item, changes: [] };
  list.splice(from, 1);
  list.splice(target, 0, item);
  const changes = [];
  list.forEach((c, i) => { if (c.ordre_affichage !== i + 1) changes.push({ id: c.id, ordre_affichage: i + 1 }); });
  return { item, changes };
}

/* ===================== HTML (éditeur des documents légaux) ===================== */
const ALLOWED = new Set(["P", "H2", "H3", "UL", "OL", "LI", "STRONG", "EM", "A", "BR"]);
const RENAME = { B: "STRONG", I: "EM", H1: "H2", H4: "H3", H5: "H3", H6: "H3" };
const BLOCK = new Set(["P", "H2", "H3", "UL", "OL", "LI", "DIV"]);
const DROP = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "NOSCRIPT", "TEMPLATE", "SVG", "MATH", "FORM", "INPUT", "BUTTON", "TEXTAREA", "SELECT"]);
const SAFE_URL = /^(https?:\/\/|mailto:|\/)/i;

const hasBlockChild = (el) => [...el.children].some((c) => BLOCK.has(RENAME[c.tagName] ?? c.tagName));

function sanitizeOnce(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const out = document.createElement("div");

  const walk = (node, target) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) { target.appendChild(document.createTextNode(child.textContent)); return; }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const tag = child.tagName.toUpperCase();
      if (DROP.has(tag)) return;
      // <div> (créé par l'éditeur à chaque Entrée) : un paragraphe, sauf s'il contient déjà des blocs
      // (un <p> ne peut pas contenir de bloc : le navigateur casserait la structure au re-parsing).
      const name = tag === "DIV" ? (hasBlockChild(child) ? null : "P") : RENAME[tag] ?? tag;
      if (!name || !ALLOWED.has(name)) { walk(child, target); return; } // balise inconnue : on garde le contenu
      const el = document.createElement(name.toLowerCase());
      if (name === "A") {
        const href = (child.getAttribute("href") || "").trim();
        if (!SAFE_URL.test(href)) { walk(child, target); return; }
        el.setAttribute("href", href);
        el.setAttribute("rel", "noopener noreferrer");
      }
      walk(child, el);
      if (name === "P" && !el.hasChildNodes()) return; // pas de paragraphe vide invisible
      target.appendChild(el);
    });
  };
  walk(doc.body, out);
  return out.innerHTML;
}

/**
 * Assainit du HTML par liste blanche (balises de mise en forme uniquement, liens http(s)/mailto).
 * Idempotent : sanitizeHtml(sanitizeHtml(x)) === sanitizeHtml(x) (l'éditeur compare ces deux valeurs).
 * ⚠️ Le serveur doit AUSSI assainir ce HTML avant de l'enregistrer.
 */
export function sanitizeHtml(html) {
  if (!html) return "";
  let current = sanitizeOnce(html);
  for (let i = 0; i < 3; i += 1) { // point fixe : garde-fou si le re-parsing change encore la structure
    const next = sanitizeOnce(current);
    if (next === current) break;
    current = next;
  }
  return current;
}
