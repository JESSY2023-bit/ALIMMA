// // src/pages/CommandeDetail.jsx — Confirmation & suivi d'une commande (D-052 · D-053).
// // ?confirmation=1 affiche le bandeau « Commande confirmée » juste après le tunnel.
// import { useState } from 'react';
// import { Link, useParams, useSearchParams } from 'react-router-dom';
// import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
// import {
//   accepterCommande, annulerCommande, confirmerReception, expedierCommande, fetchCommandeById, refuserCommande,
// } from '../services/commandeService';
// import { useAuthContext } from '../hooks/useAuthContext';
// import { Button, Icon, Spinner, useToast } from '../components/ui';
// import { estimationLivraison, formatFcfa, numeroCommande } from '../utils/checkout';

// const STEPS = [
//   { key: 'passee', label: 'Commande passée', icon: 'receipt_long' },
//   { key: 'acceptee', label: 'Acceptée par le vendeur', icon: 'thumb_up' },
//   { key: 'expediee', label: 'En cours de livraison', icon: 'local_shipping' },
//   { key: 'livree', label: 'Livrée', icon: 'inventory_2' },
// ];
// // Position atteinte dans la frise selon le statut renvoyé par l'API.
// const RANK = { attente_paiement: 0, attente_vendeur: 0, acceptee: 1, expediee: 2, echec_livraison: 2, livree: 3, terminee: 3, litige: 3, remboursee: 3 };
// const END_STATES = {
//   annulee: { label: 'Commande annulée', tone: 'neutral', icon: 'cancel' },
//   refusee: { label: 'Commande refusée par le vendeur', tone: 'error', icon: 'block' },
//   litige: { label: 'Litige en cours', tone: 'error', icon: 'report' },
//   remboursee: { label: 'Commande remboursée', tone: 'neutral', icon: 'undo' },
//   echec_livraison: { label: 'Échec de livraison', tone: 'warn', icon: 'error' },
// };
// const PAIEMENT = { cash: 'Espèces à la livraison', especes: 'Espèces à la livraison', mobile_money: 'Mobile Money' };

// export default function CommandeDetail() {
//   const { id } = useParams();
//   const [sp] = useSearchParams();
//   const qc = useQueryClient();
//   const toast = useToast();
//   const { user } = useAuthContext();
//   const [motif, setMotif] = useState('');
//   const [askMotif, setAskMotif] = useState(null); // 'annuler' | 'refuser'

//   const { data: c, isLoading, isError } = useQuery({
//     queryKey: ['commande', id],
//     queryFn: () => fetchCommandeById(id),
//     enabled: !!id,
//     refetchInterval: 30_000, // suivi quasi temps réel
//   });

//   const act = useMutation({
//     mutationFn: ({ type, motif: m }) => ({ accepter: accepterCommande, annuler: annulerCommande, refuser: refuserCommande, expedier: expedierCommande, recevoir: confirmerReception }[type]({ id, motif: m })),
//     onSuccess: () => {
//       qc.invalidateQueries({ queryKey: ['commande', id] });
//       qc.invalidateQueries({ queryKey: ['commandes'] });
//       setAskMotif(null); setMotif('');
//       toast.success('Commande mise à jour.');
//     },
//     onError: (e) => toast.error(e.response?.data?.details?.motif?.[0] || e.response?.data?.message || 'Action impossible pour le moment.'),
//   });

//   if (isLoading) return <div className="site-wrap page cd-state"><Spinner /> Chargement de la commande…</div>;
//   if (isError || !c) {
//     return (
//       <div className="site-wrap page cd-state">
//         <Icon name="search_off" size={44} /><p>Commande introuvable.</p>
//         <Link to="/mes-commandes" className="tn-btn-outline">Retour à mes commandes</Link>
//       </div>
//     );
//   }

//   const isSeller = user?.id != null && Number(user.id) === Number(c.vendeur_id);
//   const end = END_STATES[c.statut];
//   const rank = RANK[c.statut] ?? 0;
//   const canCancel = !isSeller && ['attente_paiement', 'attente_vendeur', 'acceptee'].includes(c.statut);
//   const canReceive = !isSeller && c.statut === 'expediee';
//   const sellerActions = isSeller && { attente_vendeur: ['accepter', 'refuser'], acceptee: ['expedier'] }[c.statut];
//   const history = Array.isArray(c.historique) ? c.historique : [];

//   const run = (type) => (type === 'annuler' || type === 'refuser') ? setAskMotif(type) : act.mutate({ type });

//   return (
//     <div className="site-wrap page cd">
//       <Link to="/mes-commandes" className="tn-back"><Icon name="arrow_back" size={18} /> Mes commandes</Link>

//       {sp.get('confirmation') && (
//         <div className="cd-success" role="status">
//           <span className="cd-success__icon"><Icon name="check" size={28} /></span>
//           <div>
//             <h2>Commande confirmée</h2>
//             <p>Le vendeur a été prévenu. Préparez <strong>{formatFcfa(c.montant_total)}</strong> en espèces pour la livraison.</p>
//           </div>
//         </div>
//       )}

//       <header className="cd-head">
//         <div>
//           <h1>Commande {numeroCommande(c)}</h1>
//           <p>Passée le {new Date(c.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
//         </div>
//         {end && <span className={`cd-badge cd-badge--${end.tone}`}><Icon name={end.icon} size={18} /> {end.label}</span>}
//       </header>

//       <div className="cd-layout">
//         <div className="cd-col">
//           <section className="tn-card" aria-label="Suivi de la commande">
//             <h2 className="tn-card__title">Suivi de livraison</h2>
//             {!end || c.statut === 'litige' || c.statut === 'echec_livraison' ? (
//               <ol className="cd-track">
//                 {STEPS.map((s, i) => {
//                   const state = i < rank ? 'done' : i === rank ? 'current' : 'todo';
//                   return (
//                     <li key={s.key} data-state={state}>
//                       <span className="cd-track__dot"><Icon name={state === 'done' ? 'check' : s.icon} size={18} /></span>
//                       <div><strong>{s.label}</strong>
//                         {s.key === 'expediee' && state !== 'done' && c.statut !== 'litige' && <small>Livraison estimée {estimationLivraison()}</small>}
//                       </div>
//                     </li>
//                   );
//                 })}
//               </ol>
//             ) : (
//               <p className="tn-note tn-note--info"><Icon name={end.icon} size={20} /> <span>{end.label}. {c.message || ''}</span></p>
//             )}
//           </section>

//           {history.length > 0 && (
//             <section className="tn-card" aria-label="Historique">
//               <h2 className="tn-card__title">Historique</h2>
//               <ul className="cd-history">
//                 {history.map((h, i) => (
//                   <li key={i}>
//                     <strong>{String(h.statut ?? h.status ?? h.action ?? '').replaceAll('_', ' ') || 'Mise à jour'}</strong>
//                     <small>{h.date || h.created_at ? new Date(h.date || h.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : ''}{h.motif ? ` · ${h.motif}` : ''}</small>
//                   </li>
//                 ))}
//               </ul>
//             </section>
//           )}
//         </div>

//         <aside className="cd-col">
//           <section className="tn-card" aria-label="Récapitulatif">
//             <h2 className="tn-card__title">Récapitulatif</h2>
//             <dl className="tn-totals">
//               <div><dt>Article</dt><dd>{formatFcfa(c.montant_produit)}</dd></div>
//               {Number(c.montant_reduction) > 0 && <div><dt>Réduction{c.code_promo ? ` (${c.code_promo})` : ''}</dt><dd className="tn-ok">−{formatFcfa(c.montant_reduction)}</dd></div>}
//               <div><dt>Livraison</dt><dd>{formatFcfa(c.frais_livraison)}</dd></div>
//               <div className="tn-totals__total"><dt>Total</dt><dd>{formatFcfa(c.montant_total)}</dd></div>
//             </dl>
//             <p className="cd-meta"><Icon name="payments" size={18} /> {PAIEMENT[c.mode_paiement] || c.mode_paiement}</p>
//             <p className="cd-meta"><Icon name="location_on" size={18} /> {[c.repere, c.quartier, c.ville].filter(Boolean).join(', ')}</p>
//             <p className="cd-meta"><Icon name="call" size={18} /> {c.telephone_contact}</p>

//             <div className="cd-actions">
//               {canReceive && <Button variant="purchase" size="lg" fullWidth loading={act.isPending} onClick={() => run('recevoir')}>J’ai reçu ma commande</Button>}
//               {sellerActions?.map((a) => (
//                 <Button key={a} size="lg" fullWidth variant={a === 'refuser' ? 'secondary' : 'primary'} loading={act.isPending} onClick={() => run(a)}>
//                   {{ accepter: 'Accepter la commande', refuser: 'Refuser', expedier: 'Marquer comme expédiée' }[a]}
//                 </Button>
//               ))}
//               {canCancel && <Button variant="secondary" size="lg" fullWidth onClick={() => run('annuler')}>Annuler la commande</Button>}
//             </div>

//             {askMotif && (
//               <form className="cd-motif" onSubmit={(e) => { e.preventDefault(); act.mutate({ type: askMotif, motif }); }}>
//                 <label htmlFor="cd-motif">Motif {askMotif === 'annuler' ? 'de l’annulation' : 'du refus'}</label>
//                 <textarea id="cd-motif" required minLength={5} rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Expliquez en quelques mots" />
//                 <div>
//                   <Button type="submit" loading={act.isPending}>Confirmer</Button>
//                   <Button type="button" variant="tertiary" onClick={() => setAskMotif(null)}>Retour</Button>
//                 </div>
//               </form>
//             )}
//           </section>

//           <div className="tn-note tn-note--trust">
//             <Icon name="verified_user" filled size={22} />
//             <div><strong>Vérifiez avant de payer</strong><p>Ouvrez le colis devant le livreur. En cas de souci, refusez-le ou ouvrez un litige depuis cette page.</p></div>
//           </div>
//         </aside>
//       </div>
//     </div>
//   );
// }



// src/pages/CommandeDetail.jsx — Confirmation & suivi d'une commande (D-052 · D-053).
// ?confirmation=1 affiche le bandeau « Commande confirmée » juste après le tunnel.
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  accepterCommande, annulerCommande, confirmerReception, expedierCommande, fetchCommandeById, refuserCommande,
} from '../services/commandeService';
import { useAuthContext } from '../hooks/useAuthContext';
import { Button, Icon, Spinner, useToast } from '../components/ui';
import { estimationLivraison, formatFcfa, numeroCommande } from '../utils/checkout';

const STEPS = [
  { key: 'passee', label: 'Commande passée', icon: 'receipt_long' },
  { key: 'acceptee', label: 'Acceptée par le vendeur', icon: 'thumb_up' },
  { key: 'expediee', label: 'En cours de livraison', icon: 'local_shipping' },
  { key: 'livree', label: 'Livrée', icon: 'inventory_2' },
];
// Position atteinte dans la frise selon le statut renvoyé par l'API.
const RANK = { attente_paiement: 0, attente_vendeur: 0, acceptee: 1, expediee: 2, echec_livraison: 2, livree: 3, terminee: 3, litige: 3, remboursee: 3 };
const END_STATES = {
  annulee: { label: 'Commande annulée', tone: 'neutral', icon: 'cancel' },
  refusee: { label: 'Commande refusée par le vendeur', tone: 'error', icon: 'block' },
  litige: { label: 'Litige en cours', tone: 'error', icon: 'report' },
  remboursee: { label: 'Commande remboursée', tone: 'neutral', icon: 'undo' },
  echec_livraison: { label: 'Échec de livraison', tone: 'warn', icon: 'error' },
};
const PAIEMENT = { cash: 'Espèces à la livraison', especes: 'Espèces à la livraison', mobile_money: 'Mobile Money' };

export default function CommandeDetail() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuthContext();
  const [motif, setMotif] = useState('');
  const [askMotif, setAskMotif] = useState(null); // 'annuler' | 'refuser'

  const { data: c, isLoading, isError } = useQuery({
    queryKey: ['commande', id],
    queryFn: () => fetchCommandeById(id),
    enabled: !!id,
    refetchInterval: 30_000, // suivi quasi temps réel
  });

  const act = useMutation({
    mutationFn: ({ type, motif: m }) => ({ accepter: accepterCommande, annuler: annulerCommande, refuser: refuserCommande, expedier: expedierCommande, recevoir: confirmerReception }[type]({ id, motif: m })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['commande', id] });
      qc.invalidateQueries({ queryKey: ['commandes'] });
      setAskMotif(null); setMotif('');
      toast.success('Commande mise à jour.');
    },
    onError: (e) => toast.error(e.response?.data?.details?.motif?.[0] || e.response?.data?.message || 'Action impossible pour le moment.'),
  });

  if (isLoading) return <div className="site-wrap page cd-state"><Spinner /> Chargement de la commande…</div>;
  if (isError || !c) {
    return (
      <div className="site-wrap page cd-state">
        <Icon name="search_off" size={44} /><p>Commande introuvable.</p>
        <Link to="/mes-commandes" className="tn-btn-outline">Retour à mes commandes</Link>
      </div>
    );
  }

  const isSeller = user?.id != null && Number(user.id) === Number(c.vendeur_id);
  const end = END_STATES[c.statut];
  const rank = RANK[c.statut] ?? 0;
  const canCancel = !isSeller && ['attente_paiement', 'attente_vendeur', 'acceptee'].includes(c.statut);
  const canReceive = !isSeller && c.statut === 'expediee';
  const sellerActions = isSeller
    ? ({ attente_vendeur: ['accepter', 'refuser'], acceptee: ['expedier'] }[c.statut] ?? [])
    : [];
  const history = Array.isArray(c.historique) ? c.historique : [];

  const run = (type) => (type === 'annuler' || type === 'refuser') ? setAskMotif(type) : act.mutate({ type });

  return (
    <div className="site-wrap page cd">
      <Link to="/mes-commandes" className="tn-back"><Icon name="arrow_back" size={18} /> Mes commandes</Link>

      {sp.get('confirmation') && (
        <div className="cd-success" role="status">
          <span className="cd-success__icon"><Icon name="check" size={28} /></span>
          <div>
            <h2>Commande confirmée</h2>
            <p>Le vendeur a été prévenu. Préparez <strong>{formatFcfa(c.montant_total)}</strong> en espèces pour la livraison.</p>
          </div>
        </div>
      )}

      <header className="cd-head">
        <div>
          <h1>Commande {numeroCommande(c)}</h1>
          <p>Passée le {new Date(c.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        {end && <span className={`cd-badge cd-badge--${end.tone}`}><Icon name={end.icon} size={18} /> {end.label}</span>}
      </header>

      <div className="cd-layout">
        <div className="cd-col">
          <section className="tn-card" aria-label="Suivi de la commande">
            <h2 className="tn-card__title">Suivi de livraison</h2>
            {!end || c.statut === 'litige' || c.statut === 'echec_livraison' ? (
              <ol className="cd-track">
                {STEPS.map((s, i) => {
                  const state = i < rank ? 'done' : i === rank ? 'current' : 'todo';
                  return (
                    <li key={s.key} data-state={state}>
                      <span className="cd-track__dot"><Icon name={state === 'done' ? 'check' : s.icon} size={18} /></span>
                      <div><strong>{s.label}</strong>
                        {s.key === 'expediee' && state !== 'done' && c.statut !== 'litige' && <small>Livraison estimée {estimationLivraison()}</small>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="tn-note tn-note--info"><Icon name={end.icon} size={20} /> <span>{end.label}. {c.message || ''}</span></p>
            )}
          </section>

          {history.length > 0 && (
            <section className="tn-card" aria-label="Historique">
              <h2 className="tn-card__title">Historique</h2>
              <ul className="cd-history">
                {history.map((h, i) => (
                  <li key={i}>
                    <strong>{String(h.statut ?? h.status ?? h.action ?? '').replaceAll('_', ' ') || 'Mise à jour'}</strong>
                    <small>{h.date || h.created_at ? new Date(h.date || h.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : ''}{h.motif ? ` · ${h.motif}` : ''}</small>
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
              <div><dt>Livraison</dt><dd>{formatFcfa(c.frais_livraison)}</dd></div>
              <div className="tn-totals__total"><dt>Total</dt><dd>{formatFcfa(c.montant_total)}</dd></div>
            </dl>
            <p className="cd-meta"><Icon name="payments" size={18} /> {PAIEMENT[c.mode_paiement] || c.mode_paiement}</p>
            <p className="cd-meta"><Icon name="location_on" size={18} /> {[c.repere, c.quartier, c.ville].filter(Boolean).join(', ')}</p>
            <p className="cd-meta"><Icon name="call" size={18} /> {c.telephone_contact}</p>

            <div className="cd-actions">
              {canReceive && <Button variant="purchase" size="lg" fullWidth loading={act.isPending} onClick={() => run('recevoir')}>J’ai reçu ma commande</Button>}
              {sellerActions.map((a) => (
                <Button key={a} size="lg" fullWidth variant={a === 'refuser' ? 'secondary' : 'primary'} loading={act.isPending} onClick={() => run(a)}>
                  {{ accepter: 'Accepter la commande', refuser: 'Refuser', expedier: 'Marquer comme expédiée' }[a]}
                </Button>
              ))}
              {canCancel && <Button variant="secondary" size="lg" fullWidth onClick={() => run('annuler')}>Annuler la commande</Button>}
            </div>

            {askMotif && (
              <form className="cd-motif" onSubmit={(e) => { e.preventDefault(); act.mutate({ type: askMotif, motif }); }}>
                <label htmlFor="cd-motif">Motif {askMotif === 'annuler' ? 'de l’annulation' : 'du refus'}</label>
                <textarea id="cd-motif" required minLength={5} rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Expliquez en quelques mots" />
                <div>
                  <Button type="submit" loading={act.isPending}>Confirmer</Button>
                  <Button type="button" variant="tertiary" onClick={() => setAskMotif(null)}>Retour</Button>
                </div>
              </form>
            )}
          </section>

          <div className="tn-note tn-note--trust">
            <Icon name="verified_user" filled size={22} />
            <div><strong>Vérifiez avant de payer</strong><p>Ouvrez le colis devant le livreur. En cas de souci, refusez-le ou ouvrez un litige depuis cette page.</p></div>
          </div>
        </aside>
      </div>
    </div>
  );
}
