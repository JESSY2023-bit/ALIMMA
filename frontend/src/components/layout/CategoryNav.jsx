// // import { Link, NavLink } from "react-router-dom";
// // import { Icon } from "../ui";
// // import { CATEGORIES, HIGHLIGHTS, categoryPath } from "../../config/navigation";

// // /** Barre violette des catégories (desktop uniquement ; sur mobile, tout est dans le menu latéral). */
// // export default function CategoryNav() {
// //   return (
// //     <nav className="catnav only-desktop" aria-label="Catégories">
// //       <div className="site-wrap catnav__inner">
// //         <Link to="/categories" className="catnav__all">
// //           <Icon name="menu" /> Toutes les catégories
// //         </Link>

// //         <ul className="catnav__list">
// //           {CATEGORIES.map((c) => (
// //             <li key={c.slug}>
// //               <NavLink to={categoryPath(c.slug)} className={({ isActive }) => (isActive ? "is-active" : undefined)}>
// //                 {c.label}
// //               </NavLink>
// //             </li>
// //           ))}
// //         </ul>

// //         <ul className="catnav__list catnav__list--end">
// //           {HIGHLIGHTS.map((h) => (
// //             <li key={h.to}>
// //               <NavLink to={h.to} data-tone={h.tone} className={({ isActive }) => (isActive ? "is-active" : undefined)}>
// //                 <Icon name={h.icon} filled={h.tone === "flash"} size={22} /> {h.label}
// //               </NavLink>
// //             </li>
// //           ))}
// //         </ul>
// //       </div>
// //     </nav>
// //   );
// // }



// // src/components/layout/CategoryNav.jsx
// import { Link, NavLink } from "react-router-dom";
// import { Icon } from "../ui";
// import { HIGHLIGHTS, categoryPath } from "../../config/navigation";
// import { useCategories } from "../../hooks/useCategories"; // <-- Import du hook

// export default function CategoryNav() {
//   const { data: categories, isLoading } = useCategories();

//   return (
//     <nav className="catnav only-desktop" aria-label="Catégories">
//       <div className="site-wrap catnav__inner">
//         <Link to="/categories" className="catnav__all">
//           <Icon name="menu" /> Toutes les catégories
//         </Link>

//         <ul className="catnav__list">
//           {isLoading && <li>Chargement...</li>}
          
//           {categories?.map((c) => (
//             <li key={c.id}>
//               <NavLink to={categoryPath(c.slug)} className={({ isActive }) => (isActive ? "is-active" : undefined)}>
//                 {c.nom}
//               </NavLink>
//             </li>
//           ))}
//         </ul>

//         <ul className="catnav__list catnav__list--end">
//           {HIGHLIGHTS.map((h) => (
//             <li key={h.to}>
//               <NavLink to={h.to} data-tone={h.tone} className={({ isActive }) => (isActive ? "is-active" : undefined)}>
//                 <Icon name={h.icon} filled={h.tone === "flash"} size={22} /> {h.label}
//               </NavLink>
//             </li>
//           ))}
//         </ul>
//       </div>
//     </nav>
//   );
// }


import { Link, NavLink } from 'react-router-dom';
import { Icon } from '../ui';
import { HIGHLIGHTS, categoryPath } from '../../config/navigation';
import { useCategories } from '../../hooks/useCategories';

export default function CategoryNav({ onNavigate }) {
  const { data: categories, isLoading } = useCategories();
  const items = Array.isArray(categories) ? categories : [];

  return (
    <>
      {/* Version Desktop */}
      <nav className="catnav only-desktop" aria-label="Catégories">
        <div className="site-wrap catnav__inner">
          <Link to="/categories" className="catnav__all">
            <Icon name="menu" /> Toutes les catégories
          </Link>

          <ul className="catnav__list">
            {isLoading && <li>Chargement...</li>}

            {!isLoading &&
              items.map((c) => (
                <li key={c.id}>
                  <NavLink
                    to={categoryPath(c.slug)}
                    className={({ isActive }) => (isActive ? 'is-active' : undefined)}
                  >
                    {c.nom}
                  </NavLink>
                </li>
              ))}
          </ul>

          <ul className="catnav__list catnav__list--end">
            {HIGHLIGHTS.map((h) => (
              <li key={h.to}>
                <NavLink
                  to={h.to}
                  data-tone={h.tone}
                  className={({ isActive }) => (isActive ? 'is-active' : undefined)}
                >
                  <Icon name={h.icon} filled={h.tone === 'flash'} size={22} /> {h.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      {/* Version Mobile (catégories venant de l'API) */}
      <nav className="catnav-mobile only-mobile" aria-label="Catégories mobiles">
        <div className="site-wrap catnav-mobile__inner">
          <Link
            to="/categories"
            className="catnav-mobile__chip catnav-mobile__chip--all"
            onClick={onNavigate}
          >
            <Icon name="menu" size={16} />
            <span>Toutes</span>
          </Link>

          {isLoading && (
            <span className="catnav-mobile__loading">Chargement des catégories...</span>
          )}

          {!isLoading &&
            items.map((c) => (
              <NavLink
                key={c.id}
                to={categoryPath(c.slug)}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `catnav-mobile__chip ${isActive ? 'is-active' : ''}`
                }
              >
                {c.nom}
              </NavLink>
            ))}
        </div>
      </nav>
    </>
  );
}