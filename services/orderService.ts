
import {
  FavoriteOrder,
  Order,
  OrderItem,
  PersonalOrderHistoryResponse,
} from '../types';
import { API_BASE_URL } from '../constants';

const API_URL = `${API_BASE_URL}/orders`;

// Token'ı localStorage'dan al
const getAuthHeaders = (): Record<string, string> => {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const orderService = {
  getOrders: async (): Promise<Order[]> => {
    try {
      const response = await fetch(API_URL, {
        headers: getAuthHeaders(),
      });
      if (!response.ok) throw new Error('Veriler yüklenemedi');
      return await response.json();
    } catch (error) {
      console.error('Sipariş yükleme hatası:', error);
      throw error;
    }
  },

  saveOrUpdateOrder: async (
    name: string,
    choices: OrderItem[],
    note?: string | null,
    couponId?: number | null,
  ): Promise<Order[]> => {
    // Geçersiz (boş veya 0 adetli) seçimleri filtrele
    const validChoices = choices.filter(c => c.item && c.quantity > 0);
    if (validChoices.length === 0) throw new Error("En az bir ürün seçilmelidir.");

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ name, choices: validChoices, note: note ?? null, couponId: couponId ?? null }),
      });
      
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string; message?: string };
        throw new Error(body.error ?? body.message ?? 'Sipariş kaydedilemedi');
      }
      return await response.json();
    } catch (error) {
      console.error('Sipariş kaydetme hatası:', error);
      throw error;
    }
  },

  deleteOrder: async (name: string): Promise<Order[]> => {
    try {
      const response = await fetch(`${API_URL}/${encodeURIComponent(name)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      
      if (!response.ok) throw new Error('Sipariş silinemedi');
      return await response.json();
    } catch (error) {
      console.error('Sipariş silme hatası:', error);
      throw error;
    }
  },

  getPersonalHistory: async (): Promise<PersonalOrderHistoryResponse> => {
    const response = await fetch(`${API_URL}/history/me`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Sipariş geçmişi yüklenemedi');
    return await response.json();
  },

  addFavoriteOrder: async (
    choices: OrderItem[],
    note?: string | null,
  ): Promise<FavoriteOrder[]> => {
    const response = await fetch(`${API_URL}/favorites`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ choices, note: note ?? null }),
    });
    if (!response.ok) throw new Error('Sipariş favoriye eklenemedi');
    return await response.json();
  },

  removeFavoriteOrder: async (favoriteId: number): Promise<FavoriteOrder[]> => {
    const response = await fetch(`${API_URL}/favorites/${favoriteId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error('Favori kaldırılamadı');
    return await response.json();
  },
};
