// import { Icon } from '../ui/Icon';
// import { Button } from '../ui/button';

// export default function PurchasePanel({ annonce, vendeur }) {
//   const formatPrice = (p) => new Intl.NumberFormat('fr-CM', { maximumFractionDigits: 0 }).format(p);

//   return (
//     <aside className="panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
//       <div>
//         <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
//           <span className="ui-badge" data-tone="neutral">{annonce.etat}</span>
//           <span className="ui-badge" data-tone="success">
//             <Icon name="check_circle" size={14} /> Disponible
//           </span>
//         </div>
//         <h1 className="t-h2" style={{ marginBottom: '8px' }}>{annonce.titre}</h1>
//         <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
//           <Icon name="location_on" size={16} /> {annonce.ville} · Publiée récemment · {annonce.nb_vues} vues
//         </p>
//       </div>

//       <div className="t-display" style={{ color: 'var(--texte-principal)' }}>
//         {formatPrice(annonce.prix)} <span style={{ fontSize: '20px', fontFamily: 'var(--font-corps)' }}>FCFA</span>
//       </div>

//       <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
//         <Button variant="purchase" size="lg" fullWidth>
//           <Icon name="shopping_bag" /> Acheter maintenant
//         </Button>
//         <div style={{ display: 'flex', gap: '12px' }}>
//           <Button variant="secondary" style={{ flex: 1 }}>
//             <Icon name="add_shopping_cart" /> Au panier
//           </Button>
//           <Button variant="secondary" style={{ flex: 1 }}>
//             <Icon name="chat" /> Contacter
//           </Button>
//         </div>
//       </div>

//       {/* Blocs d'assurance */}
//       <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px', background: 'var(--violet-50)', borderRadius: 'var(--rayon-md)' }}>
//         <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--marque-primaire)', fontWeight: 600 }}>
//           <Icon name="verified_user" /> Paiement protégé ALIMMA
//         </div>
//         <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
//           Le vendeur n'est payé qu'après votre confirmation de réception.
//         </p>
//       </div>

//       <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px', color: 'var(--texte-secondaire)' }}>
//         <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Icon name="local_shipping" /> Livraison possible à {annonce.ville}</li>
//         <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Icon name="payments" /> Paiement à la livraison en espèces</li>
//       </ul>
//     </aside>
//   );
// }


import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { Button } from '../ui/button';
import { useAddToPanier } from '../../hooks/usePanier';

export default function PurchasePanel({ annonce, vendeur }) {
  const navigate = useNavigate();
  const { mutate: addToPanier, isPending } = useAddToPanier();
  const [added, setAdded] = useState(false);

  const formatPrice = (p) => new Intl.NumberFormat('fr-CM', { maximumFractionDigits: 0 }).format(p);

  const handleAddToCart = () => {
    addToPanier(
      { annonce_id: annonce.id, quantite: 1 },
      {
        onSuccess: () => {
          setAdded(true);
          // On remet le bouton à son état normal après 2 secondes
          setTimeout(() => setAdded(false), 2000);
        },
      }
    );
  };

  const handleBuyNow = () => {
    // On ajoute au panier puis on redirige directement vers le checkout
    addToPanier(
      { annonce_id: annonce.id, quantite: 1 },
      {
        onSuccess: () => navigate('/commander'),
      }
    );
  };

  return (
    <aside className="panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
          <span className="ui-badge" data-tone="neutral">{annonce.etat}</span>
          <span className="ui-badge" data-tone="success">
            <Icon name="check_circle" size={14} /> Disponible
          </span>
        </div>
        <h1 className="t-h2" style={{ marginBottom: '8px' }}>{annonce.titre}</h1>
        <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
          <Icon name="location_on" size={16} /> {annonce.ville} · Publiée récemment · {annonce.nb_vues} vues
        </p>
      </div>

      <div className="t-display" style={{ color: 'var(--texte-principal)' }}>
        {formatPrice(annonce.prix)} <span style={{ fontSize: '20px', fontFamily: 'var(--font-corps)' }}>FCFA</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* ✅ Bouton "Acheter maintenant" */}
        <Button 
          variant="purchase" 
          size="lg" 
          fullWidth 
          onClick={handleBuyNow}
          disabled={isPending}
        >
          <Icon name="shopping_bag" /> {isPending ? 'Chargement...' : 'Acheter maintenant'}
        </Button>
        
        <div style={{ display: 'flex', gap: '12px' }}>
          {/* ✅ Bouton "Au panier" */}
          <Button 
            variant="secondary" 
            style={{ flex: 1 }} 
            onClick={handleAddToCart}
            disabled={isPending || added}
          >
            <Icon name={added ? 'check' : 'add_shopping_cart'} /> 
            {added ? 'Ajouté !' : 'Au panier'}
          </Button>
          
          <Button variant="secondary" style={{ flex: 1 }}>
            <Icon name="chat" /> Contacter
          </Button>
        </div>
      </div>

      {/* Blocs d'assurance */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px', background: 'var(--violet-50)', borderRadius: 'var(--rayon-md)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--marque-primaire)', fontWeight: 600 }}>
          <Icon name="verified_user" /> Paiement protégé ALIMMA
        </div>
        <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>
          Le vendeur n'est payé qu'après votre confirmation de réception.
        </p>
      </div>

      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px', color: 'var(--texte-secondaire)' }}>
        <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Icon name="local_shipping" /> Livraison possible à {annonce.ville}</li>
        <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Icon name="payments" /> Paiement à la livraison en espèces</li>
      </ul>
    </aside>
  );
}