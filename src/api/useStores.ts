/**
 * React Query Hooks for Stores (Vendors)
 * Wires to real backend endpoints:
 * - GET /products/vendors → list all stores/vendors
 * - GET /products/vendors?limit={limit} → top stores (limit parameter)
 * - GET /products/vendors/{vendorId} → store details
 */

import { useQuery } from '@tanstack/react-query';
import apiClient from './client';
import { Store } from './types';

export const storeKeys = {
  all: ['stores'] as const,
  lists: () => [...storeKeys.all, 'list'] as const,
  list: (filters: string) => [...storeKeys.lists(), { filters }] as const,
  top: () => [...storeKeys.all, 'top'] as const,
  details: () => [...storeKeys.all, 'detail'] as const,
  detail: (id: string) => [...storeKeys.details(), id] as const,
};

// Backend response shapes
interface ProductsApiResponse {
  success: boolean;
  data: {
    products: any[];
  };
}

interface VendorsApiResponse {
  success: boolean;
  data: {
    vendors: any[];
    pagination: object;
  };
}

interface VendorApiResponse {
  success: boolean;
  data: {
    vendor: any;
  };
}

// Count active products per vendor so store cards can show real counts
// (the /products/vendors endpoint does not include product counts)
async function fetchVendorProductCounts(): Promise<Record<string, number>> {
  try {
    const res = await apiClient.get<ProductsApiResponse>('/products', { limit: 1000 });
    const counts: Record<string, number> = {};
    for (const p of res.data?.products ?? []) {
      if (p.vendor_id) {
        counts[p.vendor_id] = (counts[p.vendor_id] ?? 0) + 1;
      }
    }
    return counts;
  } catch (e) {
    console.warn('Failed to fetch product counts:', e);
    return {};
  }
}

// Map backend vendor shape → app Store type
function mapVendorToStore(v: any, counts: Record<string, number> = {}): Store {
  return {
    id: v.id,
    name: v.business_name,
    slug: v.business_name?.toLowerCase().replace(/\s+/g, '-') ?? v.id,
    description: v.description,
    logo: v.profile_photo ?? v.logo,
    coverImage: v.cover_image,
    city: v.city ?? '',
    country: v.country ?? '',
    productCount: counts[v.id] ?? v.product_count ?? 0,
    rating: v.rating ?? 0,
    reviewCount: v.review_count ?? 0,
    categories: v.categories ?? [],
    verified: v.verified ?? false,
    createdAt: v.created_at,
  };
}

async function fetchStores(): Promise<Store[]> {
  const [response, counts] = await Promise.all([
    apiClient.get<VendorsApiResponse>('/products/vendors'),
    fetchVendorProductCounts(),
  ]);
  return (response.data?.vendors ?? []).map((v) => mapVendorToStore(v, counts));
}

async function fetchTopStores(): Promise<Store[]> {
  const [response, counts] = await Promise.all([
    apiClient.get<VendorsApiResponse>('/products/vendors', { limit: 5 }),
    fetchVendorProductCounts(),
  ]);
  return (response.data?.vendors ?? []).map((v) => mapVendorToStore(v, counts));
}

async function fetchStore(id: string): Promise<Store> {
  const [response, counts] = await Promise.all([
    apiClient.get<VendorApiResponse>(`/products/vendors/${id}`),
    fetchVendorProductCounts(),
  ]);
  return mapVendorToStore(response.data?.vendor, counts);
}

export function useStores() {
  return useQuery({
    queryKey: storeKeys.lists(),
    queryFn: fetchStores,
    staleTime: 10 * 60 * 1000,   // 10 min
    gcTime: 24 * 60 * 60 * 1000,
  });
}

export function useTopStores() {
  return useQuery({
    queryKey: storeKeys.top(),
    queryFn: fetchTopStores,
    staleTime: 10 * 60 * 1000,   // 10 min (stores don't change frequently)
    gcTime: 24 * 60 * 60 * 1000,
  });
}

export function useStore(id: string) {
  return useQuery({ queryKey: storeKeys.detail(id), queryFn: () => fetchStore(id), enabled: !!id });
}
