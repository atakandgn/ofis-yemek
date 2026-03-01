import { userRepo } from "../repositories/user.repo.js";
import { orderRepo } from "../repositories/order.repo.js";
import { historyRepo } from "../repositories/history.repo.js";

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
  },

  deleteUser(userId: number): void {
    const user = userRepo.findById(userId);
    if (!user) throw { status: 404, message: "Kullanıcı bulunamadı" };
    if (user.role === "admin")
      throw { status: 400, message: "Admin kullanıcı silinemez" };
    userRepo.delete(userId);
    orderRepo.deleteByUserId(userId);
  },

  getOrderHistory() {
    return historyRepo.getAll();
  },
};
