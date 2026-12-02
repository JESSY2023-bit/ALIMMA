import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';

export default function SearchBar({ initialValue = '', placeholder = "Rechercher...", variant = "hero" }) {
  const [query, setQuery] = useState(initialValue);
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    if (query.trim()) {
      navigate(`/recherche?q=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <form onSubmit={handleSearch} style={{ 
      display: 'flex', backgroundColor: 'var(--neutre-0)', 
      borderRadius: 'var(--rayon-md)', padding: '8px', gap: '8px',
      width: '100%', maxWidth: variant === 'hero' ? '600px' : '100%'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', flex: 1, paddingLeft: '12px', color: 'var(--texte-tertiaire)' }}>
        <Icon name="search" />
        <input 
          type="text" 
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          style={{ 
            border: 'none', background: 'transparent', width: '100%', 
            padding: '0 12px', outline: 'none', color: 'var(--texte-principal)',
            font: '400 16px/24px var(--font-corps)'
          }}
        />
      </div>
      <button type="submit" className="ui-btn ui-btn--purchase ui-btn--md" style={{ borderRadius: 'var(--rayon-sm)' }}>
        Rechercher
      </button>
    </form>
  );
}