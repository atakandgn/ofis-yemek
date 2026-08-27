import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import type { AdminSection } from "./AdminShell";

interface TourStep {
  title: string;
  description: string;
  target?: string;
  section?: AdminSection;
}

const STEPS: TourStep[] = [
  {
    title: "Yönetim merkezine hoş geldiniz",
    description:
      "Bu kısa tur; canlı durumu takip etmeyi, içerikleri yönetmeyi ve rapor almayı adım adım gösterecek.",
    target: "tour-trigger",
  },
  {
    title: "Genel Bakış bölümü",
    description:
      "Sidebar'daki Genel Bakış, yönetim panelinin açılış ekranıdır. Canlı operasyonu ve yakın dönem performansını buradan izlersiniz.",
    target: "nav-overview",
    section: "overview",
  },
  {
    title: "Genel Bakış: canlı durum",
    description:
      "Bu kartlar onaylı kullanıcı, aktif sipariş, anlık tutar ve aktif restoranı gösterir. Veriler sipariş hareketleriyle güncellenir.",
    target: "overview-live",
    section: "overview",
  },
  {
    title: "Genel Bakış: dönem performansı",
    description:
      "Son 30 günün cirosunu, sipariş sayısını, ortalama sepeti ve ödeme oranını önceki eş dönemle karşılaştırın.",
    target: "overview-performance",
    section: "overview",
  },
  {
    title: "Kullanıcılar bölümü",
    description:
      "Bekleyen hesaplar ve ekip dizini bu bölümde bir aradadır. Sidebar rozeti, onay bekleyen kullanıcı sayısını gösterir.",
    target: "nav-users",
    section: "users",
  },
  {
    title: "Kullanıcı onayları",
    description:
      "Yeni kayıtlar bu kuyruğa gelir. Hesabı sisteme almak için onaylayabilir veya geçersiz kaydı reddedebilirsiniz. Kuyruk boşsa bu kart gösterilmez.",
    target: "users-pending",
    section: "users",
  },
  {
    title: "Kullanıcı dizini",
    description:
      "Arama ve filtrelerle kişileri bulun. Düzenle aksiyonundan kullanıcı adını, rolünü, durumunu veya parolasını değiştirin.",
    target: "users-directory",
    section: "users",
  },
  {
    title: "Menü & Restoranlar bölümü",
    description:
      "Restoran seçimi ile ürün kataloğunu aynı ekranda yönetmek için bu bölümü kullanın.",
    target: "nav-menu",
    section: "menu",
  },
  {
    title: "Restoran yönetimi",
    description:
      "Restoran seçerek ona ait ürünleri filtreleyin. Buradan yeni restoran ekleyebilir, adını düzenleyebilir veya günün aktif restoranını belirleyebilirsiniz.",
    target: "restaurants-panel",
    section: "menu",
  },
  {
    title: "Menüye ürün ekleme",
    description:
      "Ürün adını, fiyatını ve gerekiyorsa restoranını belirleyin. Seçili restoran varsa yeni ürün doğrudan ona eklenir.",
    target: "menu-add",
    section: "menu",
  },
  {
    title: "Menü listesi ve filtreler",
    description:
      "Ürünleri arayın, restoran veya aktiflik durumuna göre süzün. Satırdaki durum noktası ürünü hızlıca açıp kapatır; düzenleme ayrı pencerede yapılır.",
    target: "menu-list",
    section: "menu",
  },
  {
    title: "Bildirimler bölümü",
    description:
      "Tek seferlik duyurular ve zamanlanmış otomasyonlar bu bölümde birbirinden ayrı iki panelde yönetilir.",
    target: "nav-notifications",
    section: "notifications",
  },
  {
    title: "Manuel bildirim gönderme",
    description:
      "Hazır bir şablon seçin veya özel mesaj yazın. Alıcıyı boş bırakırsanız tüm onaylı kullanıcılara, seçerseniz yalnızca o kişiye gider.",
    target: "notifications-manual",
    section: "notifications",
  },
  {
    title: "Otomatik bildirimler",
    description:
      "Ödeme, oyun, restoran, kapanış ve oy hatırlatmalarını ayrı ayrı açın. Alt alanda gönderim aralıklarını ve saatlerini belirleyip kaydedin.",
    target: "notifications-automation",
    section: "notifications",
  },
  {
    title: "Ayarlar bölümü",
    description:
      "Sipariş kuralları, oyun erişimi ve gün sonu işlemleri bu bölümde bulunur.",
    target: "nav-settings",
    section: "settings",
  },
  {
    title: "Sipariş zamanlaması",
    description:
      "Sipariş alınacak saat aralığını ve sipariş günü modunu ayarlayın. Sipariş sistemini tamamen açıp kapatma kontrolü de bu karttadır.",
    target: "settings-ordering",
    section: "settings",
  },
  {
    title: "Foody Quest oyun ayarı",
    description:
      "Mesai Boss Battle açıkken oyunlar sipariş saatinden bağımsız kullanılabilir. Değişikliklerin uygulanması için Ayarları Kaydet butonunu kullanın.",
    target: "settings-boss-battle",
    section: "settings",
  },
  {
    title: "Tehlikeli işlemler",
    description:
      "Gün sonu arşivleme aktif siparişleri geçmişe taşır ve listeyi temizler. Bu işlem onay ister; yalnızca günü kapatırken kullanın.",
    target: "settings-danger",
    section: "settings",
  },
  {
    title: "Raporlar bölümü",
    description:
      "Geçmiş siparişleri, dönemsel performansı ve dışa aktarma araçlarını burada bulabilirsiniz.",
    target: "nav-reports",
    section: "reports",
  },
  {
    title: "Rapor tarihleri ve dışa aktarma",
    description:
      "Hazır 7/30/90 gün seçeneklerini veya özel tarih aralığını kullanın. Sonuçları Excel uyumlu CSV indirin ya da Yazdır / PDF ile kaydedin.",
    target: "reports-filters",
    section: "reports",
  },
  {
    title: "Rapor özeti ve karşılaştırma",
    description:
      "Ciro, sipariş, ürün, ortalama sepet ve ödeme oranını görün. Yüzde rozetleri önceki eş uzunluktaki döneme göre değişimi belirtir.",
    target: "reports-summary",
    section: "reports",
  },
  {
    title: "Trendler ve sıralamalar",
    description:
      "Günlük ciro grafiği dalgalanmayı; alt sıralamalar popüler ürünleri, aktif kullanıcıları ve restoran performansını gösterir.",
    target: "reports-analytics",
    section: "reports",
  },
  {
    title: "Sipariş geçmişi",
    description:
      "Her arşiv satırını açarak kullanıcı, ürün, tutar ve ödeme durumunu inceleyin. Eski kayıtlarda restoran bilgisi bulunmayabilir.",
    target: "reports-history",
    section: "reports",
  },
  {
    title: "Sipariş ekranına dönüş",
    description:
      "Yönetim işiniz bittiğinde bu kısayolla ana sipariş ekranına dönebilirsiniz. Tur artık tamamlandı.",
    target: "orders-trigger",
  },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onSectionChange: (section: AdminSection) => void;
}

const AdminGuidedTour: React.FC<Props> = ({ open, onClose, onSectionChange }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sectionChangeRef = useRef(onSectionChange);
  const step = STEPS[stepIndex];

  useEffect(() => {
    sectionChangeRef.current = onSectionChange;
  }, [onSectionChange]);

  useEffect(() => {
    if (!open) return;
    setStepIndex(0);
    closeButtonRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (step.section) sectionChangeRef.current(step.section);

    const settleTimers: number[] = [];
    const updateTarget = (scrollToTarget = false) => {
      if (!step.target) {
        setTargetRect(null);
        return;
      }
      const element = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
      if (scrollToTarget && element) {
        element.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      }
      const rect = element?.getBoundingClientRect();
      setTargetRect(rect && rect.width > 0 && rect.height > 0 ? rect : null);
    };

    const frame = window.requestAnimationFrame(() => {
      updateTarget(true);
      [150, 450, 900].forEach((delay) => {
        settleTimers.push(window.setTimeout(() => updateTarget(delay === 150), delay));
      });
    });
    const handleViewportChange = () => updateTarget();
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      window.cancelAnimationFrame(frame);
      settleTimers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight" && stepIndex < STEPS.length - 1) {
        setStepIndex((current) => current + 1);
      }
      if (event.key === "ArrowLeft" && stepIndex > 0) {
        setStepIndex((current) => current - 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, open, stepIndex]);

  if (!open) return null;

  const isLastStep = stepIndex === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[120] print:hidden" role="dialog" aria-modal="true" aria-labelledby="admin-tour-title">
      {targetRect ? (
        <div
          className="pointer-events-none fixed rounded-2xl ring-4 ring-indigo-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.66)] transition-all duration-300"
          style={{
            left: targetRect.left - 5,
            top: targetRect.top - 5,
            width: targetRect.width + 10,
            height: targetRect.height + 10,
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px]" />
      )}

      <section aria-live="polite" className="fixed inset-x-4 bottom-4 z-10 mx-auto max-w-md overflow-hidden rounded-3xl border border-white/70 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 sm:bottom-6 sm:right-6 sm:left-auto sm:mx-0 sm:w-[26rem]">
        <div className="h-1 bg-slate-100 dark:bg-zinc-800">
          <div
            className="h-full bg-indigo-500 transition-all duration-300"
            style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }}
          />
        </div>
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
              {stepIndex + 1} / {STEPS.length}
            </span>
            <button ref={closeButtonRef} type="button" onClick={onClose} className="-mr-1 -mt-1 rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-zinc-800 dark:hover:text-white" aria-label="Rehberi kapat">
              <X className="h-5 w-5" />
            </button>
          </div>
          <h2 id="admin-tour-title" className="text-xl font-black tracking-tight text-slate-900 dark:text-white">{step.title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-zinc-300">{step.description}</p>

          <div className="mt-6 flex items-center justify-between gap-3">
            <button type="button" onClick={onClose} className="text-xs font-bold text-slate-500 transition hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white">Turu atla</button>
            <div className="flex gap-2">
              {stepIndex > 0 && (
                <button type="button" onClick={() => setStepIndex((current) => current - 1)} className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-black text-slate-600 transition hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
                  <ArrowLeft className="h-4 w-4" /> Geri
                </button>
              )}
              <button type="button" onClick={() => isLastStep ? onClose() : setStepIndex((current) => current + 1)} className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-black text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900">
                {isLastStep ? <><Check className="h-4 w-4" /> Tamamla</> : <>Devam <ArrowRight className="h-4 w-4" /></>}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AdminGuidedTour;
