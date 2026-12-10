// Paramètres publics, partagés par le tunnel et le suivi. Ils changent rarement :
// on les garde en cache une heure.
import { useQuery } from '@tanstack/react-query';
import { parametresPublics } from '../services/parametres';

export const useParametresPublics = () =>
  useQuery({ queryKey: ['parametres-publics'], queryFn: parametresPublics, staleTime: 60 * 60 * 1000 });
