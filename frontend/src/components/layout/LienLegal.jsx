// Lien vers un texte légal (D-100). Si l'admin a renseigné son adresse dans les paramètres
// (cgu_url, mentions_legales_url de GET /parametres/publics), on l'ouvre ; sinon on garde
// notre page /legal/… (projet de texte).
import { Link } from 'react-router-dom';
import { useParametresPublics } from '../../hooks/useParametres';

const CLES_URL = { cgu: 'cgu_url', 'mentions-legales': 'mentions_legales_url' };

export default function LienLegal({ page, nouvelOnglet = false, children, ...rest }) {
  const { data: params } = useParametresPublics();
  const externe = CLES_URL[page] ? params?.[CLES_URL[page]] : null;
  if (externe) return <a href={externe} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
  return <Link to={`/legal/${page}`} {...(nouvelOnglet ? { target: '_blank' } : {})} {...rest}>{children}</Link>;
}
