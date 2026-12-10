import React from "react";
import PopConfirm from "../PopConfirm";
import TimeRangePicker from "../TimeRangePicker";
import { Input, Select } from "../ui/FormElements";
import { Archive, ArrowRight } from "lucide-react";
import { type AdminData } from "./useAdminData";

const AdminSettingsTab: React.FC<{ admin: AdminData }> = ({ admin }) => {
  const { settings, setSettings, notificationSettings, setNotificationSettings, notificationSettingsSaving, loading, saveSettings, saveNotificationSettings, archiveOrders } = admin;
  return (
    <>
          <div className="space-y-6">
            <div data-tour="settings-ordering" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-6">
                Sipariş Ayarları
              </h2>

              <div className="space-y-6">
                {/* Order Time */}
                <TimeRangePicker
                  startTime={settings.orderStartTime}
                  endTime={settings.orderEndTime}
                  onStartChange={(time) =>
                    setSettings({ ...settings, orderStartTime: time })
                  }
                  onEndChange={(time) =>
                    setSettings({ ...settings, orderEndTime: time })
                  }
                />

                {/* Order Day Mode */}
                <Select
                  label="Sipariş Günü Modu"
                  value={settings.orderDayMode}
                  onChange={(val) =>
                    setSettings({ ...settings, orderDayMode: val })
                  }
                  options={[
                    {
                      value: "always",
                      label: "Her gün sipariş alınabilir",
                      icon: "📅",
                    },
                    {
                      value: "lastWeekday",
                      label: "Sadece ayın son iş günü",
                      icon: "🎯",
                    },
                  ]}
                  icon={
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                  }
                />

                {/* Enable/Disable */}
                <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-zinc-700/50 rounded-xl">
                  <div>
                    <p className="font-bold text-slate-800 dark:text-white">
                      Sipariş Sistemi
                    </p>
                    <p className="text-sm text-slate-500 dark:text-zinc-400">
                      Sistemi tamamen açıp kapatabilirsiniz
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setSettings({
                        ...settings,
                        isOrderingEnabled: !settings.isOrderingEnabled,
                      })
                    }
                    className={`px-4 py-2 rounded-xl font-bold transition-colors ${
                      settings.isOrderingEnabled
                        ? "bg-emerald-500 text-white"
                        : "bg-slate-300 dark:bg-zinc-600 text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    {settings.isOrderingEnabled ? "Açık" : "Kapalı"}
                  </button>
                </div>

                {/* Boss Battle Enable/Disable */}
                <div data-tour="settings-boss-battle" className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-800/80">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-xl shadow-inner dark:bg-amber-500/15">
                      ⚔️
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-slate-800 dark:text-zinc-100">
                          Mesai Boss Battle
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            settings.bossBattleEnabled
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-500 dark:bg-zinc-700 dark:text-zinc-400"
                          }`}
                        >
                          {settings.bossBattleEnabled ? "Aktif" : "Devre dışı"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm leading-5 text-slate-500 dark:text-zinc-400">
                        Foody Quest oyunlarını sipariş saatlerinden bağımsız kullanıma açar.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        bossBattleEnabled: !settings.bossBattleEnabled,
                      })
                    }
                    aria-pressed={settings.bossBattleEnabled}
                    aria-label={`Mesai Boss Battle'ı ${
                      settings.bossBattleEnabled ? "kapat" : "aç"
                    }`}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900 ${
                      settings.bossBattleEnabled
                        ? "bg-emerald-500"
                        : "bg-slate-300 dark:bg-zinc-600"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        settings.bossBattleEnabled
                          ? "translate-x-6"
                          : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                <button
                  onClick={saveSettings}
                  disabled={loading}
                  className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors disabled:opacity-50"
                >
                  {loading ? "Kaydediliyor..." : "Ayarları Kaydet"}
                </button>
              </div>
            </div>

            {/* Automated notifications */}
            <div className="hidden">
              <div className="mb-6">
                <h2 className="text-lg font-bold text-slate-800 dark:text-white">
                  🔔 Otomatik Bildirimler
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
                  Zamanlamalar Europe/Istanbul saat dilimine göre çalışır.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {(
                  [
                    {
                      key: "paymentReminderEnabled",
                      title: "Ödeme hatırlatmaları",
                      description: "Ödenmemiş aktif siparişlere düzenli uyarı gönderir.",
                    },
                    {
                      key: "gameReminderEnabled",
                      title: "Günlük lig daveti",
                      description: "O gün oynamayan kullanıcıları Foody Quest'e çağırır.",
                    },
                    {
                      key: "restaurantChangeEnabled",
                      title: "Restoran değişikliği",
                      description: "Aktif restoran gerçekten değiştiğinde herkese duyurur.",
                    },
                    {
                      key: "orderCutoffEnabled",
                      title: "Sipariş kapanış uyarısı",
                      description: "Siparişi olmayanlara kapanış öncesi hatırlatma yapar.",
                    },
                    {
                      key: "voteReminderEnabled",
                      title: "Restoran oyu uyarısı",
                      description: "Oy vermeyenleri kapanıştan önce bilgilendirir.",
                    },
                    {
                      key: "paymentConfirmationEnabled",
                      title: "Ödeme teşekkür bildirimi",
                      description: "Ödenmedi durumundan ödendi durumuna geçince gönderir.",
                    },
                  ] as const
                ).map((item) => {
                  const enabled = notificationSettings[item.key];
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4 dark:bg-zinc-700/50"
                    >
                      <div>
                        <p className="font-bold text-slate-800 dark:text-white">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                          {item.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={enabled}
                        onClick={() =>
                          setNotificationSettings((current) => ({
                            ...current,
                            [item.key]: !current[item.key],
                          }))
                        }
                        className={`shrink-0 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                          enabled
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-300 text-slate-600 dark:bg-zinc-600 dark:text-zinc-300"
                        }`}
                      >
                        {enabled ? "Açık" : "Kapalı"}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                <Input
                  label="Ödeme aralığı (dakika)"
                  type="number"
                  min={1}
                  max={1440}
                  disabled={!notificationSettings.paymentReminderEnabled}
                  value={notificationSettings.paymentReminderIntervalMinutes}
                  onChange={(event) =>
                    setNotificationSettings((current) => ({
                      ...current,
                      paymentReminderIntervalMinutes: Number(event.target.value),
                    }))
                  }
                  hint="Varsayılan: 15 dakika, günün tamamında"
                />
                <Input
                  label="Günlük oyun bildirimi"
                  type="time"
                  disabled={!notificationSettings.gameReminderEnabled}
                  value={notificationSettings.gameReminderTime}
                  onChange={(event) =>
                    setNotificationSettings((current) => ({
                      ...current,
                      gameReminderTime: event.target.value,
                    }))
                  }
                  hint="O gün henüz oyun oynamayanlara"
                />
                <Input
                  label="Sipariş uyarısı (dakika önce)"
                  type="number"
                  min={1}
                  max={240}
                  disabled={!notificationSettings.orderCutoffEnabled}
                  value={notificationSettings.orderCutoffMinutes}
                  onChange={(event) =>
                    setNotificationSettings((current) => ({
                      ...current,
                      orderCutoffMinutes: Number(event.target.value),
                    }))
                  }
                  hint="Varsayılan: kapanıştan 15 dakika önce"
                />
                <Input
                  label="Oy uyarısı (dakika önce)"
                  type="number"
                  min={1}
                  max={240}
                  disabled={!notificationSettings.voteReminderEnabled}
                  value={notificationSettings.voteReminderMinutes}
                  onChange={(event) =>
                    setNotificationSettings((current) => ({
                      ...current,
                      voteReminderMinutes: Number(event.target.value),
                    }))
                  }
                  hint="Varsayılan: kapanıştan 1 saat 30 dakika önce"
                />
              </div>

              <button
                type="button"
                onClick={saveNotificationSettings}
                disabled={notificationSettingsSaving}
                className="mt-6 w-full rounded-xl bg-violet-600 py-4 font-bold text-white transition-colors hover:bg-violet-700 disabled:opacity-50"
              >
                {notificationSettingsSaving
                  ? "Kaydediliyor..."
                  : "Bildirim Ayarlarını Kaydet"}
              </button>
            </div>

            {/* Archive */}
            <section
              data-tour="settings-danger"
              className="group relative overflow-hidden rounded-3xl border border-amber-200/80 bg-white shadow-sm transition-all duration-300 hover:border-amber-300 hover:shadow-xl hover:shadow-amber-100/50 dark:border-amber-900/60 dark:bg-zinc-900 dark:hover:border-amber-800 dark:hover:shadow-none"
            >
              <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-amber-200/35 blur-3xl transition-transform duration-700 group-hover:scale-110 dark:bg-amber-500/10" />
              <div className="pointer-events-none absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />

              <div className="relative p-5 sm:p-6">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/20 ring-4 ring-amber-100 dark:ring-amber-950/60">
                      <Archive className="h-5 w-5" strokeWidth={2.25} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">
                          Gün sonu işlemi
                        </p>
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                          Geri alınamaz
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-xl font-black tracking-tight text-slate-950 dark:text-white">
                        Sipariş gününü tamamla
                      </h2>
                      <p className="mt-1.5 max-w-xl text-sm font-medium leading-6 text-slate-500 dark:text-zinc-400">
                        Bugünün siparişlerini geçmişe taşıyın ve aktif listeyi yeni sipariş dönemi için hazırlayın.
                      </p>
                    </div>
                  </div>

                  <PopConfirm
                    title="Bugünün siparişleri arşivlensin mi?"
                    description="Tüm aktif siparişler geçmişe taşınacak ve aktif liste temizlenecek. Bu işlem geri alınamaz."
                    onConfirm={archiveOrders}
                    confirmText="Arşivle ve temizle"
                    cancelText="Vazgeç"
                    variant="warning"
                  >
                    <button
                      type="button"
                      className="group/action flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-slate-950/15 transition-all hover:-translate-y-0.5 hover:bg-amber-500 hover:shadow-amber-500/25 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/50 active:translate-y-0 dark:bg-white dark:text-slate-950 dark:hover:bg-amber-400 lg:w-auto"
                    >
                      Arşivle ve yeni güne geç
                      <ArrowRight className="h-4 w-4 transition-transform group-hover/action:translate-x-0.5" />
                    </button>
                  </PopConfirm>
                </div>

                <div className="mt-5 grid gap-2 border-t border-slate-100 pt-5 dark:border-zinc-800 sm:grid-cols-2">
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-zinc-800/70">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-[11px] font-black text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">1</span>
                    <div><p className="text-xs font-black text-slate-700 dark:text-zinc-200">Siparişler korunur</p><p className="mt-0.5 text-[10px] font-medium text-slate-400">Bugünün kayıtları arşive taşınır.</p></div>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-zinc-800/70">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[11px] font-black text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">2</span>
                    <div><p className="text-xs font-black text-slate-700 dark:text-zinc-200">Aktif liste yenilenir</p><p className="mt-0.5 text-[10px] font-medium text-slate-400">Yeni gün için temiz bir liste açılır.</p></div>
                  </div>
                </div>
              </div>
            </section>
          </div>
    </>
  );
};

export default AdminSettingsTab;
