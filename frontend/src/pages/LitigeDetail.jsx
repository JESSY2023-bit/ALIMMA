// src/pages/LitigeDetail.jsx — Dossier d'un litige, vu par l'acheteur ou le vendeur.
// Route : /litiges/:id. Le vendeur répond une seule fois, sous 48 h
// (POST /v1/litiges/{id}/reponse) ; la décision du modérateur s'affiche ensuite.
// Les pièces indiquent le rôle de l'auteur, jamais son identité.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLitige, useRepondreLitige } from '../hooks/useLitiges';
import { useCommande } from '../hooks/useCommandes';
import { useAuthContext } from '../hooks/useAuthContext';
import { Button, Icon, Spinner, StatusBadge, useToast } from '../components/ui';
import { MOTIF_LITIGE } from '../config/statuts';
import { formatFcfa, numeroCommande, numeroLitige } from '../utils/checkout';
import { apiMessage } from '../utils/apiErrors';
import { fixImageUrl } from '../utils/image';

const date = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : '');

export default function LitigeDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { user } = useAuthContext();
  const { data: l, isLoading, isError } = useLitige(id);
  const { data: c } = useCommande(l?.commande_id);
  const repondre = useRepondreLitige();
  const [texte, setTexte] = useState('');

  if (isLoading) return <div className="site-wrap page cd-state"><Spinner /> Chargement du litige…</div>;
  if (isError || !l) {
    return (
      <div className="site-wrap page cd-state">
        <Icon name="search_off" size={44} /><p>Litige introuvable.</p>
        <Link to="/mes-commandes" className="tn-btn-outline">Mes commandes</Link>
      </div>
    );
  }

  const estVendeur = c && user && Number(c.vendeur_id) === Number(user.id);
  const peutRepondre = estVendeur && l.statut === 'ouvert' && !l.reponse_vendeur;
  const resolu = l.statut?.startsWith('resolu');
  const pieces = Array.isArray(l.pieces) ? l.pieces : [];

  const envoyer = (e) => {
    e.preventDefault();
    repondre.mutate({ id: l.id, texte: texte.trim() }, {
      onSuccess: () => { setTexte(''); toast.success('Réponse envoyée au modérateur.'); },
      onError: (err) => toast.error(apiMessage(err, 'Réponse impossible.')),
    });
  };

  return (
    <div className="site-wrap page lt">
      <Link to={`/commandes/${l.commande_id}`} className="tn-back">
        <Icon name="arrow_back" size={18} /> Commande {c ? numeroCommande(c) : `n° ${l.commande_id}`}
      </Link>
      <header className="cd-head">
        <div>
          <h1>Litige {numeroLitige(l)}</h1>
          <p>Ouvert le {date(l.created_at)} · {MOTIF_LITIGE[l.motif]?.label ?? l.motif}</p>
        </div>
        <StatusBadge type="litige" statut={l.statut} />
      </header>

      <div className="cd-layout">
        <div className="cd-col">
          <section className="tn-card" aria-label="Signalement de l’acheteur">
            <h2 className="tn-card__title">Signalement de l’acheteur</h2>
            <p className="lt-texte">{l.description}</p>
          </section>

          <section className="tn-card" aria-label="Réponse du vendeur">
            <h2 className="tn-card__title">Réponse du vendeur</h2>
            {l.reponse_vendeur ? (
              <>
                <p className="lt-texte">{l.reponse_vendeur}</p>
                <small className="muted">Le {date(l.reponse_at)}</small>
              </>
            ) : peutRepondre ? (
              <form className="cd-motif" onSubmit={envoyer}>
                <label htmlFor="lt-rep">Votre version (une seule réponse, avant le {date(l.date_limite_reponse)})</label>
                <textarea id="lt-rep" rows={4} required minLength={10} value={texte} onChange={(e) => setTexte(e.target.value)} />
                <div><Button type="submit" loading={repondre.isPending}>Envoyer ma réponse</Button></div>
              </form>
            ) : (
              <p className="muted">En attente, jusqu’au {date(l.date_limite_reponse)}. Sans réponse, le modérateur tranche sur les éléments disponibles.</p>
            )}
          </section>

          {pieces.length > 0 && (
            <section className="tn-card" aria-label="Pièces jointes">
              <h2 className="tn-card__title">Photos</h2>
              <div className="lt-photos">
                {pieces.map((p) => (
                  <figure key={p.url}>
                    <a href={fixImageUrl(p.url)} target="_blank" rel="noreferrer"><img src={fixImageUrl(p.url)} alt={`Photo de l’${p.auteur}`} /></a>
                    <figcaption>{p.auteur === 'vendeur' ? 'Vendeur' : 'Acheteur'}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="cd-col">
          <section className="tn-card" aria-label="Décision">
            <h2 className="tn-card__title">Décision ALIMMA</h2>
            {resolu ? (
              <>
                <StatusBadge type="litige" statut={l.statut} />
                {l.montant_rembourse != null && <p className="cd-meta"><Icon name="undo" size={18} /> Remboursé : {formatFcfa(l.montant_rembourse)}</p>}
                {l.decision_motif && <p className="lt-texte">{l.decision_motif}</p>}
                <small className="muted">Le {date(l.resolu_at)}</small>
              </>
            ) : (
              <p className="muted">Un modérateur examine le dossier. L’argent reste bloqué jusqu’à la décision.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
