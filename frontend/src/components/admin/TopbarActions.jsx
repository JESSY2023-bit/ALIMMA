// import { useEffect, useState } from "react";
// import { createPortal } from "react-dom";

// /** Affiche ses enfants dans la barre supérieure du back-office (ex. boutons Annuler / Enregistrer). */
// export default function TopbarActions({ children }) {
//   const [el, setEl] = useState(null);
//   useEffect(() => { setEl(document.getElementById("adm-topbar-slot")); }, []);
//   return el ? createPortal(children, el) : null;
// }


import { useState } from "react";
import { createPortal } from "react-dom";

/** Affiche ses enfants dans la barre supérieure du back-office (ex. boutons Annuler / Enregistrer). */
export default function TopbarActions({ children }) {
  // Initialisation paresseuse : React exécute cette fonction avant le 1er rendu
  const [el] = useState(() => document.getElementById("adm-topbar-slot"));

  return el ? createPortal(children, el) : null;
}