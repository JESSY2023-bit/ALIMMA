// src/hooks/useAdminContext.js
import { useContext } from 'react';
import { AdminContext } from '../contexts/AdminContextValue';

export const useAdminContext = () => {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdminContext doit être utilisé dans <AdminProvider>');
  return ctx;
};
