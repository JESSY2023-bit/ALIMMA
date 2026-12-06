// //import { useState } from 'react';
// import { Link, useNavigate } from 'react-router-dom';
// import { usePanier, useUpdateQuantity, useRemoveFromPanier } from '../hooks/usePanier';
// import { Icon } from '../components/ui/Icon';
// import { Button } from '../components/ui/button';
// import { fixImageUrl } from '../utils/image';

// export default function Panier() {
//   const navigate = useNavigate();
//   const { data: panier, isLoading } = usePanier();
//   const updateQty = useUpdateQuantity();
//   const removeItem = useRemoveFromPanier();

//   if (isLoading) return <div className="site-wrap page">Chargement du panier...</div>;
//   if (!panier || panier.articles.length === 0) {
//     return (
//       <div className="site-wrap page" style={{ textAlign: 'center', padding: '48px' }}>
//         <Icon name="shopping_cart" size={64} style={{ color: 'var(--neutre-300)' }} />
//         <h2 className="t-h2" style={{ marginTop: '16px' }}>Votre panier est vide</h2>
//         <Link to="/" className="ui-btn ui-btn--primary" style={{ marginTop: '24px' }}>Découvrir des annonces</Link>
//       </div>
//     );
//   }

//   return (
//     <div className="site-wrap page">
//       <h1 className="t-h1" style={{ marginBottom: '24px' }}>Mon panier <span style={{ color: 'var(--texte-tertiaire)', fontWeight: 400, fontSize: '24px' }}>· {panier.articles.length} articles</span></h1>

//       <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '32px' }}>
//         {/* Liste des articles */}
//         <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
//           {panier.articles.map((item) => (
//             <div key={item.annonce.id} className="panel" style={{ padding: '16px', display: 'flex', gap: '16px', alignItems: 'center' }}>
//               <img src={fixImageUrl(item.annonce.images[0])} alt="" style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '8px' }} />
              
//               <div style={{ flex: 1 }}>
//                 <h3 className="t-h4">{item.annonce.titre}</h3>
//                 <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>{item.annonce.vendeur_nom} · {item.annonce.ville}</p>
//                 <p className="t-prix-m" style={{ marginTop: '8px' }}>{new Intl.NumberFormat('fr-CM').format(item.prix_unitaire)} FCFA</p>
//               </div>

//               <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
//                 <button className="ui-iconbtn ui-iconbtn--ghost" onClick={() => updateQty.mutate({ annonce_id: item.annonce.id, quantite: Math.max(1, item.quantite - 1) })}><Icon name="remove" /></button>
//                 <span style={{ fontWeight: 600, width: '24px', textAlign: 'center' }}>{item.quantite}</span>
//                 <button className="ui-iconbtn ui-iconbtn--ghost" onClick={() => updateQty.mutate({ annonce_id: item.annonce.id, quantite: item.quantite + 1 })}><Icon name="add" /></button>
//               </div>

//               <button onClick={() => removeItem.mutate(item.annonce.id)} style={{ color: 'var(--etat-erreur)', background: 'none', border: 'none', cursor: 'pointer' }}>
//                 <Icon name="delete" />
//               </button>
//             </div>
//           ))}
//         </div>

//         {/* Récapitulatif */}
//         <aside className="panel" style={{ padding: '24px', height: 'fit-content', position: 'sticky', top: '100px' }}>
//           <h2 className="t-h3" style={{ marginBottom: '16px' }}>Récapitulatif</h2>
          
//           <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
//             <span className="t-corps">Sous-total</span>
//             <span className="t-corps" style={{ fontWeight: 600 }}>{new Intl.NumberFormat('fr-CM').format(panier.sous_total)} FCFA</span>
//           </div>
//           <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
//             <span className="t-corps">Livraison</span>
//             <span className="t-corps" style={{ fontWeight: 600 }}>{new Intl.NumberFormat('fr-CM').format(panier.frais_livraison)} FCFA</span>
//           </div>
          
//           <hr style={{ border: 'none', borderTop: '1px solid var(--neutre-200)', margin: '16px 0' }} />
          
//           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
//             <span className="t-h3">Total</span>
//             <span className="t-h2" style={{ color: 'var(--marque-primaire)' }}>{new Intl.NumberFormat('fr-CM').format(panier.total)} FCFA</span>
//           </div>

//           <Button variant="purchase" size="lg" fullWidth onClick={() => navigate('/commander')}>
//             Commander
//           </Button>
//         </aside>
//       </div>
//     </div>
//   );
// }


import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePanier, useUpdateQuantity, useRemoveFromPanier } from '../hooks/usePanier';
import { Icon } from '../components/ui/Icon';
import { Button } from '../components/ui/button';
import { fixImageUrl } from '../utils/image';
import { loadPromo, savePromo } from '../utils/checkout';

const formatFcfa = (amount = 0) =>
  `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(amount) || 0)} FCFA`;

const getDeliveryDateLabel = (index = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + 2 + index);
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });
};

export default function Panier() {
  const navigate = useNavigate();
  const { data: panier, isLoading } = usePanier();
  const updateQty = useUpdateQuantity();
  const removeItem = useRemoveFromPanier();

  const [promoCode, setPromoCode] = useState(() => loadPromo());
  const [promoSaved, setPromoSaved] = useState(() => loadPromo());
  const [promoError, setPromoError] = useState('');
  // const [discountAmount, setDiscountAmount] = useState(0);
  const [discountAmount] = useState(0);
  const articles = useMemo(
    () => (Array.isArray(panier?.articles) ? panier.articles : []),
    [panier]
  );

  const totalArticlesCount = useMemo(
    () => articles.reduce((acc, item) => acc + (Number(item.quantite) || 1), 0),
    [articles]
  );

  const sousTotal = useMemo(() => {
    if (panier?.sous_total != null) return Number(panier.sous_total);
    return articles.reduce(
      (acc, item) => acc + (Number(item.prix_unitaire) || Number(item.annonce?.prix) || 0) * (Number(item.quantite) || 1),
      0
    );
  }, [panier, articles]);

  const fraisLivraison = useMemo(() => {
    if (panier?.frais_livraison != null) return Number(panier.frais_livraison);
    return articles.reduce(
      (acc, item) => acc + (Number(item.frais_livraison ?? item.annonce?.frais_livraison) || 1500),
      0
    );
  }, [panier, articles]);

  const totalFinal = Math.max(0, sousTotal + fraisLivraison - discountAmount);

  const handleApplyPromo = (e) => {
    e.preventDefault();
    const clean = promoCode.trim().toUpperCase();
    if (!clean) {
      setPromoError('Saisissez un code promo.');
      return;
    }
    // L'API ne propose pas de route de validation : le code est enregistré puis contrôlé
    // à la confirmation de la commande (champ code_promo de POST /commandes).
    setPromoError('');
    setPromoCode(clean);
    setPromoSaved(clean);
    savePromo(clean);
  };

  if (isLoading) {
    return (
      <div className="site-wrap page panier-page">
        <div className="panel panier-state">
          <Icon name="loader" size={28} />
          <p className="t-petit">Chargement du panier...</p>
        </div>
      </div>
    );
  }

  if (!panier || articles.length === 0) {
    return (
      <div className="site-wrap page panier-page">
        <div className="panel panier-empty">
          <Icon name="shopping_cart" size={56} />
          <h2 className="t-h2">Votre panier est vide</h2>
          <p className="t-petit">Ajoutez des articles depuis nos annonces pour passer commande.</p>
          <Link to="/" className="ui-btn ui-btn--primary">
            Découvrir des annonces
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="site-wrap page panier-page">
      <h1 className="t-h1 panier-title">
        Mon panier{' '}
        <span className="panier-count">
          · {totalArticlesCount} article{totalArticlesCount > 1 ? 's' : ''}
        </span>
      </h1>

      <div className="panier-layout">
        {/* Colonne gauche : cartes articles */}
        <div className="panier-items">
          {articles.map((item, idx) => {
            const annonce = item.annonce || item;
            const annonceId = annonce.id ?? item.annonce_id;
            const vendeurNom =
              annonce.vendeur_nom ||
              annonce.vendeur?.nom ||
              item.vendeur_nom ||
              'Vendeur vérifié';
            const isPro = Boolean(annonce.vendeur_pro || annonce.vendeur?.est_pro);
            const ville = annonce.ville || item.ville || 'Cameroun';
            const unitPrice = Number(item.prix_unitaire ?? annonce.prix ?? 0);
            const itemDelivery = Number(item.frais_livraison ?? annonce.frais_livraison ?? 1500);
            const stock = annonce.stock ?? annonce.quantite_disponible;
            const etatLabel =
              annonce.etat === 'neuf'
                ? 'Neuf'
                : annonce.etat === 'occasion'
                  ? 'Occasion'
                  : annonce.etat || '';
            const colorLabel = annonce.couleur || item.couleur || '';
            const subtitle = [etatLabel, colorLabel].filter(Boolean).join(' · ');

            const rawImg = annonce.images?.[0] ?? annonce.image ?? item.image;
            const imgSrc = fixImageUrl(rawImg) || 'https://placehold.co/96x96?text=ALIMMA';

            return (
              <article key={annonceId ?? idx} className="panel panier-card">
                {/* En-tête vendeur & livraison */}
                <div className="panier-card__top">
                  <div className="panier-card__seller">
                    <Icon name="storefront" size={16} />
                    <span>
                      Vendu par <strong>{vendeurNom}</strong>
                    </span>
                    {isPro && <span className="panier-pro-badge">Vendeur pro</span>}
                    <span className="panier-card__city">· {ville}</span>
                  </div>

                  <div className="panier-card__delivery">
                    <Icon name="local_shipping" size={15} />
                    <span>
                      Livraison {formatFcfa(itemDelivery)} · {getDeliveryDateLabel(idx)}
                    </span>
                  </div>
                </div>

                {/* Corps de la carte */}
                <div className="panier-card__body">
                  <Link to={`/annonces/${annonceId}`} className="panier-card__media">
                    <img
                      src={imgSrc}
                      alt={annonce.titre || 'Article'}
                      onError={(e) => {
                        e.currentTarget.src = 'https://placehold.co/96x96?text=ALIMMA';
                      }}
                    />
                  </Link>

                  <div className="panier-card__info">
                    <Link to={`/annonces/${annonceId}`} className="panier-card__title">
                      {annonce.titre}
                    </Link>

                    {subtitle && <p className="t-petit panier-card__sub">{subtitle}</p>}

                    {stock != null && (
                      <p
                        className={`panier-card__stock ${
                          Number(stock) <= 1 ? 'is-low' : 'is-ok'
                        }`}
                      >
                        {Number(stock) <= 1 ? 'Dernier exemplaire' : `${stock} en stock`}
                      </p>
                    )}

                    <div className="panier-card__actions">
                      <Link to="/favoris" className="panier-action-link">
                        <Icon name="favorite_border" size={16} />
                        <span>Mettre de côté</span>
                      </Link>

                      <button
                        type="button"
                        className="panier-action-link panier-action-link--danger"
                        onClick={() => removeItem.mutate(annonceId)}
                        disabled={removeItem.isPending}
                      >
                        <Icon name="delete" size={16} />
                        <span>Supprimer</span>
                      </button>
                    </div>
                  </div>

                  <div className="panier-card__right">
                    <div className="panier-card__price">{formatFcfa(unitPrice)}</div>

                    <div className="qty-stepper" aria-label="Quantité">
                      <button
                        type="button"
                        aria-label="Diminuer la quantité"
                        disabled={item.quantite <= 1 || updateQty.isPending}
                        onClick={() =>
                          updateQty.mutate({
                            annonce_id: annonceId,
                            quantite: Math.max(1, (Number(item.quantite) || 1) - 1),
                          })
                        }
                      >
                        <Icon name="remove" size={16} />
                      </button>
                      <span>{item.quantite}</span>
                      <button
                        type="button"
                        aria-label="Augmenter la quantité"
                        disabled={updateQty.isPending}
                        onClick={() =>
                          updateQty.mutate({
                            annonce_id: annonceId,
                            quantite: (Number(item.quantite) || 1) + 1,
                          })
                        }
                      >
                        <Icon name="add" size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {articles.length > 1 && (
            <div className="panier-notice">
              <Icon name="info" size={18} />
              <span>
                {articles.length} annonces dans votre panier : {articles.length} commandes seront créées (une par annonce), chacune avec son propre suivi de livraison.
              </span>
            </div>
          )}
        </div>

        {/* Colonne droite : Récapitulatif */}
        <aside className="panel panier-summary" aria-label="Récapitulatif de commande">
          <h2 className="t-h3 panier-summary__title">Récapitulatif</h2>

          <div className="panier-summary__row">
            <span>Sous-total ({totalArticlesCount} article{totalArticlesCount > 1 ? 's' : ''})</span>
            <strong>{formatFcfa(sousTotal)}</strong>
          </div>

          <div className="panier-summary__row">
            <span>Livraison ({articles.length} colis)</span>
            <strong>{formatFcfa(fraisLivraison)}</strong>
          </div>

          {discountAmount > 0 && (
            <div className="panier-summary__row panier-summary__row--discount">
              <span>Réduction promo</span>
              <strong>-{formatFcfa(discountAmount)}</strong>
            </div>
          )}

          {/* Code promo */}
          <form className="promo-box" onSubmit={handleApplyPromo}>
            <div className="promo-box__field">
              <Icon name="local_offer" size={17} />
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="Code promo"
                aria-label="Code promo"
              />
              <button type="submit">Appliquer</button>
            </div>
            {promoSaved && !promoError && (
              <p className="promo-box__ok">
                <Icon name="check_circle" size={14} filled />
                <span>Code « {promoSaved} » enregistré : la réduction est vérifiée à la confirmation.</span>
              </p>
            )}
            {promoError && (
              <p className="promo-box__error">
                <Icon name="error_outline" size={14} />
                <span>{promoError}</span>
              </p>
            )}
          </form>

          <hr className="panier-summary__divider" />

          <div className="panier-summary__total-row">
            <span className="t-h3">Total</span>
            <span className="panier-summary__total">{formatFcfa(totalFinal)}</span>
          </div>

          <Button
            variant="purchase"
            size="lg"
            fullWidth
            onClick={() => navigate('/commander')}
          >
            Commander
          </Button>

          <div className="panier-summary__payment-tags">
            <span className="payment-tag payment-tag--cash">Espèces</span>
            <span className="payment-tag">Mobile Money bientôt</span>
          </div>

          <p className="panier-summary__guarantee">
            <Icon name="verified_user" size={16} />
            <span>Vous payez en espèces au livreur, après avoir vérifié le colis.</span>
          </p>
        </aside>
      </div>
    </div>
  );
}