import React from "react";
import { Clock3, Megaphone } from "lucide-react";

interface OrderNoticeProps {
  /** info: sipariş açıkken bilgi mesajları (altın). closed: sipariş kapalıyken nedeni (kırmızı). */
  tone: "info" | "closed";
  /** Dönüşümlü gösterilen mesajlar. Tamamı aynı hücrede durur; yükseklik en uzun mesaja göre sabit kalır. */
  messages: readonly string[];
  /** Şu an görünen mesajın sırası. */
  activeIndex: number;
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
 * Sipariş sayfasının başlığının hemen altındaki bilgi şeridi: kenarları silinen yumuşak bir bant, simge ve mesaj.
 * Üst kenarı başlığın alt çizgisidir. Mesajlar birbirinin üzerinde durup yumuşakça değişir, bu yüzden mesaj uzunluğu
 * farklı olsa da şerit zıplamaz; uzun mesaj dar ekranda sarar. Başlığı kalabalıklaştırmaz ve yüksekliğini değiştirmez.
 */
const OrderNotice: React.FC<OrderNoticeProps> = ({ tone, messages, activeIndex }) => {
  const { text, glow, line, icon, Icon } = TONES[tone];

  return (
    <div
      role="status"
      className={`relative ml-60 isolate flex items-center justify-center gap-2.5 px-4 py-2.5 text-[13px] font-semibold leading-snug sm:px-6 sm:text-sm ${text}`}
    >
      <span aria-hidden="true" className={`absolute inset-0 -z-10 bg-gradient-to-r from-transparent ${glow} to-transparent`} />
      <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 -z-10 h-px bg-gradient-to-r from-transparent ${line} to-transparent`} />
      <Icon className={`h-4 w-4 shrink-0 ${icon}`} aria-hidden="true" />
      <div className="grid min-w-0 max-w-3xl">
        {messages.map((message, index) => (
          <span
            key={index}
            aria-hidden={index !== activeIndex}
            className={`col-start-1 row-start-1 flex items-center justify-start text-balance text-left transition-opacity duration-500 motion-reduce:transition-none ${
              index === activeIndex ? "opacity-100" : "pointer-events-none select-none opacity-0"
            }`}
          >
            {message}
          </span>
        ))}
      </div>
    </div>
  );
};

export default OrderNotice;
