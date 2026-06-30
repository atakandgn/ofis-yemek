import React, { useMemo } from 'react';
import { Order, MenuItem } from '../types';
import PopConfirm from './PopConfirm';

interface OrderListProps {
  orders: Order[];
  onDelete: (name: string) => void;
  onUpdatePayment?: (userId: number, isPaid: boolean) => void;
  menu?: MenuItem[];
  currentUser?: string;
  isAdmin?: boolean;
  orderingAllowed?: boolean;
}

const OrderList: React.FC<OrderListProps> = ({ orders, onDelete, onUpdatePayment, menu = [], currentUser, isAdmin = false, orderingAllowed = true }) => {
  // Sipariş fiyatını hesapla
  const getOrderPrice = (order: Order): number => {
    return order.choices.reduce((sum, choice) => {
      const menuItem = menu.find(m => m.name === choice.item);
      return sum + (menuItem?.price || 0) * choice.quantity;
    }, 0);
  };

  // Siparişleri sırala: kullanıcının siparişi en üstte, sonrası en yeniden eskiye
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
      <div className="bg-white dark:bg-zinc-800 p-12 rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-zinc-700 text-center animate-fade-in-up transition-colors duration-300">
        <div className="w-20 h-20 bg-slate-50 dark:bg-zinc-700 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-slate-300 dark:text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        </div>
        <p className="text-slate-400 dark:text-slate-500 font-bold text-lg">Henüz kimse sipariş vermedi.</p>
        <p className="text-slate-300 dark:text-slate-600 text-sm mt-1">İlk siparişi sen vererek başlat!</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-800 rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-zinc-700 animate-fade-in-up transition-colors duration-300">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/50 dark:bg-zinc-800/50 border-b border-slate-100 dark:border-zinc-700">
              {/* Kişi - Dar ve sınırlandırılmış sütun */}
              <th className="w-[150px] sm:w-[130px] px-6 py-5 text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest transition-colors rounded-3xl">
                Kişi
              </th>
              
              {/* Sipariş Detayı - Kalan TÜM alanı kaplar (w-full) */}
              <th className="w-full px-6 py-5 text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest transition-colors">
                Sipariş Detayı
              </th>
              
              {/* Tutar - Sadece içeriği kadar (daracık) yer kaplar (w-px whitespace-nowrap) */}
              {menu.length > 0 && menu.some(m => m.price > 0) && (
                <th className="w-px whitespace-nowrap px-6 py-5 text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-right transition-colors">
                  Tutar
                </th>
              )}
              
              <th className="w-[100px] min-w-[100px] max-w-[100px] px-3 py-5 text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-right transition-colors">
                Ödeme
              </th>
              
              {/* Aksiyon - Sadece içeriği kadar (daracık) yer kaplar */}
              <th className="w-px whitespace-nowrap px-6 py-5 text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-right transition-colors rounded-3xl">
                Aksiyon
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 dark:divide-zinc-700 transition-colors">
            {sortedOrders.map((order, idx) => {
              const orderPrice = getOrderPrice(order);
              const isCurrentUser = currentUser && order.name === currentUser;

              return (
                <tr key={order.name} className="hover:bg-indigo-50/30 dark:hover:bg-indigo-900/10 transition-all group animate-fade-in-up" style={{ animationDelay: `${idx * 0.05}s` }}>
                  <td className="px-6 py-5 align-center">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 shrink-0 rounded-xl bg-gradient-to-br from-indigo-100 to-violet-100 dark:from-indigo-900/30 dark:to-violet-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-black text-sm uppercase transition-colors">
                        {order.name
                          .split(' ')
                          .filter(n => n)
                          .slice(0, 2)
                          .map(n => n[0])
                          .join('')}
                      </div>
                      <span
                        className="text-slate-800 dark:text-slate-200 font-bold text-lg tracking-tight truncate block max-w-[100px] xl:max-w-[120px]"
                        title={order.name}
                      >
                        {order.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex flex-wrap gap-2">
                      {order.choices.map((choice, i) => {
                        const menuItem = menu.find(m => m.name === choice.item);
                        const itemPrice = menuItem?.price || 0;

                        return (
                          <span key={i} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-zinc-700 border border-slate-200 dark:border-zinc-600 text-slate-700 dark:text-zinc-200 shadow-sm transition-all hover:scale-105">
                            <span className="flex shrink-0 items-center justify-center w-5 h-5 bg-indigo-600 text-white rounded-md font-black text-[10px]">
                              {choice.quantity}
                            </span>
                            <span className="capitalize">{choice.item}</span>
                            {itemPrice > 0 && (
                              <span className="text-emerald-600 dark:text-emerald-400 text-[10px]">
                                ₺{(itemPrice * choice.quantity).toFixed(0)}
                              </span>
                            )}
                          </span>
                        );
                      })}
                      {order.note && (
                        <div className="mt-2 flex items-start gap-1.5 text-xs text-slate-500 dark:text-zinc-400 italic">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 mt-0.5 shrink-0 text-indigo-400" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" />
                            <path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" />
                          </svg>
                          <span>{order.note}</span>
                        </div>
                      )}
                    </div>
                  </td>
                  {menu.length > 0 && menu.some(m => m.price > 0) && (
                    <td className="px-6 py-5 text-right align-top">
                      {orderPrice > 0 && (
                        <span className="inline-flex items-center px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-xl font-bold">
                          ₺{orderPrice.toFixed(0)}
                        </span>
                      )}
                    </td>
                  )}
                  <td className="w-[100px] min-w-[100px] max-w-[100px] px-3 py-5 text-right align-top">
                    {(isCurrentUser || isAdmin) ? (
                      <PopConfirm
                        title={order.isPaid ? "Ödemeyi geri al" : "Ödeme onayı"}
                        description={
                          order.isPaid
                            ? "Bu siparişin ödeme durumunu 'Ödenmedi' olarak güncellemek istiyor musunuz?"
                            : "Bu sipariş için ödeme yapıldığını onaylamak istiyor musunuz?"
                        }
                        onConfirm={() => onUpdatePayment?.(order.userId, !order.isPaid)}
                        confirmText={order.isPaid ? "Geri Al" : "Ödedim"}
                        cancelText="Vazgeç"
                        variant={order.isPaid ? "danger" : "default"}
                      >
                        <button
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                            order.isPaid
                              ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                              : "bg-slate-50 dark:bg-zinc-700 text-slate-400 dark:text-zinc-400 border-slate-200 dark:border-zinc-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 hover:text-rose-500 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800/40"
                          }`}
                          title={order.isPaid ? "Ödendi - değiştirmek için tıkla" : "Ödenmedi - ödediğinizi bildirmek için tıkla"}
                        >
                          {order.isPaid ? (
                            <>
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                              Ödendi
                            </>
                          ) : (
                            <>
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                              Ödenmedi
                            </>
                          )}
                        </button>
                      </PopConfirm>
                    ) : (
                      <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        order.isPaid
                          ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40"
                          : "bg-slate-50 dark:bg-zinc-700 text-slate-400 dark:text-zinc-500 border-slate-200 dark:border-zinc-600"
                      }`}>
                        {order.isPaid ? (
                          <><svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>Ödendi</>
                        ) : (
                          <>Ödenmedi</>
                        )}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-5 text-right align-top">
                    {(isCurrentUser || isAdmin) && (orderingAllowed || isAdmin) && (
                      <PopConfirm
                        title={`${order.name} isimli kaydı silmek istediğinize emin misiniz?`}
                        description="Bu sipariş kalıcı olarak silinecektir."
                        onConfirm={() => onDelete(order.name)}
                        confirmText="Sil"
                        variant="danger"
                      >
                        <button
                          className="p-2 text-slate-400 dark:text-slate-600 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-all"
                          title="Siparişi Sil"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </PopConfirm>
                    )}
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