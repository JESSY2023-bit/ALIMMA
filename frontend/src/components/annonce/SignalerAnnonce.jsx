// « Signaler cette annonce » (B5) : POST /v1/signalements {type: "annonce", cible_id, motif, description?}.
// Le signalement part dans la file des modérateurs (/admin/signalements).
// Caché au vendeur de l'annonce ; un visiteur passe par la connexion.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Icon, Notice, Textarea, useToast } from '../ui';
import { useAuthContext } from '../../hooks/useAuthContext';
import { useSignaler } from '../../hooks/useSocial';
import { apiCode, apiMessage } from '../../utils/apiErrors';

// Motifs proposés (le backend accepte un texte libre de 3 à 150 caractères).
const MOTIFS = [
  'Arnaque ou fraude',
  'Annonce trompeuse',
  'Article interdit',
  'Contenu choquant ou inapproprié',
  'Doublon ou spam',
];

export default function SignalerAnnonce({ annonce }) {
  const { user, isAuthenticated } = useAuthContext();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const signaler = useSignaler();
  const [ouvert, setOuvert] = useState(false);
  const [motif, setMotif] = useState('');
  const [description, setDescription] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoye, setEnvoye] = useState(false);

  if (!annonce || (user && user.id === annonce.vendeur_id)) return null;

  const ouvrir = () => {
    if (!isAuthenticated) { navigate('/login', { state: { from: location } }); return; }
    setOuvert(true);
  };

  const envoyer = (e) => {
    e.preventDefault();
    if (!motif) { setErreur('Choisissez un motif.'); return; }
    setErreur('');
    signaler.mutate(
      { type: 'annonce', cible_id: annonce.id, motif, description: description.trim() || undefined },
      {
        onSuccess: () => { setEnvoye(true); toast.success('Merci, votre signalement a été transmis à la modération.'); },
        onError: (err) => {
          if (apiCode(err) === 'REPORT_EXISTS') { setEnvoye(true); return; }
          setErreur(apiMessage(err, 'Signalement non envoyé. Réessayez.'));
        },
      },
    );
  };

  if (envoye) {
    return (
      <Notice variant="info" icon="flag" title="Annonce signalée">
        La modération examine votre signalement. Vous n’avez rien d’autre à faire.
      </Notice>
    );
  }

  if (!ouvert) {
    return (
      <button type="button" className="ui-link signaler__lien" onClick={ouvrir}>
        <Icon name="flag" size={16} /> Signaler cette annonce
      </button>
    );
  }

  return (
    <form className="panel signaler" onSubmit={envoyer} noValidate>
      <fieldset className="signaler__motifs">
        <legend className="t-h4">Pourquoi signalez-vous cette annonce ?</legend>
        {MOTIFS.map((m) => (
          <label key={m} className="signaler__motif">
            <input type="radio" name="motif-signalement" value={m} checked={motif === m} onChange={() => setMotif(m)} /> {m}
          </label>
        ))}
      </fieldset>
      <Textarea
        label="Précisions" optional rows={3} maxLength={2000}
        value={description} onChange={(e) => setDescription(e.target.value)}
        placeholder="Ex. : le vendeur demande un paiement hors ALIMMA."
      />
      {erreur && <p className="signaler__erreur" role="alert">{erreur}</p>}
      <div className="signaler__actions">
        <Button type="button" variant="tertiary" onClick={() => setOuvert(false)}>Annuler</Button>
        <Button type="submit" loading={signaler.isPending} loadingLabel="Envoi…">Envoyer le signalement</Button>
      </div>
    </form>
  );
}
