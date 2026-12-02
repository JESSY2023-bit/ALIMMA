// src/services/categories.js
import { api } from './api';

export const fetchCategories = async () => {
  const { data } = await api.get('/admin/categories');
  return data;
};