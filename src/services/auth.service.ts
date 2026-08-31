import { userRepo } from "../repositories/user.repo.js";
import { orderRepo } from "../repositories/order.repo.js";
import { hashPassword, comparePassword } from "../utils/password.js";
import { signToken } from "../utils/jwt.js";
import { publish } from "../realtime/sseHub.js";
import { gameBadgeService } from "./game-badge.service.js";
import {
  hasCompleteIdentity,
  validatePersonName,
} from "../utils/personName.js";

export interface RegisterInput {
  username: string;
  password: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface UpdateProfileInput {
  currentPassword: string;
  newUsername?: string;
  newPassword?: string;
  name?: string;
  surname?: string;
}

function identityValues(name: unknown, surname: unknown) {
  const validName = validatePersonName(name, "Ad");
  if (validName.valid === false) throw { status: 400, message: validName.error };
  const validSurname = validatePersonName(surname, "Soyad");
  if (validSurname.valid === false) {
    throw { status: 400, message: validSurname.error };
  }
  return { name: validName.value, surname: validSurname.value };
}

function userDto(user: NonNullable<ReturnType<typeof userRepo.findById>>) {
  if (!user) throw { status: 404, message: "Kullanıcı bulunamadı" };
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    surname: user.surname,
    profileComplete: hasCompleteIdentity(user),
    role: user.role,
    stats: { totalOrders: user.total_orders, totalSpent: user.total_spent },
    equippedBadge: gameBadgeService.getEquipped(user.id),
  };
}

export const authService = {
  register({ username, password }: RegisterInput): void {
    if (!username || !password)
      throw { status: 400, message: "Kullanıcı adı ve şifre gerekli" };
    if (username.length < 2)
      throw { status: 400, message: "Kullanıcı adı en az 2 karakter olmalı" };
    if (username.length > 30)
      throw { status: 400, message: "Kullanıcı adı en fazla 30 karakter olabilir" };
    if (password.length < 4)
      throw { status: 400, message: "Şifre en az 4 karakter olmalı" };

    const existing = userRepo.findByUsername(username);
    if (existing)
      throw { status: 400, message: "Bu kullanıcı adı zaten kullanılıyor" };

    const hashed = hashPassword(password);
    userRepo.create(username, hashed);
    publish("newUserRegistered", { username });
  },

  login({ username, password }: LoginInput) {
    const user = userRepo.findByUsername(username);
    if (!user) throw { status: 401, message: "Kullanıcı bulunamadı" };
    if (!comparePassword(password, user.password))
      throw { status: 401, message: "Şifre hatalı" };
    if (!user.approved)
      throw {
        status: 403,
        message: "Hesabınız henüz onaylanmadı. Admin onayı bekleniyor.",
      };

    const token = signToken({
      id: user.id,
      username: user.username,
      role: user.role,
    });
    return {
      token,
      user: userDto(user),
    };
  },

  getMe(userId: number) {
    const user = userRepo.findById(userId);
    if (!user) throw { status: 404, message: "Kullanıcı bulunamadı" };
    return userDto(user);
  },

  completeIdentity(userId: number, input: { name?: unknown; surname?: unknown }) {
    const user = userRepo.findById(userId);
    if (!user) throw { status: 404, message: "Kullanıcı bulunamadı" };
    if (hasCompleteIdentity(user)) {
      throw {
        status: 409,
        message: "Ad-soyad bilgisi profil ayarlarından değiştirilebilir",
      };
    }
    const identity = identityValues(input.name, input.surname);
    userRepo.updateIdentity(userId, identity.name, identity.surname);
    publish("userIdentityUpdated", {
      userId,
      ...identity,
      fullName: `${identity.name} ${identity.surname}`,
    });
    return { user: userDto(userRepo.findById(userId)!) };
  },

  updateProfile(
    userId: number,
    {
      currentPassword,
      newUsername,
      newPassword,
      name,
      surname,
    }: UpdateProfileInput,
  ) {
    const user = userRepo.findById(userId);
    if (!user) throw { status: 404, message: "Kullanıcı bulunamadı" };

    if (!currentPassword || !comparePassword(currentPassword, user.password)) {
      throw { status: 401, message: "Mevcut şifre hatalı" };
    }

    if (newUsername && newUsername !== user.username) {
      if (newUsername.length < 2)
        throw { status: 400, message: "Kullanıcı adı en az 2 karakter olmalı" };
      const conflict = userRepo.findByUsernameExcludingId(newUsername, userId);
      if (conflict)
        throw { status: 400, message: "Bu kullanıcı adı zaten kullanılıyor" };

      userRepo.updateUsername(userId, newUsername);
      orderRepo.updateUsername(userId, newUsername);
    }

    if (newPassword) {
      if (newPassword.length < 4)
        throw { status: 400, message: "Yeni şifre en az 4 karakter olmalı" };
      userRepo.updatePassword(userId, hashPassword(newPassword));
    }

    const nextIdentity = identityValues(
      name === undefined ? user.name : name,
      surname === undefined ? user.surname : surname,
    );
    const identityChanged =
      nextIdentity.name !== user.name || nextIdentity.surname !== user.surname;
    if (identityChanged) {
      userRepo.updateIdentity(userId, nextIdentity.name, nextIdentity.surname);
      publish("userIdentityUpdated", {
        userId,
        ...nextIdentity,
        fullName: `${nextIdentity.name} ${nextIdentity.surname}`,
      });
    }

    const updated = userRepo.findById(userId)!;
    const token = signToken({
      id: updated.id,
      username: updated.username,
      role: updated.role,
    });

    return {
      message: "Profil güncellendi",
      token,
      user: userDto(updated),
    };
  },
};
