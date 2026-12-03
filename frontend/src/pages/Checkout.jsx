// import { useState } from 'react';
// import { useNavigate } from 'react-router-dom';
// import { useForm } from 'react-hook-form';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { usePanier } from '../hooks/usePanier';
// import { useCreateCommande } from '../hooks/useComande';
// import { checkoutSchema } from '../schemas/checkoutSchema'; // Le schéma corrigé
// import { Input } from '../components/ui/Input';
// import { Button } from '../components/ui/button';
// import { Icon } from '../components/ui/Icon';

// export default function Checkout() {
//   const navigate = useNavigate();
//   const { data: panier, isLoading } = usePanier();
//   const createCommande = useCreateCommande();
//   const [globalError, setGlobalError] = useState('');

//   const { register, handleSubmit, watch, formState: { errors } } = useForm({
//     resolver: zodResolver(checkoutSchema),
//     defaultValues: { 
//       mode_paiement: 'especes', // ⬅️ On remet "especes" en français
//       mode_remise: 'main_propre',
//       operateur: 'mtn'
//     }
//   });

//   const modePaiement = watch('mode_paiement');

//   if (isLoading) return <div className="site-wrap page" style={{ padding: '80px', textAlign: 'center' }}>Chargement...</div>;
//   if (!panier || panier.articles.length === 0) {
//     navigate('/panier');
//     return null;
//   }

//   const onSubmit = (data) => {
//     setGlobalError('');
    
//     const promises = panier.articles.map((item) => {
//       return new Promise((resolve, reject) => {
//         // ✅ Payload complet avec TOUS les champs exigés
//         const payload = {
//           annonce_id: item.annonce.id,
//           mode_paiement: data.mode_paiement, // "especes" ou "mobile_money"
//           mode_remise: 'main_propre',
//           ville: data.ville,
//           quartier: data.quartier,
//           repere: data.repere, // ⬅️ Ajouté car l'API le demande
//           telephone_contact: data.telephone_contact,
//           latitude: "4.0500",
//           longitude: "9.7000",
//         };

//         if (data.mode_paiement === 'mobile_money') {
//           payload.operateur = data.operateur || 'mtn';
//         }

//         createCommande.mutate(payload, {
//           onSuccess: resolve,
//           onError: (err) => {
//             console.error("Détail de l'erreur API:", err.response?.data);
//             const msg = err.response?.data?.message || "Erreur lors de la création.";
//             reject(msg);
//           }
//         });
//       });
//     });

//     Promise.all(promises)
//       .then(() => {
//         alert('Commandes passées avec succès !');
//         navigate('/mes-commandes');
//       })
//       .catch((err) => {
//         setGlobalError(err);
//       });
//   };

//   return (
//     <div className="site-wrap page" style={{ maxWidth: '800px', margin: '0 auto' }}>
//       <h1 className="t-h1" style={{ marginBottom: '24px' }}>Finaliser la commande</h1>
      
//       {globalError && (
//         <div className="ui-alert" style={{ marginBottom: '16px' }}>
//           <Icon name="error" />
//           <div className="ui-alert__text">{globalError}</div>
//         </div>
//       )}

//       <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
//         <section className="panel" style={{ padding: '24px' }}>
//           <h2 className="t-h3" style={{ marginBottom: '16px' }}>Adresse de livraison</h2>
//           <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
//             <Input label="Ville" placeholder="Ex: Douala" error={errors.ville?.message} {...register('ville')} />
//             <Input label="Quartier" placeholder="Ex: Akwa" error={errors.quartier?.message} {...register('quartier')} />
//           </div>
          
//           {/* ⬇️ Le champ repère est maintenant obligatoire pour l'API */}
//           <Input 
//             label="Repère (point de repère)" 
//             placeholder="Ex: À côté de la pharmacie du rond-point" 
//             error={errors.repere?.message} 
//             {...register('repere')} 
//           />

//           <div style={{ marginTop: '16px' }}>
//             <Input label="Téléphone de contact" type="tel" placeholder="Ex: 690000000" error={errors.telephone_contact?.message} {...register('telephone_contact')} />
//           </div>
//         </section>

//         <section className="panel" style={{ padding: '24px' }}>
//           <h2 className="t-h3" style={{ marginBottom: '16px' }}>Mode de paiement</h2>
//           <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '16px' }}>
//             <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
//               {/* ⬇️ On remet "especes" */}
//               <input type="radio" value="especes" {...register('mode_paiement')} />
//               Espèces à la livraison
//             </label>
//             <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
//               <input type="radio" value="mobile_money" {...register('mode_paiement')} />
//               Mobile Money
//             </label>
//           </div>
          
//           {modePaiement === 'mobile_money' && (
//             <div style={{ marginTop: '16px' }}>
//               <label className="ui-label">Opérateur</label>
//               <select {...register('operateur')} className="ui-control__input" style={{ marginTop: '6px', width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--bordure-forte)' }}>
//                 <option value="mtn">MTN Mobile Money</option>
//                 <option value="orange">Orange Money</option>
//               </select>
//             </div>
//           )}
//         </section>

//         <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
//           <div>
//             <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Total à payer</span>
//             <p className="t-h2" style={{ color: 'var(--marque-primaire)' }}>
//               {new Intl.NumberFormat('fr-CM').format(panier.total)} FCFA
//             </p>
//           </div>
//           <Button type="submit" variant="purchase" size="lg" loading={createCommande.isPending}>
//             Confirmer la commande
//           </Button>
//         </div>
//       </form>
//     </div>
//   );
// }


import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { usePanier } from '../hooks/usePanier';
import { useCreateCommande } from '../hooks/useComande';
import { checkoutSchema } from '../schemas/checkoutSchema';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/button';
import { Icon } from '../components/ui/Icon';

export default function Checkout() {
  const navigate = useNavigate();
  const { data: panier, isLoading } = usePanier();
  const createCommande = useCreateCommande();
  const [globalError, setGlobalError] = useState('');

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { 
      mode_paiement: 'cash', // ✅ Le mot anglais exact pour "espèces"
      mode_remise: 'main_propre',
      operateur: 'mtn'
    }
  });

  const modePaiement = watch('mode_paiement');

  if (isLoading) return <div className="site-wrap page" style={{ padding: '80px', textAlign: 'center' }}>Chargement...</div>;
  if (!panier || panier.articles.length === 0) {
    navigate('/panier');
    return null;
  }

  const onSubmit = (data) => {
    setGlobalError('');
    
    const promises = panier.articles.map((item) => {
      return new Promise((resolve, reject) => {
        const payload = {
          annonce_id: item.annonce.id,
          mode_paiement: data.mode_paiement, // "cash" ou "mobile_money"
          mode_remise: 'main_propre',
          ville: data.ville,
          quartier: data.quartier,
          repere: data.repere,
          telephone_contact: data.telephone_contact,
          latitude: "4.0500",
          longitude: "9.7000",
        };

        if (data.mode_paiement === 'mobile_money') {
          payload.operateur = data.operateur || 'mtn';
        }

        createCommande.mutate(payload, {
          onSuccess: resolve,
          onError: (err) => {
            console.error("Détail de l'erreur API:", err.response?.data);
            const exactMessage = err.response?.data?.details?.mode_paiement?.[0] 
                              || err.response?.data?.message 
                              || "Erreur lors de la création.";
            reject(exactMessage);
          }
        });
      });
    });

    Promise.all(promises)
      .then(() => {
        alert('Commandes passées avec succès !');
        navigate('/mes-commandes');
      })
      .catch((err) => {
        setGlobalError(err);
      });
  };

  return (
    <div className="site-wrap page" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <h1 className="t-h1" style={{ marginBottom: '24px' }}>Finaliser la commande</h1>
      
      {globalError && (
        <div className="ui-alert" style={{ marginBottom: '16px' }}>
          <Icon name="error" />
          <div className="ui-alert__text">{globalError}</div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <section className="panel" style={{ padding: '24px' }}>
          <h2 className="t-h3" style={{ marginBottom: '16px' }}>Adresse de livraison</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <Input label="Ville" placeholder="Ex: Douala" error={errors.ville?.message} {...register('ville')} />
            <Input label="Quartier" placeholder="Ex: Akwa" error={errors.quartier?.message} {...register('quartier')} />
          </div>
          
          <Input 
            label="Repère (point de repère)" 
            placeholder="Ex: À côté de la pharmacie" 
            error={errors.repere?.message} 
            {...register('repere')} 
          />

          <div style={{ marginTop: '16px' }}>
            <Input label="Téléphone de contact" type="tel" placeholder="Ex: 690000000" error={errors.telephone_contact?.message} {...register('telephone_contact')} />
          </div>
        </section>

        <section className="panel" style={{ padding: '24px' }}>
          <h2 className="t-h3" style={{ marginBottom: '16px' }}>Mode de paiement</h2>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '16px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              {/* ✅ La valeur "cash" */}
              <input type="radio" value="cash" {...register('mode_paiement')} />
              Espèces à la livraison
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="radio" value="mobile_money" {...register('mode_paiement')} />
              Mobile Money
            </label>
          </div>
          
          {modePaiement === 'mobile_money' && (
            <div style={{ marginTop: '16px' }}>
              <label className="ui-label">Opérateur</label>
              <select {...register('operateur')} className="ui-control__input" style={{ marginTop: '6px', width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--bordure-forte)' }}>
                <option value="mtn">MTN Mobile Money</option>
                <option value="orange">Orange Money</option>
              </select>
            </div>
          )}
        </section>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>Total à payer</span>
            <p className="t-h2" style={{ color: 'var(--marque-primaire)' }}>
              {new Intl.NumberFormat('fr-CM').format(panier.total)} FCFA
            </p>
          </div>
          <Button type="submit" variant="purchase" size="lg" loading={createCommande.isPending}>
            Confirmer la commande
          </Button>
        </div>
      </form>
    </div>
  );
}