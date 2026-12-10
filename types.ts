export interface OrderItem {
  item: string;
  quantity: number;
  price?: number;
}

export interface Order {
  userId: number;
  name: string;
  fullName?: string | null;
  choices: OrderItem[];
  totalPrice: number;
  subtotalPrice?: number;
  discountPercent?: number;
  discountAmount?: number;
  coupon?: { id: number; code: string } | null;
  createdAt: string;
  updatedAt: string;
  isPaid?: number;
  note?: string | null;
  equippedBadge: EquippedBadge | null;
}

export type BadgeCategory =
  | "daily"
  | "mastery"
  | "streak"
  | "season"
  | "order"
  | "community"
  | "league";
export type BadgeRarity = "common" | "rare" | "epic" | "legendary";

export interface EquippedBadge {
  id: number;
  code: string;
  name: string;
  emoji: string;
  tone: string;
  seasonKey: string;
  seasonLabel: string;
  description?: string;
  requirement?: string;
  category?: BadgeCategory;
  rarity?: BadgeRarity;
}

export interface GameBadge extends EquippedBadge {
  source: "podium" | "achievement";
  rank: number | null;
  awardedAt: string;
  isEquipped: boolean;
}

export interface BadgeCatalogItem {
  code: string;
  name: string;
  emoji: string;
  tone: string;
  description: string;
  requirement: string;
  category: BadgeCategory;
  rarity: BadgeRarity;
  unlocked: boolean;
  current: number;
  target: number;
}

export interface BadgeCollectionResponse {
  badges: GameBadge[];
  equippedBadge: EquippedBadge | null;
  catalog: BadgeCatalogItem[];
  stats: { unlocked: number; total: number; completionPercent: number };
}

export interface User {
  id: number;
  username: string;
  name: string;
  surname: string;
  profileComplete: boolean;
  role: "admin" | "user";
  stats: {
    totalOrders: number;
    totalSpent: number;
  };
  equippedBadge: EquippedBadge | null;
}

export interface MenuItem {
  id: number;
  name: string;
  price: number;
  active: boolean;
  restaurantId?: number | null;
}

export interface Restaurant {
  id: number;
  name: string;
  isActive: boolean;
  createdAt: string;
}

export interface Settings {
  orderStartTime: string;
  orderEndTime: string;
  isOrderingEnabled: boolean;
  orderDayMode: "lastWeekday" | "always";
  bossBattleEnabled: boolean;
  nextOrderDate?: string;
  activeRestaurantName?: string | null;
  orderStatus?: {
    allowed: boolean;
    reason?: string;
    nextOrderDate?: string;
  };
}

export type NotificationType =
  | "info"
  | "success"
  | "warning"
  | "order"
  | "payment"
  | "result";

export interface AppNotification {
  id: number;
  title: string;
  message: string;
  type: NotificationType;
  targetUserId: number | null;
  createdAt: string;
  isRead: boolean;
  actionPath: string | null;
}

export interface NotificationListResponse {
  notifications: AppNotification[];
  unreadCount: number;
}

export interface LeaderboardEntry {
  username: string;
  totalOrders: number;
  totalSpent: number;
  score: number;
}

export type MiniGameId =
  | "hunger"
  | "memory"
  | "tower"
  | "courier"
  | "packing"
  | "detective";
export type ChallengeGameId = MiniGameId | "headball";
export type BossBoostId = "focus" | "doner" | "ayran";

export interface ChallengeUser {
  id: number;
  username: string;
}

export interface GameChallenge {
  id: number;
  gameId: ChallengeGameId;
  seed: number;
  status:
    | "pending"
    | "ready"
    | "playing"
    | "completed"
    | "declined"
    | "cancelled"
    | "expired";
  challenger: ChallengeUser & { ready: boolean; score: number | null };
  opponent: ChallengeUser & { ready: boolean; score: number | null };
  createdAt: string;
  expiresAt: string;
  startsAt: string | null;
  endsAt: string | null;
  completedAt: string | null;
  isIncoming: boolean;
  winnerId: number | null;
  outcome: "win" | "loss" | "draw" | "no-contest" | null;
}

export interface ChallengeListResponse {
  users: ChallengeUser[];
  challenges: GameChallenge[];
}

export interface GameLeaderboardEntry {
  userId: number;
  rank: number;
  username: string;
  score: number;
  rawScore: number;
  boostId: BossBoostId;
  attempts: number;
  activeDays: number;
  equippedBadge: EquippedBadge | null;
}

export interface OverallGameLeaderboardEntry {
  rank: number;
  username: string;
  totalScore: number;
  gamesCompleted: number;
  activeDays: number;
  bestScores: Record<MiniGameId, number>;
  equippedBadge: EquippedBadge | null;
}

export interface GameSeasonSummary {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
  status: "open" | "closed";
  daysRemaining: number;
}

export interface GameLeaderboardResponse {
  season: GameSeasonSummary;
  overall: OverallGameLeaderboardEntry[];
  games: Record<MiniGameId, GameLeaderboardEntry[]>;
  currentUser: {
    overallRank: number | null;
    hasPlayedToday: boolean;
    seasonScore: number;
    todayScore: number;
    activeDays: number;
    currentStreak: number;
    todayBestScores: Record<MiniGameId, number>;
    gameRanks: Record<MiniGameId, number | null>;
  };
}

export interface GameScoreSubmissionResponse {
  rawScore: number;
  leagueScore: number;
  isDailyBest: boolean;
  dailyBest: number;
  dailyTotal: number;
  seasonScore: number;
  currentStreak: number;
  isPersonalBest: boolean;
  personalBest: number;
  overallRank: number | null;
  gameRank: number | null;
  topFive: GameLeaderboardEntry[];
  newBadges: Array<{
    code: string;
    name: string;
    emoji: string;
    rarity: BadgeRarity;
  }>;
  rewardStatus: GameRewardStatus;
}

export interface GameCoupon {
  id: number;
  code: string;
  discountPercent: 10 | 50;
  expiresOn: string;
  status: "available" | "applied" | "used" | "expired";
  appliedOrderId: number | null;
}

export interface GameRewardStatus {
  state: "locked" | "ready" | "spun";
  eligible: boolean;
  spunToday: boolean;
  requiredScore: number;
  requiredGames: number;
  completedGames: number;
  todayScores: Record<MiniGameId, number>;
  progress: Record<
    MiniGameId,
    { score: number; target: number; complete: boolean }
  >;
  scoreDate: string;
  resetsAt: string;
  seasonKey: string;
  seasonEndDate: string;
  coupons: GameCoupon[];
}

export interface GameRewardSpinResponse {
  outcome: "discount" | "none";
  discountPercent: 0 | 10 | 50;
  coupon: GameCoupon | null;
  status: GameRewardStatus;
}

export interface PersonalOrderHistoryEntry {
  id: number;
  date: string;
  restaurantName?: string | null;
  choices: OrderItem[];
  totalPrice: number;
  note: string | null;
}

export interface FavoriteOrder {
  id: number;
  choices: OrderItem[];
  note: string | null;
  fingerprint: string;
  createdAt: string;
}

export interface PersonalOrderHistoryResponse {
  history: PersonalOrderHistoryEntry[];
  favorites: FavoriteOrder[];
}

export interface OrderState {
  orders: Order[];
  menu: MenuItem[];
  settings: Settings | null;
  loading: boolean;
  status: { message: string; type: "none" | "success" | "error" };
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
}

export interface AdminDashboardData {
  range: {
    from: string;
    to: string;
    previousFrom: string;
    previousTo: string;
    days: number;
  };
  live: {
    approvedUsers: number;
    pendingUsers: number;
    activeOrders: number;
    activeItems: number;
    activeRevenue: number;
    unpaidOrders: number;
    unpaidAmount: number;
    activeRestaurant: Restaurant | null;
    activeMenuItems: number;
    restaurants: number;
  };
  summary: {
    archiveCount: number;
    orderCount: number;
    totalItems: number;
    revenue: number;
    averageBasket: number;
    paymentRate: number;
  };
  comparison: {
    revenue: number | null;
    orderCount: number | null;
    totalItems: number | null;
    averageBasket: number | null;
    paymentRate: number | null;
  };
  daily: Array<{ date: string; revenue: number; orders: number; items: number }>;
  topProducts: Array<{ name: string; quantity: number; revenue: number }>;
  topUsers: Array<{ userId: number; username: string; orders: number; spent: number }>;
  restaurants: Array<{ restaurantId: number | null; name: string; orders: number; revenue: number }>;
  recentArchives: Array<{
    id: number;
    date: string;
    orders: Order[];
    totalAmount: number;
    totalItems: number;
    restaurantId: number | null;
    restaurantName: string | null;
  }>;
}
