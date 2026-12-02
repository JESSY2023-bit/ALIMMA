import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchCommandeById } from '../services/commandeService';
import { Icon } from '../components/ui/Icon';

export default function CommandeDetail() {
  const { id } = useParams();

  const { data: commande, isLoading, isError } = useQuery({
    queryKey: ['commande', id],
    queryFn: () => fetchCommandeById(id),
    enabled: !!id
  });

  if (isLoading) return <div className="site-wrap page">Chargement...</div>;
  if (isError || !commande) return <div className="site-wrap page">Commande introuvable.</div>;

  return (
    <div className="site-wrap page" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <Link to="/mes-commandes" className="ui-link" style={{ marginBottom: '16px', display: 'inline-block' }}>
        &larr; Retour aux commandes
      </Link>
      
      <div className="panel" style={{ padding: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}>
          <div>
            <h1 className="t-h2">Commande ALM-{commande.id.toString().padStart(6, '0')}</h1>
            <p className="t-petit" style={{ color: 'var(--texte-secondaire)', marginTop: '4px' }}>
              Passée le {new Date(commande.created_at).toLocaleDateString('fr-FR')}
            </p>
          </div>
          <span className="ui-badge ui-badge--info">{commande.statut.replace('_', ' ')}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '32px' }}>
          <div>
            <h3 className="t-h4" style={{ marginBottom: '8px' }}>Adresse de livraison</h3>
            <p className="t-corps">{commande.ville}, {commande.quartier}</p>
            <p className="t-corps" style={{ color: 'var(--texte-secondaire)' }}>Tél : {commande.telephone_contact}</p>
          </div>
          <div>
            <h3 className="t-h4" style={{ marginBottom: '8px' }}>Récapitulatif</h3>
            <p className="t-corps">Prix produit : {new Intl.NumberFormat('fr-CM').format(commande.montant_produit)} FCFA</p>
            <p className="t-corps">Frais de livraison : {new Intl.NumberFormat('fr-CM').format(commande.frais_livraison)} FCFA</p>
            <p className="t-h4" style={{ marginTop: '8px', color: 'var(--marque-primaire)' }}>
              Total : {new Intl.NumberFormat('fr-CM').format(commande.montant_total)} FCFA
            </p>
          </div>
        </div>

        {/* Historique */}
        {commande.historique && commande.historique.length > 0 && (
          <div>
            <h3 className="t-h4" style={{ marginBottom: '16px' }}>Historique de la commande</h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {commande.historique.map((step, index) => (
                <li key={index} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--marque-primaire)', marginTop: '4px' }} />
                  <div>
                    <p className="t-corps" style={{ fontWeight: 600 }}>{step.statut || 'Mise à jour'}</p>
                    <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>{step.date || ''}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}