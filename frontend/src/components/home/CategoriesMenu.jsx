// import { Icon } from '../ui/Icon';
// import { useCategories } from '../../hooks/useCategories';

// export default function CategoriesMenu() {
//   const { data: categories, isLoading } = useCategories();

//   // Squelette de chargement
//   if (isLoading) {
//     return (
//       <aside className="panel" style={{ width: '260px', padding: '16px', flexShrink: 0 }}>
//         <div className="skeleton" style={{ height: '24px', width: '60%', marginBottom: '16px' }}></div>
//         {[...Array(6)].map((_, i) => (
//           <div key={i} className="skeleton" style={{ height: '40px', marginBottom: '8px' }}></div>
//         ))}
//       </aside>
//     );
//   }

//   // On utilise les catégories de l'API ou un fallback
//   const items = categories?.length ? categories : [
//     { id: 1, nom: 'Téléphones & tablettes' },
//     { id: 2, nom: 'Informatique' },
//     { id: 3, nom: 'Audio & son' },
//     { id: 4, nom: 'TV & électronique' },
//     { id: 5, nom: 'Mode & beauté' },
//   ];

//   return (
//     <aside className="panel" style={{ width: '260px', padding: '16px', flexShrink: 0 }}>
//       <h2 className="t-h4" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
//         <Icon name="menu" /> Toutes les catégories
//       </h2>
//       <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
//         {items.map((cat) => (
//           <li key={cat.id}>
//             <button style={{ 
//               display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
//               width: '100%', padding: '10px 12px', border: 'none', background: 'transparent', 
//               borderRadius: 'var(--rayon-sm)', cursor: 'pointer', textAlign: 'left',
//               font: '500 14px/1 var(--font-corps)', color: 'var(--texte-principal)'
//             }}
//             className="hover-bg-violet-50" // Vous pouvez ajouter ceci dans votre CSS : .hover-bg-violet-50:hover { background: var(--violet-50); color: var(--marque-primaire); }
//             >
//               {cat.nom}
//               <Icon name="chevron_right" size={16} style={{ color: 'var(--neutre-400)' }} />
//             </button>
//           </li>
//         ))}
//       </ul>
//     </aside>
//   );
// }


import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { useCategories } from '../../hooks/useCategories';
// import { categoryPath } from '../../config/navigation'; 

const MAX_VISIBLE_DEFAULT = 10;

const getCategoryIcon = (cat) => {
  if (cat?.icon) return cat.icon;
  if (cat?.icone) return cat.icone;

  const key = `${cat?.slug || ''} ${cat?.nom || ''}`.toLowerCase();
  if (key.includes('teleph') || key.includes('téléph') || key.includes('phone') || key.includes('tablette')) {
    return 'smartphone';
  }
  if (key.includes('info') || key.includes('ordi') || key.includes('pc') || key.includes('laptop')) {
    return 'laptop_mac';
  }
  if (key.includes('mode') || key.includes('beaute') || key.includes('beauté') || key.includes('vetement') || key.includes('vêtement')) {
    return 'checkroom';
  }
  if (key.includes('maison') || key.includes('meuble') || key.includes('salon') || key.includes('deco') || key.includes('déco')) {
    return 'chair';
  }
  if (key.includes('electro') || key.includes('électro') || key.includes('frigo')) {
    return 'kitchen';
  }
  if (key.includes('vehic') || key.includes('véhic') || key.includes('auto') || key.includes('moto')) {
    return 'directions_car';
  }
  if (key.includes('audio') || key.includes('son')) {
    return 'headphones';
  }
  if (key.includes('tv') || key.includes('electronique') || key.includes('électronique')) {
    return 'tv';
  }
  return 'category';
};

export default function CategoriesMenu({ onSelectCategory }) {
  const { data: categories, isLoading } = useCategories();
  const [showAll, setShowAll] = useState(false);

  if (isLoading) {
    return (
      <aside className="panel categories-menu" style={{ width: '260px', padding: '16px', flexShrink: 0 }}>
        <div className="skeleton" style={{ height: '24px', width: '60%', marginBottom: '16px' }} />
        {[...Array(6)].map((_, i) => (
          <div key={i} className="skeleton" style={{ height: '40px', marginBottom: '8px' }} />
        ))}
      </aside>
    );
  }

  const items = Array.isArray(categories) ? categories : [];
  const hasOverflow = items.length > MAX_VISIBLE_DEFAULT;
  const visibleItems = showAll ? items : items.slice(0, MAX_VISIBLE_DEFAULT);

  return (
    <aside className="panel categories-menu" style={{ width: '260px', padding: '16px', flexShrink: 0 }}>
      <h2 className="t-h4" style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Icon name="menu" /> Toutes les catégories
      </h2>

      <ul
        className="categories-menu__list"
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          maxHeight: showAll ? '420px' : 'none',
          overflowY: showAll ? 'auto' : 'visible',
        }}
      >
        {visibleItems.map((cat) => (
          <li key={cat.id}>
            <button
              type="button"
              onClick={() => onSelectCategory?.(cat)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                padding: '10px 12px',
                border: 'none',
                background: 'transparent',
                borderRadius: 'var(--rayon-sm)',
                cursor: 'pointer',
                textAlign: 'left',
                font: '500 14px/1.2 var(--font-corps)',
                color: 'var(--texte-principal)',
                gap: '10px',
              }}
              className="hover-bg-violet-50"
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <Icon
                  name={getCategoryIcon(cat)}
                  size={18}
                  style={{ color: 'var(--marque-primaire)', flexShrink: 0 }}
                />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {cat.nom}
                </span>
              </span>
              <Icon name="chevron_right" size={16} style={{ color: 'var(--neutre-400)', flexShrink: 0 }} />
            </button>
          </li>
        ))}
      </ul>

      {hasOverflow && (
        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            style={{
              width: '100%',
              padding: '8px 10px',
              border: '1px solid #e5e7eb',
              borderRadius: 'var(--rayon-sm)',
              background: '#fff',
              cursor: 'pointer',
              fontSize: '0.8rem',
              fontWeight: 600,
              color: 'var(--marque-primaire, #3b2875)',
            }}
          >
            {showAll ? 'Réduire la liste' : `Voir plus (${items.length - MAX_VISIBLE_DEFAULT})`}
          </button>

          <Link
            to="/categories"
            style={{
              textAlign: 'center',
              fontSize: '0.78rem',
              color: 'var(--texte-secondaire, #6b7280)',
              textDecoration: 'none',
            }}
          >
            Page toutes les catégories →
          </Link>
        </div>
      )}
    </aside>
  );
}