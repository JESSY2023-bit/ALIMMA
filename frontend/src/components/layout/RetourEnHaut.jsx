// Remonte en haut de la page à chaque changement d'écran : sans cela, React
// Router garde la position de défilement de la page précédente (on arrivait
// par exemple sur le dossier d'un litige directement au pied de page).
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export default function RetourEnHaut() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}
