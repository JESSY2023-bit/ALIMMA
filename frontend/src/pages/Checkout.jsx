

// // src/pages/Checkout.jsx — Tunnel de commande en 3 étapes (D-051) : Livraison → Paiement → Récapitulatif.
// // Rendu hors MainLayout (en-tête épuré : logo, étapes, « Paiement sécurisé »).
// import { useEffect, useMemo, useState } from 'react';
// import { Link, Navigate, useNavigate } from 'react-router-dom';
// import { useForm } from 'react-hook-form';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { usePanier, useRemoveFromPanier } from '../hooks/usePanier';
// import { useCreateCommande } from '../hooks/useComande';
// import { useProfile } from '../hooks/useProfile';
// import { livraisonSchema } from '../schemas/checkoutSchema';
// import { Button, Icon, Input, Logo } from '../components/ui';
// import { fixImageUrl } from '../utils/image';
// import {
//   MODE_PAIEMENT_COD, MODE_REMISE_DEFAUT, estimationLivraison, formatFcfa,
//   loadAdresse, loadPromo, saveAdresse, savePromo,
// } from '../utils/checkout';

// const STEPS = ['Livraison', 'Paiement', 'Récapitulatif'];
// const FRAIS_PAR_COLIS = 1500;

// const METHODS = [
//   { id: 'cod', label: 'Paiement à la livraison', hint: 'En espèces, au livreur', badge: 'FCFA', tone: 'cash', enabled: true },
//   { id: 'mtn', label: 'MTN Mobile Money', hint: 'Bientôt disponible', badge: 'MoMo', tone: 'mtn', enabled: false },
//   { id: 'orange', label: 'Orange Money', hint: 'Bientôt disponible', badge: 'OM', tone: 'om', enabled: false },
// ];

// export default function Checkout() {
//   const navigate = useNavigate();
//   const { data: panier, isLoading } = usePanier();
//   const { data: profile } = useProfile();
//   const createCommande = useCreateCommande();
//   const removeFromPanier = useRemoveFromPanier();

//   // ✅ Adresse chargée une seule fois, et `step` initialisé en conséquence (plus de useEffect)
//   const [adresse, setAdresse] = useState(() => loadAdresse());
//   const [step, setStep] = useState(() => (loadAdresse() ? 2 : 1));

//   const [method, setMethod] = useState('cod');
//   const [promo, setPromo] = useState(() => loadPromo());
//   const [promoInput, setPromoInput] = useState(() => loadPromo());
//   const [error, setError] = useState('');
//   const [submitting, setSubmitting] = useState(false);

//   const articles = useMemo(() => (Array.isArray(panier?.articles) ? panier.articles : []), [panier]);
//   const sousTotal = Number(panier?.sous_total ?? 0);
//   const livraison = Number(panier?.frais_livraison ?? articles.length * FRAIS_PAR_COLIS);
//   const total = Number(panier?.total ?? sousTotal + livraison);

//   const form = useForm({
//     resolver: zodResolver(livraisonSchema),
//     mode: 'onTouched',
//     defaultValues: {
//       nom_complet: adresse?.nom_complet ?? '',
//       telephone_contact: adresse?.telephone_contact ?? '',
//       ville: adresse?.ville ?? 'Douala',
//       quartier: adresse?.quartier ?? '',
//       repere: adresse?.repere ?? '',
//     },
//   });
//   const { reset, formState: { errors }, register, handleSubmit } = form;

//   // Préremplit nom / téléphone depuis le profil quand aucune adresse n'est mémorisée.
//   useEffect(() => {
//     if (adresse || !profile) return;
//     reset((v) => ({
//       ...v,
//       nom_complet: v.nom_complet || profile.nom || '',
//       telephone_contact: v.telephone_contact || String(profile.telephone || '').replace(/^\+?237/, ''),
//     }));
//   }, [profile, adresse, reset]);

//   if (isLoading) return <div className="tn tn--center"><p>Chargement de votre commande…</p></div>;
//   if (!articles.length && !submitting) return <Navigate to="/panier" replace />;

//   const onLivraison = handleSubmit((values) => {
//     saveAdresse(values);
//     setAdresse(values);
//     setStep(2);
//   });

//   const applyPromo = (e) => {
//     e.preventDefault();
//     const code = promoInput.trim().toUpperCase();
//     setPromo(code);
//     savePromo(code);
//   };

//   const confirmer = async () => {
//     if (!adresse) { setStep(1); return; }
//     setError('');
//     setSubmitting(true);
//     const results = await Promise.allSettled(
//       articles.map((item) =>
//         createCommande.mutateAsync({
//           annonce_id: item.annonce.id,
//           mode_paiement: MODE_PAIEMENT_COD,
//           mode_remise: MODE_REMISE_DEFAUT,
//           ville: adresse.ville,
//           quartier: adresse.quartier,
//           repere: adresse.repere,
//           // Position par défaut (centre de Douala) tant que la carte de sélection n'est pas branchée.
//           latitude: '4.0500',
//           longitude: '9.7000',
//           telephone_contact: adresse.telephone_contact,
//           ...(promo ? { code_promo: promo } : {}),
//         })
//       )
//     );

//     const ok = [];
//     const ko = [];
//     results.forEach((r, i) => (r.status === 'fulfilled' ? ok.push({ r: r.value, item: articles[i] }) : ko.push({ r: r.reason, item: articles[i] })));

//     // On retire du panier uniquement ce qui a été commandé.
//     await Promise.allSettled(ok.map(({ item }) => removeFromPanier.mutateAsync(item.annonce.id)));

//     if (!ko.length) {
//       savePromo('');
//       // `submitting` reste vrai : le panier vidé ne doit pas déclencher la redirection vers /panier.
//       navigate(ok.length === 1 ? `/commandes/${ok[0].r.id}?confirmation=1` : '/mes-commandes?confirmation=1', { replace: true });
//       return;
//     }
//     setSubmitting(false);
//     const d = ko[0].r?.response?.data;
//     const msg = d?.details?.code_promo?.[0] || d?.details?.mode_paiement?.[0] || d?.message || 'La commande n’a pas pu être créée.';
//     setError(
//       ok.length
//         ? `${ok.length} commande(s) créée(s), mais « ${ko[0].item.annonce.titre} » a échoué : ${msg}`
//         : msg
//     );
//   };

//   const first = articles[0]?.annonce;
//   const canConfirm = Boolean(adresse) && step >= 2 && !submitting;

//   return (
//     <div className="tn">
//       <header className="tn-header">
//         <div className="tn-header__in">
//           <Link to="/" aria-label="ALIMMA — accueil"><Logo /></Link>
//           <ol className="stepper" aria-label="Étapes de la commande">
//             {STEPS.map((label, i) => {
//               const n = i + 1;
//               const state = n < step ? 'done' : n === step ? 'current' : 'todo';
//               return (
//                 <li key={label} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
//                   <span className="stepper__dot">{state === 'done' ? <Icon name="check" /> : n}</span>
//                   <span className="tn-step-label">{label}</span>
//                 </li>
//               );
//             })}
//           </ol>
//           <span className="tn-secure"><Icon name="lock" filled size={18} /> <span>Paiement sécurisé</span></span>
//         </div>
//       </header>

//       <main className="tn-main">
//         <div className="tn-col">
//           <Link to="/panier" className="tn-back"><Icon name="arrow_back" size={18} /> Retour au panier</Link>
//           <h1 className="tn-title">Finaliser ma commande</h1>

//           {error && (
//             <div className="tn-alert" role="alert">
//               <Icon name="error" size={20} /><span>{error}</span>
//             </div>
//           )}

//           {/* ───── 1. Livraison ───── */}
//           {step === 1 ? (
//             <section className="tn-card tn-card--active" aria-labelledby="tn-h1">
//               <h2 id="tn-h1" className="tn-card__title"><span className="tn-num">1</span> Où livrer votre commande ?</h2>
//               <form onSubmit={onLivraison} noValidate className="tn-form">
//                 <Input label="Nom de la personne qui réceptionne" autoComplete="name" error={errors.nom_complet?.message} {...register('nom_complet')} />
//                 <Input label="Téléphone" type="tel" inputMode="tel" autoComplete="tel-national" prefixText="+237" placeholder="670 12 34 56" error={errors.telephone_contact?.message} {...register('telephone_contact')} />
//                 <div className="tn-row">
//                   <Input label="Ville" error={errors.ville?.message} {...register('ville')} />
//                   <Input label="Quartier" placeholder="Ex. Bonamoussadi" error={errors.quartier?.message} {...register('quartier')} />
//                 </div>
//                 <Input label="Repère pour le livreur" placeholder="Carrefour Kotto, derrière la pharmacie, portail bleu" error={errors.repere?.message} {...register('repere')} />
//                 <div className="tn-actions">
//                   <Button type="submit" size="lg">Continuer vers le paiement <Icon name="arrow_forward" size={20} /></Button>
//                 </div>
//               </form>
//             </section>
//           ) : (
//             <section className="tn-card tn-done" aria-label="Livraison">
//               <span className="tn-check"><Icon name="check" size={18} /></span>
//               <div className="tn-done__body">
//                 <h2 className="tn-card__title">1. Livraison</h2>
//                 <p>{adresse?.nom_complet} · +237 {adresse?.telephone_contact}</p>
//                 <p>{adresse?.repere} · {adresse?.quartier}, {adresse?.ville}</p>
//                 <p className="tn-eta"><Icon name="local_shipping" size={16} /> Livraison estimée {estimationLivraison()} · {formatFcfa(livraison)}</p>
//               </div>
//               <button type="button" className="tn-link" onClick={() => setStep(1)}>Modifier</button>
//             </section>
//           )}

//           {/* ───── 2. Paiement ───── */}
//           {step === 2 && (
//             <section className="tn-card tn-card--active" aria-labelledby="tn-h2">
//               <h2 id="tn-h2" className="tn-card__title"><span className="tn-num">2</span> Comment voulez-vous payer ?</h2>
//               <div className="tn-methods" role="radiogroup" aria-label="Mode de paiement">
//                 {METHODS.map((m) => (
//                   <button
//                     key={m.id}
//                     type="button"
//                     role="radio"
//                     aria-checked={method === m.id}
//                     disabled={!m.enabled}
//                     className={`tn-method${method === m.id ? ' is-selected' : ''}`}
//                     onClick={() => m.enabled && setMethod(m.id)}
//                   >
//                     <span className={`tn-method__logo tn-method__logo--${m.tone}`}>{m.badge}</span>
//                     {!m.enabled && <span className="tn-soon">Bientôt</span>}
//                     {m.enabled && <span className="tn-radio" aria-hidden="true" />}
//                     <strong>{m.label}</strong>
//                     <small>{m.hint}</small>
//                   </button>
//                 ))}
//               </div>
//               <div className="tn-note tn-note--cash">
//                 <Icon name="payments" size={22} />
//                 <p>Préparez <strong>{formatFcfa(total)} en espèces</strong>, de préférence l’appoint. Vous payez le livreur après avoir vérifié le colis.</p>
//               </div>
//               <div className="tn-actions">
//                 <Button size="lg" onClick={() => setStep(3)}>Continuer vers le récapitulatif <Icon name="arrow_forward" size={20} /></Button>
//               </div>
//             </section>
//           )}
//           {step === 3 && (
//             <section className="tn-card tn-done" aria-label="Paiement">
//               <span className="tn-check"><Icon name="check" size={18} /></span>
//               <div className="tn-done__body">
//                 <h2 className="tn-card__title">2. Paiement</h2>
//                 <p>Paiement à la livraison, en espèces</p>
//               </div>
//               <button type="button" className="tn-link" onClick={() => setStep(2)}>Modifier</button>
//             </section>
//           )}

//           {/* ───── 3. Récapitulatif ───── */}
//           {step === 3 ? (
//             <section className="tn-card tn-card--active" aria-labelledby="tn-h3">
//               <h2 id="tn-h3" className="tn-card__title"><span className="tn-num">3</span> Récapitulatif et paiement</h2>
//               <ul className="tn-lines">
//                 {articles.map((item, i) => (
//                   <li key={item.annonce.id}>
//                     <img src={fixImageUrl(item.annonce.images?.[0]) || 'https://placehold.co/64x64?text=A'} alt="" />
//                     <div>
//                       <strong>{item.annonce.titre}</strong>
//                       <small>Vendu par {item.annonce.vendeur_nom || 'vendeur ALIMMA'} · Quantité {item.quantite}</small>
//                       <small className="tn-eta">Livraison estimée {estimationLivraison(2 + i)}</small>
//                     </div>
//                     <span>{formatFcfa(item.total_ligne ?? item.prix_unitaire * item.quantite)}</span>
//                   </li>
//                 ))}
//               </ul>
//               {articles.length > 1 && (
//                 <p className="tn-note tn-note--info"><Icon name="info" size={20} /> <span>{articles.length} commandes seront créées (une par annonce), chacune avec son propre suivi.</span></p>
//               )}
//               <p className="tn-fine">En confirmant, vous acceptez les <Link to="/cgu">conditions générales</Link>.</p>
//             </section>
//           ) : (
//             <section className="tn-card tn-card--idle" aria-label="Récapitulatif">
//               <h2 className="tn-card__title tn-muted"><span className="tn-num tn-num--idle">3</span> Récapitulatif et paiement</h2>
//             </section>
//           )}
//         </div>

//         {/* ───── Colonne droite : Votre commande ───── */}
//         <aside className="tn-aside" aria-label="Votre commande">
//           <div className="tn-card tn-sum">
//             <h2 className="tn-card__title">Votre commande</h2>
//             <div className="tn-sum__item">
//               <img src={fixImageUrl(first?.images?.[0]) || 'https://placehold.co/80x80?text=A'} alt="" />
//               <div>
//                 <strong>{first?.titre}</strong>
//                 <small>{first?.vendeur_nom}{first?.ville ? ` · ${first.ville}` : ''}</small>
//                 <small>{articles.length > 1 ? `+ ${articles.length - 1} autre${articles.length > 2 ? 's' : ''} annonce${articles.length > 2 ? 's' : ''}` : `Quantité : ${articles[0]?.quantite}`}</small>
//               </div>
//             </div>

//             <form className="tn-promo" onSubmit={applyPromo}>
//               <label htmlFor="tn-promo">Code promo</label>
//               <div>
//                 <span className="tn-promo__field">
//                   <Icon name="local_offer" size={18} />
//                   <input id="tn-promo" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="EX. : ALIMMA5" autoCapitalize="characters" />
//                 </span>
//                 <button type="submit" className="tn-btn-outline">Appliquer</button>
//               </div>
//               {promo && <p className="tn-promo__ok"><Icon name="check_circle" size={16} filled /> Code « {promo} » transmis : la réduction est vérifiée à la confirmation.</p>}
//             </form>

//             <dl className="tn-totals">
//               <div><dt>{articles.length > 1 ? `Articles (${articles.length})` : 'Article'}</dt><dd>{formatFcfa(sousTotal)}</dd></div>
//               <div><dt>Livraison · {adresse?.ville || 'Douala'}</dt><dd>{formatFcfa(livraison)}</dd></div>
//               <div className="tn-totals__total"><dt>Total</dt><dd>{formatFcfa(total)}</dd></div>
//             </dl>

//             <Button variant="purchase" size="lg" fullWidth disabled={!canConfirm} loading={submitting} onClick={confirmer}>
//               <Icon name="check" size={20} /> Confirmer la commande · {formatFcfa(total)}
//             </Button>
//             <p className="tn-fine tn-fine--center">
//               {canConfirm ? 'Adresse et paiement préremplis : un clic suffit. Vous payez au livreur.' : 'Renseignez la livraison pour confirmer.'}
//             </p>
//           </div>

//           <div className="tn-note tn-note--trust">
//             <Icon name="verified_user" filled size={22} />
//             <div>
//               <strong>Vérifiez avant de payer</strong>
//               <p>Ouvrez le colis devant le livreur, puis payez en espèces. Un souci ? Refusez le colis ou ouvrez un litige depuis votre commande.</p>
//             </div>
//           </div>
//         </aside>
//       </main>
//     </div>
//   );
// }


// src/pages/Checkout.jsx — Tunnel de commande en 3 étapes (D-051) : Livraison → Paiement → Récapitulatif.
// Rendu hors MainLayout (en-tête épuré : logo, étapes, « Paiement sécurisé »).
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { usePanier, useRemoveFromPanier } from '../hooks/usePanier';
import { useCreateCommande } from '../hooks/useComande';
import { useProfile } from '../hooks/useProfile';
import { livraisonSchema } from '../schemas/checkoutSchema';
import { Button, Icon, Input, Logo } from '../components/ui';
import { fixImageUrl } from '../utils/image';
import {
  MODE_PAIEMENT_COD, MODE_REMISE_DEFAUT, estimationLivraison, formatFcfa,
  loadAdresse, loadPromo, saveAdresse, savePromo,
} from '../utils/checkout';

const STEPS = ['Livraison', 'Paiement', 'Récapitulatif'];
const FRAIS_PAR_COLIS = 1500;

const METHODS = [
  { id: 'cod', label: 'Paiement à la livraison', hint: 'En espèces, au livreur', badge: 'FCFA', tone: 'cash', enabled: true },
  { id: 'mtn', label: 'MTN Mobile Money', hint: 'Depuis votre téléphone', badge: 'MoMo', tone: 'mtn', enabled: true },
  { id: 'orange', label: 'Orange Money', hint: 'Depuis votre téléphone', badge: 'OM', tone: 'om', enabled: true },
];
const METHOD_LABEL = { cod: 'Paiement à la livraison, en espèces', mtn: 'MTN Mobile Money', orange: 'Orange Money' };

export default function Checkout() {
  const navigate = useNavigate();
  const { data: panier, isLoading } = usePanier();
  const { data: profile } = useProfile();
  const createCommande = useCreateCommande();
  const removeFromPanier = useRemoveFromPanier();

  const [step, setStep] = useState(1);
  const [adresse, setAdresse] = useState(() => loadAdresse());
  const [method, setMethod] = useState('cod');
  const [promo, setPromo] = useState(() => loadPromo());
  const [promoInput, setPromoInput] = useState(() => loadPromo());
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const articles = useMemo(() => (Array.isArray(panier?.articles) ? panier.articles : []), [panier]);
  const sousTotal = Number(panier?.sous_total ?? 0);
  const livraison = Number(panier?.frais_livraison ?? articles.length * FRAIS_PAR_COLIS);
  const total = Number(panier?.total ?? sousTotal + livraison);

  // Adresse déjà connue → on saute directement à l'étape Paiement (« un clic suffit »).
  useEffect(() => { if (adresse && step === 1) setStep(2); /* eslint-disable-next-line */ }, []);

  const form = useForm({
    resolver: zodResolver(livraisonSchema),
    mode: 'onTouched',
    defaultValues: {
      nom_complet: adresse?.nom_complet ?? '',
      telephone_contact: adresse?.telephone_contact ?? '',
      ville: adresse?.ville ?? 'Douala',
      quartier: adresse?.quartier ?? '',
      repere: adresse?.repere ?? '',
    },
  });
  const { reset, formState: { errors }, register, handleSubmit } = form;

  // Préremplit nom / téléphone depuis le profil quand aucune adresse n'est mémorisée.
  useEffect(() => {
    if (adresse || !profile) return;
    reset((v) => ({
      ...v,
      nom_complet: v.nom_complet || profile.nom || '',
      telephone_contact: v.telephone_contact || String(profile.telephone || '').replace(/^\+?237/, ''),
    }));
  }, [profile, adresse, reset]);

  if (isLoading) return <div className="tn tn--center"><p>Chargement de votre commande…</p></div>;
  if (!articles.length && !submitting) return <Navigate to="/panier" replace />;

  const onLivraison = handleSubmit((values) => {
    saveAdresse(values);
    setAdresse(values);
    setStep(2);
  });

  const applyPromo = (e) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    setPromo(code);
    savePromo(code);
  };

  const confirmer = async () => {
    if (!adresse) { setStep(1); return; }
    setError('');
    setSubmitting(true);
    const results = await Promise.allSettled(
      articles.map((item) =>
        createCommande.mutateAsync({
          annonce_id: item.annonce.id,
          mode_paiement: method === 'cod' ? MODE_PAIEMENT_COD : 'mobile_money',
          ...(method !== 'cod' ? { operateur: method } : {}),
          mode_remise: MODE_REMISE_DEFAUT,
          ville: adresse.ville,
          quartier: adresse.quartier,
          repere: adresse.repere,
          // Position par défaut (centre de Douala) tant que la carte de sélection n'est pas branchée.
          latitude: '4.0500',
          longitude: '9.7000',
          telephone_contact: adresse.telephone_contact,
          ...(promo ? { code_promo: promo } : {}),
        })
      )
    );

    const ok = [];
    const ko = [];
    results.forEach((r, i) => (r.status === 'fulfilled' ? ok.push({ r: r.value, item: articles[i] }) : ko.push({ r: r.reason, item: articles[i] })));

    // On retire du panier uniquement ce qui a été commandé.
    await Promise.allSettled(ok.map(({ item }) => removeFromPanier.mutateAsync(item.annonce.id)));

    if (!ko.length) {
      savePromo('');
      // `submitting` reste vrai : le panier vidé ne doit pas déclencher la redirection vers /panier.
      navigate(ok.length === 1 ? `/commandes/${ok[0].r.id}?confirmation=1` : '/mes-commandes?confirmation=1', { replace: true });
      return;
    }
    setSubmitting(false);
    const d = ko[0].r?.response?.data;
    const msg = d?.details?.code_promo?.[0] || d?.details?.mode_paiement?.[0] || d?.message || 'La commande n’a pas pu être créée.';
    setError(
      ok.length
        ? `${ok.length} commande(s) créée(s), mais « ${ko[0].item.annonce.titre} » a échoué : ${msg}`
        : msg
    );
  };

  const first = articles[0]?.annonce;
  const canConfirm = Boolean(adresse) && step >= 2 && !submitting;

  return (
    <div className="tn">
      <header className="tn-header">
        <div className="tn-header__in">
          <Link to="/" aria-label="ALIMMA — accueil"><Logo /></Link>
          <ol className="stepper" aria-label="Étapes de la commande">
            {STEPS.map((label, i) => {
              const n = i + 1;
              const state = n < step ? 'done' : n === step ? 'current' : 'todo';
              return (
                <li key={label} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
                  <span className="stepper__dot">{state === 'done' ? <Icon name="check" /> : n}</span>
                  <span className="tn-step-label">{label}</span>
                </li>
              );
            })}
          </ol>
          <span className="tn-secure"><Icon name="lock" filled size={18} /> <span>Paiement sécurisé</span></span>
        </div>
      </header>

      <main className="tn-main">
        <div className="tn-col">
          <Link to="/panier" className="tn-back"><Icon name="arrow_back" size={18} /> Retour au panier</Link>
          <h1 className="tn-title">Finaliser ma commande</h1>

          {error && (
            <div className="tn-alert" role="alert">
              <Icon name="error" size={20} /><span>{error}</span>
            </div>
          )}

          {/* ───── 1. Livraison ───── */}
          {step === 1 ? (
            <section className="tn-card tn-card--active" aria-labelledby="tn-h1">
              <h2 id="tn-h1" className="tn-card__title"><span className="tn-num">1</span> Où livrer votre commande ?</h2>
              <form onSubmit={onLivraison} noValidate className="tn-form">
                <Input label="Nom de la personne qui réceptionne" autoComplete="name" error={errors.nom_complet?.message} {...register('nom_complet')} />
                <Input label="Téléphone" type="tel" inputMode="tel" autoComplete="tel-national" prefixText="+237" placeholder="670 12 34 56" error={errors.telephone_contact?.message} {...register('telephone_contact')} />
                <div className="tn-row">
                  <Input label="Ville" error={errors.ville?.message} {...register('ville')} />
                  <Input label="Quartier" placeholder="Ex. Bonamoussadi" error={errors.quartier?.message} {...register('quartier')} />
                </div>
                <Input label="Repère pour le livreur" placeholder="Carrefour Kotto, derrière la pharmacie, portail bleu" error={errors.repere?.message} {...register('repere')} />
                <div className="tn-actions">
                  <Button type="submit" size="lg">Continuer vers le paiement <Icon name="arrow_forward" size={20} /></Button>
                </div>
              </form>
            </section>
          ) : (
            <section className="tn-card tn-done" aria-label="Livraison">
              <span className="tn-check"><Icon name="check" size={18} /></span>
              <div className="tn-done__body">
                <h2 className="tn-card__title">1. Livraison</h2>
                <p>{adresse?.nom_complet} · +237 {adresse?.telephone_contact}</p>
                <p>{adresse?.repere} · {adresse?.quartier}, {adresse?.ville}</p>
                <p className="tn-eta"><Icon name="local_shipping" size={16} /> Livraison estimée {estimationLivraison()} · {formatFcfa(livraison)}</p>
              </div>
              <button type="button" className="tn-link" onClick={() => setStep(1)}>Modifier</button>
            </section>
          )}

          {/* ───── 2. Paiement ───── */}
          {step === 2 && (
            <section className="tn-card tn-card--active" aria-labelledby="tn-h2">
              <h2 id="tn-h2" className="tn-card__title"><span className="tn-num">2</span> Comment voulez-vous payer ?</h2>
              <div className="tn-methods" role="radiogroup" aria-label="Mode de paiement">
                {METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={method === m.id}
                    disabled={!m.enabled}
                    className={`tn-method${method === m.id ? ' is-selected' : ''}`}
                    onClick={() => m.enabled && setMethod(m.id)}
                  >
                    <span className={`tn-method__logo tn-method__logo--${m.tone}`}>{m.badge}</span>
                    {!m.enabled && <span className="tn-soon">Bientôt</span>}
                    {m.enabled && <span className="tn-radio" aria-hidden="true" />}
                    <strong>{m.label}</strong>
                    <small>{m.hint}</small>
                  </button>
                ))}
              </div>
              {method === 'cod' ? (
                <div className="tn-note tn-note--cash">
                  <Icon name="payments" size={22} />
                  <p>Préparez <strong>{formatFcfa(total)} en espèces</strong>, de préférence l’appoint. Vous payez le livreur après avoir vérifié le colis.</p>
                </div>
              ) : (
                <div className="tn-note tn-note--info">
                  <Icon name="smartphone" size={22} />
                  <p>Vous réglez <strong>{formatFcfa(total)}</strong> avec {method === 'mtn' ? 'MTN Mobile Money' : 'Orange Money'} depuis le numéro <strong>+237 {adresse?.telephone_contact}</strong>. Gardez votre téléphone à portée de main.</p>
                </div>
              )}
              <div className="tn-actions">
                <Button size="lg" onClick={() => setStep(3)}>Continuer vers le récapitulatif <Icon name="arrow_forward" size={20} /></Button>
              </div>
            </section>
          )}
          {step === 3 && (
            <section className="tn-card tn-done" aria-label="Paiement">
              <span className="tn-check"><Icon name="check" size={18} /></span>
              <div className="tn-done__body">
                <h2 className="tn-card__title">2. Paiement</h2>
                <p>{METHOD_LABEL[method]}</p>
              </div>
              <button type="button" className="tn-link" onClick={() => setStep(2)}>Modifier</button>
            </section>
          )}

          {/* ───── 3. Récapitulatif ───── */}
          {step === 3 ? (
            <section className="tn-card tn-card--active" aria-labelledby="tn-h3">
              <h2 id="tn-h3" className="tn-card__title"><span className="tn-num">3</span> Récapitulatif et paiement</h2>
              <ul className="tn-lines">
                {articles.map((item, i) => (
                  <li key={item.annonce.id}>
                    <img src={fixImageUrl(item.annonce.images?.[0]) || 'https://placehold.co/64x64?text=A'} alt="" />
                    <div>
                      <strong>{item.annonce.titre}</strong>
                      <small>Vendu par {item.annonce.vendeur_nom || 'vendeur ALIMMA'} · Quantité {item.quantite}</small>
                      <small className="tn-eta">Livraison estimée {estimationLivraison(2 + i)}</small>
                    </div>
                    <span>{formatFcfa(item.total_ligne ?? item.prix_unitaire * item.quantite)}</span>
                  </li>
                ))}
              </ul>
              {articles.length > 1 && (
                <p className="tn-note tn-note--info"><Icon name="info" size={20} /> <span>{articles.length} commandes seront créées (une par annonce), chacune avec son propre suivi.</span></p>
              )}
              <p className="tn-fine">En confirmant, vous acceptez les <Link to="/cgu">conditions générales</Link>.</p>
            </section>
          ) : (
            <section className="tn-card tn-card--idle" aria-label="Récapitulatif">
              <h2 className="tn-card__title tn-muted"><span className="tn-num tn-num--idle">3</span> Récapitulatif et paiement</h2>
            </section>
          )}
        </div>

        {/* ───── Colonne droite : Votre commande ───── */}
        <aside className="tn-aside" aria-label="Votre commande">
          <div className="tn-card tn-sum">
            <h2 className="tn-card__title">Votre commande</h2>
            <div className="tn-sum__item">
              <img src={fixImageUrl(first?.images?.[0]) || 'https://placehold.co/80x80?text=A'} alt="" />
              <div>
                <strong>{first?.titre}</strong>
                <small>{first?.vendeur_nom}{first?.ville ? ` · ${first.ville}` : ''}</small>
                <small>{articles.length > 1 ? `+ ${articles.length - 1} autre${articles.length > 2 ? 's' : ''} annonce${articles.length > 2 ? 's' : ''}` : `Quantité : ${articles[0]?.quantite}`}</small>
              </div>
            </div>

            <form className="tn-promo" onSubmit={applyPromo}>
              <label htmlFor="tn-promo">Code promo</label>
              <div>
                <span className="tn-promo__field">
                  <Icon name="local_offer" size={18} />
                  <input id="tn-promo" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="EX. : ALIMMA5" autoCapitalize="characters" />
                </span>
                <button type="submit" className="tn-btn-outline">Appliquer</button>
              </div>
              {promo && <p className="tn-promo__ok"><Icon name="check_circle" size={16} filled /> Code « {promo} » transmis : la réduction est vérifiée à la confirmation.</p>}
            </form>

            <dl className="tn-totals">
              <div><dt>{articles.length > 1 ? `Articles (${articles.length})` : 'Article'}</dt><dd>{formatFcfa(sousTotal)}</dd></div>
              <div><dt>Livraison · {adresse?.ville || 'Douala'}</dt><dd>{formatFcfa(livraison)}</dd></div>
              <div className="tn-totals__total"><dt>Total</dt><dd>{formatFcfa(total)}</dd></div>
            </dl>

            <Button variant="purchase" size="lg" fullWidth disabled={!canConfirm} loading={submitting} onClick={confirmer}>
              <Icon name="check" size={20} /> Confirmer la commande · {formatFcfa(total)}
            </Button>
            <p className="tn-fine tn-fine--center">
              {canConfirm ? (method === 'cod' ? 'Adresse et paiement préremplis : un clic suffit. Vous payez au livreur.' : 'Adresse et paiement préremplis : un clic suffit.') : 'Renseignez la livraison pour confirmer.'}
            </p>
          </div>

          <div className="tn-note tn-note--trust">
            <Icon name="verified_user" filled size={22} />
            <div>
              <strong>Vérifiez avant de payer</strong>
              <p>Ouvrez le colis devant le livreur, puis payez en espèces. Un souci ? Refusez le colis ou ouvrez un litige depuis votre commande.</p>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
