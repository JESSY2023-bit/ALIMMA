// import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePanier, useUpdateQuantity, useRemoveFromPanier } from '../hooks/usePanier';
import { Icon } from '../components/ui/Icon';
import { Button } from '../components/ui/button';
import { fixImageUrl } from '../utils/image';

export default function Panier() {
  const navigate = useNavigate();
  const { data: panier, isLoading } = usePanier();
  const updateQty = useUpdateQuantity();
  const removeItem = useRemoveFromPanier();

  if (isLoading) return <div className="site-wrap page">Chargement du panier...</div>;
  if (!panier || panier.articles.length === 0) {
    return (
      <div className="site-wrap page" style={{ textAlign: 'center', padding: '48px' }}>
        <Icon name="shopping_cart" size={64} style={{ color: 'var(--neutre-300)' }} />
        <h2 className="t-h2" style={{ marginTop: '16px' }}>Votre panier est vide</h2>
        <Link to="/" className="ui-btn ui-btn--primary" style={{ marginTop: '24px' }}>Découvrir des annonces</Link>
      </div>
    );
  }

  return (
    <div className="site-wrap page">
      <h1 className="t-h1" style={{ marginBottom: '24px' }}>Mon panier <span style={{ color: 'var(--texte-tertiaire)', fontWeight: 400, fontSize: '24px' }}>· {panier.articles.length} articles</span></h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '32px' }}>
        {/* Liste des articles */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {panier.articles.map((item) => (
            <div key={item.annonce.id} className="panel" style={{ padding: '16px', display: 'flex', gap: '16px', alignItems: 'center' }}>
              <img src={fixImageUrl(item.annonce.images[0])} alt="" style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '8px' }} />
              
              <div style={{ flex: 1 }}>
                <h3 className="t-h4">{item.annonce.titre}</h3>
                <p className="t-petit" style={{ color: 'var(--texte-secondaire)' }}>{item.annonce.vendeur_nom} · {item.annonce.ville}</p>
                <p className="t-prix-m" style={{ marginTop: '8px' }}>{new Intl.NumberFormat('fr-CM').format(item.prix_unitaire)} FCFA</p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button className="ui-iconbtn ui-iconbtn--ghost" onClick={() => updateQty.mutate({ annonce_id: item.annonce.id, quantite: Math.max(1, item.quantite - 1) })}><Icon name="remove" /></button>
                <span style={{ fontWeight: 600, width: '24px', textAlign: 'center' }}>{item.quantite}</span>
                <button className="ui-iconbtn ui-iconbtn--ghost" onClick={() => updateQty.mutate({ annonce_id: item.annonce.id, quantite: item.quantite + 1 })}><Icon name="add" /></button>
              </div>

              <button onClick={() => removeItem.mutate(item.annonce.id)} style={{ color: 'var(--etat-erreur)', background: 'none', border: 'none', cursor: 'pointer' }}>
                <Icon name="delete" />
              </button>
            </div>
          ))}
        </div>

        {/* Récapitulatif */}
        <aside className="panel" style={{ padding: '24px', height: 'fit-content', position: 'sticky', top: '100px' }}>
          <h2 className="t-h3" style={{ marginBottom: '16px' }}>Récapitulatif</h2>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span className="t-corps">Sous-total</span>
            <span className="t-corps" style={{ fontWeight: 600 }}>{new Intl.NumberFormat('fr-CM').format(panier.sous_total)} FCFA</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
            <span className="t-corps">Livraison</span>
            <span className="t-corps" style={{ fontWeight: 600 }}>{new Intl.NumberFormat('fr-CM').format(panier.frais_livraison)} FCFA</span>
          </div>
          
          <hr style={{ border: 'none', borderTop: '1px solid var(--neutre-200)', margin: '16px 0' }} />
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <span className="t-h3">Total</span>
            <span className="t-h2" style={{ color: 'var(--marque-primaire)' }}>{new Intl.NumberFormat('fr-CM').format(panier.total)} FCFA</span>
          </div>

          <Button variant="purchase" size="lg" fullWidth onClick={() => navigate('/commander')}>
            Commander
          </Button>
        </aside>
      </div>
    </div>
  );
}