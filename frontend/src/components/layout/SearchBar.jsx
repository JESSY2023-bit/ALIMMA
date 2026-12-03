



// // src/components/layout/SearchBar.jsx
// import { useState } from "react";
// import { useNavigate } from "react-router-dom";
// import { Icon, cx } from "../ui";
// import { useCategories } from "../../hooks/useCategories"; // Ici je viens importé  mon hooks pour 

// export default function SearchBar({ className }) {
//   const navigate = useNavigate();
//   const [category, setCategory] = useState("");
//   const [query, setQuery] = useState("");
  
//   // Récupération des catégories via l'API
//   const { data: categories, isLoading } = useCategories();

//   const onSubmit = (e) => {
//     e.preventDefault();
//     const params = new URLSearchParams();
//     if (query.trim()) params.set("q", query.trim());
//     if (category) params.set("categorie", category);
//     navigate(`/recherche?${params.toString()}`);
//   };

//   return (
//     <form role="search" className={cx("search", className)} onSubmit={onSubmit}>
//       <div className="search__cat only-desktop">
//         <label className="sr-only" htmlFor="search-category">Catégorie</label>
//         <select 
//           id="search-category" 
//           value={category} 
//           onChange={(e) => setCategory(e.target.value)}
//           disabled={isLoading}
//         >
//           <option value="">{isLoading ? "Chargement..." : "Toutes catégories"}</option>
//           {/* On boucle sur les catégories de l'API */}
//           {categories?.map((c) => (
//             <option key={c.id} value={c.slug}>{c.nom}</option>
//           ))}
//         </select>
//         <Icon name="expand_more" className="search__chevron" />
//       </div>

//       <input
//         type="search"
//         className="search__input"
//         aria-label="Rechercher une annonce"
//         placeholder="iPhone, frigo, pagne wax, moto…"
//         value={query}
//         onChange={(e) => setQuery(e.target.value)}
//         enterKeyHint="search"
//       />

//       <button type="submit" className="search__btn">
//         <Icon name="search" size={22} />
//         <span className="only-desktop">Rechercher</span>
//         <span className="sr-only only-mobile">Rechercher</span>
//       </button>
//     </form>
//   );
// }
// src/components/layout/SearchBar.jsx
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Icon, cx } from "../ui";
import { useCategories } from "../../hooks/useCategories";
import { useSuggestions } from "../../hooks/useAnnonces";

export default function SearchBar({ className }) {
  const navigate = useNavigate();
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);

  const { data: categories, isLoading: isLoadingCats } = useCategories();
  const { data: suggestions } = useSuggestions(query);

  // Fermer les suggestions si on clique en dehors
  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const onSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    
    const params = new URLSearchParams();
    params.set("q", query.trim());
    if (category) params.set("categorie", category);
    
    setIsOpen(false);
    navigate(`/recherche?${params.toString()}`);
  };

  const handleSuggestionClick = (path) => {
    setIsOpen(false);
    navigate(path);
  };

  return (
    <div ref={wrapperRef} className="search-wrapper" style={{ position: 'relative', width: '100%' }}>
      <form role="search" className={cx("search", className)} onSubmit={onSubmit}>
        <div className="search__cat only-desktop">
          <label className="sr-only" htmlFor="search-category">Catégorie</label>
          <select 
            id="search-category" 
            value={category} 
            onChange={(e) => setCategory(e.target.value)}
            disabled={isLoadingCats}
          >
            <option value="">{isLoadingCats ? "Chargement..." : "Toutes catégories"}</option>
            {categories?.map((c) => (
              <option key={c.id} value={c.slug}>{c.nom}</option>
            ))}
          </select>
          <Icon name="expand_more" className="search__chevron" />
        </div>

        <input
          type="search"
          className="search__input"
          aria-label="Rechercher une annonce"
          placeholder="iPhone, frigo, pagne wax, moto…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => { if (query.trim().length >= 2) setIsOpen(true); }}
          enterKeyHint="search"
          autoComplete="off"
        />

        <button type="submit" className="search__btn">
          <Icon name="search" size={22} />
          <span className="only-desktop">Rechercher</span>
          <span className="sr-only only-mobile">Rechercher</span>
        </button>
      </form>

      {/* Menu déroulant des suggestions */}
      {isOpen && query.trim().length >= 2 && suggestions && (
        <div className="search-suggestions" style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
          background: 'var(--surface-carte)', borderRadius: 'var(--rayon-md)', 
          boxShadow: 'var(--ombre-2)', marginTop: '4px', padding: '8px 0', overflow: 'hidden',
          border: '1px solid var(--neutre-200)'
        }}>
          <div style={{ padding: '4px 16px', fontSize: '12px', color: 'var(--texte-tertiaire)' }}>
            Saisie : « {query} » — suggestions
          </div>
          
          {suggestions.categories?.map((cat) => (
            <div key={cat.id} 
                 onClick={() => handleSuggestionClick(`/recherche?categorie=${cat.slug}`)} 
                 style={{ padding: '10px 16px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} 
                 className="hover-bg-violet-50">
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Icon name="search" size={16} style={{ color: 'var(--texte-tertiaire)' }}/> 
                {query} {cat.nom.toLowerCase()}
              </span>
              <span style={{ color: 'var(--texte-tertiaire)', fontSize: '12px' }}>{cat.nom}</span>
            </div>
          ))}

          {suggestions.annonces?.length > 0 && (
            <>
              <div style={{ padding: '12px 16px 4px', fontSize: '12px', color: 'var(--texte-tertiaire)', fontWeight: 'bold', borderTop: '1px solid var(--neutre-200)', marginTop: '4px' }}>
                Annonces
              </div>
              {suggestions.annonces.map((annonce) => (
                <div key={annonce.id} 
                     onClick={() => handleSuggestionClick(`/annonce/${annonce.id}`)} 
                     style={{ padding: '8px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }} 
                     className="hover-bg-violet-50">
                  {annonce.images?.[0] ? (
                    <img src={annonce.images[0].startsWith('http') ? annonce.images[0] : `${import.meta.env.VITE_API_URL || ''}${annonce.images[0]}`} alt="" style={{ width: '36px', height: '36px', objectFit: 'cover', borderRadius: '4px' }} />
                  ) : (
                    <div style={{ width: '36px', height: '36px', background: 'var(--neutre-100)', borderRadius: '4px' }} />
                  )}
                  <div style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: '14px' }}>
                    {annonce.titre}
                  </div>
                  <div style={{ fontWeight: 'bold', fontSize: '14px', color: 'var(--marque-primaire)' }}>
                    {annonce.prix.toLocaleString('fr-FR')} FCFA
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}