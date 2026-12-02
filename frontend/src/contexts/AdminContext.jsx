// src/contexts/AdminContext.jsx — état de l'interface du back-office (menu latéral mobile)
import { useCallback, useMemo, useState } from 'react';
import { AdminContext } from './AdminContextValue';

export function AdminProvider({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const value = useMemo(() => ({ menuOpen, openMenu, closeMenu }), [menuOpen, openMenu, closeMenu]);

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}
