import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { usePanier } from '../hooks/usePanier';
import { useCreateCommande } from '../hooks/useComande';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/button';
import { Icon } from '../components/ui/Icon';

const checkoutSchema = z.object({
  ville: z.string().min(2, "La ville est requise"),
  quartier: z.string().min(2, "Le quartier est requis"),
  telephone_contact: z.string().min(9, "Le numéro de téléphone est requis"),
  mode_paiement: z.string().default('especes'),
  // On force "main_propre" ou "livraison" selon ce que l'API accepte
  mode_remise: z.string().default('main_propre'), 
});

export default function Checkout() {
  const navigate = useNavigate();
  const { data: panier, isLoading } = usePanier();
  const createCommande = useCreateCommande();
  const [globalError, setGlobalError] = useState('');

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(checkoutSchema),
    // ✅ On met "main_propre" par défaut ici
    defaultValues: { mode_paiement: 'especes', mode_remise: 'main_propre' }
  });

  if (isLoading) return <div className="site-wrap page">Chargement...</div>;
  if (!panier || panier.articles.length === 0) {
    navigate('/panier');
    return null;
  }

  const onSubmit = (data) => {
    setGlobalError('');
    
    // Debug : on affiche ce qu'on envoie
    console.log("Données envoyées :", data);

    const promises = panier.articles.map((item) => {
      return new Promise((resolve, reject) => {
        createCommande.mutate({
          annonce_id: item.annonce.id,
          ...data,
          // ✅ On force mode_remise à "main_propre" car l'API refuse "livraison"
          mode_remise: 'main_propre' 
        }, {
          onSuccess: resolve,
          onError: (err) => {
            const msg = err.response?.data?.message || "Erreur lors de la création.";
            reject(msg);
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
          <Input label="Téléphone de contact" type="tel" placeholder="Ex: 690000000" error={errors.telephone_contact?.message} {...register('telephone_contact')} />
        </section>

        <section className="panel" style={{ padding: '24px' }}>
          <h2 className="t-h3" style={{ marginBottom: '16px' }}>Mode de paiement</h2>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="radio" value="especes" {...register('mode_paiement')} />
              Espèces à la livraison
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="radio" value="mobile_money" {...register('mode_paiement')} />
              Mobile Money (MTN / Orange)
            </label>
          </div>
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