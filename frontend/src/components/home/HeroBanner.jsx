// src/components/home/HeroBanner.jsx
import { Button } from '../ui/button';
import { Icon } from '../ui/Icon';

export default function HeroBanner() {
  return (
    <div style={{
      width: '100%', // <- Prend toute la largeur du parent
      backgroundColor: 'var(--marque-primaire)',
      color: 'var(--neutre-0)',
      padding: '48px 32px',
      borderRadius: 'var(--rayon-xl)',
      // marginBottom retiré, on le gérera dans le CSS du parent
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      position: 'relative',
      overflow: 'hidden',
      boxSizing: 'border-box'
    }}>
      <div style={{ position: 'relative', zIndex: 1, flex: '1 1 500px', maxWidth: '700px' }}>
        <h1 className="t-display" style={{ marginBottom: '16px' }}>
          Achetez et vendez en toute confiance au Cameroun
        </h1>
        <p style={{ color: 'var(--violet-200)', marginBottom: '32px', fontSize: '18px' }}>
          Des milliers d'annonces près de chez vous. Payez à la livraison.
        </p>

        <div style={{ 
          display: 'flex', backgroundColor: 'var(--neutre-0)', 
          borderRadius: 'var(--rayon-md)', padding: '8px', gap: '8px',
          maxWidth: '600px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', flex: 1, paddingLeft: '12px', color: 'var(--texte-tertiaire)' }}>
            <Icon name="search" />
            <input 
              type="text" 
              placeholder="iPhone, frigo, pagne wax..." 
              style={{ 
                border: 'none', background: 'transparent', width: '100%', 
                padding: '0 12px', outline: 'none', color: 'var(--texte-principal)',
                font: '400 16px/24px var(--font-corps)'
              }}
            />
          </div>
          <Button variant="purchase" size="md">Rechercher</Button>
        </div>
      </div>

      <div style={{ position: 'relative', zIndex: 1, flex: '0 1 auto', display: 'flex', justifyContent: 'center' }}>
        <div style={{
          width: '200px', height: '200px', borderRadius: '50%',
          background: 'rgba(255,255,255,0.1)', display: 'flex',
          alignItems: 'center', justifyContent: 'center'
        }}>
          <Icon name="AnnonceCarding_bag" size={80} style={{ opacity: 0.8 }} />
        </div>
      </div>
    </div>
  );
}