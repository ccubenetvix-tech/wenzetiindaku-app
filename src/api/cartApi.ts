import apiClient from "./client";
import { CartItem, Product } from "./types";

interface CartListResponse {
  success: boolean;
  data: {
    cartItems: any[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      pages: number;
    };
  };
}

interface CartItemResponse {
  success: boolean;
  message?: string;
  data: {
    cartItem: any;
  };
}

interface CartMessageResponse {
  success: boolean;
  message?: string;
}

/**
 * The backend returns raw snake_case cart rows:
 * { id (cart row uuid), quantity, product: { id, name, price, images,
 *   stock, status, vendor_id }, product_id, created_at, ... }
 * Map to the app's CartItem shape (id must stay the backend cart-row id —
 * PUT /cart/:itemId and DELETE /cart/:itemId key off it).
 */
function mapCartRow(row: any): CartItem {
  const p = row?.product ?? {};
  const product: Product = {
    id: p.id ?? row?.product_id,
    name: p.name ?? "",
    slug: p.name?.toLowerCase().replace(/\s+/g, "-") ?? "",
    description: p.description ?? "",
    price: Number(p.price) || 0,
    currency: "USD",
    images: p.images ?? [],
    primaryImage: p.images?.[0] ?? "",
    categoryId: p.category ?? "",
    storeId: p.vendor_id ?? "",
    rating: p.rating ?? 0,
    reviewCount: p.review_count ?? 0,
    inStock: (p.stock ?? 1) > 0,
    quantity: p.stock ?? 0,
    createdAt: p.created_at ?? "",
    updatedAt: p.updated_at ?? "",
  };
  return {
    id: row?.id,
    productId: row?.product_id ?? p.id,
    product,
    quantity: row?.quantity ?? 1,
    price: Number(p.price) || 0,
  };
}

export async function fetchCart(page = 1, limit = 50): Promise<CartItem[]> {
  const res = await apiClient.get<CartListResponse>("/cart", { page, limit });
  return (res.data?.cartItems ?? []).map(mapCartRow);
}

export async function addToCart(
  productId: string,
  quantity: number,
): Promise<CartItem> {
  const res = await apiClient.post<CartItemResponse>("/cart", {
    productId,
    quantity,
  });
  return mapCartRow(res.data?.cartItem);
}

export async function updateCartItem(
  itemId: string,
  quantity: number,
): Promise<CartItem> {
  const res = await apiClient.put<CartItemResponse>(`/cart/${itemId}`, {
    quantity,
  });
  return mapCartRow(res.data?.cartItem);
}

export async function removeCartItem(itemId: string): Promise<void> {
  await apiClient.delete<CartMessageResponse>(`/cart/${itemId}`);
}

export async function clearCartRemote(): Promise<void> {
  await apiClient.delete<CartMessageResponse>("/cart");
}
