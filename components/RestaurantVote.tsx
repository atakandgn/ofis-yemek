import React, { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "react-toastify";
import { API_BASE_URL } from "../constants";
import { useAuth } from "../context/AuthContext";
import { ThumbsUp, Store, PenLine, Plus, X, Send, Trash2, Ban } from "lucide-react";
import PopConfirm from "./PopConfirm";
import { ANTEPLIOGLU_BAN_REASON, isAntepliogluName } from "../src/utils/restaurantVoteBan";

interface VoteCount {
  restaurantId: number;
  count: number;
  usernames: string[];
}

interface SuggestionGroup {
  restaurantName: string;
  count: number;
  usernames: string[];
}

interface Restaurant {
  id: number;
  name: string;
  isActive: boolean;
  isVoteBanned?: boolean;
  voteBanReason?: string | null;
}

interface RestaurantVoteProps {
  sseVotes?: VoteCount[];
  sseSuggestions?: SuggestionGroup[];
}

const RestaurantVote: React.FC<RestaurantVoteProps> = ({ sseVotes, sseSuggestions }) => {
  const { token, user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [votes, setVotes] = useState<VoteCount[]>([]);
  const [suggestions, setSuggestions] = useState<SuggestionGroup[]>([]);
  const [userVote, setUserVote] = useState<number | null>(null);
  const [userSuggestion, setUserSuggestion] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showInput, setShowInput] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const [resetting, setResetting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const authHeaders: Record<string, string> = token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };

  const loadVotes = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/votes`, { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setRestaurants(data.restaurants ?? []);
        setVotes((data.votes ?? []).map((v: any) => ({ ...v, usernames: v.usernames ?? [] })));
        setSuggestions((data.suggestions ?? []).map((s: any) => ({ ...s, usernames: s.usernames ?? [] })));
        setUserVote(data.userVote ?? null);
        setUserSuggestion(data.userSuggestion ?? null);
      }
    } catch { /* silent */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => { loadVotes(); }, [loadVotes]);

  useEffect(() => { if (sseVotes) setVotes(sseVotes); }, [sseVotes]);
  useEffect(() => {
    if (sseSuggestions) setSuggestions(sseSuggestions.map((s) => ({ ...s, usernames: s.usernames ?? [] })));
  }, [sseSuggestions]);

  const applyResponse = (data: any) => {
    setVotes((data.votes ?? []).map((v: any) => ({ ...v, usernames: v.usernames ?? [] })));
    setSuggestions((data.suggestions ?? []).map((s: any) => ({ ...s, usernames: s.usernames ?? [] })));
    setUserVote(data.userVote ?? null);
    setUserSuggestion(data.userSuggestion ?? null);
  };

  const removeVote = async (): Promise<boolean> => {
    const res = await fetch(`${API_BASE_URL}/votes`, { method: "DELETE", headers: authHeaders });
    if (res.ok) { applyResponse(await res.json()); return true; }
    return false;
  };

  // Vote for a regular restaurant
  const handleVote = async (restaurantId: number) => {
    if (!token) { toast.error("Oy kullanmak için giriş yapmalısınız."); return; }
    const restaurant = restaurants.find((r) => r.id === restaurantId);
    if (restaurant?.isVoteBanned) {
      toast.error(restaurant.voteBanReason ?? ANTEPLIOGLU_BAN_REASON);
      return;
    }
    setLoading(true);
    try {
      if (userVote === restaurantId && userSuggestion === null) {
        if (await removeVote()) toast.info("Oyunuz geri alındı.");
      } else {
        const res = await fetch(`${API_BASE_URL}/votes`, {
          method: "POST", headers: authHeaders,
          body: JSON.stringify({ restaurantId }),
        });
        if (res.ok) {
          applyResponse(await res.json());
          const name = restaurants.find((r) => r.id === restaurantId)?.name;
          toast.success(`"${name}" için oyunuz kullanıldı! 🗳️`);
        } else {
          toast.error((await res.json()).error ?? "Oy kullanılamadı.");
        }
      }
    } catch { toast.error("Bağlantı hatası."); }
    finally { setLoading(false); }
  };

  // Vote for an existing suggestion card
  const handleSuggestionVote = async (name: string) => {
    if (!token) { toast.error("Oy kullanmak için giriş yapmalısınız."); return; }
    if (isAntepliogluName(name)) {
      toast.error(ANTEPLIOGLU_BAN_REASON);
      return;
    }
    setLoading(true);
    try {
      if (userSuggestion?.toLowerCase() === name.toLowerCase() && userVote === null) {
        if (await removeVote()) toast.info("Oyunuz geri alındı.");
      } else {
        const res = await fetch(`${API_BASE_URL}/votes`, {
          method: "POST", headers: authHeaders,
          body: JSON.stringify({ customName: name }),
        });
        if (res.ok) {
          applyResponse(await res.json());
          toast.success(`"${name}" için oyunuz kullanıldı! 🗳️`);
        } else {
          toast.error((await res.json()).error ?? "Oy kullanılamadı.");
        }
      }
    } catch { toast.error("Bağlantı hatası."); }
    finally { setLoading(false); }
  };

  // Submit a brand new suggestion
  const handleAddSuggestion = async () => {
    if (!token) { toast.error("Giriş yapmalısınız."); return; }
    const name = customInput.trim();
    if (!name) { inputRef.current?.focus(); return; }
    if (isAntepliogluName(name)) {
      toast.error(ANTEPLIOGLU_BAN_REASON);
      inputRef.current?.focus();
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/votes`, {
        method: "POST", headers: authHeaders,
        body: JSON.stringify({ customName: name }),
      });
      if (res.ok) {
        applyResponse(await res.json());
        setCustomInput("");
        setShowInput(false);
        toast.success(`"${name}" öneriniz eklendi! 🗳️`);
      } else {
        toast.error((await res.json()).error ?? "Öneri gönderilemedi.");
      }
    } catch { toast.error("Bağlantı hatası."); }  
    finally { setLoading(false); }
  };

  const handleResetAllVotes = async () => {
    if (!token) return;
    setResetting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/votes/reset-all`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (res.ok) {
        applyResponse(await res.json());
        toast.success("Tüm oylar sıfırlandı.");
      } else {
        toast.error((await res.json()).error ?? "Sıfırlama başarısız.");
      }
    } catch { toast.error("Bağlantı hatası."); }
    finally { setResetting(false); }
  };

  if (restaurants.length === 0) return null;

  const totalVotes = votes.reduce((sum, v) => sum + (Number(v.count) || 0), 0) +
    suggestions.reduce((sum, s) => sum + (Number(s.count) || 0), 0);

  const getVoteCount = (restaurantId: number) =>
    Number(votes.find((v) => Number(v.restaurantId) === restaurantId)?.count) || 0;

  const getPercent = (n: number) => {
    const safe = Number(n) || 0;
    return totalVotes === 0 ? 0 : Math.round((safe / totalVotes) * 100);
  };

  const getVoterNames = (restaurantId: number) =>
    votes.find((v) => Number(v.restaurantId) === restaurantId)?.usernames ?? [];

  // Find overall leader (across restaurants + suggestions)
  let leaderRestaurantId: number | null = null;
  let leaderSuggestionName: string | null = null;
  let leaderCount = 0;
  for (const v of votes) {
    if (v.count > leaderCount) { leaderCount = v.count; leaderRestaurantId = v.restaurantId; leaderSuggestionName = null; }
  }
  for (const s of suggestions) {
    if (s.count > leaderCount) { leaderCount = s.count; leaderRestaurantId = null; leaderSuggestionName = s.restaurantName; }
  }

  // Header tooltip groups
  const tooltipGroups = [
    ...restaurants
      .filter((r) => (getVoterNames(r.id) ?? []).length > 0)
      .map((r) => ({ label: r.name, chips: getVoterNames(r.id) ?? [], isAmber: false })),
    ...suggestions
      .filter((s) => !isAntepliogluName(s.restaurantName))
      .map((s) => ({
      label: s.restaurantName,
      chips: s.usernames ?? [],
      isAmber: true,
    })),
  ];

  return (
    <div className="bg-white dark:bg-zinc-800 rounded-2xl shadow-sm border border-slate-100 dark:border-zinc-700 p-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5 justify-between">
        <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center">
          <Store size={18} className="text-indigo-600 dark:text-indigo-400" />
        </div>
        <div className="flex-1">
          <h3 className="text-base font-bold text-slate-800 dark:text-white leading-tight">
            Hangi Dükkandan Sipariş Verilsin?
          </h3>
          {totalVotes > 0 ? (
            <div className="relative group inline-block mt-0.5">
              <p className="text-xs text-slate-400 dark:text-zinc-500 cursor-pointer underline decoration-dotted underline-offset-2">
                {totalVotes} kişi oy kullandı
              </p>
              <div className="absolute left-0 top-full mt-2.5 z-50 hidden group-hover:block w-64 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm border border-slate-100 dark:border-zinc-700/80 rounded-2xl shadow-2xl shadow-slate-200/60 dark:shadow-black/40 overflow-hidden">
                <div className="absolute -top-1.5 left-4 w-3 h-3 bg-white dark:bg-zinc-900 border-l border-t border-slate-100 dark:border-zinc-700/80 rotate-45" />
                <div className="p-3 space-y-3">
                  {tooltipGroups.map((g) => (
                    <div key={g.label}>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <div className="h-px flex-1 bg-slate-100 dark:bg-zinc-700/60" />
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-500 shrink-0">{g.label}</p>
                        <div className="h-px flex-1 bg-slate-100 dark:bg-zinc-700/60" />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {g?.chips.map((u) => (
                          <span key={u} className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border shadow-sm ${g.isAmber ? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/50" : "bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700"}`}>
                            <span className="w-4 h-4 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white font-bold shrink-0" style={{ fontSize: 8 }}>
                              {u[0].toUpperCase()}
                            </span>
                            {u}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5">Henüz oy kullanılmadı — ilk sen ol!</p>
          )}
        </div>
        {isAdmin && (
          <PopConfirm
            title="Oyları sıfırla"
            description="Tüm oylar silinecek. Bu işlem geri alınamaz."
            onConfirm={handleResetAllVotes}
            confirmText="Sıfırla"
            cancelText="Vazgeç"
            variant="danger"
          >
            <button
              disabled={resetting || totalVotes === 0}
              title="Tüm oyları sıfırla (sadece admin)"
              className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800/50 text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-xs font-semibold"
            >
              <Trash2 size={13} />
              Oyları Sıfırla
            </button>
          </PopConfirm>
        )}
      </div>

      <div className="space-y-2">
        {/* Regular restaurant cards */}
        {restaurants.map((r) => {
          const count = getVoteCount(r.id);
          const pct = getPercent(count);
          const isMyVote = userVote === r.id && userSuggestion === null;
          const isLeading = leaderRestaurantId === r.id && leaderCount > 0;
          return (
            <VoteCard
              key={r.id}
              label={r.name}
              count={count}
              pct={pct}
              isMyVote={isMyVote}
              isLeading={isLeading}
              disabled={loading || r.isVoteBanned === true}
              isBanned={r.isVoteBanned === true}
              banReason={r.voteBanReason ?? ANTEPLIOGLU_BAN_REASON}
              onClick={() => r.isVoteBanned ? toast.error(r.voteBanReason ?? ANTEPLIOGLU_BAN_REASON) : handleVote(r.id)}
              accent="indigo"
            />
          );
        })}

        {/* Suggestion cards — each unique entry is its own voteable card */}
        {suggestions.filter((s) => !isAntepliogluName(s.restaurantName)).map((s) => {
          const isMyVote = userSuggestion?.toLowerCase() === s.restaurantName.toLowerCase() && userVote === null;
          const isLeading = leaderSuggestionName?.toLowerCase() === s.restaurantName.toLowerCase() && leaderCount > 0;
          const suggCount = Number(s.count) || 0;
          return (
            <VoteCard
              key={s.restaurantName}
              label={s.restaurantName}
              count={suggCount}
              pct={getPercent(suggCount)}
              isMyVote={isMyVote}
              isLeading={isLeading}
              disabled={loading}
              onClick={() => handleSuggestionVote(s.restaurantName)}
              accent="amber"
              isSuggestion
            />
          );
        })}

        {/* Add suggestion row */}
        <div className="pt-1">
          {!showInput ? (
            <button
              onClick={() => { if (!token) { toast.error("Giriş yapmalısınız."); return; } setShowInput(true); setTimeout(() => inputRef.current?.focus(), 50); }}
              className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-slate-200 dark:border-zinc-700 text-slate-400 dark:text-zinc-500 hover:border-indigo-300 dark:hover:border-indigo-600 hover:text-indigo-500 dark:hover:text-indigo-400 transition-all text-sm font-medium"
            >
              <Plus size={15} />
              Başka bir dükkan öner
            </button>
          ) : (
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-indigo-300 dark:border-indigo-600 bg-indigo-50/50 dark:bg-indigo-900/10">
              <PenLine size={14} className="text-indigo-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleAddSuggestion(); if (e.key === "Escape") { setShowInput(false); setCustomInput(""); } }}
                placeholder="Dükkan adını yaz…"
                maxLength={80}
                className="flex-1 text-sm bg-transparent outline-none text-slate-700 dark:text-zinc-200 placeholder:text-slate-300 dark:placeholder:text-zinc-600"
              />
              {customInput && (
                <button onClick={() => setCustomInput("")} className="text-slate-300 dark:text-zinc-600 hover:text-slate-500 transition-colors">
                  <X size={14} />
                </button>
              )}
              <button
                onClick={handleAddSuggestion}
                disabled={loading || !customInput.trim()}
                className="shrink-0 p-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors"
              >
                <Send size={13} />
              </button>
              <button onClick={() => { setShowInput(false); setCustomInput(""); }} className="text-slate-300 dark:text-zinc-600 hover:text-rose-400 transition-colors">
                <X size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {(userVote !== null || userSuggestion !== null) && (
        <p className="mt-3 text-center text-xs text-slate-400 dark:text-zinc-500">
          Tekrar tıklayarak oyunuzu geri alabilirsiniz.
        </p>
      )}
    </div>
  );
};

// ── Reusable vote card ────────────────────────────────────────────────────────
interface VoteCardProps {
  label: string;
  count: number;
  pct: number;
  isMyVote: boolean;
  isLeading: boolean;
  disabled: boolean;
  isBanned?: boolean;
  banReason?: string;
  onClick: () => void;
  accent: "indigo" | "amber";
  isSuggestion?: boolean;
}

const VoteCard: React.FC<VoteCardProps> = ({ label, count, pct, isMyVote, isLeading, disabled, isBanned, banReason, onClick, accent, isSuggestion }) => {
  const colors = {
    indigo: {
      active: "border-indigo-400 dark:border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20",
      idle: "border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-700/40 hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10",
      bar: "bg-indigo-100 dark:bg-indigo-800/30",
      barIdle: "bg-slate-100 dark:bg-zinc-700/50",
      icon: "text-indigo-600 dark:text-indigo-400",
      iconIdle: "text-slate-300 dark:text-zinc-600",
      label: "text-indigo-700 dark:text-indigo-300",
      labelIdle: "text-slate-700 dark:text-zinc-200",
      badge: "bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400",
      pct: "text-indigo-600 dark:text-indigo-400",
    },
    amber: {
      active: "border-amber-400 dark:border-amber-500 bg-amber-50 dark:bg-amber-900/20",
      idle: "border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-700/40 hover:border-amber-300 dark:hover:border-amber-600 hover:bg-amber-50/50 dark:hover:bg-amber-900/10",
      bar: "bg-amber-100 dark:bg-amber-800/30",
      barIdle: "bg-slate-100 dark:bg-zinc-700/50",
      icon: "text-amber-600 dark:text-amber-400",
      iconIdle: "text-slate-300 dark:text-zinc-600",
      label: "text-amber-700 dark:text-amber-300",
      labelIdle: "text-slate-700 dark:text-zinc-200",
      badge: "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300",
      pct: "text-amber-600 dark:text-amber-400",
    },
  }[accent];

  const Icon = isBanned ? Ban : isSuggestion ? PenLine : ThumbsUp;

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={isBanned ? banReason : undefined}
      className={`w-full text-left rounded-xl border transition-all duration-200 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
        isBanned
          ? "cursor-not-allowed border-rose-300 bg-rose-50 opacity-75 dark:border-rose-900/70 dark:bg-rose-950/30"
          : isMyVote
            ? colors.active
            : colors.idle
      }`}
    >
      <div className="relative px-4 py-3">
        {!isBanned && pct > 0 && (
          <div
            className={`absolute inset-0 origin-left transition-all duration-500 ${isMyVote ? colors.bar : colors.barIdle}`}
            style={{ width: `${pct}%` }}
          />
        )}
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Icon size={15} className={`shrink-0 transition-colors ${isBanned ? "text-rose-500 dark:text-rose-400" : isMyVote ? colors.icon : colors.iconIdle}`} />
            <span className={`font-semibold text-sm truncate transition-colors ${isBanned ? "text-rose-700 dark:text-rose-300 line-through" : isMyVote ? colors.label : colors.labelIdle}`}>
              {label}
            </span>
            {isBanned && (
              <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black tracking-wider text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">BANLI</span>
            )}
            {isLeading && (
              <span className="shrink-0 text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-bold px-2 py-0.5 rounded-full">👑 Önde</span>
            )}
            {isMyVote && (
              <span className={`shrink-0 text-xs font-bold px-2 py-0.5 rounded-full ${colors.badge}`}>Oyum</span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isBanned ? (
              <span className="text-xs font-black text-rose-500 dark:text-rose-400">OY YOK</span>
            ) : (
              <>
                <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">{count || 0} oy</span>
                <span className={`text-xs font-bold w-10 text-right ${isMyVote ? colors.pct : "text-slate-400 dark:text-zinc-500"}`}>{isNaN(pct) ? 0 : pct}%</span>
              </>
            )}
          </div>
        </div>
        {isBanned && banReason && (
          <p className="relative mt-2 pr-2 text-[11px] font-semibold leading-snug text-rose-600/90 dark:text-rose-300/90">
            {banReason}
          </p>
        )}
      </div>
    </button>
  );
};

export default RestaurantVote;
