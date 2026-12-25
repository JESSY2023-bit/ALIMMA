/** Navigation du site : utilitaires de route, liens et formatage. */

export const categoryPath = (slug) => `/categorie/${slug}`;

// Liens mis en avant (barre des catégories, menu mobile) — maquette D-030.
// Seulement des pages qui existent : ventes flash, enchères, parrainage et boutiques Pro
// sont hors MVP ([V1.x] / [V2]).
export const HIGHLIGHTS = [
  { label: "Paiement protégé", to: "/aide", icon: "verified_user", tone: "flash" },
  { label: "Publier une annonce", to: "/publier", icon: "add_circle" },
];

export const TOPBAR_LINKS = [
  { label: "Vendre sur ALIMMA", to: "/publier" },
  { label: "Suivre ma commande", to: "/mes-commandes" },
  { label: "Aide", to: "/aide" },
];

export const FOOTER_COLUMNS = [
  {
    title: "Acheter",
    links: [
      { label: "Toutes les catégories", to: "/categories" },
      { label: "Comment ça marche", to: "/aide" },
      { label: "Recherche sur la carte", to: "/recherche-carte" },
    ],
  },
  {
    title: "Vendre",
    links: [
      { label: "Publier une annonce", to: "/publier" },
      { label: "Mes ventes", to: "/mes-ventes" },
    ],
  },
  {
    title: "Aide & légal",
    links: [
      { label: "Suivre ma commande", to: "/mes-commandes" },
      { label: "Centre d’aide", to: "/aide" },
      { label: "Conditions générales (CGU)", to: "/legal/cgu", legal: "cgu" },
      { label: "Mentions légales", to: "/legal/mentions-legales", legal: "mentions-legales" },
      { label: "Politique de confidentialité", to: "/legal/confidentialite", legal: "confidentialite" },
    ],
  },
];

export const formatFcfa = (amount = 0) => `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;