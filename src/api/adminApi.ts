/**
 * Admin API — wired to the real backend /api/admin/* endpoints:
 * - GET  /admin/dashboard              → platform stats
 * - GET  /admin/vendors                → vendor list (approval status)
 * - PUT  /admin/vendors/:id/approve    → approve vendor
 * - PUT  /admin/vendors/:id/reject     → reject vendor { reason }
 * - GET  /admin/orders                 → all orders
 * - PUT  /admin/orders/:orderId/status → update order status
 * Auth: admin JWT (from POST /admin/login) sent by apiClient.
 */

import apiClient from './client';

export interface AdminVendor {
  id: string;
  business_name: string;
  business_email: string;
  city?: string;
  country?: string;
  approved: boolean;
  verified: boolean;
  created_at?: string;
  rejection_reason?: string | null;
}

export interface AdminOrder {
  id: string;
  status: string;
  payment_status?: string;
  total_amount: number;
  created_at: string;
  customer?: any;
  vendor?: any;
  order_items?: any[];
}

const unwrap = (res: any) => {
  if (res?.success === false) {
    throw new Error(res?.error?.message || res?.message || 'Request failed');
  }
  return res;
};

export const adminApi = {
  async dashboard(): Promise<any> {
    const res = unwrap(await apiClient.get('/admin/dashboard'));
    return res.data ?? {};
  },

  async vendors(): Promise<AdminVendor[]> {
    const res = unwrap(await apiClient.get('/admin/vendors'));
    return res.data?.vendors ?? res.data ?? [];
  },

  async approveVendor(vendorId: string): Promise<void> {
    unwrap(await apiClient.put(`/admin/vendors/${vendorId}/approve`, {}));
  },

  async rejectVendor(vendorId: string, reason?: string): Promise<void> {
    unwrap(
      await apiClient.put(`/admin/vendors/${vendorId}/reject`, {
        reason: reason || 'Rejected by admin',
      }),
    );
  },

  async orders(): Promise<AdminOrder[]> {
    const res = unwrap(await apiClient.get('/admin/orders'));
    return res.data?.orders ?? res.data ?? [];
  },

  async updateOrderStatus(orderId: string, status: string): Promise<void> {
    unwrap(await apiClient.put(`/admin/orders/${orderId}/status`, { status }));
  },
};

export default adminApi;
