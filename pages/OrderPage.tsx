import React, { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import confetti from "canvas-confetti";
import { toast } from "react-toastify";
import { GameRewardStatus, Order, OrderState, OrderItem, PersonalOrderHistoryEntry } from "../types";
import { orderService } from "../services/orderService";
import { gameScoreService } from "../services/gameScoreService";
import { useAuth } from "../context/AuthContext";
import OrderForm from "../components/OrderForm";
import Summary from "../components/Summary";
import OrderList from "../components/OrderList";
import CountdownTimer from "../components/CountdownTimer";
import OrderNotice from "../components/OrderNotice";
import Leaderboard from "../components/Leaderboard";
import ColorPicker from "../components/ColorPicker";
import { API_BASE_URL } from "../constants";
import FloatPayment from "../components/FloatPayment";
import LiveChat from "../components/LiveChat";
import RestaurantVote from "../components/RestaurantVote";
import PersonalOrderHistory from "../components/PersonalOrderHistory";
import MealReviews from "../components/MealReviews";
import NotificationCenter from "../components/NotificationCenter";
import ChallengeCenter from "../components/challenges/ChallengeCenter";
import {
  CircleDollarSign,
  Gamepad2,
  LogOut,
  MousePointer2,
  PackageCheck,
  Rainbow,
  RefreshCw,
  ShoppingBag,
  Trophy,
  User,
  UsersRound,
} from "lucide-react";
import { useCursorAnimation } from "@/context/CursorAnimationContext";

// Yalnızca açıldığında gereken modaller ve gsap kullanan arka plan ayrı paketlerde
// tembel yüklenir; sipariş sayfasının ilk yüklemesi küçülür.
const BossBattleModal = lazy(() => import("../components/BossBattleModal"));
const RewardWheelModal = lazy(() => import("../components/games/RewardWheelModal"));
const ManualNotificationModal = lazy(() => import("../components/ManualNotificationModal"));
const DotGrid = lazy(() => import("../components/backgrounds/DotGrids"));
import { normalizeOrdersSnapshot } from "../utils/orderSync";
import { themedConfettiColors } from "../utils/themedConfetti";
import { useThemeColor } from "@/context/ThemeColorContext";
import SantaHat from "@/components/christmas/SantaHat";

const API_URL = API_BASE_URL;

/** Sipariş açıkken bilgi şeridinde dönüşümlü gösterilen mesajlar. Her kullanıcıya rastgele sırayla gösterilir. */
const ORDER_INFO_MESSAGES: readonly string[] = [
  // "Lütfen herkes sadece kendi seçimini yapsın.",
  "Ödemelerimizi yemek yedikten sonra yapalım. Fiyatlar güncellenebilir.",
  "Mesai varsa Foody var! 🍽️",
  "Deadline bekler, yemek beklemez 😄",
  "Gece mesaisinin yakıtı yolda! 🚀",
  "İşler uzun, siparişler bol olsun 🌯",
  "Önce yemek, sonra son bir task daha! 🥗",
  "Yemek siparişi, motivasyonun gizli silahıdır! 💪",

  // Ofis & yazılım esprileri
  "Bug'lar bekleyebilir, açlık bekleyemez 🐛",
  "Aç karnına kod yazılmaz, yazılsa da derlenmez 💻",
  "Önce commit, sonra yemek. Ya da tam tersi 😋",
  "Toplantı uzadıysa sipariş kısa sürsün ⏱️",
  "Bu sprint'in en sevilen story'si: akşam yemeği 📋",
  "Production'a çıkmadan önce karnını doyur 🚢",
  "Kahve yetmediyse sırada yemek var ☕➡️🍕",
  "Merge conflict çözülür, açlık çözülmez 🔀",
  "En iyi refactor, tok karnına yapılır 🛠️",
  "Ekran başında değil, masa başında buluşalım 🍲",

  // Motivasyon & ekip
  "Birlikte çalışan ekip, birlikte yemek yer 🤝",
  "Bugünün kahramanı: sipariş veren herkes 🦸",
  "Tok ekip, mutlu ekip 😊",
  "Yemek gelince sessizlik çöker, herkes bilir 🤫",
  "Siparişini ver, gerisini Foody halletsin ✨",
  "Kararsız mısın? Oylamaya bir göz at 🗳️",
  "Geçen haftaki siparişini tek tıkla tekrarlayabilirsin 🔁",

  // Kış & yılbaşı
  "Kış geldi, sıcak bir çorba iyi gider 🥣",
  "Soğuk havada en sıcak haber: yemek yolda! ❄️",
  "Yılbaşına az kaldı, menüyü şenlendirelim 🎄",
  // "ÖDEMELER ATAKAN'A YAPILMAYACAK! 🔔",
];

/** 0..length-1 sıralarını karıştırır. avoidFirst verilirse o sıra başa gelmez (art arda tekrarı önler). */
const shuffleIndices = (length: number, avoidFirst?: number): number[] => {
  const order = Array.from({ length }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (avoidFirst !== undefined && order.length > 1 && order[0] === avoidFirst) {
    [order[0], order[1]] = [order[1], order[0]];
  }
  return order;
};

const OrderPage: React.FC = () => {
  const navigate = useNavigate();

  const {
    cursorAnimationEnabled: cursorAnimationSaved,
    rainbowMode: rainbowModeSaved,
    toggleCursorAnimation,
    toggleRainbowMode,
  } = useCursorAnimation();
  const { isChristmas } = useThemeColor();
  // Noel temasında imleç efekti ve gökkuşağı modu kapalıdır. Kayıtlı tercih değişmez, başka renk
  // seçilince geri gelir; aşağıdaki düğmeler bu "etkin" değerleri gösterir.
  const cursorAnimationEnabled = cursorAnimationSaved && !isChristmas;
  const rainbowMode = rainbowModeSaved && !isChristmas;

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
  const ordersEventVersionRef = useRef(0);
  const ordersRequestIdRef = useRef(0);

  const applyRealtimeOrders = useCallback((orders: unknown) => {
    ordersEventVersionRef.current += 1;
    setState((prev) => ({
      ...prev,
      orders: normalizeOrdersSnapshot(orders),
      loading: false,
    }));
  }, []);

  const applyMutationOrders = useCallback(
    (orders: unknown, eventVersionAtStart: number) => {
      // İstek sürerken daha güncel bir SSE anlık görüntüsü geldiyse eski HTTP
      // yanıtının onu ezmesine izin verme.
      if (ordersEventVersionRef.current !== eventVersionAtStart) return;
      setState((prev) => ({
        ...prev,
        orders: normalizeOrdersSnapshot(orders),
      }));
    },
    [],
  );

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
  const [personalHistory, setPersonalHistory] = useState<PersonalOrderHistoryEntry[]>([]);

  // Kişisel sipariş geçmişi: "Geçen seferkinin aynısı" kısayolu ve Foody Wrapped için.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    orderService
      .getPersonalHistory()
      .then((data) => {
        if (!cancelled) setPersonalHistory(data.history);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token, historyRefreshKey]);

  // Arşiv kayıtları en yeniden eskiye gelir.
  const lastOrder = personalHistory[0] ?? null;
  const [challengeRefreshKey, setChallengeRefreshKey] = useState(0);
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
  const [rewardStatus, setRewardStatus] = useState<GameRewardStatus | null>(null);
  const [rewardWheelOpen, setRewardWheelOpen] = useState(false);
  const [dailyGameStatus, setDailyGameStatus] = useState<
    "idle" | "loading" | "played" | "not-played" | "unavailable"
  >("idle");

  // Bilgi mesajlarının bu kullanıcıya özel karışık sırası ve sıradaki konum.
  const infoOrderRef = useRef<number[]>([]);
  const infoPositionRef = useRef(0);
  if (infoOrderRef.current.length === 0) {
    infoOrderRef.current = shuffleIndices(ORDER_INFO_MESSAGES.length);
  }
  const [activeInfoIndex, setActiveInfoIndex] = useState(() => infoOrderRef.current[0]);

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
      infoPositionRef.current += 1;

      // Tur bittiyse yeniden karıştır; az önce gösterilen mesaj yeni turun başına gelmesin.
      if (infoPositionRef.current >= infoOrderRef.current.length) {
        const lastShown = infoOrderRef.current[infoOrderRef.current.length - 1];
        infoOrderRef.current = shuffleIndices(ORDER_INFO_MESSAGES.length, lastShown);
        infoPositionRef.current = 0;
      }

      setActiveInfoIndex(infoOrderRef.current[infoPositionRef.current]);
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

  const loadOrders = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    const requestId = ++ordersRequestIdRef.current;
    const eventVersionAtStart = ordersEventVersionRef.current;
    if (!silent) setState((prev) => ({ ...prev, loading: true }));
    try {
      const orders = await orderService.getOrders();
      if (
        requestId !== ordersRequestIdRef.current ||
        eventVersionAtStart !== ordersEventVersionRef.current
      ) {
        return;
      }
      setState((prev) => ({
        ...prev,
        orders: normalizeOrdersSnapshot(orders),
        loading: false,
      }));
    } catch (error) {
      if (requestId === ordersRequestIdRef.current) {
        setState((prev) => ({ ...prev, loading: false }));
        if (!silent) toast.error("Yükleme sırasında hata oluştu.");
      }
    }
  }, []);

  const loadRewards = useCallback(async () => {
    if (!token) return;
    try {
      setRewardStatus(await gameScoreService.getRewards());
    } catch (error) {
      console.error("Oyun ödülleri yüklenemedi:", error);
    }
  }, [token]);

  useEffect(() => {
    void loadRewards();
    const handleRewardUpdate = (event: Event) => {
      const status = (event as CustomEvent<GameRewardStatus>).detail;
      if (status) setRewardStatus(status);
      else void loadRewards();
    };
    window.addEventListener("foody-game-reward-updated", handleRewardUpdate);
    return () => window.removeEventListener("foody-game-reward-updated", handleRewardUpdate);
  }, [loadRewards]);

  useEffect(() => {
    const openFromHash = () => {
      if (window.location.hash === "#reward-wheel") setRewardWheelOpen(true);
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  useEffect(() => {
    loadOrders();
    loadMenu();
    loadSettings();
    checkOrderingStatus();

    // SSE bağlıyken siparişler anlık gelir; dakikalık sipariş yoklaması yalnızca
    // bağlantı koptuğunda yedek olarak çalışır. Sipariş durumu saat aralığına bağlı
    // olduğu için her dakika kontrol edilmeye devam eder.
    let sseConnected = false;
    const statusInterval = setInterval(() => {
      void checkOrderingStatus();
      if (!sseConnected) void loadOrders({ silent: true });
    }, 60000);

    // SSE bağlantısı kur (token ile)
    const sseUrl = token
      ? `${API_URL}/events?token=${token}`
      : `${API_URL}/events`;
    const eventSource = new EventSource(sseUrl);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === "init") {
          ordersEventVersionRef.current += 1;
          setState((prev) => ({
            ...prev,
            orders: normalizeOrdersSnapshot(data.orders),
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
          applyRealtimeOrders(data.orders);
          toast.info("📢 Yeni sipariş geldi!", {
            position: "top-right",
            autoClose: 3000,
          });
        } else if (data.type === "orderDeleted") {
          applyRealtimeOrders(data.orders);
          toast.warning("📢 Bir sipariş silindi", {
            position: "top-right",
            autoClose: 3000,
          });
        } else if (data.type === "paymentStatusUpdated") {
          applyRealtimeOrders(data.orders);
        } else if (data.type === "ordersArchived") {
          applyRealtimeOrders(data.orders ?? []);
          setHistoryRefreshKey((current) => current + 1);
          void loadRewards();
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
          void loadRewards();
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
        } else if (data.type === "challengeUpdated" || data.type === "halisahaInvite") {
          // Halı Saha davetleri de Kafa Topu gibi meydan okuma penceresinde anında görünür.
          setChallengeRefreshKey((current) => current + 1);
        }
      } catch (error) {
        console.error("SSE mesaj işleme hatası:", error);
      }
    };

    // EventSource bağlantı koptuğunda kendisi tekrar bağlanır. Sunucu her yeni
    // bağlantıda güncel "init" anlık görüntüsünü gönderdiği için liste iyileşir.
    eventSource.onopen = () => {
      sseConnected = true;
    };
    eventSource.onerror = () => {
      sseConnected = false;
    };

    const syncWhenVisible = () => {
      if (document.visibilityState === "visible") {
        void loadOrders({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", syncWhenVisible);

    return () => {
      eventSource.close();
      clearInterval(statusInterval);
      document.removeEventListener("visibilitychange", syncWhenVisible);
    };
  }, [
    loadOrders,
    loadMenu,
    loadSettings,
    checkOrderingStatus,
    loadRewards,
    applyRealtimeOrders,
  ]);

  const handleSave = async (
    name: string,
    choices: OrderItem[],
    note?: string | null,
    couponId?: number | null,
  ) => {
    if (!orderingAllowed) {
      toast.error(orderingMessage || "Şu anda sipariş verilemez.");
      return;
    }

    setState((prev) => ({ ...prev, loading: true }));
    const eventVersionAtStart = ordersEventVersionRef.current;
    try {
      const updatedOrders = await orderService.saveOrUpdateOrder(name, choices, note ?? null, couponId);
      const previouslyPaid = state.orders.find(order => order.userId === user?.id)?.isPaid;
      const savedOrder = updatedOrders.find(order => order.userId === user?.id);
      if (previouslyPaid && savedOrder && !savedOrder.isPaid) {
        toast.info("Sipariş tutarı değişti. Ödeme onayının yeniden verilmesi gerekiyor.", { autoClose: 6000 });
      }

      // Trigger confetti
      const duration = 3000;
      const animationEnd = Date.now() + duration;
      const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0, colors: themedConfettiColors() };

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

      applyMutationOrders(updatedOrders, eventVersionAtStart);
      setState((prev) => ({ ...prev, loading: false }));
      void loadRewards();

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
    const eventVersionAtStart = ordersEventVersionRef.current;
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
      applyMutationOrders(updatedOrders, eventVersionAtStart);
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
    const eventVersionAtStart = ordersEventVersionRef.current;
    try {
      const updatedOrders = await orderService.deleteOrder(name);
      applyMutationOrders(updatedOrders, eventVersionAtStart);
      setState((prev) => ({ ...prev, loading: false }));
      void loadRewards();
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

  // Bilgi şeridinin mesajları: sipariş açıkken ORDER_INFO_MESSAGES, kapalıyken nedeni (varsa).
  const noticeMessages: readonly string[] = orderingAllowed
    ? ORDER_INFO_MESSAGES
    : orderingMessage
      ? [orderingMessage]
      : [];

  const logoImage = (
    <img
      src={
        !isDark
          ? "/ico-removebg-preview-new.png"
          : "/bg-remove-removebg-preview.png"
      }
      alt="Logo"
      className="rounded-md object-contain h-20 w-28 min-w-[3.5rem]"
    />
  );

  return (
    <div className={`min-h-screen transition-colors duration-300 bg-slate-50 dark:bg-zinc-900 relative overflow-hidden ${isChristmas ? "xmas-page-background" : ""}`}>

      {/* DotGrid Background */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-40">
        <Suspense fallback={null}>
        <DotGrid
          dotSize={2}
          gap={20}
          baseColor={
            isChristmas
              ? isDark ? "#315748" : "#bdcdbf"
              : isDark ? "#525263" : "#aab7c7"
          }
          activeColor={
            isChristmas
              ? isDark ? "#d39a45" : "#b8464d"
              : isDark ? "#6f7cee" : "#5052d3"
          }
          proximity={120}
          shockRadius={250}
          shockStrength={5}
          resistance={750}
          returnDuration={1.5}
        />
        </Suspense>
      </div>

      {/* Header */}
      <header
        className="
        sticky
        top-0
        z-50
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
        dark:shadow-[0_8px_40px_rgb(var(--c-indigo-600)/0.04)]"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex flex-col md:flex-row md:items-center gap-2">
            <div className="flex items-end justify-start gap-2">
              {isChristmas ? (
                <div className="relative min-w-[3.5rem]">
                  {logoImage}
                  <SantaHat className="pointer-events-none absolute left-3 -top-2 h-9 w-9 -rotate-12" />
                </div>
              ) : (
                logoImage
              )}
              <div className="flex flex-col">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-none">
                  <span className="text-indigo-600">Foody </span>Office
                </h1>
                <p className="text-xs font-semibold text-slate-400 mt-1.5 uppercase tracking-wider">
                  Yemek Sipariş Paneli
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {state.loading && (
              <div className="hidden sm:flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-sm font-bold bg-indigo-50 dark:bg-indigo-900/20 px-3 py-1.5 rounded-lg animate-pulse">
                İşleniyor...
              </div>
            )}

            {state.settings?.bossBattleEnabled && (
              <div
                className={`group relative h-11 w-11 shrink-0 ${showBossBattle ? "" : "animate-quest-attention"
                  }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -inset-1 rounded-[1.1rem] bg-gradient-to-br from-emerald-300 via-cyan-400 to-blue-600 blur-md transition duration-300 motion-reduce:animate-none ${showBossBattle
                      ? "scale-110 opacity-80"
                      : "animate-pulse opacity-40 group-hover:scale-110 group-hover:opacity-70"
                    }`}
                />
                <button
                  type="button"
                  onClick={openBossBattle}
                  aria-label="Foody Quest oyunlarını aç"
                  aria-expanded={showBossBattle}
                  className={`relative flex h-11 w-11 items-center justify-center rounded-2xl border text-white shadow-lg transition duration-200 hover:-translate-y-1 hover:scale-105 focus:outline-none focus:ring-4 focus:ring-emerald-300 active:translate-y-0 active:scale-95 motion-reduce:transform-none dark:focus:ring-emerald-900 ${showBossBattle
                      ? "border-emerald-100/80 bg-gradient-to-br from-emerald-400 via-cyan-500 to-blue-600 shadow-cyan-500/40"
                      : "border-white/30 bg-gradient-to-br from-emerald-400 via-cyan-500 to-blue-600 shadow-emerald-500/40"
                    }`}
                  title="Foody Quest'i Aç"
                >
                  <Gamepad2
                    className={`h-5 w-5 drop-shadow transition-transform duration-300 motion-reduce:transform-none ${showBossBattle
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

            {rewardStatus && (
              <div className="group relative h-11 w-11 shrink-0">
                {rewardStatus.state === "ready" && (
                  <span aria-hidden="true" className="pointer-events-none absolute -inset-1 animate-pulse rounded-[1.1rem] bg-gradient-to-br from-amber-300 via-fuchsia-500 to-violet-600 opacity-70 blur-md motion-reduce:animate-none" />
                )}
                <button
                  type="button"
                  onClick={() => setRewardWheelOpen(true)}
                  className={`relative flex h-11 w-11 items-center justify-center rounded-2xl border text-xl shadow-lg transition hover:-translate-y-1 hover:scale-105 focus:outline-none focus:ring-4 active:scale-95 ${rewardStatus.state === "ready"
                      ? "animate-pulse border-amber-100/70 bg-gradient-to-br from-amber-300 via-orange-400 to-fuchsia-500 shadow-orange-500/40 focus:ring-amber-300 motion-reduce:animate-none"
                      : rewardStatus.state === "spun"
                        ? "border-cyan-200/50 bg-gradient-to-br from-cyan-500 to-indigo-600 xmas:from-emerald-500 xmas:to-teal-700 shadow-cyan-500/25 focus:ring-cyan-300"
                        : "border-violet-200/40 bg-gradient-to-br from-violet-600 to-indigo-700 shadow-violet-500/25 focus:ring-violet-300"
                    }`}
                  title={
                    rewardStatus.state === "ready"
                      ? "Ödül çarkın hazır"
                      : rewardStatus.state === "spun"
                        ? "Bugünkü çark hakkını kullandın"
                        : `Çark ilerlemesi: ${rewardStatus.completedGames}/3`
                  }
                  aria-label={
                    rewardStatus.state === "ready"
                      ? "Ödül çarkı hazır, aç"
                      : rewardStatus.state === "spun"
                        ? "Ödül çarkı bugün kullanıldı, ayrıntıları aç"
                        : `Ödül çarkı kilitli, üç oyundan ${rewardStatus.completedGames} tanesi tamamlandı`
                  }
                >
                  {rewardStatus.state === "spun" ? "✓" : "🎁"}
                  <span className={`absolute -right-3 -top-2 inline-flex min-w-8 items-center justify-center rounded-full border-2 border-white px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider shadow-md dark:border-zinc-900 ${rewardStatus.state === "ready"
                      ? "bg-amber-300 text-amber-950"
                      : rewardStatus.state === "spun"
                        ? "bg-cyan-200 text-cyan-950"
                        : "bg-violet-200 text-violet-950"
                    }`}>
                    {rewardStatus.state === "ready" ? "Hazır" : rewardStatus.state === "spun" ? "Yarın" : `${rewardStatus.completedGames}/3`}
                  </span>
                </button>
              </div>
            )}

            <NotificationCenter refreshKey={notificationRefreshKey} />

            {/* Leaderboard Toggle */}
            <div className="group relative h-11 w-11 shrink-0">
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-1 rounded-[1.1rem] bg-gradient-to-br from-amber-300 via-orange-500 to-rose-500 blur-md transition duration-300 motion-reduce:animate-none ${showLeaderboard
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
                className={`relative flex h-11 w-11 items-center justify-center overflow-visible rounded-2xl border text-white shadow-lg transition duration-200 hover:-translate-y-1 hover:scale-105 focus:outline-none focus:ring-4 focus:ring-amber-300 active:translate-y-0 active:scale-95 dark:focus:ring-amber-900 ${showLeaderboard
                    ? "border-amber-300/80 bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 shadow-orange-500/35"
                    : "border-white/30 bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 shadow-orange-500/35"
                  }`}
                title="Foody Liglerini Aç"
              >
                <Trophy
                  className={`h-5 w-5 drop-shadow transition-transform duration-300 ${showLeaderboard ? "rotate-6 scale-110" : "group-hover:-rotate-6"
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
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 transition-transform group-hover:rotate-45" strokeWidth={2} viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 transition-transform group-hover:-rotate-12" strokeWidth={2} viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79"/></svg>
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
                disabled={isChristmas}
                title={
                  isChristmas
                    ? "Noel temasında imleç efekti kapalı"
                    : cursorAnimationEnabled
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

      disabled:opacity-40
      disabled:cursor-not-allowed
      disabled:hover:bg-transparent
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
                  isChristmas
                    ? "Noel temasında gökkuşağı modu kapalı"
                    : !cursorAnimationEnabled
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
              <div className="flex items-center gap-1.5">
                <div className="group relative">
                  <button
                    type="button"
                    className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/70 bg-slate-100 text-slate-600 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-indigo-50 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-indigo-100 dark:border-zinc-600/60 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/50 dark:focus:ring-indigo-950"
                    onClick={() =>
                      navigate(user.role === "admin" ? "/admin" : "/settings")
                    }
                    aria-label={user.role === "admin" ? "Admin panelini aç" : "Hesap ayarlarını aç"}
                  >
                    {user.equippedBadge ? (
                      <span
                        className="text-xl leading-none transition duration-300 group-hover:rotate-6 group-hover:scale-110"
                        aria-hidden="true"
                      >
                        {user.equippedBadge.emoji}
                      </span>
                    ) : (
                      <User size={17} aria-hidden="true" />
                    )}
                  </button>

                  <div className="pointer-events-none absolute right-0 top-full z-[1200] w-64 origin-top-right translate-y-1 scale-95 pt-2 opacity-0 blur-[2px] transition duration-200 ease-out group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 group-hover:blur-0 group-focus-within:translate-y-0 group-focus-within:scale-100 group-focus-within:opacity-100 group-focus-within:blur-0">
                    <div className="absolute right-3 top-0 h-3 w-3 -translate-y-0.5 rotate-45 border-l border-t border-slate-200 bg-white dark:border-zinc-700 dark:bg-[#151722] dark:xmas:bg-[#0d1a15]" />
                    <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 p-4 text-left shadow-2xl shadow-slate-900/20 backdrop-blur-xl dark:border-zinc-700/90 dark:bg-[#151722]/95 dark:xmas:bg-[#0d1a15]/95 dark:shadow-black/60">
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/60 to-transparent dark:via-violet-400/50" />
                      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-indigo-400/15 blur-2xl dark:bg-violet-500/20" />
                      <div className="pointer-events-none absolute -bottom-10 -left-8 h-20 w-20 rounded-full bg-cyan-400/10 blur-2xl dark:bg-indigo-500/10" />
                      <div className="relative flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500 to-violet-600 text-xl text-white shadow-lg shadow-indigo-500/20 dark:border-violet-300/20 dark:from-violet-500 dark:to-indigo-700 dark:shadow-black/40">
                          {user.equippedBadge?.emoji ?? <User size={18} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-black text-slate-900 dark:text-zinc-50">
                            {user.username}
                          </p>
                          {(user.name || user.surname) && (
                            <p className="mt-0.5 truncate text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                              {[user.name, user.surname].filter(Boolean).join(" ")}
                            </p>
                          )}
                        </div>
                        <span className={`rounded-full px-2 py-1 text-[8px] font-black uppercase tracking-wider ${user.role === "admin"
                            ? "border border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/25 dark:bg-violet-500/10 dark:text-violet-300"
                            : "border border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-300"
                          }`}>
                          {user.role === "admin" ? "Admin" : "Kullanıcı"}
                        </span>
                      </div>
                      {user.equippedBadge && (
                        <div className="relative mt-3 flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/80 px-3 py-2 dark:border-indigo-400/15 dark:bg-indigo-400/[0.07]">
                          <span className="text-[9px] font-black uppercase tracking-wider text-indigo-500 dark:text-indigo-300">Seçili rozet</span>
                          <span className="max-w-[8rem] truncate text-[10px] font-bold text-indigo-700 dark:text-indigo-200">{user.equippedBadge.name}</span>
                        </div>
                      )}
                      <p className="relative mt-3 border-t border-slate-100 pt-3 text-center text-[9px] font-semibold text-slate-400 dark:border-white/[0.06] dark:text-zinc-500">
                        {user.role === "admin" ? "Admin paneli için tıkla" : "Hesap ayarları için tıkla"}
                      </p>
                    </div>
                  </div>
                </div>
                <button
                  onClick={logout}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 shadow-sm transition-all hover:bg-rose-500 hover:text-white dark:bg-zinc-700 dark:text-zinc-200"
                  title="Çıkış Yap"
                  aria-label="Çıkış yap"
                >
                  <LogOut size={18} />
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

      {/* Bilgi şeridi: sipariş açıkken bilgi mesajı, kapalıyken nedeni. Mesaj yoksa eski boşluk korunur. */}
      {noticeMessages.length > 0 ? (
        <div className="mb-6">
          <OrderNotice
            tone={orderingAllowed ? "info" : "closed"}
            messages={noticeMessages}
            activeIndex={orderingAllowed ? activeInfoIndex : 0}
          />
        </div>
      ) : (
        <div className="h-10" aria-hidden="true" />
      )}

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
              coupons={rewardStatus?.coupons ?? []}
              currentOrder={state.orders.find((order) => order.userId === user?.id) ?? null}
              lastOrder={lastOrder}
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
                  onClick={() => void loadOrders()}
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

        <MealReviews refreshKey={historyRefreshKey} />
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
          <div className="leaderboard-drawer absolute inset-x-0 bottom-0 h-[92dvh] overflow-hidden rounded-t-[2rem] border border-white/10 bg-slate-50 shadow-2xl dark:bg-zinc-950 sm:left-auto sm:right-0 sm:top-0 sm:h-full sm:w-[600px] sm:max-w-[92vw] sm:rounded-none sm:rounded-l-[2rem]">
            <Leaderboard
              onClose={() => setShowLeaderboard(false)}
              gameRefreshKey={gameLeaderboardRefreshKey}
            />
          </div>
        </div>
      )}

      {showBossBattle && (
        <Suspense fallback={null}>
        <BossBattleModal
          onDismiss={dismissBossBattle}
          onStart={startBossBattleMission}
        />
        </Suspense>
      )}


      {rewardWheelOpen && rewardStatus && (
        <Suspense fallback={null}>
        <RewardWheelModal
          status={rewardStatus}
          gamesEnabled={Boolean(state.settings?.bossBattleEnabled)}
          isAdmin={user?.role === "admin"}
          onStatusChange={setRewardStatus}
          onPlayGames={() => {
            if (!state.settings?.bossBattleEnabled) return;
            setRewardWheelOpen(false);
            setBossBattleAutoHandled(true);
            setBossBattleOpen(true);
          }}
          onClose={() => {
            setRewardWheelOpen(false);
            if (window.location.hash === "#reward-wheel") {
              window.history.replaceState(null, "", window.location.pathname + window.location.search);
            }
          }}
        />
        </Suspense>
      )}

      {user?.role === "admin" && token && manualNotificationOrder && (
        <Suspense fallback={null}>
        <ManualNotificationModal
          order={manualNotificationOrder}
          token={token}
          onClose={() => setManualNotificationOrder(null)}
        />
        </Suspense>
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
      <ChallengeCenter refreshKey={challengeRefreshKey} />

      <footer className="py-8 text-center text-slate-400 dark:text-slate-600 text-sm font-medium border-t border-slate-100 dark:border-slate-900 transition-colors duration-300">
        &copy; 2026 ETE Foody Office &bull; Ekip Yemek Siparişi
      </footer>
    </div>
  );
};

export default OrderPage;