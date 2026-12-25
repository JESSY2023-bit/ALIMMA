// src/pages/MesCommandes.jsx — Historique des achats (D-053) : onglets par état,
// recherche par numéro, accès au suivi. Données : GET /v1/commandes?role=acheteur.
//
// Titre, vignette et vendeur viennent de la commande (D1) ; voir articleCommande().
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCommandes } from '../hooks/useCommandes';
import { Icon, StatusBadge } from '../components/ui';
import { formatFcfa, numeroCommande, MODE_PAIEMENT_COD } from '../utils/checkout';
import { fixImageUrl } from '../utils/image';
import { articleCommande } from '../utils/commande';

// Regroupement des statuts de l'API en onglets lisibles.
const ONGLETS = [
  { id: 'toutes', label: 'Toutes', statuts: null },
  { id: 'en_cours', label: 'En cours', statuts: ['attente_paiement', 'attente_vendeur', 'acceptee', 'expediee', 'livree', 'echec_livraison'] },
  { id: 'terminees', label: 'Terminées', statuts: ['terminee'] },
  { id: 'annulees', label: 'Annulées', statuts: ['annulee', 'remboursee'] },
  { id: 'litiges', label: 'Litiges', statuts: ['litige'] },
];

const libellePaiement = (c) => {
  if (c.mode_paiement === MODE_PAIEMENT_COD) return c.statut === 'terminee' ? 'Espèces, réglé' : 'Espèces à la remise';
  return c.statut === 'attente_paiement' ? 'Mobile Money, en attente' : 'Mobile Money';
};

/** Cellule article : titre, vignette et vendeur fournis par la commande (D1). */
function Article({ commande }) {
  const { titre, vignette, vendeur_nom } = articleCommande(commande);
  return (
    <div className="commande-row__article">
      <img
        src={fixImageUrl(vignette) || 'https://placehold.co/64x52?text=ALIMMA'}
        alt=""
        className="commande-row__thumb"
        onError={(e) => { e.currentTarget.src = 'https://placehold.co/64x52?text=ALIMMA'; }}
      />
      <span className="commande-row__article-name">{titre}</span>
      <span className="t-legende commande-row__seller">{vendeur_nom}</span>
    </div>
  );
}

export default function MesCommandes() {
  const [onglet, setOnglet] = useState('toutes');
  const [recherche, setRecherche] = useState('');
  const { data: commandes = [], isLoading, isError } = useCommandes({ role: 'acheteur' });

  const compte = useMemo(() => Object.fromEntries(ONGLETS.map((o) => [
    o.id, o.statuts ? commandes.filter((c) => o.statuts.includes(c.statut)).length : commandes.length,
  ])), [commandes]);

  const filtrees = useMemo(() => {
    const { statuts } = ONGLETS.find((o) => o.id === onglet);
    const q = recherche.trim().toLowerCase();
    return commandes
      .filter((c) => !statuts || statuts.includes(c.statut))
      .filter((c) => !q || numeroCommande(c).toLowerCase().includes(q));
  }, [commandes, onglet, recherche]);

  if (isLoading) {
    return (
      <div className="site-wrap page mes-commandes-page">
        <div className="panel mes-commandes__state"><Icon name="progress_activity" size={28} /><p className="t-petit">Chargement de vos commandes…</p></div>
      </div>
    );
  }
  if (isError) {
    return (
      <div className="site-wrap page mes-commandes-page">
        <div className="panel mes-commandes__state"><Icon name="error" size={32} /><p className="t-petit">Impossible de charger vos commandes.</p></div>
      </div>
    );
  }

  return (
    <div className="site-wrap page mes-commandes-page">
      <p className="t-petit mes-commandes__breadcrumb"><Link to="/profile">Mon compte</Link> &gt; <span>Mes commandes</span></p>
      <h1 className="t-h1 mes-commandes__title">Mes commandes</h1>

      <div className="mes-commandes__toolbar">
        <div className="mes-commandes__tabs" role="tablist" aria-label="Filtrer les commandes">
          {ONGLETS.map((o) => (
            <button
              key={o.id} type="button" role="tab" aria-selected={onglet === o.id}
              onClick={() => setOnglet(o.id)}
              className={`mes-commandes__tab ${onglet === o.id ? 'is-active' : ''}`}
            >
              <span>{o.label}</span><span className="mes-commandes__tab-count">{compte[o.id]}</span>
            </button>
          ))}
        </div>
        <div className="mes-commandes__search">
          <Icon name="search" size={18} />
          <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="N° de commande (ALM-…)" aria-label="Rechercher par numéro de commande" />
        </div>
      </div>

      <div className="panel mes-commandes__board">
        <div className="mes-commandes__thead">
          <div>Commande</div><div>Article</div><div>Remise</div><div>Total</div><div>Paiement</div><div>Statut</div>
          <div className="mes-commandes__thead-actions">Actions</div>
        </div>

        {filtrees.length === 0 ? (
          <div className="mes-commandes__empty">
            <Icon name="receipt_long" size={40} />
            <p className="t-petit">{commandes.length ? 'Aucune commande dans cet onglet.' : 'Vous n’avez encore rien acheté.'}</p>
            {!commandes.length && <Link to="/" className="ui-btn ui-btn--primary">Découvrir les annonces</Link>}
          </div>
        ) : (
          <div className="mes-commandes__rows">
            {filtrees.map((c) => (
              <div key={c.id} className="commande-row">
                <div className="commande-row__code">
                  <p className="commande-row__num">{numeroCommande(c)}</p>
                  <p className="t-legende commande-row__date">{c.created_at ? new Date(c.created_at).toLocaleDateString('fr-FR') : '—'}</p>
                </div>
                <Article commande={c} />
                <div className="t-petit" data-label="Remise">{c.mode_remise === 'livraison_vendeur' ? 'Livraison' : 'Main propre'} · {c.quartier || c.ville}</div>
                <div className="commande-row__total" data-label="Total">{formatFcfa(c.montant_total)}</div>
                <div className="t-petit commande-row__payment" data-label="Paiement">{libellePaiement(c)}</div>
                <div className="commande-row__status" data-label="Statut"><StatusBadge type="commande" statut={c.statut} /></div>
                <div className="commande-row__actions">
                  {c.statut === 'attente_paiement' && (
                    <Link to={`/commandes/${c.id}/paiement`} className="commande-row__pill-btn commande-row__pill-btn--rate">
                      <Icon name="smartphone" size={14} /><span>Payer</span>
                    </Link>
                  )}
                  {c.statut === 'livree' && (
                    <Link to={`/commandes/${c.id}`} className="commande-row__pill-btn commande-row__pill-btn--rate">
                      <Icon name="task_alt" size={14} /><span>Confirmer</span>
                    </Link>
                  )}
                  {/* Commande terminée pas encore notée (avis_laisse, D-070). */}
                  {c.statut === 'terminee' && c.avis_laisse === false && (
                    <Link to={`/commandes/${c.id}#noter`} className="commande-row__pill-btn commande-row__pill-btn--rate">
                      <Icon name="star" size={14} /><span>Noter</span>
                    </Link>
                  )}
                  <Link to={`/commandes/${c.id}`} className="commande-row__detail-link">Suivre</Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
