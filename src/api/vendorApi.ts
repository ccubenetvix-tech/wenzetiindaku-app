/**
 * Vendor API — wired to the real backend /api/vendor/* endpoints:
 * - GET    /vendor/dashboard                → stats
 * - GET    /vendor/products                 → vendor product list
 * - POST   /vendor/products                 → create product
 * - PUT    /vendor/products/:productId      → update product
 * - DELETE /vendor/products/:productId      → delete product
 * - GET    /vendor/orders                   → orders containing vendor products
 * - PUT    /vendor/orders/:orderId/status   → update order status
 * Auth: vendor JWT (from /auth/vendor/login) sent by apiClient.
 */

import apiClient from './client';

export interface VendorProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  images: string[];
  stock: number;
  status: string;
  rating?: number;
  review_count?: number;
  created_at?: string;
}

export interface VendorOrder {
  id: string;
  status: string;
  payment_status?: string;
  total_amount: number;
  created_at: string;
  order_items?: any[];
  customer?: { first_name?: string; last_name?: string; email?: string };
  shipping_address?: any;
}

export interface VendorProductPayload {
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  status: 'active' | 'draft';
  images: string[];
  primaryImage?: string;
  primaryImageName?: string;
}

const unwrap = (res: any) => {
  if (res?.success === false) {
    throw new Error(res?.error?.message || res?.message || 'Request failed');
  }
  return res;
};

export const vendorApi = {
  async dashboard(): Promise<any> {
    return unwrap(await apiClient.get('/vendor/dashboard'));
  },

  async products(): Promise<VendorProduct[]> {
    const res = unwrap(await apiClient.get('/vendor/products'));
    return res.data?.products ?? res.data ?? [];
  },

  async createProduct(payload: VendorProductPayload): Promise<VendorProduct> {
    const res = unwrap(await apiClient.post('/vendor/products', payload));
    return res.data?.product ?? res.data;
  },

  async updateProduct(
    productId: string,
    payload: Partial<VendorProductPayload>,
  ): Promise<VendorProduct> {
    const res = unwrap(
      await apiClient.put(`/vendor/products/${productId}`, payload),
    );
    return res.data?.product ?? res.data;
  },

  async deleteProduct(productId: string): Promise<void> {
    unwrap(await apiClient.delete(`/vendor/products/${productId}`));
  },

  async orders(): Promise<VendorOrder[]> {
    const res = unwrap(await apiClient.get('/vendor/orders'));
    return res.data?.orders ?? res.data ?? [];
  },

  async updateOrderStatus(
    orderId: string,
    status: string,
  ): Promise<void> {
    unwrap(
      await apiClient.put(`/vendor/orders/${orderId}/status`, { status }),
    );
  },
};

export default vendorApi;
