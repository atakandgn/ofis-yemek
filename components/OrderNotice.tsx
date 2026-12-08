import React from "react";
import { Clock3, Megaphone } from "lucide-react";

interface OrderNoticeProps {
  /** info: sipariş açıkken bilgi mesajı (altın). closed: sipariş kapalıyken nedeni (kırmızı). */
  tone: "info" | "closed";
  /** Mesaj değişince geçiş animasyonunu yeniden başlatır. */
  messageKey?: string | number;
  children: React.ReactNode;
}

const TONES = {
  info: {
    text: "text-amber-800 dark:text-amber-300",
    glow: "via-amber-100/80 dark:via-amber-400/10",
    line: "via-amber-300/70 dark:via-amber-400/30",
    icon: "text-amber-500 dark:text-amber-400",
    Icon: Megaphone,
  },
  closed: {
    text: "text-rose-800 dark:text-rose-300",
    glow: "via-rose-100/80 dark:via-rose-400/10",
    line: "via-rose-300/70 dark:via-rose-400/30",
    icon: "text-rose-500 dark:text-rose-400",
    Icon: Clock3,
  },
} as const;

/**
 * Sipariş sayfasının başlığının hemen altındaki bilgi şeridi: kenarları silinen yumuşak bir bant, simge ve ortalanmış mesaj.
 * Üst kenarı başlığın alt çizgisidir. Uzun mesaj bantta rahatça sarar; başlığı kalabalıklaştırmaz ve yüksekliğini değiştirmez.
 */
const OrderNotice: React.FC<OrderNoticeProps> = ({ tone, messageKey, children }) => {
  const { text, glow, line, icon, Icon } = TONES[tone];

  return (
    <div
      role="status"
      className={`relative isolate flex items-center justify-center gap-2.5 px-6 py-2.5 text-center text-sm font-semibold leading-snug ${text}`}
    >
      <span aria-hidden="true" className={`absolute inset-0 -z-10 bg-gradient-to-r from-transparent ${glow} to-transparent`} />
      <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 -z-10 h-px bg-gradient-to-r from-transparent ${line} to-transparent`} />
      <Icon className={`h-4 w-4 shrink-0 ${icon}`} aria-hidden="true" />
      <span key={messageKey} className="animate-fade-in-up max-w-3xl text-balance">
        {children}
      </span>
    </div>
  );
};

export default OrderNotice;
