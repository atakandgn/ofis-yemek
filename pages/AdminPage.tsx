import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { toast } from "react-toastify";
import { MenuItem, LeaderboardEntry } from "../types";
import PopConfirm from "../components/PopConfirm";
import TimeRangePicker from "../components/TimeRangePicker";
import { Input, Select } from "../components/ui/FormElements";
import { API_BASE_URL } from "../constants";
import {
  ArrowLeft,
  DeleteIcon,
  LogOut,
  ShoppingBag,
  Trash,
} from "lucide-react";

const API_URL = API_BASE_URL;

interface PendingUser {
  id: number;
  username: string;
  createdAt: string;
}

interface UserData {
  id: number;
  username: string;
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

const AdminPage: React.FC = () => {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<
    "users" | "menu" | "settings" | "history"
  >("users");
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [allUsers, setAllUsers] = useState<UserData[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orderHistory, setOrderHistory] = useState<OrderHistory[]>([]);
  const [settings, setSettings] = useState({
    orderStartTime: "09:00",
    orderEndTime: "11:30",
    isOrderingEnabled: true,
    orderDayMode: "always",
  });

  const [newMenuItem, setNewMenuItem] = useState({ name: "", price: "" });
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [loading, setLoading] = useState(false);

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
            icon: <span role="img" aria-label="new">🆕</span>,
          });
          // Kullanıcı listesini yeniden yükle
          loadData();
        } else if (data.type === "orderSaved" || data.type === "orderDeleted") {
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

  const loadData = async () => {
    try {
      const [pendingRes, usersRes, menuRes, settingsRes, historyRes] =
        await Promise.all([
          fetch(`${API_URL}/admin/pending-users`, { headers: authHeaders }),
          fetch(`${API_URL}/admin/users`, { headers: authHeaders }),
          fetch(`${API_URL}/admin/menu`, { headers: authHeaders }),
          fetch(`${API_URL}/settings`, { headers: authHeaders }),
          fetch(`${API_URL}/admin/order-history`, { headers: authHeaders }),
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
        });
      }
      if (historyRes.ok) setOrderHistory(await historyRes.json());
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

  const addMenuItem = async () => {
    if (!newMenuItem.name || !newMenuItem.price) {
      toast.error("İsim ve fiyat gerekli");
      return;
    }
    try {
      const res = await fetch(`${API_URL}/admin/menu`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          name: newMenuItem.name,
          price: parseFloat(newMenuItem.price),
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

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-900">
      {/* Header */}
      <header className="bg-white dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 sticky top-0 z-50">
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
              onClick={logout}
              className="px-4 py-2 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-lg font-medium hover:bg-rose-200 dark:hover:bg-rose-900/50 transition-colors flex items-center gap-2"
            >
              <LogOut size={18} />
              <span>Çıkış Yap</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Tabs */}
        <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
          {[
            {
              id: "users",
              label: "👥 Kullanıcılar",
              badge: pendingUsers.length,
            },
            { id: "menu", label: "🍽️ Menü Yönetimi" },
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

        {/* Users Tab */}
        {activeTab === "users" && (
          <div className="space-y-6">
            {/* Pending Users */}
            {pendingUsers.length > 0 && (
              <div className="bg-white dark:bg-zinc-800 rounded-2xl p-6 border border-slate-200 dark:border-zinc-700">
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
            <div className="bg-white dark:bg-zinc-800 rounded-2xl p-6 border border-slate-200 dark:border-zinc-700">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-4">
                Tüm Kullanıcılar
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full">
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
                    {allUsers.map((u) => (
                      <tr
                        key={u.id}
                        className="border-b border-slate-100 dark:border-zinc-800"
                      >
                        <td className="text-left py-3 px-4 font-medium text-slate-800 dark:text-white">
                          {u.username}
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
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Menu Tab */}
        {activeTab === "menu" && (
          <div className="space-y-6">
            {/* Add New Item */}
            <div className="bg-white dark:bg-zinc-800 rounded-2xl p-6 border border-slate-200 dark:border-zinc-700">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-4">
                Yeni Menü Öğesi Ekle
              </h2>
              <div className="flex gap-4 flex-wrap items-end">
                <div className="flex-1 min-w-[200px]">
                  <Input
                    label="Ürün Adı"
                    type="text"
                    value={newMenuItem.name}
                    onChange={(e) =>
                      setNewMenuItem({ ...newMenuItem, name: e.target.value })
                    }
                    placeholder="Ürün adı"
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
                          d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5s3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                        />
                      </svg>
                    }
                  />
                </div>
                <div className="w-36">
                  <Input
                    label="Fiyat"
                    type="number"
                    value={newMenuItem.price}
                    onChange={(e) =>
                      setNewMenuItem({ ...newMenuItem, price: e.target.value })
                    }
                    placeholder="₺0"
                    icon={<span className="text-sm font-bold">₺</span>}
                  />
                </div>
                <button
                  onClick={addMenuItem}
                  className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors"
                >
                  + Ekle
                </button>
              </div>
            </div>

            {/* Menu List */}
            <div className="bg-white dark:bg-zinc-800 rounded-2xl p-6 border border-slate-200 dark:border-zinc-700">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-4">
                Menü Listesi
              </h2>
              <div className="space-y-3">
                {menu.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between p-4 rounded-xl border ${
                      item.active
                        ? "bg-slate-50 dark:bg-zinc-700/50 border-slate-200 dark:border-zinc-600"
                        : "bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 opacity-50"
                    }`}
                  >
                    {editingItem?.id === item.id ? (
                      <>
                        <div className="flex gap-3 flex-1 items-end">
                          <div className="flex-1">
                            <Input
                              size="sm"
                              type="text"
                              value={editingItem.name}
                              onChange={(e) =>
                                setEditingItem({
                                  ...editingItem,
                                  name: e.target.value,
                                })
                              }
                              placeholder="Ürün adı"
                            />
                          </div>
                          <div className="w-24">
                            <Input
                              size="sm"
                              type="number"
                              value={editingItem.price}
                              onChange={(e) =>
                                setEditingItem({
                                  ...editingItem,
                                  price: parseFloat(e.target.value),
                                })
                              }
                              placeholder="₺0"
                            />
                          </div>
                        </div>
                        <div className="flex gap-2 ml-4">
                          <button
                            onClick={() => updateMenuItem(editingItem)}
                            className="px-3 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium"
                          >
                            Kaydet
                          </button>
                          <button
                            onClick={() => setEditingItem(null)}
                            className="px-3 py-2 bg-slate-300 dark:bg-zinc-600 text-slate-700 dark:text-zinc-200 rounded-lg text-sm font-medium"
                          >
                            İptal
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-4">
                          <span className="font-medium text-slate-800 dark:text-white">
                            {item.name}
                          </span>
                          <span className="px-3 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg font-bold">
                            ₺{item.price}
                          </span>
                          {!item.active && (
                            <span className="px-2 py-1 bg-slate-200 dark:bg-zinc-600 text-slate-500 dark:text-zinc-400 rounded text-xs">
                              Pasif
                            </span>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              updateMenuItem({ ...item, active: !item.active })
                            }
                            className={`px-3 py-2 rounded-lg text-sm font-medium ${
                              item.active
                                ? "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
                                : "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {item.active ? "Pasifleştir" : "Aktifleştir"}
                          </button>
                          <button
                            onClick={() => setEditingItem(item)}
                            className="px-3 py-2 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg text-sm font-medium"
                          >
                            Düzenle
                          </button>
                          <PopConfirm
                            title="Bu menü öğesini silmek istediğinize emin misiniz?"
                            description={`"${item.name}" menüden kalıcı olarak silinecektir.`}
                            onConfirm={() => deleteMenuItem(item.id)}
                            confirmText="Sil"
                            variant="danger"
                          >
                            <button className="px-3 py-2 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-lg text-sm font-medium">
                              Sil
                            </button>
                          </PopConfirm>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === "settings" && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-zinc-800 rounded-2xl p-6 border border-slate-200 dark:border-zinc-700">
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

                <button
                  onClick={saveSettings}
                  disabled={loading}
                  className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors disabled:opacity-50"
                >
                  {loading ? "Kaydediliyor..." : "Ayarları Kaydet"}
                </button>
              </div>
            </div>

            {/* Archive */}
            <div className="bg-white dark:bg-zinc-800 rounded-2xl p-6 border border-slate-200 dark:border-zinc-700">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-4">
                Gün Sonu İşlemleri
              </h2>
              <p className="text-slate-500 dark:text-zinc-400 mb-4">
                Bugünkü siparişleri arşivleyip yeni güne başlayabilirsiniz.
              </p>
              <PopConfirm
                title="Siparişleri arşivlemek istediğinize emin misiniz?"
                description="Bugünkü tüm siparişler arşive taşınacak ve aktif liste temizlenecektir."
                onConfirm={archiveOrders}
                confirmText="Arşivle"
                variant="warning"
              >
                <button className="px-6 py-3 bg-amber-500 text-white rounded-xl font-bold hover:bg-amber-600 transition-colors">
                  📦 Siparişleri Arşivle ve Temizle
                </button>
              </PopConfirm>
            </div>
          </div>
        )}

        {/* History Tab */}
        {activeTab === "history" && (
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
      </div>
    </div>
  );
};

export default AdminPage;
