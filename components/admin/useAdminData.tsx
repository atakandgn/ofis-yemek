import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { toast } from "react-toastify";
import { MenuItem, Restaurant } from "../../types";
import { validatePersonName } from "../../src/utils/personName";
import { API_BASE_URL as API_URL } from "../../constants";

export function isOptionalIdentityValid(name: string, surname: string): boolean {
  if (!name.trim() && !surname.trim()) return true;
  return (
    validatePersonName(name, "Ad").valid &&
    validatePersonName(surname, "Soyad").valid
  );
}

export interface PendingUser {
  id: number;
  username: string;
  createdAt: string;
}

export interface UserData {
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

export interface OrderHistory {
  id: number;
  date: string;
  orders: any[];
  totalAmount: number;
  totalItems: number;
}


export interface NotificationAutomationSettings {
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

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationAutomationSettings = {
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

/*
 * Admin panelinin bütün verisi ve işlemleri. Sekme bileşenleri (AdminUsersTab,
 * AdminMenuTab, AdminSettingsTab) bu hook'un döndürdüğü nesneyi prop olarak alır.
 */
export function useAdminData() {
  const { user, token } = useAuth();
  const navigate = useNavigate();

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

    // Bağlantı koparsa (ör. sunucu yeniden başladı) EventSource kendisi yeniden
    // bağlanır; burada kapatmak canlı güncellemeyi sayfa yenilenene kadar
    // öldürüyordu. Yeniden bağlanınca, kopukken kaçan değişiklikler için veriyi tazele.
    let hasConnected = false;
    eventSource.onopen = () => {
      if (hasConnected) loadData();
      hasConnected = true;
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


  return {
    pendingUsers,
    setPendingUsers,
    allUsers,
    setAllUsers,
    menu,
    setMenu,
    orderHistory,
    setOrderHistory,
    restaurants,
    setRestaurants,
    selectedRestaurantId,
    setSelectedRestaurantId,
    newRestaurantName,
    setNewRestaurantName,
    editingRestaurantId,
    setEditingRestaurantId,
    editingRestaurantName,
    setEditingRestaurantName,
    allMenuItems,
    setAllMenuItems,
    menuSearchFilter,
    setMenuSearchFilter,
    menuStatusFilter,
    setMenuStatusFilter,
    menuRestaurantFilter,
    setMenuRestaurantFilter,
    settings,
    setSettings,
    notificationSettings,
    setNotificationSettings,
    notificationSettingsSaving,
    setNotificationSettingsSaving,
    newMenuItem,
    setNewMenuItem,
    editingItem,
    setEditingItem,
    editingUser,
    setEditingUser,
    userUpdateSaving,
    setUserUpdateSaving,
    loading,
    setLoading,
    openAssignDropdown,
    setOpenAssignDropdown,
    userSearch,
    setUserSearch,
    userRoleFilter,
    setUserRoleFilter,
    userStatusFilter,
    setUserStatusFilter,
    dashboardRefreshKey,
    setDashboardRefreshKey,
    authHeaders,
    loadData,
    approveUser,
    deleteUser,
    updateUser,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    addRestaurant,
    updateRestaurant,
    activateRestaurant,
    deleteRestaurant,
    assignItemToRestaurant,
    saveSettings,
    saveNotificationSettings,
    archiveOrders,
    filteredUsers,
  };
}

export type AdminData = ReturnType<typeof useAdminData>;
