import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import confetti from "canvas-confetti";
import { toast } from "react-toastify";
import { Order, OrderState, OrderItem } from "../types";
import { orderService } from "../services/orderService";
import { gameScoreService } from "../services/gameScoreService";
import { useAuth } from "../context/AuthContext";
import OrderForm from "../components/OrderForm";
import Summary from "../components/Summary";
import OrderList from "../components/OrderList";
import CountdownTimer from "../components/CountdownTimer";
import Leaderboard from "../components/Leaderboard";
import ColorPicker from "../components/ColorPicker";
import { API_BASE_URL } from "../constants";
import FloatPayment from "../components/FloatPayment";
import LiveChat from "../components/LiveChat";
import RestaurantVote from "../components/RestaurantVote";
import PersonalOrderHistory from "../components/PersonalOrderHistory";
import BossBattleModal from "../components/BossBattleModal";
import NotificationCenter from "../components/NotificationCenter";
import ManualNotificationModal from "../components/ManualNotificationModal";
import DotGrid from "../components/backgrounds/DotGrids";
import {
  ChevronRight,
  CircleDollarSign,
  Gamepad2,
  LogOut,
  MousePointer2,
  PackageCheck,
  Rainbow,
  RefreshCw,
  Settings,
  ShoppingBag,
  Trophy,
  User,
  UsersRound,
} from "lucide-react";
import { useCursorAnimation } from "@/context/CursorAnimationContext";

const API_URL = API_BASE_URL;

const OrderPage: React.FC = () => {
  const navigate = useNavigate();

  const {
    cursorAnimationEnabled,
    rainbowMode,
    toggleCursorAnimation,
    toggleRainbowMode,
  } = useCursorAnimation();

  const { user, token, logout } = useAuth();
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [sseVotes, setSseVotes] = useState<{ restaurantId: number; count: number; usernames: string[] }[] | undefined>(undefined);
  const [sseSuggestions, setSseSuggestions] = useState<{ restaurantName: string; count: number; usernames: string[] }[] | undefined>(undefined);


  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("theme");
      if (saved === "dark") return true;
      if (saved === "light") return false;
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  });

  const [state, setState] = useState<OrderState>({
    orders: [],
    loading: true,
    status: { message: "", type: "none" },
    menu: [],
    settings: null,
  });

  const activeOrderStats = useMemo(() => {
    const itemCount = state.orders.reduce(
      (total, order) =>
        total +
        order.choices.reduce(
          (orderTotal, choice) => orderTotal + choice.quantity,
          0,
        ),
      0,
    );
    const totalAmount = state.orders.reduce(
      (total, order) => total + (order.totalPrice ?? 0),
      0,
    );
    const paidCount = state.orders.filter((order) => Boolean(order.isPaid)).length;

    return {
      itemCount,
      totalAmount,
      paidCount,
      paymentRate:
        state.orders.length > 0
          ? Math.round((paidCount / state.orders.length) * 100)
          : 0,
    };
  }, [state.orders]);

  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [gameLeaderboardRefreshKey, setGameLeaderboardRefreshKey] = useState(0);
  const [notificationRefreshKey, setNotificationRefreshKey] = useState(0);
  const [manualNotificationOrder, setManualNotificationOrder] =
    useState<Order | null>(null);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [prefillOrder, setPrefillOrder] = useState<{
    requestId: number;
    choices: OrderItem[];
    note?: string | null;
  } | null>(null);
  const [orderingAllowed, setOrderingAllowed] = useState(false);
  const [orderingStatusLoaded, setOrderingStatusLoaded] = useState(false);
  const [orderingMessage, setOrderingMessage] = useState("");
  const [bossBattleOpen, setBossBattleOpen] = useState(false);
  const [bossBattleAutoHandled, setBossBattleAutoHandled] = useState(false);
  const [dailyGameStatus, setDailyGameStatus] = useState<
    "idle" | "loading" | "played" | "not-played" | "unavailable"
  >("idle");

  const ORDER_INFO_MESSAGES = [
    // "Lütfen herkes sadece kendi seçimini yapsın.",
    // "Ödemelerimizi yemek yedikten sonra yapalım. Fiyatlar güncellenebilir.",
    "Mesai varsa Foody var! 🍽️",
    "Deadline bekler, yemek beklemez 😄",
    "Gece mesaisinin yakıtı yolda! 🚀",
    "İşler uzun, siparişler bol olsun 🌯",
    "Önce yemek, sonra son bir görev daha 😅",
    "Yemek siparişi, motivasyonun gizli silahıdır! 💪",
  ];

  const [activeInfoIndex, setActiveInfoIndex] = useState(0);

  useEffect(() => {
    if (!showLeaderboard) return;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowLeaderboard(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [showLeaderboard]);

  useEffect(() => {
    if (!orderingAllowed) {
      return;
    }

    const interval = setInterval(() => {
      setActiveInfoIndex((prev) => (prev + 1) % ORDER_INFO_MESSAGES.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [orderingAllowed]);



  useEffect(() => {
    const root = window.document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [isDark]);

  const authHeaders = token
    ? {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    }
    : { "Content-Type": "application/json" };

  const checkOrderingStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/ordering-status`);
      if (res.ok) {
        const data = await res.json();
        setOrderingAllowed(data.allowed);
        setOrderingMessage(data.reason ?? data.message ?? "");
      } else {
        setOrderingAllowed(false);
      }
    } catch (error) {
      console.error("Ordering status check failed:", error);
      setOrderingAllowed(false);
    } finally {
      setOrderingStatusLoaded(true);
    }
  }, []);

  const loadMenu = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/menu`);
      if (res.ok) {
        const menu = await res.json();
        setState((prev) => ({ ...prev, menu }));
      }
    } catch (error) {
      console.error("Menü yükleme hatası:", error);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/settings`);
      if (res.ok) {
        const settings = await res.json();
        setState((prev) => ({ ...prev, settings }));
      }
    } catch (error) {
      console.error("Ayarlar yükleme hatası:", error);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const orders = await orderService.getOrders();
      setState((prev) => ({
        ...prev,
        orders,
        loading: false,
      }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        loading: false,
      }));
      toast.error("Yükleme sırasında hata oluştu.");
    }
  }, []);

  useEffect(() => {
    loadOrders();
    loadMenu();
    loadSettings();
    checkOrderingStatus();

    // Her dakika sipariş durumunu kontrol et
    const statusInterval = setInterval(checkOrderingStatus, 60000);

    // SSE bağlantısı kur (token ile)
    const sseUrl = token
      ? `${API_URL}/events?token=${token}`
      : `${API_URL}/events`;
    const eventSource = new EventSource(sseUrl);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === "init") {
          setState((prev) => ({
            ...prev,
            orders: data.orders,
            menu: data.menu ?? prev.menu,
            settings: data.settings ?? prev.settings,
            loading: false,
          }));
          if (data.orderStatus) {
            setOrderingAllowed(Boolean(data.orderStatus.allowed));
            setOrderingMessage(
              data.orderStatus.reason ?? data.orderStatus.message ?? "",
            );
            setOrderingStatusLoaded(true);
          }
        } else if (data.type === "orderSaved") {
          setState((prev) => ({ ...prev, orders: data.orders }));
          toast.info("📢 Yeni sipariş geldi!", {
            position: "top-right",
            autoClose: 3000,
          });
        } else if (data.type === "orderDeleted") {
          setState((prev) => ({ ...prev, orders: data.orders }));
          toast.warning("📢 Bir sipariş silindi", {
            position: "top-right",
            autoClose: 3000,
          });
        } else if (data.type === "paymentStatusUpdated") {
          setState((prev) => ({ ...prev, orders: data.orders }));
        } else if (data.type === "ordersArchived") {
          setState((prev) => ({ ...prev, orders: data.orders ?? [] }));
          setHistoryRefreshKey((current) => current + 1);
        } else if (
          data.type === "menuUpdated" ||
          data.type === "settingsUpdated"
        ) {
          loadMenu();
          loadSettings();
          checkOrderingStatus();
        } else if (data.type === "chatMessage") {
          setChatMessages((prev) => [...prev, data.chatMessage]);
        } else if (data.type === "chatMessageEdited") {
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === data.chatMessage.id ? data.chatMessage : m,
            ),
          );
        } else if (data.type === "chatMessageDeleted") {
          setChatMessages((prev) =>
            prev.filter((m) => m.id !== data.chatMessageId),
          );
        } else if (data.type === "votesUpdated") {
          setSseVotes(data.votes);
          setSseSuggestions(data.suggestions);
        } else if (data.type === "gameScoreUpdated") {
          setGameLeaderboardRefreshKey((current) => current + 1);
        } else if (data.type === "userBadgeUpdated") {
          setState((prev) => ({
            ...prev,
            orders: prev.orders.map((order) =>
              order.userId === data.userId
                ? { ...order, equippedBadge: data.equippedBadge ?? null }
                : order,
            ),
          }));
          setGameLeaderboardRefreshKey((current) => current + 1);
        } else if (data.type === "userIdentityUpdated") {
          setState((prev) => ({
            ...prev,
            orders: prev.orders.map((order) =>
              order.userId === data.userId
                ? { ...order, fullName: data.fullName ?? null }
                : order,
            ),
          }));
        } else if (data.type === "notificationCreated") {
          setNotificationRefreshKey((current) => current + 1);
          if (data.notification) {
            toast.info(
              `${data.notification.title}: ${data.notification.message}`,
              { position: "top-right", autoClose: 6000 },
            );
          }
        }
      } catch (error) {
        console.error("SSE mesaj işleme hatası:", error);
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => {
      eventSource.close();
      clearInterval(statusInterval);
    };
  }, [loadOrders, loadMenu, loadSettings, checkOrderingStatus]);

  const handleSave = async (name: string, choices: OrderItem[], note?: string | null) => {
    if (!orderingAllowed) {
      toast.error(orderingMessage || "Şu anda sipariş verilemez.");
      return;
    }

    setState((prev) => ({ ...prev, loading: true }));
    try {
      const updatedOrders = await orderService.saveOrUpdateOrder(name, choices, note ?? null);

      // Trigger confetti
      const duration = 3000;
      const animationEnd = Date.now() + duration;
      const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

      const randomInRange = (min: number, max: number) =>
        Math.random() * (max - min) + min;

      const interval: any = setInterval(() => {
        const timeLeft = animationEnd - Date.now();
        if (timeLeft <= 0) return clearInterval(interval);

        const particleCount = 50 * (timeLeft / duration);
        confetti({
          ...defaults,
          particleCount,
          origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
        });
        confetti({
          ...defaults,
          particleCount,
          origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
        });
      }, 250);

      setState((prev) => ({ ...prev, orders: updatedOrders, loading: false }));

      toast.success("Siparişiniz başarıyla alındı! Afiyet olsun! 🎉😋", {
        position: "top-center",
        autoClose: 4000,
        theme: isDark ? "dark" : "light",
      });
    } catch (error: any) {
      setState((prev) => ({ ...prev, loading: false }));
      toast.error(error.message || "Bir sorun oluştu.", {
        position: "top-center",
        theme: isDark ? "dark" : "light",
      });
    }
  };

  const handleUpdatePayment = async (userId: number, isPaid: boolean) => {
    try {
      const res = await fetch(`${API_URL}/orders/${userId}/payment`, {
        method: "PATCH",
        //@ts-ignore
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ isPaid }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Ödeme durumu güncellenemedi");
        return;
      }
      const updatedOrders = await res.json();
      setState((prev) => ({ ...prev, orders: updatedOrders }));
      toast.success(isPaid ? "Ödeme kaydedildi!" : "Ödeme durumu geri alındı.", {
        position: "top-center",
        autoClose: 2500,
        theme: isDark ? "dark" : "light",
      });
    } catch {
      toast.error("Ödeme durumu güncellenemedi");
    }
  };

  const handleDelete = async (name: string) => {
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const updatedOrders = await orderService.deleteOrder(name);
      setState((prev) => ({ ...prev, orders: updatedOrders, loading: false }));
      toast.success("Kayıt başarıyla silindi.", {
        position: "top-center",
        theme: isDark ? "dark" : "light",
      });
    } catch (error) {
      setState((prev) => ({ ...prev, loading: false }));
      toast.error("Silme hatası.", {
        position: "top-center",
        theme: isDark ? "dark" : "light",
      });
    }
  };

  const handleRepeatOrder = (
    choices: OrderItem[],
    note?: string | null,
  ) => {
    setPrefillOrder({ requestId: Date.now(), choices, note });
    window.setTimeout(() => {
      document
        .getElementById("order-form")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  };

  const toggleTheme = () => setIsDark(!isDark);

  const dismissBossBattle = useCallback(() => {
    setBossBattleOpen(false);
  }, []);

  const startBossBattleMission = useCallback(() => {
    setBossBattleOpen(false);
    window.setTimeout(() => {
      document
        .getElementById("order-form")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  }, []);

  const openBossBattle = useCallback(() => {
    if (!state.settings?.bossBattleEnabled) return;
    setBossBattleAutoHandled(true);
    setBossBattleOpen(true);
  }, [state.settings?.bossBattleEnabled]);

  useEffect(() => {
    if (!state.settings?.bossBattleEnabled || !token) {
      setDailyGameStatus("idle");
      return;
    }

    let cancelled = false;
    setDailyGameStatus("loading");
    gameScoreService
      .getLeaderboard()
      .then((leaderboard) => {
        if (!cancelled) {
          setDailyGameStatus(
            leaderboard.currentUser.hasPlayedToday ? "played" : "not-played",
          );
        }
      })
      .catch((error) => {
        console.error("Günlük oyun durumu kontrol edilemedi:", error);
        if (!cancelled) setDailyGameStatus("unavailable");
      });

    return () => {
      cancelled = true;
    };
  }, [state.settings?.bossBattleEnabled, token]);

  useEffect(() => {
    const bossBattleEnabled = state.settings?.bossBattleEnabled;
    if (bossBattleEnabled === undefined) return;

    if (!bossBattleEnabled) {
      setBossBattleOpen(false);
      setBossBattleAutoHandled(false);
      return;
    }

    if (
      dailyGameStatus === "idle" ||
      dailyGameStatus === "loading" ||
      bossBattleAutoHandled
    ) {
      return;
    }

    if (dailyGameStatus === "not-played") {
      setBossBattleOpen(true);
    } else {
      setBossBattleOpen(false);
    }
    if (!bossBattleAutoHandled) {
      setBossBattleAutoHandled(true);
    }
  }, [
    bossBattleAutoHandled,
    dailyGameStatus,
    state.settings?.bossBattleEnabled,
  ]);

  const showBossBattle = Boolean(
    bossBattleOpen &&
      state.settings?.bossBattleEnabled,
  );

  return (
    <div className="min-h-screen transition-colors duration-300 bg-slate-50 dark:bg-zinc-900 relative overflow-hidden">

      {/* DotGrid Background */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-40">
        <DotGrid
          dotSize={2}
          gap={20}
          baseColor={isDark ? "#525263" : "#aab7c7"}
          activeColor={isDark ? "#6f7cee" : "#5052d3"}
          proximity={120}
          shockRadius={250}
          shockStrength={5}
          resistance={750}
          returnDuration={1.5}
        />
      </div>

      {/* Header */}
      <header
        className="
        sticky
        top-0
        z-50
        mb-10
        border-b
        border-slate-200/50
        bg-white/70
        px-6
        py-2
        backdrop-blur-xl
        transition-all
        duration-300

        dark:border-indigo-500/[0.08]
        dark:bg-zinc-900/70
        dark:shadow-[0_8px_40px_rgba(79,70,229,0.04)]"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex flex-col md:flex-row md:items-center gap-2">
            <div className="flex items-end justify-end gap-2">
              <img
                src={
                  !isDark
                    ? "/ico-removebg-preview-new.png"
                    : "/bg-remove-removebg-preview.png"
                }
                alt="Logo"
                className="rounded-md object-contain h-20 w-28"
              />
              <div className="flex flex-col">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-none">
                  <span className="text-indigo-600">Foody </span>Office
                </h1>
                <p className="text-xs font-semibold text-slate-400 mt-1.5 uppercase tracking-wider">
                  Yemek Sipariş Paneli
                </p>
              </div>
            </div>

            <div className="hidden md:block h-10 w-[1px] bg-slate-200 dark:bg-zinc-700/30 mx-2"></div>

            {!orderingAllowed && orderingMessage && (
              <div className="flex items-center gap-2 text-sm font-medium text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-900/30 px-4 py-1.5 rounded-full">
                <span className="text-lg">⏰</span>
                {orderingMessage}
              </div>
            )}

            {orderingAllowed && (
              <div className="flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-900/30 px-4 py-1.5 rounded-full max-[300px] overflow-hidden">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                </span>

                <span
                  key={activeInfoIndex}
                  className="animate-fade-in-up"
                >
                  {ORDER_INFO_MESSAGES[activeInfoIndex]}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            {state.loading && (
              <div className="hidden sm:flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-sm font-bold bg-indigo-50 dark:bg-indigo-900/20 px-3 py-1.5 rounded-lg animate-pulse">
                İşleniyor...
              </div>
            )}

            {state.settings?.bossBattleEnabled && (
              <div
                className={`group relative h-11 w-11 shrink-0 ${
                  showBossBattle ? "" : "animate-quest-attention"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -inset-1 rounded-[1.1rem] bg-gradient-to-br from-emerald-300 via-cyan-400 to-blue-600 blur-md transition duration-300 motion-reduce:animate-none ${
                    showBossBattle
                      ? "scale-110 opacity-80"
                      : "animate-pulse opacity-40 group-hover:scale-110 group-hover:opacity-70"
                  }`}
                />
                <button
                  type="button"
                  onClick={openBossBattle}
                  aria-label="Foody Quest oyunlarını aç"
                  aria-expanded={showBossBattle}
                  className={`relative flex h-11 w-11 items-center justify-center rounded-2xl border text-white shadow-lg transition duration-200 hover:-translate-y-1 hover:scale-105 focus:outline-none focus:ring-4 focus:ring-emerald-300 active:translate-y-0 active:scale-95 motion-reduce:transform-none dark:focus:ring-emerald-900 ${
                    showBossBattle
                      ? "border-emerald-100/80 bg-gradient-to-br from-emerald-400 via-cyan-500 to-blue-600 shadow-cyan-500/40"
                      : "border-white/30 bg-gradient-to-br from-emerald-400 via-cyan-500 to-blue-600 shadow-emerald-500/40"
                  }`}
                  title="Foody Quest'i Aç"
                >
                  <Gamepad2
                    className={`h-5 w-5 drop-shadow transition-transform duration-300 motion-reduce:transform-none ${
                      showBossBattle
                        ? "rotate-6 scale-110"
                        : "group-hover:-rotate-6 group-hover:scale-110"
                    }`}
                  />
                  <span className="absolute -right-3 -top-2 inline-flex min-w-8 items-center justify-center rounded-full border-2 border-white bg-emerald-300 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider text-emerald-950 shadow-md dark:border-zinc-900">
                    Oyna
                  </span>
                </button>
              </div>
            )}

            <NotificationCenter refreshKey={notificationRefreshKey} />

            {/* Leaderboard Toggle */}
            <div className="group relative h-11 w-11 shrink-0">
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-1 rounded-[1.1rem] bg-gradient-to-br from-amber-300 via-orange-500 to-rose-500 blur-md transition duration-300 motion-reduce:animate-none ${
                  showLeaderboard
                    ? "scale-110 opacity-80"
                    : "animate-pulse opacity-45 group-hover:scale-110 group-hover:opacity-75"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowLeaderboard(!showLeaderboard)}
                aria-label={
                  showLeaderboard
                    ? "Liderlik tablosunu kapat"
                    : "Liderlik tablosunu aç"
                }
                aria-expanded={showLeaderboard}
                className={`relative flex h-11 w-11 items-center justify-center overflow-visible rounded-2xl border text-white shadow-lg transition duration-200 hover:-translate-y-1 hover:scale-105 focus:outline-none focus:ring-4 focus:ring-amber-300 active:translate-y-0 active:scale-95 dark:focus:ring-amber-900 ${
                  showLeaderboard
                    ? "border-amber-300/80 bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 shadow-orange-500/35"
                    : "border-white/30 bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 shadow-orange-500/35"
                }`}
                title="Foody Liglerini Aç"
              >
                <Trophy
                  className={`h-5 w-5 drop-shadow transition-transform duration-300 ${
                    showLeaderboard ? "rotate-6 scale-110" : "group-hover:-rotate-6"
                  }`}
                />
                <span className="absolute -right-2.5 -top-2 inline-flex min-w-7 items-center justify-center rounded-full border-2 border-white bg-amber-400 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider text-amber-950 shadow-md dark:border-zinc-900">
                  Lig
                </span>
              </button>
            </div>

            {/* Color Picker */}
            <ColorPicker />

            {/* Theme Toggle
            <button
              onClick={toggleTheme}
              className="p-3 bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-200 rounded-2xl hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 transition-all shadow-sm group"
              title={isDark ? "Aydınlık Moda Geç" : "Karanlık Moda Geç"}
            >
              {isDark ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 transition-transform group-hover:rotate-45"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 transition-transform group-hover:-rotate-12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z" />
                </svg>
              )}
            </button> */}

            {/* Görünüm Ayarları */}
            <div
              className="
    flex items-center
    gap-1
    p-1
    rounded-2xl
    bg-slate-100
    dark:bg-zinc-700
    shadow-sm
  "
            >
              {/* ============================== */}
              {/* DARK / LIGHT MODE */}
              {/* ============================== */}

              <button
                type="button"
                onClick={toggleTheme}
                className="
      w-10 h-10
      flex items-center justify-center
      rounded-xl

      text-slate-600
      dark:text-zinc-200

      hover:bg-white
      dark:hover:bg-zinc-600

      hover:text-indigo-600
      dark:hover:text-indigo-400

      transition-all

      group
    "
                title={
                  isDark
                    ? "Aydınlık Moda Geç"
                    : "Karanlık Moda Geç"
                }
              >
                {isDark ? (
                  /*
                   * SUN ICON
                   */
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="
          h-5 w-5
          transition-transform
          group-hover:rotate-45
        "
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle
                      cx="12"
                      cy="12"
                      r="4"
                    />

                    <path
                      d="
            M12 2v2
            M12 20v2
            M4.93 4.93l1.41 1.41
            M17.66 17.66l1.41 1.41
            M2 12h2
            M20 12h2
            M6.34 17.66l-1.41 1.41
            M19.07 4.93l-1.41 1.41
          "
                    />
                  </svg>
                ) : (
                  /*
                   * MOON ICON
                   */
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="
          h-5 w-5
          transition-transform
          group-hover:-rotate-12
        "
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path
                      d="
            M21 12.79
            A9 9 0 1 1
            11.21 3
            a7 7 0 0 0
            9.79 9.79z
          "
                    />
                  </svg>
                )}
              </button>

              {/* Divider */}

              <div
                className="
      h-6
      w-px
      bg-slate-200
      dark:bg-zinc-600
    "
              />

              {/* ============================== */}
              {/* CURSOR ANIMATION */}
              {/* ============================== */}

              <button
                type="button"
                onClick={toggleCursorAnimation}
                title={
                  cursorAnimationEnabled
                    ? "Animasyonlu İmleç Aktif"
                    : "Animasyonsuz İmleç Aktif"
                }
                className="
      flex items-center
      gap-2

      h-10
      px-2

      rounded-xl

      hover:bg-white
      dark:hover:bg-zinc-600

      transition-all
    "
              >
                {/* Cursor Icon */}

                <MousePointer2
                  size={17}
                  className={`
        transition-colors

        ${cursorAnimationEnabled
                      ? `
              text-indigo-600
              dark:text-indigo-400
            `
                      : `
              text-slate-400
              dark:text-zinc-400
            `
                    }
      `}
                />

                {/* Switch */}

                <div
                  className={`
        relative

        w-9
        h-5

        rounded-full

        transition-colors
        duration-300

        ${cursorAnimationEnabled
                      ? "bg-indigo-600"
                      : "bg-slate-300 dark:bg-zinc-500"
                    }
      `}
                >
                  <span
                    className={`
          absolute

          top-0.5
          left-0.5

          w-4
          h-4

          rounded-full

          bg-white

          shadow-sm

          transition-transform
          duration-300

          ${cursorAnimationEnabled
                        ? "translate-x-4"
                        : "translate-x-0"
                      }
        `}
                  />
                </div>
              </button>

              {/* Divider */}

              <div
                className="
      h-6
      w-px
      bg-slate-200
      dark:bg-zinc-600
    "
              />

              {/* ============================== */}
              {/* RAINBOW MODE */}
              {/* ============================== */}

              <button
                type="button"
                onClick={toggleRainbowMode}
                disabled={!cursorAnimationEnabled}
                title={
                  !cursorAnimationEnabled
                    ? "Rainbow için animasyonlu imleci açın"
                    : rainbowMode
                      ? "Rainbow Mode Aktif"
                      : "Rainbow Mode Kapalı"
                }
                className="
      flex items-center
      gap-2

      h-10
      px-2

      rounded-xl

      hover:bg-white
      dark:hover:bg-zinc-600

      transition-all

      disabled:opacity-40
      disabled:cursor-not-allowed
      disabled:hover:bg-transparent
    "
              >
                {/* Rainbow Icon */}

                <Rainbow
                  size={18}
                  className={`
        transition-all
        duration-300

        ${rainbowMode &&
                      cursorAnimationEnabled
                      ? `
              text-indigo-600
              dark:text-indigo-400
            `
                      : `
              text-slate-400
              dark:text-zinc-400
            `
                    }
      `}
                />

                {/* Switch */}

                <div
                  className={`
        relative

        w-9
        h-5

        rounded-full

        transition-all
        duration-300

        ${rainbowMode &&
                      cursorAnimationEnabled
                      ? "bg-indigo-600"
                      : "bg-slate-300 dark:bg-zinc-500"
                    }
      `}
                >
                  <span
                    className={`
          absolute

          top-0.5
          left-0.5

          w-4
          h-4

          rounded-full

          bg-white

          shadow-sm

          transition-transform
          duration-300

          ${rainbowMode
                        ? "translate-x-4"
                        : "translate-x-0"
                      }
        `}
                  />
                </div>
              </button>
            </div>

            {/* User Menu */}
            {user ? (
              <div className="flex items-center gap-2">
                <div
                  className="h-[44px] hidden md:flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-zinc-300 bg-slate-100 dark:bg-zinc-700 px-3 py-2 rounded-xl transition-all cursor-pointer hover:bg-indigo-100 dark:hover:bg-indigo-900/30 hover:text-indigo-700 dark:hover:text-indigo-300"
                  onClick={() =>
                    navigate(user.role === "admin" ? "/admin" : "/settings")
                  }
                  title={
                    user.role === "admin"
                      ? "Admin Paneline Git"
                      : "Hesap Ayarları"
                  }
                >
                  <User
                    size={18}
                    className="text-slate-500 dark:text-zinc-400"
                  />
                  <span>{user.username}</span>
                  {user.role === "admin" ? (
                    <Settings
                      size={16}
                      className="text-indigo-500 dark:text-indigo-400"
                    />
                  ) : (
                    <ChevronRight
                      size={16}
                      className="text-slate-400 dark:text-zinc-500"
                    />
                  )}
                </div>
                <button
                  onClick={logout}
                  className="p-3 bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-200 rounded-2xl hover:bg-rose-500 hover:text-white transition-all shadow-sm"
                  title="Çıkış Yap"
                >
                  <LogOut size={20} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => navigate("/login")}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-sm"
              >
                Giriş Yap
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6">
        {/* Countdown Timer */}
        {state.settings?.orderDayMode === "lastWeekday" && (
          <div className="mb-8">
            <CountdownTimer />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-10">
          <div
            className="lg:col-span-5 space-y-8 animate-fade-in-up"
            style={{ animationDelay: "0.1s" }}
          >
            <RestaurantVote sseVotes={sseVotes} sseSuggestions={sseSuggestions} />
            <OrderForm
              onSave={handleSave}
              onRefresh={loadOrders}
              isSubmitting={state.loading}
              menu={state.menu}
              orderingAllowed={orderingAllowed}
              settings={state.settings}
              onCountdownEnd={checkOrderingStatus}
              prefillOrder={prefillOrder}
            />
            <Summary orders={state.orders} menu={state.menu} />
          </div>

          <div
            className="lg:col-span-7 animate-fade-in-up"
            style={{ animationDelay: "0.2s" }}
          >
            <div className="relative mb-4 overflow-hidden rounded-3xl border border-indigo-100/20 bg-gradient-to-br from-white via-indigo-50/70 to-violet-50/80 p-5 text-slate-900 shadow-xl shadow-indigo-100/60 transition-colors duration-300 dark:border-white/[0.06] dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/80 dark:text-white dark:shadow-none sm:p-6">
              <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-indigo-300/35 blur-3xl dark:bg-indigo-500/30" />
              <div className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-violet-300/30 blur-3xl dark:bg-violet-500/20" />

              <div className="relative flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-indigo-600 shadow-sm ring-1 ring-indigo-100 backdrop-blur-sm dark:bg-white/10 dark:text-indigo-300 dark:ring-white/10">
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="mb-0.5 flex items-center gap-2">
                      <span className="relative flex h-2 w-2 shrink-0">
                        {orderingAllowed && (
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                        )}
                        <span
                          className={`relative inline-flex h-2 w-2 rounded-full ${orderingAllowed ? "bg-emerald-400" : "bg-rose-400"}`}
                        />
                      </span>
                      <p className={`text-[9px] font-extrabold uppercase tracking-[0.18em] ${orderingAllowed ? "text-emerald-600 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}`}>
                        {orderingAllowed ? "Siparişler canlı" : "Siparişler kapalı"}
                      </p>
                    </div>
                    <h2 className="truncate text-xl font-extrabold tracking-tight sm:text-2xl">
                      Aktif Siparişler
                    </h2>
                    <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Ekibin bugünkü seçimleri tek ekranda
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={loadOrders}
                  disabled={state.loading}
                  aria-label="Sipariş listesini yenile"
                  title="Listeyi yenile"
                  className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-100 bg-white/80 text-slate-500 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-600 hover:text-white disabled:cursor-wait disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.08] dark:text-slate-300 dark:shadow-none dark:hover:border-indigo-400/40 dark:hover:bg-indigo-500"
                >
                  <RefreshCw
                    className={`h-4 w-4 transition-transform group-hover:rotate-180 ${state.loading ? "animate-spin" : ""}`}
                  />
                </button>
              </div>

              <div className="relative mt-5 grid grid-cols-3 gap-2 sm:gap-3">
                <div className="rounded-2xl border border-indigo-100/80 bg-white/70 p-3 shadow-sm backdrop-blur-sm dark:border-white/[0.08] dark:bg-white/[0.06] dark:shadow-none">
                  <UsersRound className="mb-2 h-4 w-4 text-indigo-500 dark:text-indigo-300" />
                  <p className="text-lg font-black tabular-nums sm:text-xl">
                    {state.orders.length}
                  </p>
                  <p className="truncate text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:text-[10px]">
                    Katılımcı
                  </p>
                </div>
                <div className="rounded-2xl border border-violet-100/80 bg-white/70 p-3 shadow-sm backdrop-blur-sm dark:border-white/[0.08] dark:bg-white/[0.06] dark:shadow-none">
                  <PackageCheck className="mb-2 h-4 w-4 text-violet-500 dark:text-violet-300" />
                  <p className="text-lg font-black tabular-nums sm:text-xl">
                    {activeOrderStats.itemCount}
                  </p>
                  <p className="truncate text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:text-[10px]">
                    Toplam ürün
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-100/80 bg-white/70 p-3 shadow-sm backdrop-blur-sm dark:border-white/[0.08] dark:bg-white/[0.06] dark:shadow-none">
                  <CircleDollarSign className="mb-2 h-4 w-4 text-emerald-500 dark:text-emerald-300" />
                  <p className="truncate text-lg font-black tabular-nums sm:text-xl">
                    ₺{activeOrderStats.totalAmount.toLocaleString("tr-TR")}
                  </p>
                  <p className="truncate text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:text-[10px]">
                    Sipariş toplamı
                  </p>
                </div>
              </div>

              <div className="relative mt-4">
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold">
                  <span className="text-slate-500 dark:text-slate-400">Ödeme ilerlemesi</span>
                  <span className="text-emerald-600 dark:text-emerald-300">
                    {activeOrderStats.paidCount}/{state.orders.length} ödendi
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all duration-500"
                    style={{ width: `${activeOrderStats.paymentRate}%` }}
                  />
                </div>
              </div>
            </div>

            <OrderList
              orders={state.orders}
              onDelete={handleDelete}
              onUpdatePayment={handleUpdatePayment}
              menu={state.menu}
              currentUser={user?.username}
              isAdmin={user?.role === "admin"}
              orderingAllowed={orderingAllowed}
              onNotifyUser={
                user?.role === "admin" ? setManualNotificationOrder : undefined
              }
            />
          </div>
        </div>

        <PersonalOrderHistory
          menu={state.menu}
          orderingAllowed={orderingAllowed}
          onRepeat={handleRepeatOrder}
          refreshKey={historyRefreshKey}
        />
      </main>

      {/* Leaderboard drawer */}
      {showLeaderboard && (
        <div
          className="fixed inset-0 z-[1100]"
          role="dialog"
          aria-modal="true"
          aria-label="Liderlik tablosu"
        >
          <button
            type="button"
            aria-label="Liderlik tablosunu kapat"
            onClick={() => setShowLeaderboard(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-slate-950/45 backdrop-blur-sm animate-backdrop-fade"
          />
          <div className="leaderboard-drawer absolute inset-x-0 bottom-0 h-[92dvh] overflow-hidden rounded-t-[2rem] border border-white/10 bg-slate-50 shadow-2xl dark:bg-zinc-950 sm:left-auto sm:right-0 sm:top-0 sm:h-full sm:w-[540px] sm:max-w-[92vw] sm:rounded-none sm:rounded-l-[2rem]">
            <Leaderboard
              onClose={() => setShowLeaderboard(false)}
              gameRefreshKey={gameLeaderboardRefreshKey}
            />
          </div>
        </div>
      )}

      {showBossBattle && (
        <BossBattleModal
          onDismiss={dismissBossBattle}
          onStart={startBossBattleMission}
        />
      )}

      {user?.role === "admin" && token && manualNotificationOrder && (
        <ManualNotificationModal
          order={manualNotificationOrder}
          token={token}
          onClose={() => setManualNotificationOrder(null)}
        />
      )}

      {/* Float Payment Button */}
      <FloatPayment
        orders={state.orders}
        menu={state.menu}
        currentUser={user?.username}
        currentUserId={user?.id}
        onUpdatePayment={handleUpdatePayment}
      />
      {/* Live Chat */}
      <LiveChat sseMessages={chatMessages} />

      <footer className="py-8 text-center text-slate-400 dark:text-slate-600 text-sm font-medium border-t border-slate-100 dark:border-slate-900 transition-colors duration-300">
        &copy; 2026 ETE Foody Office &bull; Ekip Yemek Siparişi
      </footer>
    </div>
  );
};

export default OrderPage;
