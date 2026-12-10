import React from "react";
import { Restaurant } from "../../types";
import PopConfirm from "../PopConfirm";
import { type AdminData } from "./useAdminData";

const AdminMenuTab: React.FC<{ admin: AdminData }> = ({ admin }) => {
  const { menu, restaurants, selectedRestaurantId, setSelectedRestaurantId, newRestaurantName, setNewRestaurantName, editingRestaurantId, setEditingRestaurantId, editingRestaurantName, setEditingRestaurantName, allMenuItems, menuSearchFilter, setMenuSearchFilter, menuStatusFilter, setMenuStatusFilter, menuRestaurantFilter, setMenuRestaurantFilter, newMenuItem, setNewMenuItem, editingItem, setEditingItem, openAssignDropdown, setOpenAssignDropdown, addMenuItem, updateMenuItem, deleteMenuItem, addRestaurant, updateRestaurant, activateRestaurant, deleteRestaurant, assignItemToRestaurant } = admin;
            const displayedItems = allMenuItems
              .filter((m) =>
                selectedRestaurantId !== null
                  ? m.restaurantId === selectedRestaurantId
                  : menuRestaurantFilter !== ""
                  ? m.restaurantId === menuRestaurantFilter
                  : true,
              )
              .filter((m) =>
                menuSearchFilter.trim()
                  ? m.name.toLowerCase().includes(menuSearchFilter.trim().toLowerCase())
                  : true,
              )
              .filter((m) =>
                menuStatusFilter === "active"
                  ? m.active
                  : menuStatusFilter === "inactive"
                  ? !m.active
                  : true,
              );
            const selectedRestaurant = restaurants.find(
              (r) => r.id === selectedRestaurantId,
            );

            return (
              <>

              <div className="flex flex-col lg:flex-row gap-6 items-start">
                {/* ── LEFT: Restaurants Panel ─────────────────── */}
                <div data-tour="restaurants-panel" className="w-full lg:w-80 shrink-0 space-y-3">
                  {/* Header */}
                  <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-slate-200 dark:border-zinc-700 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-zinc-700 flex items-center justify-between">
                      <h2 className="font-bold text-slate-800 dark:text-white text-sm">
                        🏪 Restoranlar
                      </h2>
                      <span className="text-xs text-slate-400 dark:text-zinc-500">
                        {restaurants.length} restoran
                      </span>
                    </div>

                    {/* "All" button */}
                    <button
                      onClick={() => setSelectedRestaurantId(null)}
                      className={`w-full text-left px-4 py-3 text-sm font-medium transition-colors border-b border-slate-100 dark:border-zinc-700 flex items-center justify-between ${
                        selectedRestaurantId === null
                          ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300"
                          : "text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-700/50"
                      }`}
                    >
                      <span>Tüm Ürünler</span>
                      <span className="text-xs bg-slate-200 dark:bg-zinc-600 text-slate-600 dark:text-zinc-300 px-2 py-0.5 rounded-full">
                        {allMenuItems.length}
                      </span>
                    </button>

                    {/* Restaurant list */}
                    {restaurants.map((r) => (
                      <div key={r.id}>
                        {editingRestaurantId === r.id ? (
                          <div className="px-4 py-3 flex gap-2 items-center border-b border-slate-100 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-700/50">
                            <input
                              autoFocus
                              type="text"
                              value={editingRestaurantName}
                              onChange={(e) =>
                                setEditingRestaurantName(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") updateRestaurant(r.id);
                                if (e.key === "Escape") {
                                  setEditingRestaurantId(null);
                                  setEditingRestaurantName("");
                                }
                              }}
                              className="flex-1 text-sm border border-indigo-400 rounded-lg px-2 py-1 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                            <button
                              onClick={() => updateRestaurant(r.id)}
                              className="text-xs px-2 py-1 bg-emerald-500 text-white rounded-lg font-medium"
                            >
                              ✓
                            </button>
                            <button
                              onClick={() => {
                                setEditingRestaurantId(null);
                                setEditingRestaurantName("");
                              }}
                              className="text-xs px-2 py-1 bg-slate-300 dark:bg-zinc-600 text-slate-700 dark:text-white rounded-lg"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setSelectedRestaurantId(r.id)}
                            className={`w-full text-left px-4 py-3 border-b border-slate-100 dark:border-zinc-700 transition-colors group ${
                              selectedRestaurantId === r.id
                                ? "bg-indigo-50 dark:bg-indigo-900/20"
                                : "hover:bg-slate-50 dark:hover:bg-zinc-700/50"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {r.isActive && (
                                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                                )}
                                <span
                                  className={`text-sm font-medium truncate ${selectedRestaurantId === r.id ? "text-indigo-700 dark:text-indigo-300" : "text-slate-700 dark:text-zinc-200"}`}
                                >
                                  {r.name}
                                </span>
                                {r.isActive && (
                                  <span className="text-xs bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded font-semibold shrink-0">
                                    Aktif
                                  </span>
                                )}
                              </div>
                              <span className="text-xs bg-slate-200 dark:bg-zinc-600 text-slate-600 dark:text-zinc-300 px-2 py-0.5 rounded-full shrink-0">
                                {
                                  allMenuItems.filter(
                                    (m) => m.restaurantId === r.id,
                                  ).length
                                }
                              </span>
                            </div>
                            {/* Action row — shown on hover or when selected */}
                            <div
                              className={`mt-2 flex gap-1.5 ${selectedRestaurantId === r.id ? "flex" : "hidden group-hover:flex"}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {!r.isActive && (
                                <button
                                  onClick={() => activateRestaurant(r.id)}
                                  className="text-xs px-2 py-1 bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600"
                                >
                                  Aktifleştir
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  setEditingRestaurantId(r.id);
                                  setEditingRestaurantName(r.name);
                                }}
                                className="text-xs px-2 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 rounded-lg font-medium hover:bg-indigo-200"
                              >
                                Düzenle
                              </button>
                              {!r.isActive && (
                                <PopConfirm
                                  title="Restoranı silmek istediğinize emin misiniz?"
                                  description={`${r.name} silinecek. Ürünlerin ataması kaldırılacak ama ürünler silinmeyecektir.`}
                                  onConfirm={() => deleteRestaurant(r.id)}
                                  confirmText="Sil"
                                  variant="danger"
                                >
                                  <button className="text-xs px-2 py-1 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-lg font-medium hover:bg-rose-200">
                                    Sil
                                  </button>
                                </PopConfirm>
                              )}
                            </div>
                          </button>
                        )}
                      </div>
                    ))}

                    {/* Add restaurant inline */}
                    <div className="px-4 py-3 flex gap-2 items-center">
                      <input
                        type="text"
                        value={newRestaurantName}
                        onChange={(e) => setNewRestaurantName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") addRestaurant();
                        }}
                        placeholder="Yeni restoran adı..."
                        className="flex-1 text-sm border border-slate-300 dark:border-zinc-600 rounded-lg px-3 py-2 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        onClick={addRestaurant}
                        className="shrink-0 px-3 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* ── RIGHT: Menu Items Panel ──────────────────── */}
                <div className="flex-1 min-w-0 space-y-4">
                  {/* Add item form */}
                  <div data-tour="menu-add" className="bg-white dark:bg-zinc-800 rounded-2xl border border-slate-200 dark:border-zinc-700 p-4">
                    <h3 className="text-sm font-bold text-slate-600 dark:text-zinc-400 mb-3 uppercase tracking-wide">
                      {selectedRestaurant
                        ? `${selectedRestaurant.name} — Yeni Ürün Ekle`
                        : "Yeni Ürün Ekle"}
                    </h3>
                    <div className="flex gap-3 flex-wrap items-end">
                      <div className="flex-1 min-w-[160px]">
                        <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1 font-medium">
                          Ürün Adı
                        </label>
                        <input
                          type="text"
                          value={newMenuItem.name}
                          onChange={(e) =>
                            setNewMenuItem({
                              ...newMenuItem,
                              name: e.target.value,
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") addMenuItem();
                          }}
                          placeholder="Örn: Döner Tabağı"
                          className="w-full text-sm border border-slate-300 dark:border-zinc-600 rounded-xl px-3 py-2.5 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="w-28">
                        <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1 font-medium">
                          Fiyat (₺)
                        </label>
                        <input
                          type="number"
                          value={newMenuItem.price}
                          onChange={(e) =>
                            setNewMenuItem({
                              ...newMenuItem,
                              price: e.target.value,
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") addMenuItem();
                          }}
                          placeholder="0"
                          className="w-full text-sm border border-slate-300 dark:border-zinc-600 rounded-xl px-3 py-2.5 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      {selectedRestaurantId === null &&
                        restaurants.length > 0 && (
                          <div className="w-44">
                            <label className="block text-xs text-slate-500 dark:text-zinc-400 mb-1 font-medium">
                              Restoran
                            </label>
                            <select
                              value={newMenuItem.restaurantId ?? ""}
                              onChange={(e) =>
                                setNewMenuItem({
                                  ...newMenuItem,
                                  restaurantId: e.target.value
                                    ? parseInt(e.target.value, 10)
                                    : undefined,
                                } as any)
                              }
                              className="w-full text-sm border border-slate-300 dark:border-zinc-600 rounded-xl px-3 py-2.5 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            >
                              <option value="">— Seç (opsiyonel)</option>
                              {restaurants.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      <button
                        onClick={addMenuItem}
                        className="shrink-0 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-colors"
                      >
                        + Ekle
                      </button>
                    </div>
                  </div>

                  {/* Items list */}
                  <div data-tour="menu-list" className="bg-white dark:bg-zinc-800 rounded-2xl border border-slate-200 dark:border-zinc-700 overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-zinc-700 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-slate-800 dark:text-white text-sm">
                          {selectedRestaurant
                            ? `${selectedRestaurant.name} — Ürünler`
                            : "Tüm Ürünler"}
                        </h3>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400 dark:text-zinc-500">
                            {displayedItems.length} ürün
                          </span>
                          {displayedItems.some((m) => !m.restaurantId) && selectedRestaurantId === null && menuRestaurantFilter === "" && (
                            <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full font-medium">
                              {
                                displayedItems.filter((m) => !m.restaurantId)
                                  .length
                              }{" "}
                              atanmamış
                            </span>
                          )}
                        </div>
                      </div>
                      {/* Filters row */}
                      <div className="flex gap-2 flex-wrap items-center">
                        {/* Restaurant filter — only in Tüm Ürünler view */}
                        {selectedRestaurantId === null && restaurants.length > 0 && (
                          <select
                            value={menuRestaurantFilter}
                            onChange={(e) =>
                              setMenuRestaurantFilter(
                                e.target.value === "" ? "" : parseInt(e.target.value, 10),
                              )
                            }
                            className="text-xs border border-slate-200 dark:border-zinc-600 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                          >
                            <option value="">Tüm Restoranlar</option>
                            {restaurants.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        )}
                        {/* Search */}
                        <div className="relative flex-1 min-w-[150px]">
                          <svg
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 pointer-events-none"
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <input
                            type="text"
                            value={menuSearchFilter}
                            onChange={(e) => setMenuSearchFilter(e.target.value)}
                            placeholder="Ürün ara..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 dark:border-zinc-600 rounded-lg bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                          />
                        </div>
                        {/* Status filter */}
                        <select
                          value={menuStatusFilter}
                          onChange={(e) => setMenuStatusFilter(e.target.value as any)}
                          className="text-xs border border-slate-200 dark:border-zinc-600 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        >
                          <option value="all">Tümü</option>
                          <option value="active">Aktif</option>
                          <option value="inactive">Pasif</option>
                        </select>
                        {/* Clear filters */}
                        {(menuSearchFilter || menuStatusFilter !== "all" || menuRestaurantFilter !== "") && (
                          <button
                            onClick={() => {
                              setMenuSearchFilter("");
                              setMenuStatusFilter("all");
                              setMenuRestaurantFilter("");
                            }}
                            className="text-xs px-2 py-1.5 bg-slate-100 dark:bg-zinc-700 text-slate-500 dark:text-zinc-400 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-600 transition-colors whitespace-nowrap"
                          >
                            Temizle
                          </button>
                        )}
                      </div>
                    </div>

                    {displayedItems.length === 0 ? (
                      <div className="py-12 text-center text-slate-400 dark:text-zinc-500 text-sm">
                        {selectedRestaurant
                          ? `${selectedRestaurant.name} için henüz ürün yok`
                          : "Henüz ürün eklenmedi"}
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-zinc-700">
                        {displayedItems.map((item) => (
                          <div
                            key={item.id}
                            className={`px-5 py-3.5 flex items-center gap-3 group transition-colors hover:bg-slate-50 dark:hover:bg-zinc-700/30 ${!item.active ? "opacity-50" : ""}`}
                          >
                            {editingItem?.id === item.id && false ? (
                              /* ── Edit mode ── */
                              <>
                                <input
                                  autoFocus
                                  type="text"
                                  value={editingItem.name}
                                  onChange={(e) =>
                                    setEditingItem({
                                      ...editingItem,
                                      name: e.target.value,
                                    })
                                  }
                                  className="flex-1 text-sm border border-indigo-400 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                <input
                                  type="number"
                                  value={editingItem.price}
                                  onChange={(e) =>
                                    setEditingItem({
                                      ...editingItem,
                                      price: parseFloat(e.target.value),
                                    })
                                  }
                                  className="w-20 text-sm border border-indigo-400 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                <button
                                  onClick={() => updateMenuItem(editingItem)}
                                  className="text-xs px-3 py-1.5 bg-emerald-500 text-white rounded-lg font-medium shrink-0"
                                >
                                  Kaydet
                                </button>
                                <button
                                  onClick={() => setEditingItem(null)}
                                  className="text-xs px-3 py-1.5 bg-slate-200 dark:bg-zinc-600 text-slate-700 dark:text-zinc-200 rounded-lg font-medium shrink-0"
                                >
                                  İptal
                                </button>
                              </>
                            ) : (
                              /* ── View mode ── */
                              <>
                                {/* Active toggle dot */}
                                <button
                                  onClick={() =>
                                    updateMenuItem({
                                      ...item,
                                      active: !item.active,
                                    })
                                  }
                                  title={
                                    item.active ? "Pasifleştir" : "Aktifleştir"
                                  }
                                  className={`shrink-0 w-3 h-3 rounded-full transition-colors ${item.active ? "bg-emerald-400 hover:bg-amber-400" : "bg-slate-300 dark:bg-zinc-500 hover:bg-emerald-400"}`}
                                />

                                {/* Name + price */}
                                <span className="flex-1 font-medium text-slate-800 dark:text-white text-sm truncate">
                                  {item.name}
                                </span>
                                <span className="shrink-0 text-sm font-bold text-indigo-600 dark:text-indigo-400 w-14 text-right">
                                  ₺{item.price}
                                </span>

                                {/* Restaurant badge + assign dropdown */}
                                {selectedRestaurantId === null && (
                                  <div
                                    className="shrink-0 relative"
                                    tabIndex={0}
                                    onBlur={(e) => {
                                      if (!e.currentTarget.contains(e.relatedTarget as Node))
                                        setOpenAssignDropdown(null);
                                    }}
                                  >
                                    {/* Trigger button */}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenAssignDropdown(
                                          openAssignDropdown === item.id ? null : item.id,
                                        );
                                      }}
                                      className={`w-[135px] flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-colors ${
                                        item.restaurantId
                                          ? "border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                                          : "border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                                      }`}
                                    >
                                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                        item.restaurantId ? "bg-indigo-500" : "bg-amber-400"
                                      }`} />
                                      <span className="flex-1 min-w-0 truncate">
                                        {item.restaurantId
                                          ? (restaurants.find((r) => r.id === item.restaurantId)?.name ?? "Atanmış")
                                          : "Atanmamış"}
                                      </span>
                                      <svg
                                        className={`w-3 h-3 shrink-0 transition-transform ${
                                          openAssignDropdown === item.id ? "rotate-180" : ""
                                        }`}
                                        xmlns="http://www.w3.org/2000/svg"
                                        viewBox="0 0 20 20"
                                        fill="currentColor"
                                      >
                                        <path
                                          fillRule="evenodd"
                                          d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                          clipRule="evenodd"
                                        />
                                      </svg>
                                    </button>

                                    {/* Dropdown panel */}
                                    {openAssignDropdown === item.id && (
                                      <div className="absolute right-0 top-full mt-1.5 z-50 min-w-[160px] bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-600 rounded-xl shadow-xl overflow-hidden">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            assignItemToRestaurant(item.id, null);
                                            setOpenAssignDropdown(null);
                                          }}
                                          className={`w-full text-left px-3 py-2.5 text-xs font-medium flex items-center gap-2 transition-colors ${
                                            !item.restaurantId
                                              ? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300"
                                              : "text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-700/50"
                                          }`}
                                        >
                                          <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                                          Atanmamış
                                          {!item.restaurantId && (
                                            <span className="ml-auto text-amber-500">✓</span>
                                          )}
                                        </button>
                                        <div className="border-t border-slate-100 dark:border-zinc-700" />
                                        {restaurants.map((r) => (
                                          <button
                                            key={r.id}
                                            type="button"
                                            onClick={() => {
                                              assignItemToRestaurant(item.id, r.id);
                                              setOpenAssignDropdown(null);
                                            }}
                                            className={`w-full text-left px-3 py-2.5 text-xs font-medium flex items-center gap-2 transition-colors ${
                                              item.restaurantId === r.id
                                                ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300"
                                                : "text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-700/50"
                                            }`}
                                          >
                                            <span className={`w-2 h-2 rounded-full shrink-0 ${
                                              item.restaurantId === r.id ? "bg-indigo-500" : "bg-slate-300 dark:bg-zinc-500"
                                            }`} />
                                            <span className="flex-1 truncate">{r.name}</span>
                                            {r.isActive && (
                                              <span className="text-emerald-500 text-[10px] font-bold shrink-0">Aktif</span>
                                            )}
                                            {item.restaurantId === r.id && (
                                              <span className="ml-auto text-indigo-500">✓</span>
                                            )}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Action buttons — visible on hover */}
                                <div className="shrink-0 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    onClick={() => setEditingItem(item)}
                                    className="text-xs px-2.5 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg font-medium hover:bg-indigo-200"
                                  >
                                    Düzenle
                                  </button>
                                  <PopConfirm
                                    title="Bu ürünü silmek istediğinize emin misiniz?"
                                    description={`"${item.name}" menüden kalıcı olarak silinecektir.`}
                                    onConfirm={() => deleteMenuItem(item.id)}
                                    confirmText="Sil"
                                    variant="danger"
                                  >
                                    <button className="text-xs px-2.5 py-1 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-lg font-medium hover:bg-rose-200">
                                      Sil
                                    </button>
                                  </PopConfirm>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            
        {editingItem && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <button type="button" aria-label="Ürün düzenlemeyi kapat" onClick={() => setEditingItem(null)} className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" />
            <section role="dialog" aria-modal="true" aria-labelledby="edit-menu-title" className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
              <div className="border-b border-slate-100 p-5 dark:border-zinc-800"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-500">Menü yönetimi</p><h2 id="edit-menu-title" className="mt-1 text-lg font-black">Ürünü düzenle</h2></div>
              <div className="space-y-4 p-5">
                <label className="block"><span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-400">Ürün adı</span><input autoFocus value={editingItem.name} onChange={(event) => setEditingItem({ ...editingItem, name: event.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-bold outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-800" /></label>
                <label className="block"><span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-400">Fiyat</span><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-slate-400">₺</span><input type="number" min={0} step="0.01" value={editingItem.price} onChange={(event) => setEditingItem({ ...editingItem, price: Number(event.target.value) })} className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-8 pr-3 text-sm font-black outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-800" /></div></label>
                <button type="button" onClick={() => setEditingItem({ ...editingItem, active: !editingItem.active })} className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left ${editingItem.active ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/25" : "border-slate-200 bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800"}`}><span><span className="block text-xs font-black">Menü durumu</span><span className="mt-1 block text-[10px] font-medium text-slate-500 dark:text-zinc-400">Ürün sipariş ekranında gösterilsin.</span></span><span className={`rounded-full px-3 py-1 text-[10px] font-black ${editingItem.active ? "bg-emerald-500 text-white" : "bg-slate-300 text-slate-600 dark:bg-zinc-600 dark:text-zinc-300"}`}>{editingItem.active ? "Aktif" : "Pasif"}</span></button>
                <div className="flex gap-3 pt-2"><button type="button" onClick={() => setEditingItem(null)} className="flex-1 rounded-xl bg-slate-100 py-3 text-sm font-black text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300">Vazgeç</button><button type="button" onClick={() => void updateMenuItem(editingItem)} disabled={!editingItem.name.trim() || editingItem.price < 0} className="flex-[1.5] rounded-xl bg-indigo-600 py-3 text-sm font-black text-white hover:bg-indigo-700 disabled:opacity-50">Ürünü kaydet</button></div>
              </div>
            </section>
          </div>
        )}
              </>
            );
};

export default AdminMenuTab;
