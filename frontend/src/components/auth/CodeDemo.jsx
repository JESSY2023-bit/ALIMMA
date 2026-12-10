// Rappel du code SMS fixe quand le backend tourne avec des SMS simulés
// (GET /parametres/publics → otp_code_demo). Hors démo, le champ vaut null :
// rien ne s'affiche et le vrai code arrive par SMS.
import { Notice } from '../ui';
import { useParametresPublics } from '../../hooks/useParametres';

export default function CodeDemo({ className }) {
  const { data } = useParametresPublics();
  if (!data?.otp_code_demo) return null;
  return (
    <Notice variant="info" icon="science" className={className} title="Mode démo">
      Les SMS sont simulés : utilisez le code <strong>{data.otp_code_demo}</strong>.
    </Notice>
  );
}
