// src/pages/MesVentes.jsx — Commandes reçues par le vendeur (D-110).
// Données : GET /v1/commandes?role=vendeur. Le vendeur accepte ou refuse
// (motif obligatoire) sous 24 h, puis marque la commande expédiée.
// Le détail complet (adresse, historique) est sur /commandes/:id.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useActionCommande, useCommandes } from '../hooks/useCommandes';
import { useAnnonceDetail } from '../hooks/useAnnonceDetail';
import { Button, Icon, StatusBadge, useToast } from '../components/ui';
import { formatFcfa, numeroCommande, MODE_PAIEMENT_COD } from '../utils/checkout';
import { MODE_REMISE } from '../config/statuts';
import { apiMessage, fieldError } from '../utils/apiErrors';
import { fixImageUrl } from '../utils/image';
import { articleCommande } from '../utils/apercuCommande';

const ONGLETS = [
  { id: 'a_traiter', label: 'À traiter', statuts: ['attente_vendeur', 'acceptee'] },
  { id: 'en_cours', label: 'En cours', statuts: ['expediee', 'livree', 'echec_livraison', 'litige'] },
  { id: 'terminees', label: 'Terminées', statuts: ['terminee'] },
  { id: 'annulees', label: 'Annulées', statuts: ['annulee', 'remboursee'] },
];

export default function MesVentes() {
  const [onglet, setOnglet] = useState('a_traiter');
  const { data: ventes = [], isLoading, isError } = useCommandes({ role: 'vendeur' });

  const compte = useMemo(() => Object.fromEntries(ONGLETS.map((o) => [o.id, ventes.filter((c) => o.statuts.includes(c.statut)).length])), [ventes]);
  const liste = ventes.filter((c) => ONGLETS.find((o) => o.id === onglet).statuts.includes(c.statut));

  return (
    <div className="site-wrap page mes-commandes-page">
      <p className="t-petit mes-commandes__breadcrumb"><Link to="/profile">Mon compte</Link> &gt; <span>Mes ventes</span></p>
      <div className="mv-head">
        <h1 className="t-h1 mes-commandes__title">Mes ventes</h1>
        <Link to="/reversements" className="tn-btn-outline"><Icon name="account_balance_wallet" size={18} /> Mes reversements</Link>
      </div>

      <div className="mes-commandes__toolbar">
        <div className="mes-commandes__tabs" role="tablist" aria-label="Filtrer les ventes">
          {ONGLETS.map((o) => (
            <button key={o.id} type="button" role="tab" aria-selected={onglet === o.id} onClick={() => setOnglet(o.id)} className={`mes-commandes__tab ${onglet === o.id ? 'is-active' : ''}`}>
              <span>{o.label}</span><span className="mes-commandes__tab-count">{compte[o.id]}</span>
            </button>
          ))}
        </div>
      </div>

      {isLoading && <div className="panel mes-commandes__state"><p className="t-petit">Chargement de vos ventes…</p></div>}
      {isError && <div className="panel mes-commandes__state"><Icon name="error" size={32} /><p className="t-petit">Impossible de charger vos ventes.</p></div>}
      {!isLoading && !isError && (
        liste.length === 0 ? (
          <div className="panel mes-commandes__empty">
            <Icon name="storefront" size={40} />
            <p className="t-petit">{ventes.length ? 'Rien dans cet onglet.' : 'Aucune vente pour l’instant.'}</p>
            {!ventes.length && <Link to="/publier" className="ui-btn ui-btn--primary">Publier une annonce</Link>}
          </div>
        ) : (
          <ul className="mv-list">{liste.map((c) => <Vente key={c.id} commande={c} />)}</ul>
        )
      )}
    </div>
  );
}

/** Une vente : article, acheteur, montant net, actions selon le statut. */
function Vente({ commande: c }) {
  const toast = useToast();
  const { data: lue } = useAnnonceDetail(c.annonce_titre ? null : c.annonce_id);
  const article = articleCommande(c, lue);
  const action = useActionCommande(c.id);
  const [refus, setRefus] = useState(false);
  const [motif, setMotif] = useState('');
  const net = Number(c.montant_total) - Number(c.commission_alimma || 0);

  const lancer = (nom, params = {}) => action.mutate({ action: nom, ...params }, {
    onSuccess: () => { setRefus(false); toast.success({ accepter: 'Commande acceptée : l’acheteur est prévenu.', refuser: 'Commande refusée.', expedier: 'Commande marquée comme expédiée.' }[nom]); },
    onError: (e) => toast.error(fieldError(e, 'motif') || apiMessage(e, 'Action impossible.')),
  });

  return (
    <li className="panel mv-item">
      <img src={fixImageUrl(article.vignette) || 'https://placehold.co/72x72?text=A'} alt="" />
      <div className="mv-body">
        <p className="mv-top"><strong>{numeroCommande(c)}</strong> <StatusBadge type="commande" statut={c.statut} /></p>
        <p className="mv-titre">{article.titre}</p>
        <p className="t-petit muted">
          {MODE_REMISE[c.mode_remise]?.label} · {[c.quartier, c.ville].filter(Boolean).join(', ')} ·{' '}
          {c.mode_paiement === MODE_PAIEMENT_COD ? 'Espèces à la remise' : 'Payé, bloqué par ALIMMA'}
        </p>
      </div>
      <div className="mv-money">
        <strong>{formatFcfa(net)}</strong>
        <small>net vendeur · total {formatFcfa(c.montant_total)}</small>
      </div>
      <div className="mv-actions">
        {c.statut === 'attente_vendeur' && !refus && (
          <>
            <Button size="sm" loading={action.isPending} onClick={() => lancer('accepter')}>Accepter</Button>
            <Button size="sm" variant="secondary" onClick={() => setRefus(true)}>Refuser</Button>
          </>
        )}
        {c.statut === 'acceptee' && <Button size="sm" loading={action.isPending} onClick={() => lancer('expedier')}>Marquer expédiée</Button>}
        <Link to={`/commandes/${c.id}`} className="commande-row__detail-link">Détail</Link>
      </div>
      {refus && (
        <form className="cd-motif mv-refus" onSubmit={(e) => { e.preventDefault(); lancer('refuser', { motif }); }}>
          <label htmlFor={`refus-${c.id}`}>Motif du refus (visible par l’acheteur, qui est remboursé)</label>
          <textarea id={`refus-${c.id}`} rows={2} required minLength={5} value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : article plus disponible" />
          <div>
            <Button type="submit" size="sm" loading={action.isPending}>Confirmer le refus</Button>
            <Button type="button" size="sm" variant="tertiary" onClick={() => setRefus(false)}>Annuler</Button>
          </div>
        </form>
      )}
    </li>
  );
}
