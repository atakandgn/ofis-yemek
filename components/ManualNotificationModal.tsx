import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BellRing, CheckCircle2, ChevronLeft, Send, X } from "lucide-react";
import { toast } from "react-toastify";
import type { NotificationType, Order } from "../types";
import { notificationService } from "../services/notificationService";

interface ManualNotificationModalProps {
  order: Order;
  token: string;
  onClose: () => void;
}

interface NotificationTemplate {
  id: string;
  label: string;
  title: string;
  message: string;
  type: NotificationType;
  tone: "cyan" | "violet" | "amber" | "emerald" | "sky";
}

const TEMPLATES: NotificationTemplate[] = [
  {
    id: "payment",
    label: "💳 Ödeme hatırlatması",
    title: "Ödeme hatırlatması 💳",
    message:
      "Sipariş ödemen henüz bekliyor. Uygun olduğunda ödeme panelini kullanabilirsin.",
    type: "payment",
    tone: "cyan",
  },
  {
    id: "order",
    label: "🍽️ Sipariş hatırlatması",
    title: "Siparişini kontrol et 🍽️",
    message: "Sipariş detaylarını ve seçtiğin ürünleri kontrol etmeyi unutma.",
    type: "order",
    tone: "violet",
  },
  {
    id: "vote",
    label: "🗳️ Restoran oyu hatırlatması",
    title: "Restoran seçimine katıl 🗳️",
    message: "Bugünün restoranı için oyunu kullanmayı unutma!",
    type: "warning",
    tone: "amber",
  },
  {
    id: "game",
    label: "🎮 Oyun ve lig daveti",
    title: "Foody Quest seni bekliyor 🎮",
    message: "Lig skorunu bırak, sıralamaya katıl ve biraz eğlen!",
    type: "success",
    tone: "emerald",
  },
  {
    id: "custom",
    label: "✍️ Özel mesaj",
    title: "Bilgilendirme",
    message: "",
    type: "info",
    tone: "sky",
  },
];

const TEMPLATE_TONES: Record<NotificationTemplate["tone"], { selected: string; idle: string }> = {
  cyan: {
    selected: "border-cyan-400 bg-cyan-50 text-cyan-800 ring-2 ring-cyan-100 dark:bg-cyan-950/40 dark:text-cyan-200 dark:ring-cyan-900",
    idle: "border-cyan-100 bg-cyan-50/40 text-cyan-700 hover:border-cyan-300 dark:border-cyan-950 dark:bg-cyan-950/20 dark:text-cyan-300",
  },
  violet: {
    selected: "border-violet-400 bg-violet-50 text-violet-800 ring-2 ring-violet-100 dark:bg-violet-950/40 dark:text-violet-200 dark:ring-violet-900",
    idle: "border-violet-100 bg-violet-50/40 text-violet-700 hover:border-violet-300 dark:border-violet-950 dark:bg-violet-950/20 dark:text-violet-300",
  },
  amber: {
    selected: "border-amber-400 bg-amber-50 text-amber-800 ring-2 ring-amber-100 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900",
    idle: "border-amber-100 bg-amber-50/40 text-amber-700 hover:border-amber-300 dark:border-amber-950 dark:bg-amber-950/20 dark:text-amber-300",
  },
  emerald: {
    selected: "border-emerald-400 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-900",
    idle: "border-emerald-100 bg-emerald-50/40 text-emerald-700 hover:border-emerald-300 dark:border-emerald-950 dark:bg-emerald-950/20 dark:text-emerald-300",
  },
  sky: {
    selected: "border-sky-400 bg-sky-50 text-sky-800 ring-2 ring-sky-100 dark:bg-sky-950/40 dark:text-sky-200 dark:ring-sky-900",
    idle: "border-sky-100 bg-sky-50/40 text-sky-700 hover:border-sky-300 dark:border-sky-950 dark:bg-sky-950/20 dark:text-sky-300",
  },
};

const ManualNotificationModal: React.FC<ManualNotificationModalProps> = ({
  order,
  token,
  onClose,
}) => {
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id);
  const [title, setTitle] = useState(TEMPLATES[0].title);
  const [message, setMessage] = useState(TEMPLATES[0].message);
  const [type, setType] = useState<NotificationType>(TEMPLATES[0].type);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !sending) onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [onClose, sending]);

  const selectTemplate = (id: string) => {
    const template = TEMPLATES.find((item) => item.id === id) ?? TEMPLATES[0];
    setTemplateId(template.id);
    setTitle(template.title);
    setMessage(template.message);
    setType(template.type);
    setConfirming(false);
  };

  const valid = title.trim().length >= 2 && message.trim().length >= 2;
  const selectedTemplate =
    TEMPLATES.find((template) => template.id === templateId) ?? TEMPLATES[0];

  const sendNotification = async () => {
    if (!valid || sending) return;
    setSending(true);
    try {
      await notificationService.sendAsAdmin(token, {
        title: title.trim(),
        message: message.trim(),
        type,
        targetUserId: order.userId,
      });
      toast.success(`${order.name} kullanıcısına bildirim gönderildi`);
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Bildirim gönderilemedi",
      );
      setSending(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[12000] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Bildirim penceresini kapat"
        onClick={onClose}
        disabled={sending}
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-notification-title"
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-indigo-600 to-violet-600 p-5 text-white dark:border-zinc-700">
          <div className="flex gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              <BellRing className="h-5 w-5" />
            </span>
            <div>
              <h2 id="manual-notification-title" className="font-black">
                {confirming ? "Bildirimi onayla" : "Kişiye bildirim gönder"}
              </h2>
              <p className="mt-1 text-xs text-indigo-100">
                Alıcı: {order.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 transition hover:bg-white/25"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {!confirming ? (
          <div className="space-y-4 p-5">
            <div>
              <span className="mb-2 block text-xs font-bold text-slate-600 dark:text-zinc-300">
                Ne göndermek istiyorsun?
              </span>
              <div className="grid grid-cols-2 gap-2">
                {TEMPLATES.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => selectTemplate(template.id)}
                    aria-pressed={templateId === template.id}
                    className={`rounded-xl border px-3 py-3 text-left text-xs font-black transition ${template.id === "custom" ? "col-span-2" : ""} ${templateId === template.id ? TEMPLATE_TONES[template.tone].selected : TEMPLATE_TONES[template.tone].idle}`}
                  >
                    {template.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="mb-2 block text-xs font-bold text-slate-600 dark:text-zinc-300">
                Başlık
              </span>
              <input
                value={title}
                maxLength={80}
                onChange={(event) => setTitle(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:ring-indigo-900"
              />
            </label>

            <label className="block">
              <span className="mb-2 flex justify-between text-xs font-bold text-slate-600 dark:text-zinc-300">
                <span>Mesaj</span>
                <span className="font-medium text-slate-400">{message.length}/500</span>
              </span>
              <textarea
                value={message}
                maxLength={500}
                rows={4}
                autoFocus={templateId === "custom"}
                onChange={(event) => setMessage(event.target.value)}
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:ring-indigo-900"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-bold text-slate-600 dark:text-zinc-300">
                Bildirim türü
              </span>
              <select
                value={type}
                onChange={(event) => setType(event.target.value as NotificationType)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
              >
                <option value="info">Bilgi</option>
                <option value="success">Başarılı</option>
                <option value="warning">Uyarı</option>
                <option value="order">Sipariş</option>
                <option value="payment">Ödeme</option>
                <option value="result">Sonuç / Oyun</option>
              </select>
            </label>

            <button
              type="button"
              disabled={!valid}
              onClick={() => setConfirming(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Devam et
            </button>
          </div>
        ) : (
          <div className="space-y-5 p-5">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="flex items-center gap-2 font-black text-amber-800 dark:text-amber-300">
                <CheckCircle2 className="h-5 w-5" />
                Bildirim gönderilsin mi?
              </div>
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                Bu bildirim yalnızca {order.name} kullanıcısına gönderilecek.
              </p>
            </div>

            <div className={`rounded-2xl border p-4 ${TEMPLATE_TONES[selectedTemplate.tone].selected}`}>
              <p className="font-black text-slate-800 dark:text-white">{title}</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
                {message}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={sending}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-100 py-3 font-bold text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              >
                <ChevronLeft className="h-4 w-4" />
                Geri dön
              </button>
              <button
                type="button"
                onClick={sendNotification}
                disabled={sending}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {sending ? "Gönderiliyor..." : "Onayla ve gönder"}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
};

export default ManualNotificationModal;
