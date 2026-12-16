/**
 * React Query Hooks for Categories
 * Wires to real backend endpoints:
 * - GET /categories → list of category names (string[])
 * Maps backend category names to Category objects for app compatibility.
 */

import { useQuery } from '@tanstack/react-query';
import apiClient from './client';
import { Category } from './types';

export const categoryKeys = {
  all: ['categories'] as const,
  lists: () => [...categoryKeys.all, 'list'] as const,
  list: (filters: string) => [...categoryKeys.lists(), { filters }] as const,
  details: () => [...categoryKeys.all, 'detail'] as const,
  detail: (id: string) => [...categoryKeys.details(), id] as const,
};

// Backend returns { success: true, data: string[] }
interface CategoriesApiResponse {
  success: boolean;
  data: string[];
}

// Map a raw category string → Category object for app compatibility.
// IMPORTANT: id must be the raw category NAME — the backend filters products
// with ?category=<exact name> (routes/products.js eq('category', category)),
// and product.categoryId stores that same name.
function mapStringToCategory(name: string, index: number): Category {
  return {
    id: name,
    name,
    slug: name.toLowerCase().replace(/\s+/g, '-'),
    description: '',
    productCount: 0,
  };
}

async function fetchCategories(): Promise<Category[]> {
  const response = await apiClient.get<CategoriesApiResponse>('/categories');
  const raw = response.data ?? [];
  // Handle both string[] (backend) and Category[] (future)
  return raw.map((item: any, i: number) =>
    typeof item === 'string' ? mapStringToCategory(item, i) : item
  );
}

async function fetchCategory(id: string): Promise<Category> {
  // Backend has no single-category endpoint — derive from list
  const categories = await fetchCategories();
  const found = categories.find(c => c.id === id || c.slug === id);
  if (!found) throw new Error('Category not found');
  return found;
}

export function useCategories() {
  return useQuery({ queryKey: categoryKeys.lists(), queryFn: fetchCategories, staleTime: 5 * 60 * 1000 });
}

export function useCategory(id: string) {
  return useQuery({ queryKey: categoryKeys.detail(id), queryFn: () => fetchCategory(id), enabled: !!id });
}
