import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { BellRing, Check, RefreshCw } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { notificationService } from "../../services/notificationService";
import { money } from "./AdminAnalytics";

type Recipient = { id: number; username: string; totalPrice: number };

const REMINDER = {
  title: "Ödeme hatırlatması 💳",
  message: "Sipariş ödemen bekliyor. Uygun olduğunda ödeme panelinden IBAN'ı kopyalayabilirsin.",
  type: "payment" as const,
};

/**
 * Genel bakıştaki borç özeti: ödemesi bekleyen kişiler, tutarları ve tek tıkla
 * hatırlatma. Mevcut "unpaid" alıcı grubu ve yönetici bildirim uç noktasını kullanır.
 */
const UnpaidList: React.FC<{ refreshKey?: number }> = ({ refreshKey = 0 }) => {
  const { token } = useAuth();
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState<number | "all" | null>(null);
  const [reminded, setReminded] = useState<Set<number>>(new Set());

  const load = async () => {
    if (!token) return;
    setLoading(true);
    setFailed(false);
    try {
      const result = await notificationService.getRecipientGroup(token, "unpaid");
      setRecipients(result.recipients);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, refreshKey]);

  const remind = async (target: Recipient | "all") => {
    if (!token) return;
    setSending(target === "all" ? "all" : target.id);
    try {
      const result = await notificationService.sendAsAdmin(token, {
        ...REMINDER,
        targetUserId: target === "all" ? null : target.id,
        ...(target === "all" ? { targetGroup: "unpaid" as const } : {}),
      });
      setReminded((current) => {
        const next = new Set(current);
        (target === "all" ? recipients : [target]).forEach((r) => next.add(r.id));
        return next;
      });
      toast.success(
        target === "all"
          ? `${result.recipientCount ?? recipients.length} kişiye hatırlatma gönderildi`
          : `${target.username} kişisine hatırlatma gönderildi`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Hatırlatma gönderilemedi");
    } finally {
      setSending(null);
    }
  };

  if (!loading && !failed && recipients.length === 0) return null;

  const total = recipients.reduce((sum, r) => sum + r.totalPrice, 0);

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Borç özeti</p>
          <h3 className="mt-1 text-lg font-black">
            Ödeme bekleyenler{recipients.length > 0 && ` · ${recipients.length} kişi · ${money(total)}`}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Listeyi yenile"
            className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          {recipients.length > 1 && (
            <button
              type="button"
              onClick={() => void remind("all")}
              disabled={sending !== null}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-black text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <BellRing className="h-4 w-4" />
              {sending === "all" ? "Gönderiliyor…" : "Hepsine hatırlat"}
            </button>
          )}
        </div>
      </div>

      {failed ? (
        <p className="mt-4 text-sm font-semibold text-rose-600">Liste yüklenemedi. Yenilemeyi dene.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 dark:divide-zinc-800">
          {recipients.map((r) => {
            const done = reminded.has(r.id);
            return (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0 truncate text-sm font-bold">{r.username}</span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="text-sm font-black text-emerald-600 dark:text-emerald-300">{money(r.totalPrice)}</span>
                  <button
                    type="button"
                    onClick={() => void remind(r)}
                    disabled={sending !== null || done}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-black text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : <BellRing className="h-3.5 w-3.5" />}
                    {done ? "Gönderildi" : sending === r.id ? "…" : "Hatırlat"}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default UnpaidList;
