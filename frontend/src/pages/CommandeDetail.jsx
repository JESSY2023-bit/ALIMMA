import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchCommandeById } from '../services/commandeService';
import { Icon } from '../components/ui/Icon';

const getVendeurNom = (cmd) => {
  if (typeof cmd?.vendeur === 'string' && cmd.vendeur.trim()) return cmd.vendeur;
  return (
    cmd?.vendeur_nom ||
    cmd?.vendeur?.nom ||
    cmd?.vendeur?.name ||
    cmd?.boutique?.nom ||
    cmd?.nom_vendeur ||
    'Vendeur vérifié'
  );
};

export default function CommandeDetail() {
  const { id } = useParams();

  const { data: commande, isLoading, isError } = useQuery({
    queryKey: ['commande', id],
    queryFn: () => fetchCommandeById(id),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="site-wrap page commande-detail-page">
        <p className="t-petit">Chargement...</p>
      </div>
    );
  }

  if (isError || !commande) {
    return (
      <div className="site-wrap page commande-detail-page">
        <p className="t-petit">Commande introuvable.</p>
      </div>
    );
  }

  const orderCode =
    commande.numero ||
    commande.reference ||
    `ALM-${commande.created_at ? new Date(commande.created_at).getFullYear() : '2026'}-${String(commande.id).padStart(5, '0')}`;

  return (
    <div className="site-wrap page commande-detail-page">
      <Link to="/mes-commandes" className="commande-detail__back">
        <Icon name="arrow_back" size={18} />
        <span>Retour aux commandes</span>
      </Link>

      <div className="panel commande-detail__card">
        <div className="commande-detail__head">
          <div>
            <h1 className="t-h2">Commande {orderCode}</h1>
            <p className="t-petit commande-detail__meta">
              Passée le {new Date(commande.created_at).toLocaleDateString('fr-FR')} · Vendeur :{' '}
              <strong>{getVendeurNom(commande)}</strong>
            </p>
          </div>
          <span className="cmd-status cmd-status--info">
            {(commande.statut || '').replaceAll('_', ' ')}
          </span>
        </div>

        <div className="commande-detail__grid">
          <div>
            <h3 className="t-h4 commande-detail__section-title">Adresse de livraison</h3>
            <p className="t-corps">
              {commande.ville}, {commande.quartier}
            </p>
            <p className="t-corps commande-detail__meta">
              Tél : {commande.telephone_contact}
            </p>
          </div>

          <div>
            <h3 className="t-h4 commande-detail__section-title">Récapitulatif</h3>
            <p className="t-corps">
              Prix produit : {new Intl.NumberFormat('fr-FR').format(Number(commande.montant_produit) || 0)} FCFA
            </p>
            <p className="t-corps">
              Frais de livraison : {new Intl.NumberFormat('fr-FR').format(Number(commande.frais_livraison) || 0)} FCFA
            </p>
            <p className="t-h4 commande-detail__total">
              Total : {new Intl.NumberFormat('fr-FR').format(Number(commande.montant_total) || 0)} FCFA
            </p>
          </div>
        </div>

        {Array.isArray(commande.historique) && commande.historique.length > 0 && (
          <div className="commande-detail__history">
            <h3 className="t-h4 commande-detail__section-title">Historique de la commande</h3>
            <ul className="commande-detail__timeline">
              {commande.historique.map((step, index) => (
                <li key={index} className="commande-detail__step">
                  <span className="commande-detail__dot" />
                  <div>
                    <p className="t-corps commande-detail__step-title">
                      {step.statut || 'Mise à jour'}
                    </p>
                    <p className="t-petit commande-detail__meta">{step.date || ''}</p>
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