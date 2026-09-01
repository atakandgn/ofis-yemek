import { userRepo } from "../repositories/user.repo.js";
import { orderRepo } from "../repositories/order.repo.js";
import { historyRepo } from "../repositories/history.repo.js";
import { hashPassword } from "../utils/password.js";
import { notificationService } from "./notification.service.js";
import { publish } from "../realtime/sseHub.js";
import { hasCompleteIdentity, validatePersonName } from "../utils/personName.js";

export const adminService = {
  getPendingUsers() {
    return userRepo.getPendingUsers().map((u) => ({
      id: u.id,
      username: u.username,
      createdAt: u.created_at,
    }));
  },

  getAllUsers() {
    return userRepo.getAllUsers().map((u) => ({
      id: u.id,
      username: u.username,
      name: u.name,
      surname: u.surname,
      profileComplete: hasCompleteIdentity(u),
      role: u.role,
      approved: u.approved === 1,
      createdAt: u.created_at,
      stats: { totalOrders: u.total_orders, totalSpent: u.total_spent },
    }));
  },

  approveUser(userId: number): void {
    const user = userRepo.findById(userId);
    if (!user) throw { status: 404, message: "Kullanıcı bulunamadı" };
    userRepo.approve(userId);
    notificationService.createSystem({
      title: "Hesabın onaylandı 🎉",
      message: "Foody Office'e hoş geldin! Artık sipariş, sohbet ve oyunlara katılabilirsin.",
      type: "success",
      targetUserId: userId,
    });
  },

  deleteUser(userId: number): void {
    const user = userRepo.findById(userId);
    if (!user) throw { status: 404, message: "Kullanıcı bulunamadı" };
    if (user.role === "admin")
      throw { status: 400, message: "Admin kullanıcı silinemez" };
    userRepo.delete(userId);
    orderRepo.deleteByUserId(userId);
  },

  updateUser(
    userId: number,
    data: {
      username?: string;
      name?: string;
      surname?: string;
      approved?: boolean;
      role?: string;
    },
  ): void {
    const user = userRepo.findById(userId);
    if (!user) throw { status: 404, message: "Kullanıcı bulunamadı" };
    let identity: { name: string; surname: string } | null = null;
    if (data.name !== undefined || data.surname !== undefined) {
      const validName = validatePersonName(
        data.name === undefined ? user.name : data.name,
        "Ad",
      );
      if (validName.valid === false) {
        throw { status: 400, message: validName.error };
      }
      const validSurname = validatePersonName(
        data.surname === undefined ? user.surname : data.surname,
        "Soyad",
      );
      if (validSurname.valid === false) {
        throw { status: 400, message: validSurname.error };
      }
      identity = { name: validName.value, surname: validSurname.value };
    }
    if (data.username !== undefined && data.username.trim()) {
      const conflict = userRepo.findByUsernameExcludingId(
        data.username.trim(),
        userId,
      );
      if (conflict)
        throw { status: 409, message: "Bu kullanıcı adı zaten kullanılıyor" };
      userRepo.updateUsername(userId, data.username.trim());
    }
    if (identity) {
      userRepo.updateIdentity(userId, identity.name, identity.surname);
      publish("userIdentityUpdated", {
        userId,
        ...identity,
        fullName: `${identity.name} ${identity.surname}`,
      });
    }
    if (data.approved !== undefined) {
      userRepo.setApproved(userId, data.approved);
    }
    if (data.role !== undefined && ["admin", "user"].includes(data.role)) {
      userRepo.setRole(userId, data.role);
    }
  },

  getOrderHistory() {
    return historyRepo.getAll();
  },

  updateUserPassword(userId: number, newPassword: string): void {
    if (!newPassword || newPassword.trim().length < 4)
      throw { status: 400, message: "Şifre en az 4 karakter olmalıdır" };
    const user = userRepo.findById(userId);
    if (!user) throw { status: 404, message: "Kullanıcı bulunamadı" };
    userRepo.updatePassword(userId, hashPassword(newPassword.trim()));
  },
};
