// src/pages/CommandeDetail.jsx — Confirmation et suivi d'une commande (D-052 · D-053).
// ?confirmation=1 affiche le bandeau « Commande confirmée » juste après le tunnel.
// La même page sert à l'acheteur et au vendeur : les actions proposées dépendent
// du rôle de l'utilisateur dans la commande et de la machine à états du backend.
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useActionCommande, useCommande } from '../hooks/useCommandes';
import { useLaisserAvis } from '../hooks/useSocial';
import { useAuthContext } from '../hooks/useAuthContext';
import { Button, Icon, Spinner, StatusBadge, useToast } from '../components/ui';
import { formatFcfa, numeroCommande, MODE_PAIEMENT_COD } from '../utils/checkout';
import { statutCommande, MODE_REMISE } from '../config/statuts';
import { apiCode, apiMessage, fieldError } from '../utils/apiErrors';
import { fixImageUrl } from '../utils/image';
import { articleCommande } from '../utils/commande';

// Frise de suivi : position atteinte selon le statut renvoyé par l'API.
const ETAPES = [
  { key: 'passee', label: 'Commande passée', icon: 'receipt_long' },
  { key: 'acceptee', label: 'Acceptée par le vendeur', icon: 'thumb_up' },
  { key: 'expediee', label: 'En route / rendez-vous fixé', icon: 'local_shipping' },
  { key: 'livree', label: 'Remise effectuée', icon: 'inventory_2' },
  { key: 'terminee', label: 'Terminée', icon: 'task_alt' },
];
const RANG = {
  attente_paiement: 0, attente_vendeur: 0, acceptee: 1, expediee: 2, echec_livraison: 2,
  livree: 3, litige: 3, terminee: 4, remboursee: 4,
};
// Statuts qui sortent de la frise normale : on affiche un encadré à la place.
const FINS = new Set(['annulee', 'remboursee']);
const PAIEMENT = { cod: 'Espèces à la remise', mobile_money: 'Mobile Money (argent bloqué jusqu’à la remise)' };

export default function CommandeDetail() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const toast = useToast();
  const { user } = useAuthContext();
  const [refusOuvert, setRefusOuvert] = useState(false);
  const [motif, setMotif] = useState('');
  const [code, setCode] = useState('');

  // Suivi quasi temps réel : on relit la commande toutes les 30 s.
  const { data: c, isLoading, isError } = useCommande(id, { refetchInterval: 30_000 });
  const article = articleCommande(c);
  const action = useActionCommande(id);

  if (isLoading) return <div className="site-wrap page cd-state"><Spinner /> Chargement de la commande…</div>;
  if (isError || !c) {
    return (
      <div className="site-wrap page cd-state">
        <Icon name="search_off" size={44} /><p>Commande introuvable.</p>
        <Link to="/mes-commandes" className="tn-btn-outline">Retour à mes commandes</Link>
      </div>
    );
  }

  const estVendeur = user?.id != null && Number(user.id) === Number(c.vendeur_id);
  const rang = RANG[c.statut] ?? 0;
  const estCod = c.mode_paiement === MODE_PAIEMENT_COD;

  // Actions autorisées par la machine à états (etats.py du backend).
  const peutAnnuler = !estVendeur && ['attente_vendeur', 'acceptee'].includes(c.statut);
  const peutConfirmer = !estVendeur && c.statut === 'livree';
  const actionsVendeur = estVendeur ? ({ attente_vendeur: ['accepter', 'refuser'], acceptee: ['expedier'] }[c.statut] ?? []) : [];
  const historique = Array.isArray(c.historique) ? c.historique : [];

  const lancer = (nom, params = {}) =>
    action.mutate({ action: nom, ...params }, {
      onSuccess: () => { setRefusOuvert(false); setMotif(''); toast.success('Commande mise à jour.'); },
      onError: (e) => toast.error(fieldError(e, 'motif') || fieldError(e, 'code_remise') || apiMessage(e, 'Action impossible pour le moment.')),
    });

  return (
    <div className="site-wrap page cd">
      <Link to={estVendeur ? '/mes-ventes' : '/mes-commandes'} className="tn-back">
        <Icon name="arrow_back" size={18} /> {estVendeur ? 'Mes ventes' : 'Mes commandes'}
      </Link>

      {sp.get('confirmation') && (
        <div className="cd-success" role="status">
          <span className="cd-success__icon"><Icon name="check" size={28} /></span>
          <div>
            <h2>Commande confirmée</h2>
            <p>
              Le vendeur a été prévenu et a 24 h pour accepter.
              {estCod ? <> Préparez <strong>{formatFcfa(c.montant_total)}</strong> en espèces pour la remise.</> : ' Votre argent reste bloqué jusqu’à la remise.'}
            </p>
          </div>
        </div>
      )}

      {c.statut === 'attente_paiement' && !estVendeur && (
        <div className="tn-note tn-note--info" role="status">
          <Icon name="smartphone" size={20} />
          <span>Paiement en attente. <Link to={`/commandes/${c.id}/paiement`}>Suivre ou relancer le paiement</Link></span>
        </div>
      )}

      <header className="cd-head">
        <div>
          <h1>Commande {numeroCommande(c)}</h1>
          <p>Passée le {new Date(c.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <StatusBadge type="commande" statut={c.statut} />
      </header>

      <div className="cd-layout">
        <div className="cd-col">
          <section className="tn-card" aria-label="Article">
            <div className="tn-sum__item">
              <img src={fixImageUrl(article.vignette) || 'https://placehold.co/80x80?text=A'} alt="" />
              <div>
                <strong><Link to={`/annonces/${c.annonce_id}`}>{article.titre}</Link></strong>
                <small>{estVendeur ? 'Vous êtes le vendeur' : `Vendu par ${article.vendeur_nom || 'un vendeur ALIMMA'}`}</small>
              </div>
            </div>
          </section>

          <section className="tn-card" aria-label="Suivi de la commande">
            <h2 className="tn-card__title">Suivi</h2>
            {FINS.has(c.statut) ? (
              <p className="tn-note tn-note--info"><Icon name="info" size={20} /> <span>{statutCommande(c.statut).label}. {c.message || ''}</span></p>
            ) : (
              <ol className="cd-track">
                {ETAPES.map((s, i) => {
                  const etat = i < rang ? 'done' : i === rang ? 'current' : 'todo';
                  return (
                    <li key={s.key} data-state={etat}>
                      <span className="cd-track__dot"><Icon name={etat === 'done' ? 'check' : s.icon} size={18} /></span>
                      <div><strong>{s.label}</strong></div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {historique.length > 0 && (
            <section className="tn-card" aria-label="Historique">
              <h2 className="tn-card__title">Historique</h2>
              <ul className="cd-history">
                {historique.map((h) => (
                  <li key={h.id ?? h.created_at}>
                    <strong>{statutCommande(h.nouveau_statut).label}</strong>
                    <small>
                      {h.created_at ? new Date(h.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : ''}
                      {h.motif ? ` · ${h.motif}` : ''}
                    </small>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="cd-col">
          <section className="tn-card" aria-label="Récapitulatif">
            <h2 className="tn-card__title">Récapitulatif</h2>
            <dl className="tn-totals">
              <div><dt>Article</dt><dd>{formatFcfa(c.montant_produit)}</dd></div>
              {Number(c.montant_reduction) > 0 && <div><dt>Réduction{c.code_promo ? ` (${c.code_promo})` : ''}</dt><dd className="tn-ok">−{formatFcfa(c.montant_reduction)}</dd></div>}
              <div><dt>{MODE_REMISE[c.mode_remise]?.label ?? 'Remise'}</dt><dd>{formatFcfa(c.frais_livraison)}</dd></div>
              <div className="tn-totals__total"><dt>Total</dt><dd>{formatFcfa(c.montant_total)}</dd></div>
            </dl>
            <p className="cd-meta"><Icon name="payments" size={18} /> {PAIEMENT[c.mode_paiement] || c.mode_paiement}</p>
            <p className="cd-meta"><Icon name="location_on" size={18} /> {[c.repere, c.quartier, c.ville].filter(Boolean).join(', ')}</p>
            <p className="cd-meta"><Icon name="call" size={18} /> {c.telephone_contact}</p>
            {c.message && <p className="cd-meta"><Icon name="info" size={18} /> {c.message}</p>}

            <div className="cd-actions">
              {peutConfirmer && (
                <Button variant="purchase" size="lg" fullWidth loading={action.isPending} onClick={() => lancer('confirmer-reception')}>
                  Tout est conforme : confirmer la réception
                </Button>
              )}
              {actionsVendeur.map((a) => (
                <Button
                  key={a} size="lg" fullWidth variant={a === 'refuser' ? 'secondary' : 'primary'} loading={action.isPending}
                  onClick={() => (a === 'refuser' ? setRefusOuvert(true) : lancer(a))}
                >
                  {{ accepter: 'Accepter la commande', refuser: 'Refuser', expedier: 'Marquer comme expédiée' }[a]}
                </Button>
              ))}
              {peutAnnuler && (
                <Button variant="secondary" size="lg" fullWidth loading={action.isPending} onClick={() => lancer('annuler')}>
                  Annuler la commande
                </Button>
              )}
            </div>

            {/* Code de remise (D-121) : l'acheteur le donne au vendeur au moment de la remise. */}
            {!estVendeur && c.code_remise && (
              <div className="cr-code" aria-label="Code de remise">
                <small>Code de remise à donner au vendeur, une fois l’article vérifié</small>
                <strong>{c.code_remise}</strong>
              </div>
            )}
            {estVendeur && ['acceptee', 'expediee'].includes(c.statut) && (
              <form className="cd-motif" onSubmit={(e) => { e.preventDefault(); lancer('remettre', { code_remise: code }); }}>
                <label htmlFor="cd-code">Code de remise donné par l’acheteur</label>
                <input id="cd-code" className="cr-input" inputMode="numeric" autoComplete="one-time-code" maxLength={4} pattern="[0-9]{4}" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="0000" />
                <div><Button type="submit" loading={action.isPending}>Valider la remise</Button></div>
              </form>
            )}

            {refusOuvert && (
              <form className="cd-motif" onSubmit={(e) => { e.preventDefault(); lancer('refuser', { motif }); }}>
                <label htmlFor="cd-motif">Motif du refus (visible par l’acheteur)</label>
                <textarea id="cd-motif" required minLength={5} rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : article plus disponible" />
                <div>
                  <Button type="submit" loading={action.isPending}>Confirmer le refus</Button>
                  <Button type="button" variant="tertiary" onClick={() => setRefusOuvert(false)}>Retour</Button>
                </div>
              </form>
            )}
          </section>

          {!estVendeur && c.statut === 'livree' && (
            <Link to={`/commandes/${c.id}/litige`} className="tn-btn-outline lt-signaler">
              <Icon name="report" size={18} /> Signaler un problème
            </Link>
          )}
          {/* Formulaire seulement si l'acheteur n'a pas encore noté (avis_laisse, D-070). */}
          {!estVendeur && c.statut === 'terminee' && !c.avis_laisse && <AvisVendeur commandeId={c.id} vendeurId={c.vendeur_id} vendeurNom={article.vendeur_nom} />}
          {!estVendeur && c.statut === 'terminee' && c.avis_laisse && (
            <p className="tn-note tn-note--info">
              <Icon name="star" filled size={20} />
              <span>Vous avez noté ce vendeur. <Link to={`/vendeurs/${c.vendeur_id}`}>Voir son profil et les avis</Link></span>
            </p>
          )}

          <div className="tn-note tn-note--trust">
            <Icon name="verified_user" filled size={22} />
            <div><strong>Vérifiez avant de confirmer</strong><p>Examinez l’article à la remise. En cas de souci, ne confirmez pas et ouvrez un litige sous 72 h.</p></div>
          </div>
        </aside>
      </div>
    </div>
  );
}

// Mot affiché sous les étoiles (maquette D-070).
const MOTS_NOTE = ['', 'Très décevant', 'Décevant', 'Correct', 'Bien', 'Excellent'];
const MAX_COMMENTAIRE = 500;

/**
 * Avis sur le vendeur (D-070) : une note de 1 à 5 et un commentaire facultatif,
 * une seule fois, sur une commande terminée pas encore notée (`avis_laisse` faux).
 * Le 409 REVIEW_EXISTS (avis posté entre-temps, ex. sur un autre appareil) est traité
 * comme un succès. Arrivée par « Noter » (#noter) : le formulaire défile à l'écran.
 */
function AvisVendeur({ commandeId, vendeurId, vendeurNom }) {
  const laisser = useLaisserAvis();
  const [note, setNote] = useState(0);
  const [commentaire, setCommentaire] = useState('');
  const [fait, setFait] = useState(false);
  const [erreur, setErreur] = useState('');
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#noter') document.getElementById('noter')?.scrollIntoView({ block: 'center' });
  }, [hash]);

  if (fait) {
    return (
      <p className="tn-note tn-note--info">
        <Icon name="check_circle" size={20} />
        <span>Merci, votre avis aide la communauté. {vendeurId && <Link to={`/vendeurs/${vendeurId}`}>Voir le profil du vendeur</Link>}</span>
      </p>
    );
  }

  const envoyer = (e) => {
    e.preventDefault();
    if (!note) { setErreur('Choisissez une note de 1 à 5.'); return; }
    laisser.mutate({ commande_id: commandeId, note, commentaire: commentaire.trim() }, {
      onSuccess: () => setFait(true),
      onError: (err) => (apiCode(err) === 'REVIEW_EXISTS' ? setFait(true) : setErreur(apiMessage(err, 'Avis impossible.'))),
    });
  };

  return (
    <form className="tn-card av-form" id="noter" onSubmit={envoyer}>
      <h2 className="tn-card__title">Notez votre achat{vendeurNom ? ` auprès ${/^[aeiouyhàâéèêîïôû]/i.test(vendeurNom) ? 'd’' : 'de '}${vendeurNom}` : ''}</h2>
      <div className="av-stars" role="radiogroup" aria-label="Note sur 5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={note === n} aria-label={`${n} sur 5`} onClick={() => setNote(n)}>
            <Icon name="star" filled={n <= note} size={28} />
          </button>
        ))}
      </div>
      <p className="av-mot" aria-live="polite">{MOTS_NOTE[note]}</p>
      <label htmlFor="av-commentaire" className="av-label">Commentaire <small>(facultatif)</small></label>
      <textarea id="av-commentaire" rows={3} maxLength={MAX_COMMENTAIRE} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Ex. : livré en 2 jours, conforme à l’annonce." aria-describedby="av-compteur" />
      <small id="av-compteur" className="av-compteur">{commentaire.length} / {MAX_COMMENTAIRE}</small>
      {erreur && <p className="tn-alert" role="alert">{erreur}</p>}
      <Button type="submit" loading={laisser.isPending}>Publier mon avis</Button>
    </form>
  );
}
