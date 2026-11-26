import type { Order, OrderItem } from "../types";

const orderTimestamp = (order: Order): number => {
  const value = Date.parse(order.updatedAt || order.createdAt);
  return Number.isNaN(value) ? 0 : value;
};

export const mergeOrderChoices = (choices: OrderItem[]): OrderItem[] => {
  const merged = new Map<string, OrderItem>();

  for (const choice of Array.isArray(choices) ? choices : []) {
    const item = typeof choice?.item === "string" ? choice.item.trim() : "";
    const quantity = Number(choice?.quantity);
    if (!item || !Number.isFinite(quantity) || quantity <= 0) continue;

    const current = merged.get(item);
    if (current) {
      current.quantity += quantity;
    } else {
      merged.set(item, {
        ...choice,
        item,
        quantity,
      });
    }
  }

  return Array.from(merged.values());
};

/**
 * SSE ve HTTP yanıtlarını özet ekranına taşımadan önce tekilleştirir.
 * Eski verilerde aynı kullanıcıya ait birden fazla aktif satır varsa yalnızca
 * en güncel satır kullanılır; aynı ürüne ait seçimler de tek satırda birleşir.
 */
export const normalizeOrdersSnapshot = (orders: unknown): Order[] => {
  if (!Array.isArray(orders)) return [];

  const byUser = new Map<string, Order>();

  for (const value of orders) {
    if (!value || typeof value !== "object") continue;
    const order = value as Order;
    const key = Number.isFinite(Number(order.userId))
      ? `id:${Number(order.userId)}`
      : `name:${String(order.name ?? "").toLocaleLowerCase("tr-TR")}`;
    const normalized = {
      ...order,
      choices: mergeOrderChoices(order.choices),
    };
    const current = byUser.get(key);

    if (!current || orderTimestamp(normalized) >= orderTimestamp(current)) {
      byUser.set(key, normalized);
    }
  }

  return Array.from(byUser.values());
};
