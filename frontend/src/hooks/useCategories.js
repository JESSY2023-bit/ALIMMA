// src/hooks/useCategories.js
import { useQuery } from '@tanstack/react-query';
import { fetchCategories } from '../services/categories';

export const useCategories = () => {
  return useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
    staleTime: 1000 * 60 * 60, // Les catégories changent rarement (cache d'1 heure)
  });
};