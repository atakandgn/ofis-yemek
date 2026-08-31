import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../constants";
import { gameScoreService } from "../services/gameScoreService";
import type { GameBadge } from "../types";
import {
  PERSON_NAME_MAX_LENGTH,
  validatePersonName,
} from "../src/utils/personName";

const API_URL = API_BASE_URL;

const UserSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, token, updateProfile } = useAuth();

  const backPath = user?.role === "admin" ? "/admin" : "/";

  const [isDark] = useState(() => {
    if (typeof window !== "undefined") {
      return document.documentElement.classList.contains("dark");
    }
    return false;
  });

  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState(user?.username || "");
  const [name, setName] = useState(user?.name || "");
  const [surname, setSurname] = useState(user?.surname || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [badges, setBadges] = useState<GameBadge[]>([]);
  const [badgesLoading, setBadgesLoading] = useState(true);
  const [equippingBadgeId, setEquippingBadgeId] = useState<number | null | "none">("none");

  useEffect(() => {
    gameScoreService
      .getBadges()
      .then((result) => setBadges(result.badges))
      .catch(() => toast.error("Rozet koleksiyonu yüklenemedi"))
      .finally(() => setBadgesLoading(false));
  }, []);

  useEffect(() => {
    if (location.hash !== "#badges") return;
    const frame = window.requestAnimationFrame(() => {
      const badgeSection = document.getElementById("badges");
      if (!badgeSection) return;
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      badgeSection.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
      badgeSection.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.hash]);

  const handleEquipBadge = async (badgeId: number | null) => {
    if (!user || !token) return;
    setEquippingBadgeId(badgeId);
    try {
      const result = await gameScoreService.equipBadge(badgeId);
      setBadges((current) =>
        current.map((badge) => ({ ...badge, isEquipped: badge.id === badgeId })),
      );
      updateProfile(token, { ...user, equippedBadge: result.equippedBadge });
      toast.success(result.equippedBadge ? `${result.equippedBadge.name} takıldı` : "Baş harflerin kullanılacak");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Rozet değiştirilemedi");
    } finally {
      setEquippingBadgeId("none");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validName = validatePersonName(name, "Ad");
    const validSurname = validatePersonName(surname, "Soyad");
    if (!validName.valid || !validSurname.valid) {
      toast.error(
        validName.valid === false ? validName.error : validSurname.valid === false ? validSurname.error : "Ad-soyad geçersiz",
        { theme: isDark ? "dark" : "light" },
      );
      return;
    }

    if (!currentPassword) {
      toast.error("Mevcut şifrenizi girin", {
        theme: isDark ? "dark" : "light",
      });
      return;
    }

    if (newPassword && newPassword !== confirmPassword) {
      toast.error("Yeni şifreler eşleşmiyor", {
        theme: isDark ? "dark" : "light",
      });
      return;
    }

    if (newPassword && newPassword.length < 4) {
      toast.error("Yeni şifre en az 4 karakter olmalı", {
        theme: isDark ? "dark" : "light",
      });
      return;
    }

    if (
      !newPassword &&
      newUsername === user?.username &&
      validName.value === user?.name &&
      validSurname.value === user?.surname
    ) {
      toast.info("Değişiklik yapılmadı", { theme: isDark ? "dark" : "light" });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/auth/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newUsername: newUsername !== user?.username ? newUsername : undefined,
          newPassword: newPassword || undefined,
          name: validName.value,
          surname: validSurname.value,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Güncelleme başarısız");
      }

      // Update auth context with new token and user
      updateProfile(data.token, data.user);

      toast.success("Profiliniz başarıyla güncellendi! 🎉", {
        theme: isDark ? "dark" : "light",
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setTimeout(() => navigate(backPath), 1500);
    } catch (error: any) {
      toast.error(error.message || "Bir hata oluştu", {
        theme: isDark ? "dark" : "light",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen transition-colors duration-300 bg-slate-50 dark:bg-zinc-900">
      {/* Header */}
      <header className="bg-white/80 dark:bg-zinc-800/90 backdrop-blur-md border-b border-indigo-50 dark:border-zinc-700 sticky top-0 z-50 px-6 py-4 shadow-sm transition-colors duration-300">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(backPath)}
              className="p-2.5 bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-200 rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-900/30 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all"
              title="Geri Dön"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10 19l-7-7m0 0l7-7m-7 7h18"
                />
              </svg>
            </button>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-none">
                Hesap <span className="text-indigo-600">Ayarları</span>
              </h1>
              <p className="text-xs font-semibold text-slate-400 mt-0.5 uppercase tracking-wider">
                Profil Bilgileri
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-10">
        <form onSubmit={handleSubmit} className="space-y-8 animate-fade-in-up">
          {/* User Info Card */}
          <div className="bg-white dark:bg-zinc-800 rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-zinc-700 overflow-hidden transition-colors duration-300">
            {/* Profile Header */}
            <div className="p-6 bg-gradient-to-br from-indigo-600 to-violet-600 relative overflow-hidden">
              <div className="absolute top-0 right-0 -mr-8 -mt-8 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
              <div className="absolute bottom-0 left-0 -ml-6 -mb-6 w-24 h-24 bg-white/5 rounded-full blur-2xl" />
              <div className="relative flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-white text-2xl font-extrabold uppercase">
                  {user?.equippedBadge?.emoji ?? user?.username?.charAt(0) ?? "?"}
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-white">
                    {user?.username}
                  </h2>
                  <p className="text-indigo-200 text-sm font-medium mt-0.5">
                    {user?.role === "admin" ? "👑 Admin" : "👤 Kullanıcı"}
                  </p>
                  {user?.stats && (
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-xs text-indigo-200 bg-white/10 px-2 py-0.5 rounded-md">
                        📦 {user.stats.totalOrders} sipariş
                      </span>
                      <span className="text-xs text-indigo-200 bg-white/10 px-2 py-0.5 rounded-md">
                        💰 ₺{user.stats.totalSpent?.toFixed(0) || 0}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Kullanıcı Adı */}
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                  <span className="flex items-center gap-2">
                    <span className="w-1.5 h-5 bg-indigo-600 rounded-full" />
                    Kullanıcı Adı
                  </span>
                </label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-zinc-700 border border-slate-200 dark:border-zinc-600 rounded-xl text-slate-800 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                  placeholder="Yeni kullanıcı adı"
                  minLength={2}
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="profile-name" className="mb-2 block text-sm font-bold text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-2">
                      <span className="h-5 w-1.5 rounded-full bg-emerald-500" />
                      Ad
                    </span>
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    autoComplete="given-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={PERSON_NAME_MAX_LENGTH}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-medium text-slate-800 outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/50 dark:border-zinc-600 dark:bg-zinc-700 dark:text-white"
                    placeholder="Adınız"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="profile-surname" className="mb-2 block text-sm font-bold text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-2">
                      <span className="h-5 w-1.5 rounded-full bg-emerald-500" />
                      Soyad
                    </span>
                  </label>
                  <input
                    id="profile-surname"
                    type="text"
                    autoComplete="family-name"
                    value={surname}
                    onChange={(event) => setSurname(event.target.value)}
                    maxLength={PERSON_NAME_MAX_LENGTH}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-medium text-slate-800 outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/50 dark:border-zinc-600 dark:bg-zinc-700 dark:text-white"
                    placeholder="Soyadınız"
                    required
                  />
                </div>
                <p className="-mt-3 text-xs font-semibold text-slate-400 sm:col-span-2">
                  Yalnızca harf ve kelimeler arasında boşluk kullanılabilir.
                </p>
              </div>

              {/* Mevcut Şifre */}
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                  <span className="flex items-center gap-2">
                    <span className="w-1.5 h-5 bg-rose-500 rounded-full" />
                    Mevcut Şifre{" "}
                    <span className="text-rose-500 text-xs">(zorunlu)</span>
                  </span>
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPassword ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-4 py-3 pr-12 bg-slate-50 dark:bg-zinc-700 border border-slate-200 dark:border-zinc-600 rounded-xl text-slate-800 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                    placeholder="Mevcut şifrenizi girin"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 transition-colors"
                  >
                    {showCurrentPassword ? "🙈" : "👁️"}
                  </button>
                </div>
              </div>

              {/* Yeni Şifre */}
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                  <span className="flex items-center gap-2">
                    <span className="w-1.5 h-5 bg-violet-500 rounded-full" />
                    Yeni Şifre{" "}
                    <span className="text-slate-400 dark:text-zinc-500 text-xs">
                      (opsiyonel)
                    </span>
                  </span>
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-4 py-3 pr-12 bg-slate-50 dark:bg-zinc-700 border border-slate-200 dark:border-zinc-600 rounded-xl text-slate-800 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                    placeholder="Yeni şifre (boş bırakırsanız değişmez)"
                    minLength={4}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 transition-colors"
                  >
                    {showNewPassword ? "🙈" : "👁️"}
                  </button>
                </div>
              </div>

              {/* Yeni Şifre Tekrar */}
              {newPassword && (
                <div className="animate-fade-in-up">
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    <span className="flex items-center gap-2">
                      <span className="w-1.5 h-5 bg-violet-500 rounded-full" />
                      Yeni Şifre Tekrar
                    </span>
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={`w-full px-4 py-3 bg-slate-50 dark:bg-zinc-700 border rounded-xl text-slate-800 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all ${
                      confirmPassword && confirmPassword !== newPassword
                        ? "border-rose-400 dark:border-rose-500 focus:border-rose-500"
                        : confirmPassword && confirmPassword === newPassword
                          ? "border-emerald-400 dark:border-emerald-500 focus:border-emerald-500"
                          : "border-slate-200 dark:border-zinc-600 focus:border-indigo-500"
                    }`}
                    placeholder="Yeni şifreyi tekrar girin"
                  />
                  {confirmPassword && confirmPassword !== newPassword && (
                    <p className="text-rose-500 text-xs mt-1.5 font-medium">
                      Şifreler eşleşmiyor
                    </p>
                  )}
                  {confirmPassword && confirmPassword === newPassword && (
                    <p className="text-emerald-500 text-xs mt-1.5 font-medium">
                      ✓ Şifreler eşleşiyor
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <section
            id="badges"
            tabIndex={-1}
            className="scroll-mt-24 rounded-3xl border border-slate-100 bg-white p-6 shadow-xl shadow-slate-200/50 outline-none focus:ring-4 focus:ring-violet-200 dark:border-zinc-700 dark:bg-zinc-800 dark:shadow-none dark:focus:ring-violet-900"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-violet-500">Foody koleksiyonu</p>
                <h2 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">Rozetini seç</h2>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-zinc-400">Taktığın rozet sipariş avatarında baş harflerinin yerini alır.</p>
              </div>
              <span className="text-3xl">{user?.equippedBadge?.emoji ?? "🏅"}</span>
            </div>

            {badgesLoading ? (
              <p className="mt-5 text-sm font-semibold text-slate-400">Rozetler yükleniyor…</p>
            ) : (
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => void handleEquipBadge(null)}
                  disabled={equippingBadgeId !== "none"}
                  className={`rounded-2xl border p-4 text-left transition ${!user?.equippedBadge ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100 dark:bg-indigo-950/30 dark:ring-indigo-900" : "border-slate-200 hover:border-indigo-300 dark:border-zinc-700"}`}
                >
                  <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 font-black text-slate-600 dark:bg-zinc-700 dark:text-zinc-200">{user?.username.slice(0, 2).toLocaleUpperCase("tr-TR")}</span><div><p className="text-sm font-black text-slate-800 dark:text-white">Baş harflerimi kullan</p><p className="text-[10px] font-semibold text-slate-400">Rozeti kaldır</p></div></div>
                </button>
                {badges.map((badge) => (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={() => void handleEquipBadge(badge.id)}
                    disabled={equippingBadgeId !== "none"}
                    className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 ${badge.isEquipped ? "border-amber-400 bg-amber-50 ring-2 ring-amber-100 dark:bg-amber-950/20 dark:ring-amber-900" : "border-slate-200 hover:border-amber-300 dark:border-zinc-700"}`}
                  >
                    <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-violet-100 text-2xl dark:from-amber-900/40 dark:to-violet-900/40">{badge.emoji}</span><div className="min-w-0"><p className="truncate text-sm font-black text-slate-800 dark:text-white">{badge.name}</p><p className="truncate text-[10px] font-semibold text-slate-400">{badge.seasonLabel}{badge.rank ? ` · ${badge.rank}. sıra` : ""}</p></div></div>
                  </button>
                ))}
                {badges.length === 0 && <p className="sm:col-span-2 rounded-2xl bg-slate-50 p-4 text-center text-xs font-semibold text-slate-500 dark:bg-zinc-900 dark:text-zinc-400">Henüz rozetin yok. Günlük oyun hedeflerini tamamlayarak ilk rozetini kazanabilirsin.</p>}
              </div>
            )}
          </section>

          {/* Submit Buttons */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate(backPath)}
              className="flex-1 py-4 px-6 bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300 font-bold rounded-2xl hover:bg-slate-200 dark:hover:bg-zinc-600 transition-all"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !currentPassword}
              className="flex-[2] bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold py-4 px-6 rounded-2xl shadow-lg shadow-indigo-200 dark:shadow-none transition-all hover-lift disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
            >
              {isSubmitting ? (
                <>
                  <svg
                    className="animate-spin h-5 w-5 text-white"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Kaydediliyor...
                </>
              ) : (
                "Değişiklikleri Kaydet"
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default UserSettingsPage;
