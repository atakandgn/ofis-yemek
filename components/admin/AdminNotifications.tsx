import React, { useEffect, useState } from "react";
import { BellRing, Bot, RefreshCw, Send, Users } from "lucide-react";
import { toast } from "react-toastify";
import type { NotificationType } from "../../types";
import { notificationService } from "../../services/notificationService";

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

interface AdminNotificationUser {
  id: number;
  username: string;
  approved: boolean;
}

interface Props {
  token: string;
  users: AdminNotificationUser[];
  settings: NotificationAutomationSettings;
  onSettingsChange: (settings: NotificationAutomationSettings) => void;
  onSaveSettings: () => Promise<void> | void;
  settingsSaving: boolean;
}

const TEMPLATES: Array<{ id: string; label: string; emoji: string; title: string; message: string; type: NotificationType; tone: string }> = [
  { id: "order", label: "Sipariş açıldı", emoji: "🍽️", title: "Siparişler açıldı 🍽️", message: "Menü hazır! Sipariş saatini kaçırmadan seçimini yapabilirsin.", type: "order", tone: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/30 dark:text-violet-300" },
  { id: "cutoff", label: "Son dakikalar", emoji: "⏰", title: "Sipariş için son dakikalar ⏰", message: "Mutfak kapıları kapanmadan siparişini tamamlamayı unutma!", type: "warning", tone: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300" },
  { id: "payment", label: "Ödeme", emoji: "💳", title: "Ödeme hatırlatması 💳", message: "Sipariş ödemen bekliyor. Uygun olduğunda ödeme panelini kullanabilirsin.", type: "payment", tone: "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/30 dark:text-cyan-300" },
  { id: "game", label: "Oyun ligi", emoji: "🎮", title: "Foody Quest seni bekliyor 🎮", message: "Lig skorunu bırak, sıralamaya katıl ve biraz eğlen!", type: "success", tone: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300" },
  { id: "custom", label: "Özel mesaj", emoji: "✍️", title: "Bilgilendirme", message: "", type: "info", tone: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-300" },
];

const AUTOMATIONS: Array<{ key: keyof NotificationAutomationSettings; title: string; detail: string }> = [
  { key: "paymentReminderEnabled", title: "Ödeme hatırlatmaları", detail: "Ödemesi bekleyen aktif siparişler" },
  { key: "gameReminderEnabled", title: "Günlük lig daveti", detail: "O gün henüz oyun oynamayanlar" },
  { key: "restaurantChangeEnabled", title: "Restoran değişikliği", detail: "Aktif restoran değiştiğinde herkes" },
  { key: "orderCutoffEnabled", title: "Sipariş kapanış uyarısı", detail: "Siparişi olmayan kullanıcılar" },
  { key: "voteReminderEnabled", title: "Restoran oyu uyarısı", detail: "Oy vermeyen kullanıcılar" },
  { key: "paymentConfirmationEnabled", title: "Ödeme teşekkür mesajı", detail: "Ödeme tamamlandığında ilgili kullanıcı" },
];

const AdminNotifications: React.FC<Props> = ({ token, users, settings, onSettingsChange, onSaveSettings, settingsSaving }) => {
  const [templateId, setTemplateId] = useState("order");
  const first = TEMPLATES[0];
  const [title, setTitle] = useState(first.title);
  const [message, setMessage] = useState(first.message);
  const [type, setType] = useState<NotificationType>(first.type);
  const [target, setTarget] = useState<string>("");
  const [sending, setSending] = useState(false);
  const [unpaidRecipients, setUnpaidRecipients] = useState<
    Array<{ id: number; username: string; totalPrice: number }>
  >([]);
  const [unpaidRecipientsLoading, setUnpaidRecipientsLoading] = useState(false);
  const [unpaidRecipientsError, setUnpaidRecipientsError] = useState(false);

  const loadUnpaidRecipients = async () => {
    setUnpaidRecipientsLoading(true);
    setUnpaidRecipientsError(false);
    try {
      const result = await notificationService.getRecipientGroup(
        token,
        "unpaid",
      );
      setUnpaidRecipients(result.recipients);
    } catch {
      setUnpaidRecipientsError(true);
    } finally {
      setUnpaidRecipientsLoading(false);
    }
  };

  useEffect(() => {
    if (target !== "unpaid") return;
    void loadUnpaidRecipients();
  }, [target, token]);

  const choose = (id: string) => {
    const template = TEMPLATES.find((item) => item.id === id) ?? first;
    setTemplateId(template.id);
    setTitle(template.title);
    setMessage(template.message);
    setType(template.type);
  };

  const send = async () => {
    if (title.trim().length < 2 || message.trim().length < 2) {
      toast.error("Başlık ve mesaj gerekli");
      return;
    }
    setSending(true);
    try {
      const result = await notificationService.sendAsAdmin(token, {
        title: title.trim(),
        message: message.trim(),
        type,
        targetUserId:
          target && target !== "unpaid" ? Number(target) : null,
        ...(target === "unpaid" ? { targetGroup: "unpaid" as const } : {}),
      });
      if (target === "unpaid") {
        if (result.recipientCount === 0) {
          toast.info("Ödeme bekleyen kullanıcı yok; bildirim gönderilmedi");
        } else {
          toast.success(
            `${result.recipientCount} ödeme bekleyen kullanıcıya bildirim gönderildi`,
          );
        }
      } else {
        toast.success(
          target
            ? "Kullanıcıya bildirim gönderildi"
            : "Duyuru herkese gönderildi",
        );
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Bildirim gönderilemedi");
    } finally {
      setSending(false);
    }
  };

  const toggle = (key: keyof NotificationAutomationSettings) => {
    if (typeof settings[key] !== "boolean") return;
    onSettingsChange({ ...settings, [key]: !settings[key] });
  };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <section data-tour="notifications-manual" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300"><Send className="h-5 w-5" /></span><div><h2 className="text-base font-black">Manuel duyuru</h2><p className="text-xs font-medium text-slate-500 dark:text-zinc-400">Herkese, ödeme bekleyenlere veya belirli bir kullanıcıya gönder.</p></div></div>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5 xl:grid-cols-3">{TEMPLATES.map((template) => <button key={template.id} type="button" onClick={() => choose(template.id)} className={`rounded-2xl border p-3 text-left transition ${template.tone} ${templateId === template.id ? "ring-2 ring-current ring-offset-2 dark:ring-offset-zinc-900" : "opacity-70 hover:opacity-100"}`}><span className="text-xl">{template.emoji}</span><span className="mt-2 block text-[10px] font-black">{template.label}</span></button>)}</div>
        <div className="mt-5 space-y-4">
          <label className="block"><span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-400">Alıcı</span><select value={target} onChange={(event) => setTarget(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-bold outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-800"><option value="">Tüm onaylı kullanıcılar</option><option value="unpaid">💳 Ödeme yapmamış kişiler</option>{users.filter((user) => user.approved).map((user) => <option key={user.id} value={user.id}>{user.username}</option>)}</select></label>
          {target === "unpaid" && (
            <div className="overflow-hidden rounded-2xl border border-cyan-200 bg-cyan-50/60 dark:border-cyan-900/60 dark:bg-cyan-950/20">
              <div className="flex items-center justify-between gap-3 border-b border-cyan-200/70 px-4 py-3 dark:border-cyan-900/60">
                <div>
                  <p className="text-xs font-black text-cyan-800 dark:text-cyan-200">
                    Ödeme bekleyen alıcılar
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold text-cyan-600 dark:text-cyan-400">
                    {unpaidRecipientsLoading
                      ? "Güncel liste yükleniyor…"
                      : `${unpaidRecipients.length} kişi seçildi`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadUnpaidRecipients()}
                  disabled={unpaidRecipientsLoading}
                  aria-label="Ödeme bekleyen alıcıları yenile"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-cyan-700 shadow-sm transition hover:bg-cyan-100 disabled:opacity-50 dark:bg-zinc-900 dark:text-cyan-300"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${unpaidRecipientsLoading ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
              {unpaidRecipientsLoading ? (
                <div className="space-y-2 p-3">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="h-9 animate-pulse rounded-xl bg-cyan-100/70 dark:bg-cyan-900/30" />
                  ))}
                </div>
              ) : unpaidRecipientsError ? (
                <div className="p-4 text-center text-xs font-bold text-rose-600 dark:text-rose-300">
                  Alıcı listesi yüklenemedi.
                </div>
              ) : unpaidRecipients.length === 0 ? (
                <div className="p-4 text-center text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Ödeme bekleyen kullanıcı bulunmuyor.
                </div>
              ) : (
                <div className="max-h-48 space-y-1.5 overflow-y-auto p-3">
                  {unpaidRecipients.map((recipient) => (
                    <div key={recipient.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 shadow-sm dark:bg-zinc-900">
                      <span className="min-w-0 truncate text-xs font-black text-slate-700 dark:text-zinc-200">
                        {recipient.username}
                      </span>
                      <span className="shrink-0 text-[10px] font-black text-cyan-700 dark:text-cyan-300">
                        ₺{recipient.totalPrice.toLocaleString("tr-TR")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <label className="block"><span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-400">Başlık</span><input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-bold outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-800" /></label>
          <label className="block"><span className="mb-1.5 flex justify-between text-[10px] font-black uppercase tracking-wider text-slate-400"><span>Mesaj</span><span>{message.length}/500</span></span><textarea value={message} maxLength={500} rows={5} onChange={(event) => setMessage(event.target.value)} className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm leading-relaxed outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-800" /></label>
          <button type="button" onClick={() => void send()} disabled={sending} className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 text-sm font-black text-white hover:bg-indigo-700 disabled:opacity-50"><Send className="h-4 w-4" />{sending ? "Gönderiliyor…" : target === "unpaid" ? "Ödeme yapmayanlara gönder" : target ? "Kullanıcıya gönder" : "Herkese gönder"}</button>
        </div>
      </section>

      <section data-tour="notifications-automation" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300"><Bot className="h-5 w-5" /></span><div><h2 className="text-base font-black">Otomatik bildirimler</h2><p className="text-xs font-medium text-slate-500 dark:text-zinc-400">Europe/Istanbul zamanlamasıyla çalışır.</p></div></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">{AUTOMATIONS.map((item) => { const enabled = Boolean(settings[item.key]); return <button key={item.key} type="button" onClick={() => toggle(item.key)} aria-pressed={enabled} className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition ${enabled ? "border-indigo-200 bg-indigo-50/60 dark:border-indigo-900 dark:bg-indigo-950/25" : "border-slate-200 bg-slate-50 dark:border-zinc-800 dark:bg-zinc-800/50"}`}><span><span className="block text-xs font-black">{item.title}</span><span className="mt-1 block text-[10px] font-medium text-slate-500 dark:text-zinc-400">{item.detail}</span></span><span className={`relative h-6 w-11 shrink-0 rounded-full transition ${enabled ? "bg-indigo-600" : "bg-slate-300 dark:bg-zinc-600"}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition ${enabled ? "left-6" : "left-1"}`} /></span></button>; })}</div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="rounded-2xl bg-slate-50 p-4 dark:bg-zinc-800/60"><span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Ödeme aralığı</span><div className="mt-2 flex items-center gap-2"><input type="number" min={1} max={1440} value={settings.paymentReminderIntervalMinutes} disabled={!settings.paymentReminderEnabled} onChange={(event) => onSettingsChange({ ...settings, paymentReminderIntervalMinutes: Number(event.target.value) })} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-black disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900" /><span className="text-xs font-bold text-slate-400">dk</span></div></label>
          <label className="rounded-2xl bg-slate-50 p-4 dark:bg-zinc-800/60"><span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Oyun bildirimi</span><input type="time" value={settings.gameReminderTime} disabled={!settings.gameReminderEnabled} onChange={(event) => onSettingsChange({ ...settings, gameReminderTime: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-black disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900" /></label>
          <label className="rounded-2xl bg-slate-50 p-4 dark:bg-zinc-800/60"><span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Sipariş uyarısı</span><div className="mt-2 flex items-center gap-2"><input type="number" min={1} max={240} value={settings.orderCutoffMinutes} disabled={!settings.orderCutoffEnabled} onChange={(event) => onSettingsChange({ ...settings, orderCutoffMinutes: Number(event.target.value) })} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-black disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900" /><span className="text-xs font-bold text-slate-400">dk önce</span></div></label>
          <label className="rounded-2xl bg-slate-50 p-4 dark:bg-zinc-800/60"><span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Oy uyarısı</span><div className="mt-2 flex items-center gap-2"><input type="number" min={1} max={240} value={settings.voteReminderMinutes} disabled={!settings.voteReminderEnabled} onChange={(event) => onSettingsChange({ ...settings, voteReminderMinutes: Number(event.target.value) })} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-black disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900" /><span className="text-xs font-bold text-slate-400">dk önce</span></div></label>
        </div>
        <button type="button" onClick={() => void onSaveSettings()} disabled={settingsSaving} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3.5 text-sm font-black text-white hover:bg-violet-700 disabled:opacity-50"><BellRing className="h-4 w-4" />{settingsSaving ? "Kaydediliyor…" : "Otomasyonları kaydet"}</button>
        <div className="mt-3 flex items-center gap-2 text-[10px] font-semibold text-slate-400"><Users className="h-3.5 w-3.5" /> Hedef listeleri gönderim anında güncel veriden hesaplanır.</div>
      </section>
    </div>
  );
};

export default AdminNotifications;
