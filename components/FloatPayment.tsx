import React, { useState, useMemo, useRef, useEffect } from "react";
import { Check, Copy } from "lucide-react";
import { Order, MenuItem } from "../types";
import { MENU_OPTIONS } from "../constants";
import PopConfirm from "./PopConfirm";

interface FloatPaymentProps {
  orders: Order[];
  menu?: MenuItem[];
  currentUser?: string;
  currentUserId?: number;
  onUpdatePayment?: (userId: number, isPaid: boolean) => void;
}

// Ödeme bilgileri — buraya gerçek bilgileri yazın
const PAYMENT_INFO = {
  iban: "TR89 0011 1000 0000 0120 5299 42", // "TR02 0004 6008 2788 8000 0755 42",
  accountHolder: "Muhammed Burak Yazal", // "Atakan DOĞAN ",
  bankName: "QNB", // "Akbank",
  qrImage: "/qr-code.jpeg", // public klasörüne QR PNG dosyasını koyun
};

const FloatPayment: React.FC<FloatPaymentProps> = ({
  orders,
  menu = [],
  currentUser,
  onUpdatePayment,
  currentUserId,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isQrPreviewOpen, setIsQrPreviewOpen] = useState(false);
  const [isQrImageError, setIsQrImageError] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Menü öğelerini al
  const menuItems = useMemo(() => {
    if (menu && menu.length > 0) return menu;
    return MENU_OPTIONS.map((name, index) => ({
      id: index,
      name,
      price: 0,
      active: true,
    }));
  }, [menu]);

  // Mevcut kullanıcının bugünkü siparişini bul
  const userOrder = useMemo(() => {
    if (!currentUser) return null;
    const today = new Date().toISOString().split("T")[0];
    return (
      orders.find((order) => {
        const orderDate = order.createdAt
          ? order.createdAt.split("T")[0]
          : today;
        return order.name === currentUser;
      }) || null
    );
  }, [orders, currentUser]);

  // Kullanıcının sipariş toplamını hesapla
  const userTotal = useMemo(() => {
    if (!userOrder) return 0;
    if ((userOrder.discountPercent ?? 0) > 0) return userOrder.totalPrice;
    let total = 0;
    userOrder.choices.forEach((choice) => {
      const menuItem = menuItems.find((m) => m.name === choice.item);
      if (menuItem) {
        total += menuItem.price * choice.quantity;
      }
    });
    return total;
  }, [userOrder, menuItems]);

  // Dışarı tıklama ile kapatma
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      // PopConfirm portalı açıksa (popconfirm-content class'ı içindeyse) kapatma
      if ((e.target as Element).closest?.('.popconfirm-content')) return;
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node) &&
        !isQrPreviewOpen
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen && !isQrPreviewOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, isQrPreviewOpen]);

  // IBAN kopyalama
  const handleCopyIban = async () => {
    try {
      await navigator.clipboard.writeText(PAYMENT_INFO.iban.replace(/\s/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const textArea = document.createElement("textarea");
      textArea.value = PAYMENT_INFO.iban.replace(/\s/g, "");
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getItemPrice = (itemName: string): number => {
    const menuItem = menuItems.find((m) => m.name === itemName);
    return menuItem?.price || 0;
  };

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[998] animate-backdrop-fade"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* QR Preview Modal */}
      {isQrPreviewOpen && !isQrImageError && (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/75 backdrop-blur-sm animate-backdrop-fade"
            onClick={() => setIsQrPreviewOpen(false)}
            aria-label="QR önizlemeyi kapat"
          />

          <div className="relative z-[1201] w-full max-w-xl bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-zinc-700 p-4 sm:p-5 animate-payment-slide-up">
            <button
              type="button"
              onClick={() => setIsQrPreviewOpen(false)}
              className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 flex items-center justify-center transition-colors"
              aria-label="Kapat"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>

            <img
              src={PAYMENT_INFO.qrImage}
              alt="Ödeme QR Kodu büyük önizleme"
              className="w-full max-h-[75vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}

      {/* Float Button */}
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed bottom-6 left-6 z-[1000] w-14 h-14 rounded-2xl shadow-2xl flex items-center justify-center transition-all duration-300 group ${isOpen
          ? "bg-rose-500 hover:bg-rose-600 rotate-45 scale-95"
          : "bg-gradient-to-br from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 hover:scale-110 hover:shadow-indigo-300/50 dark:hover:shadow-indigo-900/50"
          }`}
        title="Hesap Öde"
      >
        {isOpen ? (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-7 w-7 text-white transition-transform"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 4v16m8-8H4"
            />
          </svg>
        ) : (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-7 w-7 text-white group-hover:scale-110 transition-transform"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
            />
          </svg>
        )}
      </button>

      {/* Payment Panel */}
      {isOpen && (
        <div
          ref={panelRef}
          className="fixed bottom-24 left-4 right-4 sm:right-auto sm:left-6 z-[999] sm:w-[360px] max-h-[calc(100dvh-7rem)] overflow-y-auto bg-white dark:bg-zinc-800 rounded-3xl shadow-2xl shadow-slate-300/50 dark:shadow-none border border-slate-100 dark:border-zinc-700 animate-payment-slide-up transition-colors duration-300 overflow-x-hidden"
        >
          {/* Header */}
          <div className="p-6 pb-4 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-t-3xl relative overflow-hidden">
            <div className="absolute top-0 right-0 -mr-6 -mt-6 w-24 h-24 bg-white/10 rounded-full blur-2xl" />
            <div className="absolute bottom-0 left-0 -ml-4 -mb-4 w-20 h-20 bg-white/5 rounded-full blur-xl" />
            <div className="relative">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm flex-shrink-0">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-6 w-6 text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-white leading-none">
                      Hesap Öde
                    </h3>
                    <p className="text-xs text-indigo-200 font-medium mt-0.5">
                      Hızlı ödeme bilgileri
                    </p>
                  </div>
                </div>

                {/* Ödeme Durumu — header sağ taraf */}
                {userOrder && currentUserId && (
                  <PopConfirm
                    title={userOrder.isPaid ? "Ödemeyi geri al" : "Ödeme onayı"}
                    description={
                      userOrder.isPaid
                        ? "Ödeme durumunuzu 'Ödenmedi' olarak güncellemek istiyor musunuz?"
                        : "Hesabınızı ödediğinizi onaylamak istiyor musunuz?"
                    }
                    onConfirm={() => onUpdatePayment?.(currentUserId, !userOrder.isPaid)}
                    confirmText={userOrder.isPaid ? "Geri Al" : "Ödedim"}
                    cancelText="Vazgeç"
                    variant={userOrder.isPaid ? "danger" : "default"}
                  >
                    <button
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border transition-all duration-200 group ${
                        userOrder.isPaid
                          ? "bg-white/15 border-white/20 hover:bg-white/25"
                          : "bg-white/10 border-white/15 hover:bg-white/20"
                      }`}
                    >
                      <div className="text-left">
                        <p className="text-[9px] font-semibold text-indigo-200 uppercase tracking-wider leading-none mb-0.5">Ödeme</p>
                        <p className={`text-xs font-bold leading-none ${
                          userOrder.isPaid ? "text-emerald-300" : "text-white/70"
                        }`}>
                          {userOrder.isPaid ? "Ödendi ✓" : "Ödenmedi"}
                        </p>
                      </div>
                      <div className={`relative w-9 h-5 rounded-full transition-all duration-300 flex-shrink-0 ${
                        userOrder.isPaid ? "bg-emerald-400" : "bg-white/20 group-hover:bg-white/30"
                      }`}>
                        <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-300 ${
                          userOrder.isPaid ? "translate-x-4" : "translate-x-0"
                        }`} />
                      </div>
                    </button>
                  </PopConfirm>
                )}
              </div>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* QR Kod */}
            <div className="flex flex-col items-center">
              <div className="bg-white rounded-2xl shadow-md border border-slate-100 dark:border-zinc-600 mb-3">
                {!isQrImageError ? (
                  <button
                    type="button"
                    onClick={() => setIsQrPreviewOpen(true)}
                    className="rounded-lg cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-800"
                    aria-label="QR kodunu büyük göster"
                  >
                    <img
                      src={"PAYMENT_INFO.qrImage"}
                      alt="Ödeme QR Kodu"
                      className="w-32 h-32 object-contain rounded-lg"
                      onError={() => setIsQrImageError(true)}
                    />
                  </button>
                ) : (
                  <div className="w-32 h-32 flex flex-col items-center justify-center text-slate-400 dark:text-zinc-500 bg-slate-50 dark:bg-zinc-700 rounded-lg">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-12 w-12 mb-2 opacity-50"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="1.5"
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    <span className="text-xs font-medium">
                      QR Kod Bulunamadı
                    </span>
                  </div>
                )}
              </div>
              <p className="text-[10px] text-slate-600 dark:text-zinc-400 font-medium uppercase tracking-wider">
                QR ile ödeme yapabilirsiniz
              </p>
              <span className="text-[9px] text-slate-500 dark:text-zinc-500 mt-0.5">
                 (Büyütmek için tıklayınız)
              </span>
            </div>

            {/* IBAN Bilgileri */}
            <div className="bg-slate-50 dark:bg-zinc-700/50 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="w-1.5 h-5 bg-indigo-600 rounded-full" />
                <span className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">
                  Hesap Bilgileri
                </span>
              </div>

              {/* Ad Soyad */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-zinc-400 font-medium">
                  Hesap Sahibi
                </span>
                <span className="text-sm font-bold text-slate-800 dark:text-white">
                  {PAYMENT_INFO.accountHolder}
                </span>
              </div>

              {/* Banka */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-zinc-400 font-medium">
                  Banka
                </span>
                <span className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                  {PAYMENT_INFO.bankName}
                </span>
              </div>

              {/* IBAN */}
              <div className="mt-2">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-slate-500 dark:text-zinc-400 font-medium">
                    IBAN
                  </span>
                  <button
                    onClick={handleCopyIban}
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg transition-all inline-flex items-center gap-1.5 ${copied
                      ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
                      : "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-200 dark:hover:bg-indigo-900/50"
                      }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Kopyalandı
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Kopyala
                      </>
                    )}
                  </button>
                </div>
                <div className="font-mono text-xs font-bold text-slate-800 dark:text-white bg-white dark:bg-zinc-800 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-600 tracking-wider select-all whitespace-nowrap">
                  {PAYMENT_INFO.iban}
                </div>
              </div>
            </div>



          {/* Sipariş Özeti */}
            <div className="bg-slate-50 dark:bg-zinc-700/50 rounded-2xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-1.5 h-5 bg-violet-500 rounded-full" />
                <span className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">
                  Sipariş Özetiniz
                </span>
              </div>

              {userOrder && userOrder.choices.length > 0 ? (
                <div className="space-y-2.5">
                  {userOrder.choices.map((choice, index) => {
                    const price = getItemPrice(choice.item);
                    const lineTotal = price * choice.quantity;
                    return (
                      <div
                        key={index}
                        className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-zinc-600 last:border-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm">🍽️</span>
                          <span className="text-sm font-medium text-slate-700 dark:text-zinc-300 capitalize">
                            {choice.item}
                          </span>
                          {choice.quantity > 1 && (
                            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-1.5 py-0.5 rounded-md">
                              x{choice.quantity}
                            </span>
                          )}
                        </div>
                        {price > 0 && (
                          <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                            ₺{lineTotal}
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {/* Toplam Tutar */}
                  {userTotal > 0 && (
                    <div className="mt-3 pt-3 border-t-2 border-dashed border-slate-200 dark:border-zinc-600">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-800 dark:text-white">
                          Toplam Tutar
                        </span>
                        <span className="text-xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600">
                          ₺{userTotal.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-slate-400 dark:text-zinc-500 text-sm font-medium">
                    📭 Henüz siparişiniz bulunmuyor
                  </p>
                  <p className="text-slate-300 dark:text-zinc-400 text-xs mt-1">
                    Sipariş verdikten sonra burada görünecek
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Footer note */}
          <div className="px-5 pb-4">
            <style>
              {`
                @keyframes rgbFlow {
                  0% { background-position: 0% 50%; }
                  50% { background-position: 100% 50%; }
                  100% { background-position: 0% 50%; }
                }
                .rgb-text-animate {
                  background: linear-gradient(
                    -45deg, 
                    #fb7185, /* Rose */
                    #fbbf24, /* Amber */
                    #34d399, /* Emerald */
                    #38bdf8, /* Sky Blue */
                    #818cf8, /* Indigo */
                    #e879f9, /* Fuchsia */
                    #fb7185  /* Rose (Kusursuz döngü için tekrar) */
                  );
                  background-size: 400% 400%;
                  -webkit-background-clip: text;
                  -webkit-text-fill-color: transparent;
                  animation: rgbFlow 6s ease-in-out infinite;
                }
              `}
            </style>

            <p className="text-[10px] text-center font-bold flex items-center justify-center gap-1 cursor-default">
              <span className="text-[12px]">📢</span>
              <span className="rgb-text-animate">Ödeme yaptıktan sonra sohbet üzerinden bildiriniz!</span>
              <span className="text-[12px]">💸✨</span>
            </p>
          </div>
        </div>
      )}
    </>
  );
};

export default FloatPayment;
