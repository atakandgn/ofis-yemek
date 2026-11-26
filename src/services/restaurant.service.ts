import {
  restaurantRepo,
  type Restaurant,
} from "../repositories/restaurant.repo.js";
import { menuRepo } from "../repositories/menu.repo.js";
import { publish } from "../realtime/sseHub.js";
import { notificationService } from "./notification.service.js";
import { notificationSettingsService } from "./notification-settings.service.js";

export const restaurantService = {
  getAll(): Restaurant[] {
    return restaurantRepo.getAll();
  },

  create(name: string): Restaurant {
    if (!name?.trim()) throw { status: 400, message: "Restoran adı gerekli" };
    const id = restaurantRepo.create(name.trim());
    return restaurantRepo.getAll().find((r) => r.id === id)!;
  },

  update(id: number, name: string): Restaurant {
    const existing = restaurantRepo.findById(id);
    if (!existing) throw { status: 404, message: "Restoran bulunamadı" };
    if (!name?.trim()) throw { status: 400, message: "Restoran adı gerekli" };
    restaurantRepo.update(id, name.trim());
    return restaurantRepo.getAll().find((r) => r.id === id)!;
  },

  activate(id: number): Restaurant[] {
    const existing = restaurantRepo.findById(id);
    if (!existing) throw { status: 404, message: "Restoran bulunamadı" };
    const current = restaurantRepo.getActive();
    if (current?.id === id) return restaurantRepo.getAll();

    restaurantRepo.activate(id);
    const restaurants = restaurantRepo.getAll();
    // Notify connected clients that the menu has changed
    publish("menuUpdated", { menu: menuRepo.getByActiveRestaurant() });
    if (notificationSettingsService.get().restaurantChangeEnabled) {
      notificationService.createSystem({
        title: "Restoran belli oldu 🏆",
        message: `Bugünün aktif restoranı ${existing.name}. Menüye göz atmayı unutma!`,
        type: "result",
      });
    }
    return restaurants;
  },

  delete(id: number): void {
    const existing = restaurantRepo.findById(id);
    if (!existing) throw { status: 404, message: "Restoran bulunamadı" };
    if (existing.is_active === 1) {
      throw {
        status: 400,
        message:
          "Aktif restoran silinemez. Önce başka bir restoranı aktifleştirin.",
      };
    }
    // Unassign all menu items (don't delete them)
    menuRepo.unassignFromRestaurant(id);
    restaurantRepo.delete(id);
  },
};
