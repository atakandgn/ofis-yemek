import React, { useMemo } from "react";
import {
  CheckCircle2,
  Clock3,
  MessageSquareText,
  MousePointer2,
  ReceiptText,
  ShoppingBasket,
  Trash2,
} from "lucide-react";
import { MenuItem, Order } from "../types";
import PopConfirm from "./PopConfirm";

interface OrderListProps {
  orders: Order[];
  onDelete: (name: string) => void;
  onUpdatePayment?: (userId: number, isPaid: boolean) => void;
  menu?: MenuItem[];
  currentUser?: string;
  isAdmin?: boolean;
  orderingAllowed?: boolean;
  onNotifyUser?: (order: Order) => void;
}

interface PaymentControlProps {
  order: Order;
  canManage: boolean;
  onUpdatePayment?: (userId: number, isPaid: boolean) => void;
}

const PaymentControl: React.FC<PaymentControlProps> = ({
  order,
  canManage,
  onUpdatePayment,
}) => {
  const isPaid = Boolean(order.isPaid);
  const badgeClass = isPaid
    ? "border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-800/40 dark:bg-emerald-900/20 dark:text-emerald-400"
    : "border-slate-200 bg-slate-50 text-slate-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400";

  const badge = (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-[10px] font-extrabold ${badgeClass}`}
    >
      {isPaid ? (
        <CheckCircle2 className="h-3.5 w-3.5" />
      ) : (
        <Clock3 className="h-3.5 w-3.5" />
      )}
      {isPaid ? "Ödendi" : "Bekliyor"}
    </span>
  );

  if (!canManage) return badge;

  return (
    <PopConfirm
      title={isPaid ? "Ödemeyi geri al" : "Ödeme onayı"}
      description={
        isPaid
          ? "Bu siparişin ödeme durumunu 'Ödenmedi' olarak güncellemek istiyor musunuz?"
          : "Bu sipariş için ödeme yapıldığını onaylamak istiyor musunuz?"
      }
      onConfirm={() => onUpdatePayment?.(order.userId, !isPaid)}
      confirmText={isPaid ? "Geri Al" : "Ödedim"}
      cancelText="Vazgeç"
      variant={isPaid ? "danger" : "default"}
    >
      <button
        type="button"
        className={`transition hover:-translate-y-0.5 hover:shadow-sm ${isPaid ? "rounded-full hover:ring-2 hover:ring-emerald-100 dark:hover:ring-emerald-900/40" : "rounded-full hover:border-amber-200 hover:bg-amber-50 hover:text-amber-600 dark:hover:border-amber-800/40 dark:hover:bg-amber-900/20 dark:hover:text-amber-400"}`}
        title={isPaid ? "Ödeme durumunu değiştir" : "Ödediğini bildir"}
      >
        {badge}
      </button>
    </PopConfirm>
  );
};

interface DeleteControlProps {
  order: Order;
  canDelete: boolean;
  onDelete: (name: string) => void;
}

const DeleteControl: React.FC<DeleteControlProps> = ({
  order,
  canDelete,
  onDelete,
}) => {
  if (!canDelete) return null;

  return (
    <PopConfirm
      title={`${order.name} isimli kaydı silmek istediğinize emin misiniz?`}
      description="Bu sipariş kalıcı olarak silinecektir."
      onConfirm={() => onDelete(order.name)}
      confirmText="Sil"
      variant="danger"
    >
      <button
        type="button"
        className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 transition hover:bg-rose-50 hover:text-rose-500 dark:text-zinc-600 dark:hover:bg-rose-900/20 dark:hover:text-rose-400"
        aria-label={`${order.name} siparişini sil`}
        title="Siparişi sil"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </PopConfirm>
  );
};

const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toLocaleUpperCase("tr-TR");

const badgeRingClass = (tone?: string) =>
  ({
    gold: "ring-2 ring-amber-400 dark:ring-amber-500",
    silver: "ring-2 ring-slate-400 dark:ring-slate-300",
    bronze: "ring-2 ring-orange-500 dark:ring-orange-400",
    violet: "ring-2 ring-violet-400 dark:ring-violet-500",
    rose: "ring-2 ring-rose-400 dark:ring-rose-500",
    amber: "ring-2 ring-yellow-400 dark:ring-yellow-500",
  })[tone ?? ""] ?? "ring-2 ring-indigo-400 dark:ring-indigo-500";

const UserAvatar: React.FC<{
  order: Order;
  isCurrentUser: boolean;
  isAdmin: boolean;
  size: "mobile" | "desktop";
  onNotifyUser?: (order: Order) => void;
}> = ({ order, isCurrentUser, isAdmin, size, onNotifyUser }) => {
  const sizeClass =
    size === "mobile"
      ? "h-10 w-10 rounded-2xl text-sm"
      : "h-9 w-9 rounded-xl text-xs";
  const colorClass = isCurrentUser
    ? "bg-indigo-600 text-white shadow-md shadow-indigo-200 dark:shadow-none"
    : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300";
  const className = `flex shrink-0 items-center justify-center font-black ${sizeClass} ${colorClass}`;
  const content = order.equippedBadge ? (
    <span
      className={size === "mobile" ? "text-xl" : "text-lg"}
      title={`${order.equippedBadge.name} · ${order.equippedBadge.seasonLabel}`}
      aria-label={order.equippedBadge.name}
    >
      {order.equippedBadge.emoji}
    </span>
  ) : (
    getInitials(order.name)
  );

  if (!isAdmin || !onNotifyUser) {
    return <div className={`${className} ${order.equippedBadge ? badgeRingClass(order.equippedBadge.tone) : ""}`}>{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={() => onNotifyUser(order)}
      className={`${className} ${order.equippedBadge ? badgeRingClass(order.equippedBadge.tone) : ""} cursor-pointer transition hover:-translate-y-0.5 hover:ring-4 hover:ring-violet-200 focus:outline-none focus:ring-4 focus:ring-violet-300 dark:hover:ring-violet-900/50 dark:focus:ring-violet-900`}
      title={`${order.name} kullanıcısına bildirim gönder${order.equippedBadge ? ` · ${order.equippedBadge.name}` : ""}`}
      aria-label={`${order.name} kullanıcısına bildirim gönder`}
    >
      {content}
    </button>
  );
};

const formatOrderTime = (dateValue: string) => {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const OrderList: React.FC<OrderListProps> = ({
  orders,
  onDelete,
  onUpdatePayment,
  menu = [],
  currentUser,
  isAdmin = false,
  orderingAllowed = true,
  onNotifyUser,
}) => {
  const menuPriceByName = useMemo(
    () => new Map(menu.map((item) => [item.name, item.price])),
    [menu],
  );

  const hasPrices = menu.some((item) => item.price > 0);

  const getOrderPrice = (order: Order) => {
    if ((order.discountPercent ?? 0) > 0) return order.totalPrice;
    return order.choices.reduce(
      (sum, choice) =>
        sum + (menuPriceByName.get(choice.item) ?? choice.price ?? 0) * choice.quantity,
      0,
    );
  };

  const sortedOrders = useMemo(() => {
    return [...orders].sort((a, b) => {
      if (currentUser) {
        if (a.name === currentUser && b.name !== currentUser) return -1;
        if (a.name !== currentUser && b.name === currentUser) return 1;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [orders, currentUser]);

  if (orders.length === 0) {
    return (
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-xl shadow-slate-200/40 transition-colors duration-300 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-none">
        <div className="pointer-events-none absolute left-1/2 top-0 h-32 w-32 -translate-x-1/2 rounded-full bg-indigo-100/70 blur-3xl dark:bg-indigo-500/10" />
        <div className="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-slate-50 text-slate-300 ring-1 ring-slate-100 dark:bg-zinc-800 dark:text-zinc-600 dark:ring-zinc-700">
          <ShoppingBasket className="h-7 w-7" />
          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-black text-white ring-4 ring-white dark:ring-zinc-900">
            0
          </span>
        </div>
        <h3 className="relative text-base font-extrabold text-slate-800 dark:text-zinc-100">
          Henüz aktif sipariş yok
        </h3>
        <p className="relative mx-auto mt-1 max-w-sm text-xs font-medium text-slate-400 dark:text-zinc-500">
          {orderingAllowed
            ? "İlk seçimi yaparak bugünün sipariş listesini başlatabilirsin."
            : "Siparişler tekrar açıldığında ekip seçimleri burada görünecek."}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-200/40 transition-colors duration-300 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-none">
      {/* Mobile cards */}
      <div className="divide-y divide-slate-100 md:hidden dark:divide-zinc-800">
        {sortedOrders.map((order, index) => {
          const isCurrentUser = Boolean(currentUser && order.name === currentUser);
          const canManage = isCurrentUser || isAdmin;
          const canDelete = canManage && (orderingAllowed || isAdmin);
          const orderPrice = getOrderPrice(order);

          return (
            <article
              key={order.name}
              className={`relative p-4 animate-fade-in-up transition-colors ${isCurrentUser ? "bg-indigo-50/60 hover:bg-sky-50 dark:bg-indigo-500/[0.06] dark:hover:bg-sky-500/[0.10]" : "bg-white hover:bg-slate-50/70 dark:bg-zinc-900 dark:hover:bg-zinc-800/40"}`}
              style={{ animationDelay: `${index * 0.04}s` }}
            >
              {isCurrentUser && (
                <div className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-indigo-500" />
              )}

              <div className="flex items-start gap-3">
                <UserAvatar
                  order={order}
                  isCurrentUser={isCurrentUser}
                  isAdmin={isAdmin}
                  size="mobile"
                  onNotifyUser={onNotifyUser}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-extrabold text-slate-800 dark:text-zinc-100">
                      {order.name}
                    </h3>
                    {isCurrentUser && (
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-400 dark:ring-indigo-500/20"
                        title="Senin siparişin"
                        aria-label="Senin siparişin"
                      >
                        <MousePointer2 className="h-2.5 w-2.5 fill-current" />
                      </span>
                    )}
                  </div>
                  {order.fullName && (
                    <p className="mt-0.5 truncate text-[10px] font-semibold text-slate-500 dark:text-zinc-400" title={order.fullName}>
                      {order.fullName}
                    </p>
                  )}
                  <p className="mt-0.5 text-[10px] font-semibold text-slate-400">
                    {formatOrderTime(order.updatedAt || order.createdAt)} · {order.choices.reduce((sum, choice) => sum + choice.quantity, 0)} ürün
                  </p>
                  {(order.discountPercent ?? 0) > 0 && (
                    <p className="mt-1 text-[9px] font-black text-violet-600 dark:text-violet-300">🎟️ %{order.discountPercent} kupon indirimi</p>
                  )}
                </div>
                {hasPrices && orderPrice > 0 && (
                  <span className="shrink-0 text-base font-black text-emerald-600 dark:text-emerald-400">
                    ₺{orderPrice.toFixed(0)}
                  </span>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {order.choices.map((choice, choiceIndex) => (
                  <span
                    key={`${choice.item}-${choiceIndex}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  >
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-indigo-600 px-1 text-[9px] font-black text-white">
                      {choice.quantity}x
                    </span>
                    {choice.item}
                  </span>
                ))}
              </div>

              {order.note && (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50/70 px-3 py-2 text-[11px] font-medium text-amber-700 dark:bg-amber-900/10 dark:text-amber-300">
                  <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{order.note}</span>
                </div>
              )}

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-zinc-800">
                <PaymentControl
                  order={order}
                  canManage={canManage}
                  onUpdatePayment={onUpdatePayment}
                />
                <DeleteControl
                  order={order}
                  canDelete={canDelete}
                  onDelete={onDelete}
                />
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/80 dark:border-zinc-800 dark:bg-zinc-950/40">
              <th className="px-5 py-4 text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">
                Kişi
              </th>
              <th className="px-4 py-4 text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">
                Sipariş içeriği
              </th>
              {hasPrices && (
                <th className="whitespace-nowrap px-4 py-4 text-right text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">
                  Tutar
                </th>
              )}
              <th className="whitespace-nowrap px-4 py-4 text-right text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">
                Ödeme
              </th>
              <th className="w-12 px-3 py-4" aria-label="İşlemler" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
            {sortedOrders.map((order, index) => {
              const isCurrentUser = Boolean(currentUser && order.name === currentUser);
              const canManage = isCurrentUser || isAdmin;
              const canDelete = canManage && (orderingAllowed || isAdmin);
              const orderPrice = getOrderPrice(order);

              return (
                <tr
                  key={order.name}
                  className={`group animate-fade-in-up transition-colors duration-200 ${isCurrentUser ? "bg-indigo-50/60 hover:bg-sky-50 dark:bg-indigo-500/[0.06] dark:hover:bg-sky-500/[0.10]" : "hover:bg-slate-50/80 dark:hover:bg-zinc-800/40"}`}
                  style={{ animationDelay: `${index * 0.04}s` }}
                >
                  <td className="relative px-5 py-4 align-top">
                    {isCurrentUser && (
                      <span className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-indigo-500" />
                    )}
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        order={order}
                        isCurrentUser={isCurrentUser}
                        isAdmin={isAdmin}
                        size="desktop"
                        onNotifyUser={onNotifyUser}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="block max-w-[110px] truncate text-sm font-extrabold text-slate-800 dark:text-zinc-100" title={order.name}>
                            {order.name}
                          </span>
                          {isCurrentUser && (
                            <span
                              className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-400 dark:ring-indigo-500/20"
                              title="Senin siparişin"
                              aria-label="Senin siparişin"
                            >
                              <MousePointer2 className="h-2.5 w-2.5 fill-current" />
                            </span>
                          )}
                        </div>
                        {order.fullName && (
                          <span className="mt-0.5 block max-w-[140px] truncate text-[9px] font-semibold text-slate-500 dark:text-zinc-400" title={order.fullName}>
                            {order.fullName}
                          </span>
                        )}
                        <span className="mt-0.5 block text-[9px] font-semibold text-slate-400">
                          {formatOrderTime(order.updatedAt || order.createdAt)}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-4 align-top">
                    <div className="flex max-w-md flex-wrap gap-1.5">
                      {order.choices.map((choice, choiceIndex) => (
                        <span
                          key={`${choice.item}-${choiceIndex}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 shadow-sm transition group-hover:border-indigo-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:group-hover:border-indigo-500/20"
                        >
                          <span className="font-black text-indigo-600 dark:text-indigo-400">
                            {choice.quantity}x
                          </span>
                          {choice.item}
                        </span>
                      ))}
                    </div>
                    {order.note && (
                      <div className="mt-2 flex max-w-md items-start gap-1.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                        <MessageSquareText className="mt-0.5 h-3 w-3 shrink-0" />
                        <span className="line-clamp-2">{order.note}</span>
                      </div>
                    )}
                    {(order.discountPercent ?? 0) > 0 && (
                      <p className="mt-2 text-[9px] font-black text-violet-600 dark:text-violet-300">🎟️ %{order.discountPercent} · {order.coupon?.code}</p>
                    )}
                  </td>

                  {hasPrices && (
                    <td className="whitespace-nowrap px-4 py-4 text-right align-top">
                      {orderPrice > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1.5 text-xs font-black text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400">
                          <ReceiptText className="h-3.5 w-3.5" />₺{orderPrice.toFixed(0)}
                        </span>
                      ) : (
                        <span className="text-slate-300 dark:text-zinc-700">—</span>
                      )}
                    </td>
                  )}

                  <td className="whitespace-nowrap px-4 py-4 text-right align-top">
                    <PaymentControl
                      order={order}
                      canManage={canManage}
                      onUpdatePayment={onUpdatePayment}
                    />
                  </td>

                  <td className="px-3 py-4 text-right align-top">
                    <DeleteControl
                      order={order}
                      canDelete={canDelete}
                      onDelete={onDelete}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default OrderList;
