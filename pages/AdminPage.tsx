import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { toast } from "react-toastify";
import {
  MenuItem,
  LeaderboardEntry,
  Restaurant,
  NotificationType,
} from "../types";
import PopConfirm from "../components/PopConfirm";
import TimeRangePicker from "../components/TimeRangePicker";
import { Input, Select } from "../components/ui/FormElements";
import { API_BASE_URL } from "../constants";
import AdminShell, { type AdminSection } from "../components/admin/AdminShell";
import AdminOverview from "../components/admin/AdminOverview";
import AdminReports from "../components/admin/AdminReports";
import AdminNotifications from "../components/admin/AdminNotifications";
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  DeleteIcon,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  Save,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Send,
  Trash,
  UserRound,
  X,
} from "lucide-react";
import { validatePersonName } from "../src/utils/personName";

const API_URL = API_BASE_URL;

function isOptionalIdentityValid(name: string, surname: string): boolean {
  if (!name.trim() && !surname.trim()) return true;
  return (
    validatePersonName(name, "Ad").valid &&
    validatePersonName(surname, "Soyad").valid
  );
}

interface PendingUser {
  id: number;
  username: string;
  createdAt: string;
}

interface UserData {
  id: number;
  username: string;
  name: string;
  surname: string;
  profileComplete: boolean;
  role: string;
  approved: boolean;
  createdAt: string;
  stats: { totalOrders: number; totalSpent: number };
}

interface OrderHistory {
  id: number;
  date: string;
  orders: any[];
  totalAmount: number;
  totalItems: number;
}

interface NotificationTemplate {
  label: string;
  emoji: string;
  title: string;
  message: string;
  type: NotificationType;
}

interface NotificationAutomationSettings {
  paymentReminderEnabled: boolean;
  paymentReminderIntervalMinutes: number;
  gameReminderEnabled: boolean;
  gameReminderTime: string;
  restaurantChangeEnabled: boolean;
  orderCutoffEnabled: boolean;
  orderCutoffMinutes: number;
  voteReminderEnabled: boolean;
  voteReminderMinutes: number;
  paymentConfirmationEnabled: boolean;
}

const DEFAULT_NOTIFICATION_SETTINGS: NotificationAutomationSettings = {
  paymentReminderEnabled: true,
  paymentReminderIntervalMinutes: 15,
  gameReminderEnabled: true,
  gameReminderTime: "10:00",
  restaurantChangeEnabled: true,
  orderCutoffEnabled: true,
  orderCutoffMinutes: 15,
  voteReminderEnabled: true,
  voteReminderMinutes: 90,
  paymentConfirmationEnabled: true,
};

const NOTIFICATION_TEMPLATES: NotificationTemplate[] = [
  {
    label: "Sipariş açıldı",
    emoji: "🍽️",
    title: "Siparişler açıldı",
    message: "Menü hazır! Sipariş saatini kaçırmadan seçimini yapabilirsin.",
    type: "order",
  },
  {
    label: "Son 15 dakika",
    emoji: "⏰",
    title: "Sipariş için son 15 dakika",
    message: "Mutfak kapıları kapanmadan siparişini tamamlamayı unutma!",
    type: "warning",
  },
  {
    label: "Ödeme hatırlatması",
    emoji: "💳",
    title: "Ödeme hatırlatması",
    message: "Sipariş ödemen bekliyor. Uygun olduğunda ödeme panelini kullanabilirsin.",
    type: "payment",
  },
  {
    label: "Restoran sonucu",
    emoji: "🏆",
    title: "Restoran belli oldu",
    message: "Oylama tamamlandı. Aktif restoran ve menü sipariş ekranında seni bekliyor!",
    type: "result",
  },
];

const AdminPage: React.FC = () => {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSection = searchParams.get("section");
  const validSections: AdminSection[] = [
    "overview",
    "users",
    "menu",
    "notifications",
    "settings",
    "reports",
  ];
  const activeTab: AdminSection = validSections.includes(
    requestedSection as AdminSection,
  )
    ? (requestedSection as AdminSection)
    : "overview";
  const setActiveTab = (section: AdminSection) => {
    setSearchParams({ section });
  };

  useEffect(() => {
    if (!validSections.includes(requestedSection as AdminSection)) {
      setSearchParams({ section: "overview" }, { replace: true });
    }
  }, [requestedSection, setSearchParams]);
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [allUsers, setAllUsers] = useState<UserData[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orderHistory, setOrderHistory] = useState<OrderHistory[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<
    number | null
  >(null);
  const [newRestaurantName, setNewRestaurantName] = useState("");
  const [editingRestaurantId, setEditingRestaurantId] = useState<number | null>(
    null,
  );
  const [editingRestaurantName, setEditingRestaurantName] = useState("");
  const [allMenuItems, setAllMenuItems] = useState<MenuItem[]>([]); // unfiltered, for restaurant tab
  const [menuSearchFilter, setMenuSearchFilter] = useState("");
  const [menuStatusFilter, setMenuStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [menuRestaurantFilter, setMenuRestaurantFilter] = useState<number | "">("");
  const [settings, setSettings] = useState({
    orderStartTime: "09:00",
    orderEndTime: "11:30",
    isOrderingEnabled: true,
    orderDayMode: "always",
    bossBattleEnabled: true,
  });
  const [notificationSettings, setNotificationSettings] =
    useState<NotificationAutomationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [notificationSettingsSaving, setNotificationSettingsSaving] =
    useState(false);
  const [newMenuItem, setNewMenuItem] = useState<{
    name: string;
    price: string;
    restaurantId?: number;
  }>({ name: "", price: "" });
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editingUser, setEditingUser] = useState<{
    id: number;
    username: string;
    name: string;
    surname: string;
    approved: boolean;
    role: string;
    newPassword: string;
    showPassword: boolean;
  } | null>(null);
  const [userUpdateSaving, setUserUpdateSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notificationSending, setNotificationSending] = useState(false);
  const [notificationDraft, setNotificationDraft] = useState<{
    title: string;
    message: string;
    type: NotificationType;
    targetUserId: string;
  }>({
    title: "",
    message: "",
    type: "info",
    targetUserId: "",
  });
  const [openAssignDropdown, setOpenAssignDropdown] = useState<number | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"all" | "admin" | "user">("all");
  const [userStatusFilter, setUserStatusFilter] = useState<"all" | "approved" | "pending">("all");
  const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0);

  useEffect(() => {
    if (!editingUser && !editingItem) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setEditingUser(null);
        setEditingItem(null);
      }
    };
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", close);
    };
  }, [editingItem, editingUser]);

  useEffect(() => {
    if (!user || user.role !== "admin") {
      navigate("/");
      return;
    }
    loadData();

    // SSE bağlantısı - gerçek zamanlı bildirimler
    const sseUrl = token ? `${API_URL}/events?token=${token}` : null;
    if (!sseUrl) return;

    const eventSource = new EventSource(sseUrl);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === "newUserRegistered") {
          toast.info(`👤 Yeni kullanıcı kaydı: ${data.username}`, {
            position: "top-right",
            autoClose: 8000,
            icon: (
              <span role="img" aria-label="new">
                🆕
              </span>
            ),
          });
          // Kullanıcı listesini yeniden yükle
          loadData();
        } else if (
          data.type === "orderSaved" ||
          data.type === "orderDeleted" ||
          data.type === "ordersArchived" ||
          data.type === "paymentStatusUpdated" ||
          data.type === "menuUpdated"
        ) {
          // Sipariş değişikliklerinde de güncelle
          loadData();
        } else if (data.type === "settingsUpdated") {
          loadData();
        }
      } catch (error) {
        console.error("Admin SSE mesaj hatası:", error);
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [user, navigate, token]);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const loadData = async (restaurantIdOverride?: number | null) => {
    try {
      const rid =
        restaurantIdOverride !== undefined
          ? restaurantIdOverride
          : selectedRestaurantId;
      const menuUrl =
        rid != null
          ? `${API_URL}/admin/menu?restaurantId=${rid}`
          : `${API_URL}/admin/menu`;
      const [
        pendingRes,
        usersRes,
        menuRes,
        settingsRes,
        historyRes,
        restaurantsRes,
        notificationSettingsRes,
      ] = await Promise.all([
        fetch(`${API_URL}/admin/pending-users`, { headers: authHeaders }),
        fetch(`${API_URL}/admin/users`, { headers: authHeaders }),
        fetch(menuUrl, { headers: authHeaders }),
        fetch(`${API_URL}/settings`, { headers: authHeaders }),
        fetch(`${API_URL}/admin/order-history`, { headers: authHeaders }),
        fetch(`${API_URL}/admin/restaurants`, { headers: authHeaders }),
        fetch(`${API_URL}/admin/notification-settings`, {
          headers: authHeaders,
        }),
      ]);

      if (pendingRes.ok) setPendingUsers(await pendingRes.json());
      if (usersRes.ok) setAllUsers(await usersRes.json());
      if (menuRes.ok) setMenu(await menuRes.json());
      if (settingsRes.ok) {
        const s = await settingsRes.json();
        setSettings({
          orderStartTime: s.orderStartTime || "09:00",
          orderEndTime: s.orderEndTime || "11:30",
          isOrderingEnabled: s.isOrderingEnabled ?? true,
          orderDayMode: s.orderDayMode || "always",
          bossBattleEnabled: s.bossBattleEnabled ?? true,
        });
      }
      if (historyRes.ok) setOrderHistory(await historyRes.json());
      if (restaurantsRes.ok) {
        const data = await restaurantsRes.json();
        setRestaurants(data.restaurants ?? []);
      }
      if (notificationSettingsRes.ok) {
        setNotificationSettings(await notificationSettingsRes.json());
      }

      // Load all menu items unfiltered for restaurant assignment panel
      const allMenuRes = await fetch(`${API_URL}/admin/menu`, {
        headers: authHeaders,
      });
      if (allMenuRes.ok) setAllMenuItems(await allMenuRes.json());
      setDashboardRefreshKey((current) => current + 1);
    } catch (error) {
      console.error("Veri yükleme hatası:", error);
    }
  };

  const approveUser = async (id: number) => {
    try {
      const res = await fetch(`${API_URL}/admin/approve-user/${id}`, {
        method: "POST",
        headers: authHeaders,
      });
      if (res.ok) {
        toast.success("Kullanıcı onaylandı");
        loadData();
      }
    } catch (error) {
      toast.error("Onaylama hatası");
    }
  };

  const deleteUser = async (id: number) => {
    try {
      const res = await fetch(`${API_URL}/admin/user/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (res.ok) {
        toast.success("Kullanıcı silindi");
        loadData();
      }
    } catch (error) {
      toast.error("Silme hatası");
    }
  };

  const updateUser = async () => {
    if (!editingUser) return;
    const normalizedUsername = editingUser.username.trim();
    if (normalizedUsername.length < 2) {
      toast.error("Kullanıcı adı en az 2 karakter olmalıdır");
      return;
    }
    const hasIdentityInput = Boolean(
      editingUser.name.trim() || editingUser.surname.trim(),
    );
    const validName = hasIdentityInput
      ? validatePersonName(editingUser.name, "Ad")
      : null;
    const validSurname = hasIdentityInput
      ? validatePersonName(editingUser.surname, "Soyad")
      : null;
    if (
      (validName && validName.valid === false) ||
      (validSurname && validSurname.valid === false)
    ) {
      toast.error(
        validName?.valid === false
          ? validName.error
          : validSurname?.valid === false
            ? validSurname.error
            : "Ad-soyad geçersiz",
      );
      return;
    }
    if (editingUser.newPassword && editingUser.newPassword.trim().length < 4) {
      toast.error("Yeni şifre en az 4 karakter olmalıdır");
      return;
    }
    setUserUpdateSaving(true);
    try {
      const res = await fetch(`${API_URL}/admin/user/${editingUser.id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          username: normalizedUsername,
          approved: editingUser.approved,
          role: editingUser.role,
          ...(validName?.valid && validSurname?.valid
            ? { name: validName.value, surname: validSurname.value }
            : {}),
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast.error(err.message || "Güncelleme hatası");
        return;
      }

      if (editingUser.newPassword.trim()) {
        const pwRes = await fetch(`${API_URL}/admin/user/${editingUser.id}/password`, {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({ password: editingUser.newPassword.trim() }),
        });
        if (!pwRes.ok) {
          const err = await pwRes.json();
          toast.error(err.error || err.message || "Şifre güncelleme hatası");
          return;
        }
      }

      toast.success("Kullanıcı güncellendi");
      setEditingUser(null);
      loadData();
    } catch {
      toast.error("Güncelleme hatası");
    } finally {
      setUserUpdateSaving(false);
    }
  };

  const addMenuItem = async () => {
    if (!newMenuItem.name || !newMenuItem.price) {
      toast.error("İsim ve fiyat gerekli");
      return;
    }
    try {
      // Use the selected restaurant in the left panel, or the dropdown in the form
      const rId = selectedRestaurantId ?? newMenuItem.restaurantId ?? undefined;
      const res = await fetch(`${API_URL}/admin/menu`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          name: newMenuItem.name,
          price: parseFloat(newMenuItem.price),
          ...(rId !== undefined ? { restaurantId: rId } : {}),
        }),
      });
      if (res.ok) {
        toast.success("Menü öğesi eklendi");
        setNewMenuItem({ name: "", price: "" });
        loadData();
      }
    } catch (error) {
      toast.error("Ekleme hatası");
    }
  };

  const updateMenuItem = async (item: MenuItem) => {
    try {
      const res = await fetch(`${API_URL}/admin/menu/${item.id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify(item),
      });
      if (res.ok) {
        toast.success("Menü güncellendi");
        setEditingItem(null);
        loadData();
      }
    } catch (error) {
      toast.error("Güncelleme hatası");
    }
  };

  const deleteMenuItem = async (id: number) => {
    try {
      const res = await fetch(`${API_URL}/admin/menu/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (res.ok) {
        toast.success("Menü öğesi silindi");
        loadData();
      }
    } catch (error) {
      toast.error("Silme hatası");
    }
  };

  const addRestaurant = async () => {
    if (!newRestaurantName.trim()) {
      toast.error("Restoran adı gerekli");
      return;
    }
    try {
      const res = await fetch(`${API_URL}/admin/restaurants`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ name: newRestaurantName.trim() }),
      });
      if (res.ok) {
        toast.success("Restoran eklendi");
        setNewRestaurantName("");
        loadData();
      } else {
        const err = await res.json();
        toast.error(err.message || "Ekleme hatası");
      }
    } catch {
      toast.error("Ekleme hatası");
    }
  };

  const updateRestaurant = async (id: number) => {
    if (!editingRestaurantName.trim()) {
      toast.error("Restoran adı gerekli");
      return;
    }
    try {
      const res = await fetch(`${API_URL}/admin/restaurants/${id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({ name: editingRestaurantName.trim() }),
      });
      if (res.ok) {
        toast.success("Restoran güncellendi");
        setEditingRestaurantId(null);
        setEditingRestaurantName("");
        loadData();
      } else {
        const err = await res.json();
        toast.error(err.message || "Güncelleme hatası");
      }
    } catch {
      toast.error("Güncelleme hatası");
    }
  };

  const activateRestaurant = async (id: number) => {
    try {
      const res = await fetch(`${API_URL}/admin/restaurants/${id}/activate`, {
        method: "POST",
        headers: authHeaders,
      });
      if (res.ok) {
        toast.success("Restoran aktifleştirildi");
        loadData();
      } else {
        const err = await res.json();
        toast.error(err.message || "Aktivasyon hatası");
      }
    } catch {
      toast.error("Aktivasyon hatası");
    }
  };

  const deleteRestaurant = async (id: number) => {
    try {
      const res = await fetch(`${API_URL}/admin/restaurants/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (res.ok) {
        toast.success("Restoran silindi");
        loadData();
      } else {
        const err = await res.json();
        toast.error(err.message || "Silme hatası");
      }
    } catch {
      toast.error("Silme hatası");
    }
  };

  const assignItemToRestaurant = async (
    menuItemId: number,
    restaurantId: number | null,
  ) => {
    try {
      const res = await fetch(
        `${API_URL}/admin/menu/${menuItemId}/assign-restaurant`,
        {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({ restaurantId }),
        },
      );
      if (res.ok) {
        toast.success(
          restaurantId ? "Ürün restorana atandı" : "Ürün ataması kaldırıldı",
        );
        loadData();
      } else {
        const err = await res.json();
        toast.error(err.message || "Atama hatası");
      }
    } catch {
      toast.error("Atama hatası");
    }
  };

  const saveSettings = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/settings`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        toast.success("Ayarlar kaydedildi");
      }
    } catch (error) {
      toast.error("Kaydetme hatası");
    }
    setLoading(false);
  };

  const saveNotificationSettings = async () => {
    setNotificationSettingsSaving(true);
    try {
      const res = await fetch(`${API_URL}/admin/notification-settings`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify(notificationSettings),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || data.message || "Bildirim ayarları kaydedilemedi");
        return;
      }
      setNotificationSettings(data);
      toast.success("Otomatik bildirim ayarları kaydedildi");
    } catch {
      toast.error("Bildirim ayarları kaydedilemedi");
    } finally {
      setNotificationSettingsSaving(false);
    }
  };

  const archiveOrders = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/archive-orders`, {
        method: "POST",
        headers: authHeaders,
      });
      if (res.ok) {
        toast.success("Siparişler arşivlendi");
        loadData();
      }
    } catch (error) {
      toast.error("Arşivleme hatası");
    }
  };

  if (!user || user.role !== "admin") return null;

  const filteredUsers = allUsers.filter((candidate) => {
    const searchableIdentity = `${candidate.username} ${candidate.name} ${candidate.surname}`;
    const matchesSearch = searchableIdentity
      .toLocaleLowerCase("tr-TR")
      .includes(userSearch.trim().toLocaleLowerCase("tr-TR"));
    const matchesRole = userRoleFilter === "all" || candidate.role === userRoleFilter;
    const matchesStatus =
      userStatusFilter === "all" ||
      (userStatusFilter === "approved" ? candidate.approved : !candidate.approved);
    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <AdminShell
      activeSection={activeTab}
      onSectionChange={setActiveTab}
      pendingCount={pendingUsers.length}
      username={user.username}
      onOrders={() => navigate("/")}
      onAccount={() => navigate("/settings")}
      onLogout={logout}
    >
      {/* Header */}
      <header className="hidden">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-rose-500 to-orange-500 rounded-xl flex items-center justify-center text-white">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800 dark:text-white">
                Admin Panel
              </h1>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Hoş geldin, {user.username}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/")}
              className="px-4 py-2 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg font-medium hover:bg-indigo-200 dark:hover:bg-indigo-900/30 transition-colors flex items-center gap-2"
            >
              <ShoppingBag size={18} />
              <span>Siparişlere Dön</span>
            </button>
            <button
              onClick={() => navigate("/settings")}
              className="px-4 py-2 bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300 rounded-lg font-medium hover:bg-slate-200 dark:hover:bg-zinc-600 transition-colors flex items-center gap-2"
              title="Hesap Ayarları"
            >
              <Settings size={18} />
              <span>Hesabım</span>
            </button>
            <button
              onClick={logout}
              className="px-4 py-2 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-lg font-medium hover:bg-rose-200 dark:hover:bg-rose-900/50 transition-colors flex items-center gap-2"
            >
              <LogOut size={18} />
              <span>Çıkış Yap</span>
            </button>
          </div>
        </div>
      </header>

      <div>
        {/* Tabs */}
        <div className="hidden">
          {[
            {
              id: "users",
              label: "👥 Kullanıcılar",
              badge: pendingUsers.length,
            },
            { id: "menu", label: "🍽️ Menü & Restoranlar" },
            { id: "settings", label: "⚙️ Ayarlar" },
            { id: "history", label: "📊 Sipariş Geçmişi" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-5 py-3 rounded-xl font-bold text-sm whitespace-nowrap transition-all flex items-center gap-2 ${
                activeTab === tab.id
                  ? "bg-indigo-600 text-white shadow-lg"
                  : "bg-white dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-indigo-800 dark:hover:bg-zinc-700"
              }`}
            >
              {tab.label}
              {tab.badge ? (
                <span className="px-2 py-0.5 bg-rose-500 text-white text-xs rounded-full">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {activeTab === "overview" && <AdminOverview refreshKey={dashboardRefreshKey} />}

        {activeTab === "notifications" && token && (
          <AdminNotifications
            token={token}
            users={allUsers}
            settings={notificationSettings}
            onSettingsChange={setNotificationSettings}
            onSaveSettings={saveNotificationSettings}
            settingsSaving={notificationSettingsSaving}
          />
        )}

        {activeTab === "reports" && <AdminReports refreshKey={dashboardRefreshKey} />}

        {/* Users Tab */}
        {activeTab === "users" && (
          <div className="space-y-6">
            {/* Pending Users */}
            {pendingUsers.length > 0 && (
              <div data-tour="users-pending" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
                <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                  <span className="w-3 h-3 bg-amber-500 rounded-full animate-pulse"></span>
                  Onay Bekleyen Kullanıcılar ({pendingUsers.length})
                </h2>
                <div className="space-y-3">
                  {pendingUsers.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between p-4 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-100 dark:border-amber-900/30"
                    >
                      <div>
                        <p className="font-bold text-slate-800 dark:text-white">
                          {u.username}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400">
                          {new Date(u.createdAt).toLocaleString("tr-TR")}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => approveUser(u.id)}
                          className="px-4 py-2 bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600 transition-colors"
                        >
                          ✓ Onayla
                        </button>
                        <PopConfirm
                          title="Kullanıcıyı reddetmek istediğinize emin misiniz?"
                          description={`${u.username} kalıcı olarak silinecektir.`}
                          onConfirm={() => deleteUser(u.id)}
                          confirmText="Reddet"
                          variant="danger"
                        >
                          <button className="px-4 py-2 bg-rose-500 text-white rounded-lg font-medium hover:bg-rose-600 transition-colors">
                            ✕ Reddet
                          </button>
                        </PopConfirm>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* All Users */}
            <div data-tour="users-directory" className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
              <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 dark:border-zinc-800 lg:flex-row lg:items-end lg:justify-between">
                <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-500">Ekip dizini</p><h2 className="mt-1 text-lg font-black text-slate-900 dark:text-white">Tüm kullanıcılar</h2><p className="mt-1 text-xs font-medium text-slate-500 dark:text-zinc-400">{filteredUsers.length} / {allUsers.length} kullanıcı gösteriliyor</p></div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder="Kullanıcı ara…" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-800" />
                  <select value={userRoleFilter} onChange={(event) => setUserRoleFilter(event.target.value as typeof userRoleFilter)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold outline-none dark:border-zinc-700 dark:bg-zinc-800"><option value="all">Tüm roller</option><option value="admin">Admin</option><option value="user">Kullanıcı</option></select>
                  <select value={userStatusFilter} onChange={(event) => setUserStatusFilter(event.target.value as typeof userStatusFilter)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold outline-none dark:border-zinc-700 dark:bg-zinc-800"><option value="all">Tüm durumlar</option><option value="approved">Aktif</option><option value="pending">Bekliyor</option></select>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 md:hidden">{[{ label: "Toplam", value: allUsers.length }, { label: "Aktif", value: allUsers.filter((item) => item.approved).length }, { label: "Admin", value: allUsers.filter((item) => item.role === "admin").length }].map((stat) => <div key={stat.label} className="rounded-2xl bg-slate-50 p-3 text-center dark:bg-zinc-800"><p className="text-lg font-black text-indigo-600 dark:text-indigo-300">{stat.value}</p><p className="text-[9px] font-bold uppercase text-slate-400">{stat.label}</p></div>)}</div>

              <div className="mt-4 space-y-3 md:hidden">
                {filteredUsers.map((candidate) => <article key={candidate.id} className="rounded-2xl border border-slate-200 p-4 dark:border-zinc-800"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-sm font-black text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300">{candidate.username.slice(0, 2).toLocaleUpperCase("tr-TR")}</span><div className="min-w-0"><p className="truncate text-sm font-black">{candidate.username}</p>{candidate.profileComplete && <p className="truncate text-[10px] font-semibold text-slate-500 dark:text-zinc-400">{candidate.name} {candidate.surname}</p>}<p className="mt-0.5 text-[10px] font-semibold text-slate-400">{candidate.role === "admin" ? "Admin" : "Kullanıcı"} · {candidate.approved ? "Aktif" : "Onay bekliyor"}</p></div></div><button type="button" onClick={() => setEditingUser({ id: candidate.id, username: candidate.username, name: candidate.name, surname: candidate.surname, approved: candidate.approved, role: candidate.role, newPassword: "", showPassword: false })} className="rounded-xl bg-slate-100 px-3 py-2 text-[10px] font-black text-indigo-600 dark:bg-zinc-800 dark:text-indigo-300">Düzenle</button></div><div className="mt-3 flex gap-2 text-[10px] font-bold text-slate-500"><span className="rounded-lg bg-slate-50 px-2 py-1 dark:bg-zinc-800">{candidate.stats.totalOrders} sipariş</span><span className="rounded-lg bg-slate-50 px-2 py-1 dark:bg-zinc-800">₺{candidate.stats.totalSpent.toLocaleString("tr-TR")}</span></div></article>)}
              </div>
              <div className="overflow-x-auto">
                <table className="mt-4 hidden w-full md:table">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-zinc-700">
                      <th className="text-left py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Kullanıcı
                      </th>
                      <th className="text-center py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Rol
                      </th>
                      <th className="text-center py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Durum
                      </th>
                      <th className="text-center py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Siparişler
                      </th>
                      <th className="text-center py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Harcama
                      </th>
                      <th className="text-center py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Aksiyon
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr
                        key={u.id}
                        className="border-b border-slate-100 dark:border-zinc-800"
                      >
                        {editingUser?.id === u.id && false ? (
                          /* ── Inline edit row ── */
                          <td colSpan={6} className="py-2 px-4">
                            <div className="flex items-center gap-4 bg-slate-50 dark:bg-zinc-700/50 border border-slate-200 dark:border-zinc-600 rounded-xl px-4 py-3">
                              {/* Username field */}
                              <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-zinc-500 tracking-wider">
                                    Kullanıcı Adı
                                  </span>
                                  <span
                                    className={`text-[10px] font-semibold tabular-nums ${editingUser?.username?.replace(/\s/g, "").length >= 25 ? "text-rose-400" : "text-slate-400 dark:text-zinc-500"}`}
                                  >
                                    {
                                      editingUser?.username?.replace(/\s/g, "")
                                        .length
                                    }
                                    /25
                                  </span>
                                </div>
                                <input
                                  type="text"
                                  value={editingUser?.username}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val.replace(/\s/g, "").length <= 25)
                                      setEditingUser({
                                        ...editingUser,
                                        username: val,
                                      });
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") updateUser();
                                    if (e.key === "Escape")
                                      setEditingUser(null);
                                  }}
                                  className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                  autoFocus
                                />
                              </div>

                              {/* Divider */}
                              <div className="h-10 w-px bg-slate-200 dark:bg-zinc-600 shrink-0" />

                              {/* Status toggle */}
                              <div className="flex flex-col gap-1.5 shrink-0">
                                <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-zinc-500 tracking-wider">
                                  Durum
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingUser({
                                      ...editingUser,
                                      approved: !editingUser.approved,
                                    })
                                  }
                                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-semibold transition-colors w-20 justify-center ${
                                    editingUser?.approved
                                      ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                                      : "bg-slate-100 dark:bg-zinc-700 border-slate-200 dark:border-zinc-600 text-slate-500 dark:text-zinc-400"
                                  }`}
                                >
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${editingUser?.approved ? "bg-emerald-500" : "bg-slate-400"}`}
                                  />
                                  <span>
                                    {editingUser?.approved ? "Aktif" : "Pasif"}
                                  </span>
                                </button>
                              </div>

                              {/* Divider */}
                              <div className="h-10 w-px bg-slate-200 dark:bg-zinc-600 shrink-0" />

                              {/* Role toggle */}
                              <div className="flex flex-col gap-1.5 shrink-0">
                                <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-zinc-500 tracking-wider">
                                  Rol
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingUser({
                                      ...editingUser,
                                      role:
                                        editingUser?.role === "admin"
                                          ? "user"
                                          : "admin",
                                    })
                                  }
                                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-semibold transition-colors w-28 justify-center ${
                                    editingUser?.role === "admin"
                                      ? "bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300"
                                      : "bg-slate-100 dark:bg-zinc-700 border-slate-200 dark:border-zinc-600 text-slate-500 dark:text-zinc-400"
                                  }`}
                                >
                                  <span className="text-base leading-none">
                                    {editingUser?.role === "admin" ? "👑" : "👤"}
                                  </span>
                                  <span>
                                    {" "}
                                    {editingUser?.role === "admin"
                                      ? "Admin"
                                      : "Kullanıcı"}
                                  </span>
                                </button>
                              </div>

                              {/* Divider */}
                              <div className="h-10 w-px bg-slate-200 dark:bg-zinc-600 shrink-0" />

                              {/* New Password */}
                              <div className="flex flex-col gap-1 min-w-[160px]">
                                <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-zinc-500 tracking-wider">
                                  Yeni Şifre
                                </span>
                                <div className="relative flex items-center">
                                  <input
                                    type={editingUser?.showPassword ? "text" : "password"}
                                    value={editingUser?.newPassword}
                                    onChange={(e) =>
                                      setEditingUser({ ...editingUser, newPassword: e.target.value })
                                    }
                                    placeholder="Değiştirmek için yaz…"
                                    autoComplete="new-password"
                                    className="w-full px-3 py-2 pr-8 text-sm rounded-lg border border-slate-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 placeholder:text-slate-300 dark:placeholder:text-zinc-600"
                                  />
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() =>
                                      setEditingUser({ ...editingUser, showPassword: !editingUser?.showPassword })
                                    }
                                    className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300"
                                  >
                                    {editingUser?.showPassword ? (
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                                        <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                                      </svg>
                                    ) : (
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                                        <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.064 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                                      </svg>
                                    )}
                                  </button>
                                </div>
                              </div>

                              {/* Divider */}
                              <div className="h-10 w-px bg-slate-200 dark:bg-zinc-600 shrink-0" />

                              {/* Actions */}
                              <div className="flex flex-col gap-1.5 shrink-0 ml-auto">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                                  İşlem
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={updateUser}
                                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-bold transition-colors flex items-center gap-1.5"
                                  >
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-4 w-4"
                                      viewBox="0 0 20 20"
                                      fill="currentColor"
                                    >
                                      <path
                                        fillRule="evenodd"
                                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                        clipRule="evenodd"
                                      />
                                    </svg>
                                    Kaydet
                                  </button>
                                  <button
                                    onClick={() => setEditingUser(null)}
                                    className="px-4 py-2 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-600 text-slate-600 dark:text-zinc-300 rounded-lg text-sm font-bold hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
                                  >
                                    İptal
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>
                        ) : (
                          <>
                            <td className="text-left py-3 px-4 font-medium text-slate-800 dark:text-white">
                              <span className="block">{u.username}</span>
                              {u.profileComplete && <span className="mt-0.5 block text-[10px] font-semibold text-slate-400">{u.name} {u.surname}</span>}
                            </td>
                            <td className="text-center py-3 px-4">
                              <span
                                className={`p-2 rounded-lg text-xs font-bold ${
                                  u.role === "admin"
                                    ? "bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400"
                                    : "bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300"
                                }`}
                              >
                                {u.role === "admin" ? "Admin" : "Kullanıcı"}
                              </span>
                            </td>
                            <td className="text-center py-3 px-4">
                              <span
                                className={`px-2 py-1 rounded-lg text-xs font-bold ${
                                  u.approved
                                    ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
                                    : "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
                                }`}
                              >
                                {u.approved ? "Aktif" : "Bekliyor"}
                              </span>
                            </td>
                            <td className="text-center py-3 px-4 text-slate-600 dark:text-zinc-300">
                              {u.stats?.totalOrders || 0}
                            </td>
                            <td className="text-center py-3 px-4 text-slate-600 dark:text-zinc-300">
                              ₺{u.stats?.totalSpent || 0}
                            </td>
                            <td className="text-center py-3 px-4">
                              <div className="flex flex-wrap items-center justify-center gap-2">
                                <button
                                  onClick={() =>
                                    setEditingUser({
                                      id: u.id,
                                      username: u.username,
                                      name: u.name,
                                      surname: u.surname,
                                      approved: u.approved,
                                      role: u.role,
                                      newPassword: "",
                                      showPassword: false,
                                    })
                                  }
                                  className="text-indigo-600 dark:text-indigo-400 font-medium text-sm bg-slate-100 dark:bg-zinc-700 rounded-lg px-3 py-1 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 transition-colors flex items-center gap-1"
                                >
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    className="h-4 w-4"
                                    viewBox="0 0 20 20"
                                    fill="currentColor"
                                  >
                                    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                  </svg>
                                  Düzenle
                                </button>
                                {u.role !== "admin" && (
                                  <PopConfirm
                                    title="Bu kullanıcıyı silmek istediğinize emin misiniz?"
                                    description={`${u.username} ve tüm verileri kalıcı olarak silinecektir.`}
                                    onConfirm={() => deleteUser(u.id)}
                                    confirmText="Sil"
                                    variant="danger"
                                  >
                                    <button className="text-rose-500 hover:text-rose-600 font-medium text-sm bg-rose-100 dark:bg-rose-900/30 rounded-lg px-3 py-1 transition-colors flex items-center gap-1">
                                      <Trash size={16} />
                                      <span> Sil </span>
                                    </button>
                                  </PopConfirm>
                                )}
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Menu & Restaurants Tab */}
        {activeTab === "menu" &&
          (() => {
            const displayedItems = allMenuItems
              .filter((m) =>
                selectedRestaurantId !== null
                  ? m.restaurantId === selectedRestaurantId
                  : menuRestaurantFilter !== ""
                  ? m.restaurantId === menuRestaurantFilter
                  : true,
              )
              .filter((m) =>
                menuSearchFilter.trim()
                  ? m.name.toLowerCase().includes(menuSearchFilter.trim().toLowerCase())
                  : true,
              )
              .filter((m) =>
                menuStatusFilter === "active"
                  ? m.active
                  : menuStatusFilter === "inactive"
                  ? !m.active
                  : true,
              );
            const selectedRestaurant = restaurants.find(
              (r) => r.id === selectedRestaurantId,
            );

            return (
              <div className="flex flex-col lg:flex-row gap-6 items-start">
                {/* ── LEFT: Restaurants Panel ─────────────────── */}
                <div data-tour="restaurants-panel" className="w-full lg:w-80 shrink-0 space-y-3">
                  {/* Header */}
                  <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-slate-200 dark:border-zinc-700 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-zinc-700 flex items-center justify-between">
                      <h2 className="font-bold text-slate-800 dark:text-white text-sm">
                        🏪 Restoranlar
                      </h2>
                      <span className="text-xs text-slate-400 dark:text-zinc-500">
                        {restaurants.length} restoran
                      </span>
                    </div>

                    {/* "All" button */}
                    <button
                      onClick={() => setSelectedRestaurantId(null)}
                      className={`w-full text-left px-4 py-3 text-sm font-medium transition-colors border-b border-slate-100 dark:border-zinc-700 flex items-center justify-between ${
                        selectedRestaurantId === null
                          ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300"
                          : "text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-700/50"
                      }`}
                    >
                      <span>Tüm Ürünler</span>
                      <span className="text-xs bg-slate-200 dark:bg-zinc-600 text-slate-600 dark:text-zinc-300 px-2 py-0.5 rounded-full">
                        {allMenuItems.length}
                      </span>
                    </button>

                    {/* Restaurant list */}
                    {restaurants.map((r) => (
                      <div key={r.id}>
                        {editingRestaurantId === r.id ? (
                          <div className="px-4 py-3 flex gap-2 items-center border-b border-slate-100 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-700/50">
                            <input
                              autoFocus
                              type="text"
                              value={editingRestaurantName}
                              onChange={(e) =>
                                setEditingRestaurantName(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") updateRestaurant(r.id);
                                if (e.key === "Escape") {
                                  setEditingRestaurantId(null);
                                  setEditingRestaurantName("");
                                }
                              }}
                              className="flex-1 text-sm border border-indigo-400 rounded-lg px-2 py-1 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                            <button
                              onClick={() => updateRestaurant(r.id)}
                              className="text-xs px-2 py-1 bg-emerald-500 text-white rounded-lg font-medium"
                            >
                              ✓
                            </button>
                            <button
                              onClick={() => {
                                setEditingRestaurantId(null);
                                setEditingRestaurantName("");
                              }}
                              className="text-xs px-2 py-1 bg-slate-300 dark:bg-zinc-600 text-slate-700 dark:text-white rounded-lg"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setSelectedRestaurantId(r.id)}
                            className={`w-full text-left px-4 py-3 border-b border-slate-100 dark:border-zinc-700 transition-colors group ${
                              selectedRestaurantId === r.id
                                ? "bg-indigo-50 dark:bg-indigo-900/20"
                                : "hover:bg-slate-50 dark:hover:bg-zinc-700/50"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {r.isActive && (
                                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                                )}
                                <span
                                  className={`text-sm font-medium truncate ${selectedRestaurantId === r.id ? "text-indigo-700 dark:text-indigo-300" : "text-slate-700 dark:text-zinc-200"}`}
                                >
                                  {r.name}
                                </span>
                                {r.isActive && (
                                  <span className="text-xs bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded font-semibold shrink-0">
                                    Aktif
                                  </span>
                                )}
                              </div>
                              <span className="text-xs bg-slate-200 dark:bg-zinc-600 text-slate-600 dark:text-zinc-300 px-2 py-0.5 rounded-full shrink-0">
                                {
                                  allMenuItems.filter(
                                    (m) => m.restaurantId === r.id,
                                  ).length
                                }
                              </span>
                            </div>
                            {/* Action row — shown on hover or when selected */}
                            <div
                              className={`mt-2 flex gap-1.5 ${selectedRestaurantId === r.id ? "flex" : "hidden group-hover:flex"}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {!r.isActive && (
                                <button
                                  onClick={() => activateRestaurant(r.id)}
                                  className="text-xs px-2 py-1 bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600"
                                >
                                  Aktifleştir
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  setEditingRestaurantId(r.id);
                                  setEditingRestaurantName(r.name);
                                }}
                                className="text-xs px-2 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 rounded-lg font-medium hover:bg-indigo-200"
                              >
                                Düzenle
                              </button>
                              {!r.isActive && (
                                <PopConfirm
                                  title="Restoranı silmek istediğinize emin misiniz?"
                                  description={`${r.name} silinecek. Ürünlerin ataması kaldırılacak ama ürünler silinmeyecektir.`}
                                  onConfirm={() => deleteRestaurant(r.id)}
                                  confirmText="Sil"
                                  variant="danger"
                                >
                                  <button className="text-xs px-2 py-1 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-lg font-medium hover:bg-rose-200">
                                    Sil
                                  </button>
                                </PopConfirm>
                              )}
                            </div>
                          </button>
                        )}
                      </div>
                    ))}

                    {/* Add restaurant inline */}
                    <div className="px-4 py-3 flex gap-2 items-center">
                      <input
                        type="text"
                        value={newRestaurantName}
                        onChange={(e) => setNewRestaurantName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") addRestaurant();
                        }}
                        placeholder="Yeni restoran adı..."
                        className="flex-1 text-sm border border-slate-300 dark:border-zinc-600 rounded-lg px-3 py-2 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        onClick={addRestaurant}
                        className="shrink-0 px-3 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* ── RIGHT: Menu Items Panel ──────────────────── */}
                <div className="flex-1 min-w-0 space-y-4">
                  {/* Add item form */}
                  <div data-tour="menu-add" className="bg-white dark:bg-zinc-800 rounded-2xl border border-slate-200 dark:border-zinc-700 p-4">
                    <h3 className="text-sm font-bold text-slate-600 dark:text-zinc-400 mb-3 uppercase tracking-wide">
                      {selectedRestaurant
                        ? `${selectedRestaurant.name} — Yeni Ürün Ekle`
                        : "Yeni Ürün Ekle"}
                    </h3>
                    <div className="flex gap-3 flex-wrap items-end">
                      <div className="flex-1 min-w-[160px]">
                        <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1 font-medium">
                          Ürün Adı
                        </label>
                        <input
                          type="text"
                          value={newMenuItem.name}
                          onChange={(e) =>
                            setNewMenuItem({
                              ...newMenuItem,
                              name: e.target.value,
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") addMenuItem();
                          }}
                          placeholder="Örn: Döner Tabağı"
                          className="w-full text-sm border border-slate-300 dark:border-zinc-600 rounded-xl px-3 py-2.5 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="w-28">
                        <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1 font-medium">
                          Fiyat (₺)
                        </label>
                        <input
                          type="number"
                          value={newMenuItem.price}
                          onChange={(e) =>
                            setNewMenuItem({
                              ...newMenuItem,
                              price: e.target.value,
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") addMenuItem();
                          }}
                          placeholder="0"
                          className="w-full text-sm border border-slate-300 dark:border-zinc-600 rounded-xl px-3 py-2.5 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      {selectedRestaurantId === null &&
                        restaurants.length > 0 && (
                          <div className="w-44">
                            <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1 font-medium">
                              Restoran
                            </label>
                            <select
                              value={newMenuItem.restaurantId ?? ""}
                              onChange={(e) =>
                                setNewMenuItem({
                                  ...newMenuItem,
                                  restaurantId: e.target.value
                                    ? parseInt(e.target.value, 10)
                                    : undefined,
                                } as any)
                              }
                              className="w-full text-sm border border-slate-300 dark:border-zinc-600 rounded-xl px-3 py-2.5 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            >
                              <option value="">— Seç (opsiyonel)</option>
                              {restaurants.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      <button
                        onClick={addMenuItem}
                        className="shrink-0 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-colors"
                      >
                        + Ekle
                      </button>
                    </div>
                  </div>

                  {/* Items list */}
                  <div data-tour="menu-list" className="bg-white dark:bg-zinc-800 rounded-2xl border border-slate-200 dark:border-zinc-700 overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-zinc-700 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-slate-800 dark:text-white text-sm">
                          {selectedRestaurant
                            ? `${selectedRestaurant.name} — Ürünler`
                            : "Tüm Ürünler"}
                        </h3>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400 dark:text-zinc-500">
                            {displayedItems.length} ürün
                          </span>
                          {displayedItems.some((m) => !m.restaurantId) && selectedRestaurantId === null && menuRestaurantFilter === "" && (
                            <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full font-medium">
                              {
                                displayedItems.filter((m) => !m.restaurantId)
                                  .length
                              }{" "}
                              atanmamış
                            </span>
                          )}
                        </div>
                      </div>
                      {/* Filters row */}
                      <div className="flex gap-2 flex-wrap items-center">
                        {/* Restaurant filter — only in Tüm Ürünler view */}
                        {selectedRestaurantId === null && restaurants.length > 0 && (
                          <select
                            value={menuRestaurantFilter}
                            onChange={(e) =>
                              setMenuRestaurantFilter(
                                e.target.value === "" ? "" : parseInt(e.target.value, 10),
                              )
                            }
                            className="text-xs border border-slate-200 dark:border-zinc-600 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                          >
                            <option value="">Tüm Restoranlar</option>
                            {restaurants.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        )}
                        {/* Search */}
                        <div className="relative flex-1 min-w-[150px]">
                          <svg
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 pointer-events-none"
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <input
                            type="text"
                            value={menuSearchFilter}
                            onChange={(e) => setMenuSearchFilter(e.target.value)}
                            placeholder="Ürün ara..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                          />
                        </div>
                        {/* Status filter */}
                        <select
                          value={menuStatusFilter}
                          onChange={(e) => setMenuStatusFilter(e.target.value as any)}
                          className="text-xs border border-slate-200 dark:border-zinc-600 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        >
                          <option value="all">Tümü</option>
                          <option value="active">Aktif</option>
                          <option value="inactive">Pasif</option>
                        </select>
                        {/* Clear filters */}
                        {(menuSearchFilter || menuStatusFilter !== "all" || menuRestaurantFilter !== "") && (
                          <button
                            onClick={() => {
                              setMenuSearchFilter("");
                              setMenuStatusFilter("all");
                              setMenuRestaurantFilter("");
                            }}
                            className="text-xs px-2 py-1.5 bg-slate-100 dark:bg-zinc-700 text-slate-500 dark:text-zinc-400 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-600 transition-colors whitespace-nowrap"
                          >
                            Temizle
                          </button>
                        )}
                      </div>
                    </div>

                    {displayedItems.length === 0 ? (
                      <div className="py-12 text-center text-slate-400 dark:text-zinc-500 text-sm">
                        {selectedRestaurant
                          ? `${selectedRestaurant.name} için henüz ürün yok`
                          : "Henüz ürün eklenmedi"}
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-zinc-700">
                        {displayedItems.map((item) => (
                          <div
                            key={item.id}
                            className={`px-5 py-3.5 flex items-center gap-3 group transition-colors hover:bg-slate-50 dark:hover:bg-zinc-700/30 ${!item.active ? "opacity-50" : ""}`}
                          >
                            {editingItem?.id === item.id && false ? (
                              /* ── Edit mode ── */
                              <>
                                <input
                                  autoFocus
                                  type="text"
                                  value={editingItem.name}
                                  onChange={(e) =>
                                    setEditingItem({
                                      ...editingItem,
                                      name: e.target.value,
                                    })
                                  }
                                  className="flex-1 text-sm border border-indigo-400 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                <input
                                  type="number"
                                  value={editingItem.price}
                                  onChange={(e) =>
                                    setEditingItem({
                                      ...editingItem,
                                      price: parseFloat(e.target.value),
                                    })
                                  }
                                  className="w-20 text-sm border border-indigo-400 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                <button
                                  onClick={() => updateMenuItem(editingItem)}
                                  className="text-xs px-3 py-1.5 bg-emerald-500 text-white rounded-lg font-medium shrink-0"
                                >
                                  Kaydet
                                </button>
                                <button
                                  onClick={() => setEditingItem(null)}
                                  className="text-xs px-3 py-1.5 bg-slate-200 dark:bg-zinc-600 text-slate-700 dark:text-zinc-200 rounded-lg font-medium shrink-0"
                                >
                                  İptal
                                </button>
                              </>
                            ) : (
                              /* ── View mode ── */
                              <>
                                {/* Active toggle dot */}
                                <button
                                  onClick={() =>
                                    updateMenuItem({
                                      ...item,
                                      active: !item.active,
                                    })
                                  }
                                  title={
                                    item.active ? "Pasifleştir" : "Aktifleştir"
                                  }
                                  className={`shrink-0 w-3 h-3 rounded-full transition-colors ${item.active ? "bg-emerald-400 hover:bg-amber-400" : "bg-slate-300 dark:bg-zinc-500 hover:bg-emerald-400"}`}
                                />

                                {/* Name + price */}
                                <span className="flex-1 font-medium text-slate-800 dark:text-white text-sm truncate">
                                  {item.name}
                                </span>
                                <span className="shrink-0 text-sm font-bold text-indigo-600 dark:text-indigo-400 w-14 text-right">
                                  ₺{item.price}
                                </span>

                                {/* Restaurant badge + assign dropdown */}
                                {selectedRestaurantId === null && (
                                  <div
                                    className="shrink-0 relative"
                                    tabIndex={0}
                                    onBlur={(e) => {
                                      if (!e.currentTarget.contains(e.relatedTarget as Node))
                                        setOpenAssignDropdown(null);
                                    }}
                                  >
                                    {/* Trigger button */}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenAssignDropdown(
                                          openAssignDropdown === item.id ? null : item.id,
                                        );
                                      }}
                                      className={`w-[135px] flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-colors ${
                                        item.restaurantId
                                          ? "border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                                          : "border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                                      }`}
                                    >
                                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                        item.restaurantId ? "bg-indigo-500" : "bg-amber-400"
                                      }`} />
                                      <span className="flex-1 min-w-0 truncate">
                                        {item.restaurantId
                                          ? (restaurants.find((r) => r.id === item.restaurantId)?.name ?? "Atanmış")
                                          : "Atanmamış"}
                                      </span>
                                      <svg
                                        className={`w-3 h-3 shrink-0 transition-transform ${
                                          openAssignDropdown === item.id ? "rotate-180" : ""
                                        }`}
                                        xmlns="http://www.w3.org/2000/svg"
                                        viewBox="0 0 20 20"
                                        fill="currentColor"
                                      >
                                        <path
                                          fillRule="evenodd"
                                          d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                          clipRule="evenodd"
                                        />
                                      </svg>
                                    </button>

                                    {/* Dropdown panel */}
                                    {openAssignDropdown === item.id && (
                                      <div className="absolute right-0 top-full mt-1.5 z-50 min-w-[160px] bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-600 rounded-xl shadow-xl overflow-hidden">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            assignItemToRestaurant(item.id, null);
                                            setOpenAssignDropdown(null);
                                          }}
                                          className={`w-full text-left px-3 py-2.5 text-xs font-medium flex items-center gap-2 transition-colors ${
                                            !item.restaurantId
                                              ? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300"
                                              : "text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-700/50"
                                          }`}
                                        >
                                          <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                                          Atanmamış
                                          {!item.restaurantId && (
                                            <span className="ml-auto text-amber-500">✓</span>
                                          )}
                                        </button>
                                        <div className="border-t border-slate-100 dark:border-zinc-700" />
                                        {restaurants.map((r) => (
                                          <button
                                            key={r.id}
                                            type="button"
                                            onClick={() => {
                                              assignItemToRestaurant(item.id, r.id);
                                              setOpenAssignDropdown(null);
                                            }}
                                            className={`w-full text-left px-3 py-2.5 text-xs font-medium flex items-center gap-2 transition-colors ${
                                              item.restaurantId === r.id
                                                ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300"
                                                : "text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-700/50"
                                            }`}
                                          >
                                            <span className={`w-2 h-2 rounded-full shrink-0 ${
                                              item.restaurantId === r.id ? "bg-indigo-500" : "bg-slate-300 dark:bg-zinc-500"
                                            }`} />
                                            <span className="flex-1 truncate">{r.name}</span>
                                            {r.isActive && (
                                              <span className="text-emerald-500 text-[10px] font-bold shrink-0">Aktif</span>
                                            )}
                                            {item.restaurantId === r.id && (
                                              <span className="ml-auto text-indigo-500">✓</span>
                                            )}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Action buttons — visible on hover */}
                                <div className="shrink-0 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    onClick={() => setEditingItem(item)}
                                    className="text-xs px-2.5 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg font-medium hover:bg-indigo-200"
                                  >
                                    Düzenle
                                  </button>
                                  <PopConfirm
                                    title="Bu ürünü silmek istediğinize emin misiniz?"
                                    description={`"${item.name}" menüden kalıcı olarak silinecektir.`}
                                    onConfirm={() => deleteMenuItem(item.id)}
                                    confirmText="Sil"
                                    variant="danger"
                                  >
                                    <button className="text-xs px-2.5 py-1 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-lg font-medium hover:bg-rose-200">
                                      Sil
                                    </button>
                                  </PopConfirm>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

        {/* Settings Tab */}
        {activeTab === "settings" && (
          <div className="space-y-6">
            <div data-tour="settings-ordering" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-6">
                Sipariş Ayarları
              </h2>

              <div className="space-y-6">
                {/* Order Time */}
                <TimeRangePicker
                  startTime={settings.orderStartTime}
                  endTime={settings.orderEndTime}
                  onStartChange={(time) =>
                    setSettings({ ...settings, orderStartTime: time })
                  }
                  onEndChange={(time) =>
                    setSettings({ ...settings, orderEndTime: time })
                  }
                />

                {/* Order Day Mode */}
                <Select
                  label="Sipariş Günü Modu"
                  value={settings.orderDayMode}
                  onChange={(val) =>
                    setSettings({ ...settings, orderDayMode: val })
                  }
                  options={[
                    {
                      value: "always",
                      label: "Her gün sipariş alınabilir",
                      icon: "📅",
                    },
                    {
                      value: "lastWeekday",
                      label: "Sadece ayın son iş günü",
                      icon: "🎯",
                    },
                  ]}
                  icon={
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                  }
                />

                {/* Enable/Disable */}
                <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-zinc-700/50 rounded-xl">
                  <div>
                    <p className="font-bold text-slate-800 dark:text-white">
                      Sipariş Sistemi
                    </p>
                    <p className="text-sm text-slate-500 dark:text-zinc-400">
                      Sistemi tamamen açıp kapatabilirsiniz
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setSettings({
                        ...settings,
                        isOrderingEnabled: !settings.isOrderingEnabled,
                      })
                    }
                    className={`px-4 py-2 rounded-xl font-bold transition-colors ${
                      settings.isOrderingEnabled
                        ? "bg-emerald-500 text-white"
                        : "bg-slate-300 dark:bg-zinc-600 text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    {settings.isOrderingEnabled ? "Açık" : "Kapalı"}
                  </button>
                </div>

                {/* Boss Battle Enable/Disable */}
                <div data-tour="settings-boss-battle" className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-800/80">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-xl shadow-inner dark:bg-amber-500/15">
                      ⚔️
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-slate-800 dark:text-zinc-100">
                          Mesai Boss Battle
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            settings.bossBattleEnabled
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-500 dark:bg-zinc-700 dark:text-zinc-400"
                          }`}
                        >
                          {settings.bossBattleEnabled ? "Aktif" : "Devre dışı"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm leading-5 text-slate-500 dark:text-zinc-400">
                        Foody Quest oyunlarını sipariş saatlerinden bağımsız kullanıma açar.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        bossBattleEnabled: !settings.bossBattleEnabled,
                      })
                    }
                    aria-pressed={settings.bossBattleEnabled}
                    aria-label={`Mesai Boss Battle'ı ${
                      settings.bossBattleEnabled ? "kapat" : "aç"
                    }`}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900 ${
                      settings.bossBattleEnabled
                        ? "bg-emerald-500"
                        : "bg-slate-300 dark:bg-zinc-600"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        settings.bossBattleEnabled
                          ? "translate-x-6"
                          : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                <button
                  onClick={saveSettings}
                  disabled={loading}
                  className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors disabled:opacity-50"
                >
                  {loading ? "Kaydediliyor..." : "Ayarları Kaydet"}
                </button>
              </div>
            </div>

            {/* Automated notifications */}
            <div className="hidden">
              <div className="mb-6">
                <h2 className="text-lg font-bold text-slate-800 dark:text-white">
                  🔔 Otomatik Bildirimler
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
                  Zamanlamalar Europe/Istanbul saat dilimine göre çalışır.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {(
                  [
                    {
                      key: "paymentReminderEnabled",
                      title: "Ödeme hatırlatmaları",
                      description: "Ödenmemiş aktif siparişlere düzenli uyarı gönderir.",
                    },
                    {
                      key: "gameReminderEnabled",
                      title: "Günlük lig daveti",
                      description: "O gün oynamayan kullanıcıları Foody Quest'e çağırır.",
                    },
                    {
                      key: "restaurantChangeEnabled",
                      title: "Restoran değişikliği",
                      description: "Aktif restoran gerçekten değiştiğinde herkese duyurur.",
                    },
                    {
                      key: "orderCutoffEnabled",
                      title: "Sipariş kapanış uyarısı",
                      description: "Siparişi olmayanlara kapanış öncesi hatırlatma yapar.",
                    },
                    {
                      key: "voteReminderEnabled",
                      title: "Restoran oyu uyarısı",
                      description: "Oy vermeyenleri kapanıştan önce bilgilendirir.",
                    },
                    {
                      key: "paymentConfirmationEnabled",
                      title: "Ödeme teşekkür bildirimi",
                      description: "Ödenmedi durumundan ödendi durumuna geçince gönderir.",
                    },
                  ] as const
                ).map((item) => {
                  const enabled = notificationSettings[item.key];
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4 dark:bg-zinc-700/50"
                    >
                      <div>
                        <p className="font-bold text-slate-800 dark:text-white">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                          {item.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={enabled}
                        onClick={() =>
                          setNotificationSettings((current) => ({
                            ...current,
                            [item.key]: !current[item.key],
                          }))
                        }
                        className={`shrink-0 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                          enabled
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-300 text-slate-600 dark:bg-zinc-600 dark:text-zinc-300"
                        }`}
                      >
                        {enabled ? "Açık" : "Kapalı"}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                <Input
                  label="Ödeme aralığı (dakika)"
                  type="number"
                  min={1}
                  max={1440}
                  disabled={!notificationSettings.paymentReminderEnabled}
                  value={notificationSettings.paymentReminderIntervalMinutes}
                  onChange={(event) =>
                    setNotificationSettings((current) => ({
                      ...current,
                      paymentReminderIntervalMinutes: Number(event.target.value),
                    }))
                  }
                  hint="Varsayılan: 15 dakika, günün tamamında"
                />
                <Input
                  label="Günlük oyun bildirimi"
                  type="time"
                  disabled={!notificationSettings.gameReminderEnabled}
                  value={notificationSettings.gameReminderTime}
                  onChange={(event) =>
                    setNotificationSettings((current) => ({
                      ...current,
                      gameReminderTime: event.target.value,
                    }))
                  }
                  hint="O gün henüz oyun oynamayanlara"
                />
                <Input
                  label="Sipariş uyarısı (dakika önce)"
                  type="number"
                  min={1}
                  max={240}
                  disabled={!notificationSettings.orderCutoffEnabled}
                  value={notificationSettings.orderCutoffMinutes}
                  onChange={(event) =>
                    setNotificationSettings((current) => ({
                      ...current,
                      orderCutoffMinutes: Number(event.target.value),
                    }))
                  }
                  hint="Varsayılan: kapanıştan 15 dakika önce"
                />
                <Input
                  label="Oy uyarısı (dakika önce)"
                  type="number"
                  min={1}
                  max={240}
                  disabled={!notificationSettings.voteReminderEnabled}
                  value={notificationSettings.voteReminderMinutes}
                  onChange={(event) =>
                    setNotificationSettings((current) => ({
                      ...current,
                      voteReminderMinutes: Number(event.target.value),
                    }))
                  }
                  hint="Varsayılan: kapanıştan 1 saat 30 dakika önce"
                />
              </div>

              <button
                type="button"
                onClick={saveNotificationSettings}
                disabled={notificationSettingsSaving}
                className="mt-6 w-full rounded-xl bg-violet-600 py-4 font-bold text-white transition-colors hover:bg-violet-700 disabled:opacity-50"
              >
                {notificationSettingsSaving
                  ? "Kaydediliyor..."
                  : "Bildirim Ayarlarını Kaydet"}
              </button>
            </div>

            {/* Archive */}
            <section
              data-tour="settings-danger"
              className="group relative overflow-hidden rounded-3xl border border-amber-200/80 bg-white shadow-sm transition-all duration-300 hover:border-amber-300 hover:shadow-xl hover:shadow-amber-100/50 dark:border-amber-900/60 dark:bg-zinc-900 dark:hover:border-amber-800 dark:hover:shadow-none"
            >
              <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-amber-200/35 blur-3xl transition-transform duration-700 group-hover:scale-110 dark:bg-amber-500/10" />
              <div className="pointer-events-none absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />

              <div className="relative p-5 sm:p-6">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/20 ring-4 ring-amber-100 dark:ring-amber-950/60">
                      <Archive className="h-5 w-5" strokeWidth={2.25} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">
                          Gün sonu işlemi
                        </p>
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                          Geri alınamaz
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-xl font-black tracking-tight text-slate-950 dark:text-white">
                        Sipariş gününü tamamla
                      </h2>
                      <p className="mt-1.5 max-w-xl text-sm font-medium leading-6 text-slate-500 dark:text-zinc-400">
                        Bugünün siparişlerini geçmişe taşıyın ve aktif listeyi yeni sipariş dönemi için hazırlayın.
                      </p>
                    </div>
                  </div>

                  <PopConfirm
                    title="Bugünün siparişleri arşivlensin mi?"
                    description="Tüm aktif siparişler geçmişe taşınacak ve aktif liste temizlenecek. Bu işlem geri alınamaz."
                    onConfirm={archiveOrders}
                    confirmText="Arşivle ve temizle"
                    cancelText="Vazgeç"
                    variant="warning"
                  >
                    <button
                      type="button"
                      className="group/action flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-slate-950/15 transition-all hover:-translate-y-0.5 hover:bg-amber-500 hover:shadow-amber-500/25 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/50 active:translate-y-0 dark:bg-white dark:text-slate-950 dark:hover:bg-amber-400 lg:w-auto"
                    >
                      Arşivle ve yeni güne geç
                      <ArrowRight className="h-4 w-4 transition-transform group-hover/action:translate-x-0.5" />
                    </button>
                  </PopConfirm>
                </div>

                <div className="mt-5 grid gap-2 border-t border-slate-100 pt-5 dark:border-zinc-800 sm:grid-cols-2">
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-zinc-800/70">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-[11px] font-black text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">1</span>
                    <div><p className="text-xs font-black text-slate-700 dark:text-zinc-200">Siparişler korunur</p><p className="mt-0.5 text-[10px] font-medium text-slate-400">Bugünün kayıtları arşive taşınır.</p></div>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-zinc-800/70">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[11px] font-black text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">2</span>
                    <div><p className="text-xs font-black text-slate-700 dark:text-zinc-200">Aktif liste yenilenir</p><p className="mt-0.5 text-[10px] font-medium text-slate-400">Yeni gün için temiz bir liste açılır.</p></div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* History Tab */}
        {false && (
          <div className="bg-white dark:bg-zinc-800 rounded-2xl p-6 border border-slate-200 dark:border-zinc-700">
            <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-4">
              Sipariş Geçmişi
            </h2>
            {orderHistory.length === 0 ? (
              <p className="text-slate-500 dark:text-zinc-400 text-center py-8">
                Henüz arşivlenmiş sipariş yok
              </p>
            ) : (
              <div className="space-y-4">
                {orderHistory.map((archive) => (
                  <details key={archive.id} className="group">
                    <summary className="flex items-center justify-between p-4 bg-slate-50 dark:bg-zinc-700/50 rounded-xl cursor-pointer hover:bg-slate-100 dark:hover:bg-zinc-700">
                      <div className="flex items-center gap-4">
                        <span className="font-bold text-slate-800 dark:text-white">
                          {new Date(archive.date).toLocaleDateString("tr-TR", {
                            weekday: "long",
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })}
                        </span>
                        <span className="px-3 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg text-sm font-medium">
                          {archive.orders.length} kişi
                        </span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          ₺{archive.totalAmount}
                        </span>
                        <span className="text-slate-400 group-open:rotate-180 transition-transform">
                          ▼
                        </span>
                      </div>
                    </summary>
                    <div className="mt-2 p-4 bg-slate-50 dark:bg-zinc-700/30 rounded-xl">
                      {archive.orders.map((order, idx) => (
                        <div
                          key={idx}
                          className="flex justify-between items-center py-2 border-b border-slate-200 dark:border-zinc-600 last:border-0"
                        >
                          <span className="font-medium text-slate-700 dark:text-zinc-200">
                            {order.name}
                          </span>
                          <div className="flex items-center gap-4">
                            <span className="text-sm text-slate-500 dark:text-zinc-400">
                              {order.choices
                                .map((c: any) => `${c.quantity}x ${c.item}`)
                                .join(", ")}
                            </span>
                            <span className="font-bold text-slate-700 dark:text-zinc-200">
                              ₺{order.totalPrice}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            )}
          </div>
        )}

        {editingItem && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <button type="button" aria-label="Ürün düzenlemeyi kapat" onClick={() => setEditingItem(null)} className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" />
            <section role="dialog" aria-modal="true" aria-labelledby="edit-menu-title" className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
              <div className="border-b border-slate-100 p-5 dark:border-zinc-800"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-500">Menü yönetimi</p><h2 id="edit-menu-title" className="mt-1 text-lg font-black">Ürünü düzenle</h2></div>
              <div className="space-y-4 p-5">
                <label className="block"><span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-400">Ürün adı</span><input autoFocus value={editingItem.name} onChange={(event) => setEditingItem({ ...editingItem, name: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-bold outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-800" /></label>
                <label className="block"><span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-400">Fiyat</span><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-slate-400">₺</span><input type="number" min={0} step="0.01" value={editingItem.price} onChange={(event) => setEditingItem({ ...editingItem, price: Number(event.target.value) })} className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-8 pr-3 text-sm font-black outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-800" /></div></label>
                <button type="button" onClick={() => setEditingItem({ ...editingItem, active: !editingItem.active })} className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left ${editingItem.active ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/25" : "border-slate-200 bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800"}`}><span><span className="block text-xs font-black">Menü durumu</span><span className="mt-1 block text-[10px] font-medium text-slate-500 dark:text-zinc-400">Ürün sipariş ekranında gösterilsin.</span></span><span className={`rounded-full px-3 py-1 text-[10px] font-black ${editingItem.active ? "bg-emerald-500 text-white" : "bg-slate-300 text-slate-600 dark:bg-zinc-600 dark:text-zinc-300"}`}>{editingItem.active ? "Aktif" : "Pasif"}</span></button>
                <div className="flex gap-3 pt-2"><button type="button" onClick={() => setEditingItem(null)} className="flex-1 rounded-xl bg-slate-100 py-3 text-sm font-black text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300">Vazgeç</button><button type="button" onClick={() => void updateMenuItem(editingItem)} disabled={!editingItem.name.trim() || editingItem.price < 0} className="flex-[1.5] rounded-xl bg-indigo-600 py-3 text-sm font-black text-white hover:bg-indigo-700 disabled:opacity-50">Ürünü kaydet</button></div>
              </div>
            </section>
          </div>
        )}

        {editingUser && (
          <div className="fixed inset-0 z-[120] flex items-end justify-center p-0 sm:items-center sm:p-4">
            <button
              type="button"
              aria-label="Kullanıcı düzenlemeyi kapat"
              onClick={() => setEditingUser(null)}
              disabled={userUpdateSaving}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm disabled:cursor-wait"
            />
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-user-title"
              className="relative z-10 flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[2rem] border border-slate-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 sm:rounded-[2rem]"
            >
              <header className="relative shrink-0 overflow-hidden border-b border-slate-100 px-5 py-5 dark:border-zinc-800 sm:px-6">
                <div className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-indigo-100/70 blur-3xl dark:bg-indigo-500/10" />
                <div className="relative flex items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-sm font-black text-white shadow-lg shadow-indigo-600/20">
                    {editingUser.username.slice(0, 2).toLocaleUpperCase("tr-TR") || "?"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-500">
                      Kullanıcı yönetimi
                    </p>
                    <h2 id="edit-user-title" className="mt-1 truncate text-xl font-black tracking-tight text-slate-950 dark:text-white">
                      Kullanıcıyı düzenle
                    </h2>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                      Kullanıcı #{editingUser.id}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    disabled={userUpdateSaving}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-wait disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:hover:text-white"
                    aria-label="Kapat"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </header>

              <div className="space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label htmlFor="edit-username" className="text-xs font-black text-slate-700 dark:text-zinc-200">
                      Kullanıcı adı
                    </label>
                    <span className={`text-[10px] font-bold tabular-nums ${editingUser.username.length >= 23 ? "text-amber-500" : "text-slate-400"}`}>
                      {editingUser.username.length}/25
                    </span>
                  </div>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="edit-username"
                      autoFocus
                      value={editingUser.username}
                      maxLength={25}
                      onChange={(event) => setEditingUser({ ...editingUser, username: event.target.value })}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-10 pr-4 text-sm font-bold text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:hover:border-zinc-600 dark:focus:border-indigo-500 dark:focus:bg-zinc-900"
                    />
                  </div>
                  <p className="mt-1.5 text-[10px] font-medium text-slate-400">Siparişlerde ve listelerde görünecek ad.</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-user-name" className="mb-2 block text-xs font-black text-slate-700 dark:text-zinc-200">Ad</label>
                    <input
                      id="edit-user-name"
                      value={editingUser.name}
                      maxLength={50}
                      onChange={(event) => setEditingUser({ ...editingUser, name: event.target.value })}
                      placeholder="Kullanıcının adı"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm font-bold text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:border-indigo-500 dark:focus:bg-zinc-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-user-surname" className="mb-2 block text-xs font-black text-slate-700 dark:text-zinc-200">Soyad</label>
                    <input
                      id="edit-user-surname"
                      value={editingUser.surname}
                      maxLength={50}
                      onChange={(event) => setEditingUser({ ...editingUser, surname: event.target.value })}
                      placeholder="Kullanıcının soyadı"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm font-bold text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:border-indigo-500 dark:focus:bg-zinc-900"
                    />
                  </div>
                  <p className="-mt-2 text-[10px] font-medium text-slate-400 sm:col-span-2">Ad ve soyad birlikte girilmelidir. İkisi de boşsa rol, durum ve şifre yine güncellenebilir.</p>
                </div>

                <fieldset>
                  <legend className="text-xs font-black text-slate-700 dark:text-zinc-200">Yetki rolü</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {[
                      { value: "user", label: "Kullanıcı", detail: "Sipariş ve oyun erişimi", Icon: UserRound },
                      { value: "admin", label: "Yönetici", detail: "Tüm yönetim yetkileri", Icon: ShieldCheck },
                    ].map(({ value, label, detail, Icon }) => {
                      const selected = editingUser.role === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setEditingUser({ ...editingUser, role: value })}
                          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                            selected
                              ? "border-indigo-300 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:border-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-800"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          }`}
                        >
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${selected ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400"}`}>
                            <Icon className="h-4 w-4" />
                          </span>
                          <span><span className="block text-xs font-black">{label}</span><span className="mt-0.5 block text-[10px] font-medium opacity-70">{detail}</span></span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="text-xs font-black text-slate-700 dark:text-zinc-200">Hesap durumu</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={editingUser.approved}
                      onClick={() => setEditingUser({ ...editingUser, approved: true })}
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${editingUser.approved ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300" : "border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"}`}
                    >
                      <CheckCircle2 className="h-4 w-4" /> Aktif
                    </button>
                    <button
                      type="button"
                      aria-pressed={!editingUser.approved}
                      onClick={() => setEditingUser({ ...editingUser, approved: false })}
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${!editingUser.approved ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-500/10 dark:text-amber-300" : "border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"}`}
                    >
                      <Clock3 className="h-4 w-4" /> Onay bekliyor
                    </button>
                  </div>
                </fieldset>

                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-zinc-700 dark:bg-zinc-800/60">
                  <div className="flex items-center gap-2">
                    <LockKeyhole className="h-4 w-4 text-slate-400" />
                    <label htmlFor="edit-user-password" className="text-xs font-black text-slate-700 dark:text-zinc-200">Yeni şifre</label>
                    <span className="text-[10px] font-semibold text-slate-400">Opsiyonel</span>
                  </div>
                  <div className="relative mt-2.5">
                    <input
                      id="edit-user-password"
                      type={editingUser.showPassword ? "text" : "password"}
                      value={editingUser.newPassword}
                      onChange={(event) => setEditingUser({ ...editingUser, newPassword: event.target.value })}
                      placeholder="Değiştirmeyecekseniz boş bırakın"
                      className="w-full rounded-2xl border border-slate-200 bg-white py-3.5 pl-4 pr-12 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setEditingUser({ ...editingUser, showPassword: !editingUser.showPassword })}
                      className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-zinc-800 dark:hover:text-white"
                      aria-label={editingUser.showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    >
                      {editingUser.showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className={`mt-1.5 text-[10px] font-medium ${editingUser.newPassword && editingUser.newPassword.trim().length < 4 ? "text-rose-500" : "text-slate-400"}`}>
                    {editingUser.newPassword && editingUser.newPassword.trim().length < 4 ? "Şifre en az 4 karakter olmalıdır." : "Boş bırakıldığında mevcut şifre korunur."}
                  </p>
                </div>
              </div>

              <footer className="flex shrink-0 gap-3 border-t border-slate-100 bg-slate-50/80 px-5 py-4 dark:border-zinc-800 dark:bg-zinc-950/40 sm:px-6">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  disabled={userUpdateSaving}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  onClick={() => void updateUser()}
                  disabled={userUpdateSaving || editingUser.username.trim().length < 2 || !isOptionalIdentityValid(editingUser.name, editingUser.surname) || Boolean(editingUser.newPassword && editingUser.newPassword.trim().length < 4)}
                  className="flex flex-[1.5] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-black text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 hover:shadow-indigo-600/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-zinc-900"
                >
                  <Save className={`h-4 w-4 ${userUpdateSaving ? "animate-pulse" : ""}`} />
                  {userUpdateSaving ? "Kaydediliyor…" : "Değişiklikleri Kaydet"}
                </button>
              </footer>
            </section>
          </div>
        )}
      </div>
    </AdminShell>
  );
};

export default AdminPage;
