// src/pages/OuvrirLitige.jsx — « Signaler un problème » sur une commande remise (D-119).
// Route : /commandes/:id/litige. Possible sous 72 h après la remise (statut « livree »).
// Envoi : POST /v1/commandes/{id}/litige en multipart (motif, description, photos ≤ 5).
// Le vendeur a ensuite 48 h pour répondre ; un modérateur tranche.
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useCommande } from '../hooks/useCommandes';
import { useOuvrirLitige } from '../hooks/useLitiges';
import { Button, Icon, Spinner } from '../components/ui';
import { MOTIF_LITIGE } from '../config/statuts';
import { numeroCommande } from '../utils/checkout';
import { apiMessage, fieldError } from '../utils/apiErrors';

const MAX_PHOTOS = 5;
const MIN_DESCRIPTION = 10;
const MAX_DESCRIPTION = 2000;

export default function OuvrirLitige() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: c, isLoading } = useCommande(id);
  const ouvrir = useOuvrirLitige();
  const [motif, setMotif] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState([]);
  const [erreur, setErreur] = useState('');

  if (isLoading) return <div className="site-wrap page cd-state"><Spinner /> Chargement…</div>;
  if (!c) return <Navigate to="/mes-commandes" replace />;

  const ajouterPhotos = (e) => {
    const choisies = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    setPhotos((p) => [...p, ...choisies].slice(0, MAX_PHOTOS));
    e.target.value = '';
  };

  const envoyer = (e) => {
    e.preventDefault();
    if (!motif) { setErreur('Choisissez le motif du problème.'); return; }
    if (description.trim().length < MIN_DESCRIPTION) { setErreur(`Décrivez le problème en ${MIN_DESCRIPTION} caractères au moins.`); return; }
    setErreur('');
    ouvrir.mutate({ commandeId: c.id, motif, description: description.trim(), photos }, {
      onSuccess: (litige) => navigate(`/litiges/${litige.id}`, { replace: true }),
      onError: (err) => setErreur(fieldError(err, 'description') || fieldError(err, 'photos') || apiMessage(err, 'Le litige n’a pas pu être ouvert.')),
    });
  };

  return (
    <div className="site-wrap page lt">
      <Link to={`/commandes/${c.id}`} className="tn-back"><Icon name="arrow_back" size={18} /> Commande {numeroCommande(c)}</Link>
      <h1 className="t-h1">Signaler un problème</h1>
      <p className="t-petit muted">Votre argent reste bloqué pendant l’examen. Le vendeur a 48 h pour répondre, puis un modérateur ALIMMA tranche.</p>

      {c.statut !== 'livree' && (
        <div className="tn-alert" role="alert"><Icon name="info" size={20} /><span>Un litige s’ouvre seulement après la remise, dans les 72 h. Statut actuel : non éligible.</span></div>
      )}

      <form className="tn-card lt-form" onSubmit={envoyer} noValidate>
        <fieldset className="lt-motifs">
          <legend className="tn-card__title">Quel est le problème ?</legend>
          {Object.entries(MOTIF_LITIGE).map(([cle, m]) => (
            <label key={cle} className={`tn-method${motif === cle ? ' is-selected' : ''}`}>
              <input type="radio" name="motif" value={cle} checked={motif === cle} onChange={() => setMotif(cle)} className="sr-only" />
              <Icon name={m.icon} />
              <strong>{m.label}</strong>
              <small>{m.hint}</small>
            </label>
          ))}
        </fieldset>

        <label className="lt-label" htmlFor="lt-desc">Décrivez la situation</label>
        <textarea
          id="lt-desc" rows={5} maxLength={MAX_DESCRIPTION} value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ex. : l’écran présente une rayure qui n’apparaît pas sur les photos de l’annonce."
        />
        <small className="lt-count">{description.length} / {MAX_DESCRIPTION}</small>

        <div>
          <span className="lt-label">Photos ({photos.length}/{MAX_PHOTOS}, facultatif)</span>
          <div className="lt-photos">
            {photos.map((f, i) => (
              <figure key={`${f.name}-${i}`}>
                <img src={URL.createObjectURL(f)} alt={`Photo ${i + 1}`} />
                <button type="button" aria-label={`Retirer la photo ${i + 1}`} onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}><Icon name="close" size={16} /></button>
              </figure>
            ))}
            {photos.length < MAX_PHOTOS && (
              <label className="lt-add">
                <Icon name="add_a_photo" />
                <span>Ajouter</span>
                <input type="file" accept="image/*" multiple onChange={ajouterPhotos} className="sr-only" />
              </label>
            )}
          </div>
        </div>

        {erreur && <div className="tn-alert" role="alert"><Icon name="error" size={20} /><span>{erreur}</span></div>}

        <div className="tn-actions">
          <Button type="submit" size="lg" loading={ouvrir.isPending} disabled={c.statut !== 'livree'}>Ouvrir le litige</Button>
        </div>
      </form>
    </div>
  );
}
