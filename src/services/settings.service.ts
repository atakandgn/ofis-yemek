import { settingsRepo } from "../repositories/settings.repo.js";
import { menuRepo, type MenuItem } from "../repositories/menu.repo.js";
import { restaurantRepo } from "../repositories/restaurant.repo.js";
import {
  isOrderingAllowed,
  getNextOrderDate,
  type OrderingStatus,
} from "../utils/orderingRules.js";
import { publish } from "../realtime/sseHub.js";
import { notificationService } from "./notification.service.js";

export interface SettingsDto {
  orderStartTime: string;
  orderEndTime: string;
  isOrderingEnabled: boolean;
  orderDayMode: string;
  bossBattleEnabled: boolean;
}

export const settingsService = {
  getSettings(): SettingsDto & {
    nextOrderDate: string;
    orderStatus: OrderingStatus;
    activeRestaurantName: string | null;
  } {
    const s = settingsRepo.get();
    const activeRestaurant = restaurantRepo.getActive();
    return {
      orderStartTime: s.order_start_time,
      orderEndTime: s.order_end_time,
      isOrderingEnabled: s.is_ordering_enabled === 1,
      orderDayMode: s.order_day_mode,
      bossBattleEnabled: s.boss_battle_enabled === 1,
      nextOrderDate: getNextOrderDate().toISOString(),
      orderStatus: isOrderingAllowed(s),
      activeRestaurantName: activeRestaurant?.name ?? null,
    };
  },

  getOrderingStatus(): OrderingStatus {
    return isOrderingAllowed(settingsRepo.get());
  },

  updateSettings(input: Partial<SettingsDto>): SettingsDto {
    const current = settingsRepo.get();

    const newStartTime = input.orderStartTime ?? current.order_start_time;
    const newEndTime = input.orderEndTime ?? current.order_end_time;
    const newEnabled =
      input.isOrderingEnabled !== undefined
        ? input.isOrderingEnabled
          ? 1
          : 0
        : current.is_ordering_enabled;
    const newMode = input.orderDayMode ?? current.order_day_mode;
    const newBossBattleEnabled =
      input.bossBattleEnabled !== undefined
        ? input.bossBattleEnabled
          ? 1
          : 0
        : current.boss_battle_enabled;

    settingsRepo.update(
      newStartTime,
      newEndTime,
      newEnabled,
      newMode,
      newBossBattleEnabled,
    );

    const updated: SettingsDto = {
      orderStartTime: newStartTime,
      orderEndTime: newEndTime,
      isOrderingEnabled: newEnabled === 1,
      orderDayMode: newMode,
      bossBattleEnabled: newBossBattleEnabled === 1,
    };

    publish("settingsUpdated", {
      settings: updated,
      orderStatus: isOrderingAllowed(settingsRepo.get()),
    });

    if (current.is_ordering_enabled !== newEnabled) {
      notificationService.createSystem(
        newEnabled === 1
          ? {
              title: "Siparişler açıldı 🍽️",
              message: `Sipariş sistemi ${newStartTime}-${newEndTime} saatleri için açıldı. Menü seni bekliyor!`,
              type: "order",
            }
          : {
              title: "Siparişler kapandı ⏰",
              message: "Sipariş sistemi admin tarafından kapatıldı.",
              type: "warning",
            },
      );
    }
    return updated;
  },

  getMenu(activeOnly = true, restaurantId?: number): MenuItem[] {
    return menuRepo.getAll(activeOnly, restaurantId);
  },

  addMenuItem(name: string, price: number, restaurantId?: number): MenuItem {
    if (!name || price === undefined)
      throw { status: 400, message: "İsim ve fiyat gerekli" };
    const id = menuRepo.create(name, parseFloat(String(price)), restaurantId);
    const item: MenuItem = {
      id,
      name,
      price: parseFloat(String(price)),
      active: true,
      restaurantId: restaurantId ?? null,
    };
    publish("menuUpdated", { menu: menuRepo.getByActiveRestaurant() });
    return item;
  },

  updateMenuItem(
    menuId: number,
    body: { name?: string; price?: number; active?: boolean },
  ): MenuItem {
    const item = menuRepo.findById(menuId);
    if (!item) throw { status: 404, message: "Menü öğesi bulunamadı" };

    const newName = body.name ?? item.name;
    const newPrice =
      body.price !== undefined ? parseFloat(String(body.price)) : item.price;
    const newActive =
      body.active !== undefined ? (body.active ? 1 : 0) : item.active;

    menuRepo.update(menuId, newName, newPrice, newActive);
    publish("menuUpdated", { menu: menuRepo.getByActiveRestaurant() });

    const updatedRow = menuRepo.findById(menuId);
    return {
      id: menuId,
      name: newName,
      price: newPrice,
      active: newActive === 1,
      restaurantId: updatedRow?.restaurant_id ?? null,
    };
  },

  deleteMenuItem(menuId: number): void {
    menuRepo.delete(menuId);
    publish("menuUpdated", { menu: menuRepo.getByActiveRestaurant() });
  },
};
