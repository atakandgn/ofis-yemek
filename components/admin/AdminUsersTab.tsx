import React from "react";
import PopConfirm from "../PopConfirm";
import { CheckCircle2, Clock3, Eye, EyeOff, LockKeyhole, Save, ShieldCheck, Trash, UserRound, X } from "lucide-react";
import { type AdminData, isOptionalIdentityValid } from "./useAdminData";

const AdminUsersTab: React.FC<{ admin: AdminData }> = ({ admin }) => {
  const { pendingUsers, allUsers, editingUser, setEditingUser, userUpdateSaving, userSearch, setUserSearch, userRoleFilter, setUserRoleFilter, userStatusFilter, setUserStatusFilter, approveUser, deleteUser, updateUser, filteredUsers } = admin;
  return (
    <>
          <div className="space-y-6">
            {/* Pending Users */}
            {pendingUsers.length > 0 && (
              <div data-tour="users-pending" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
                <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                  <span className="w-3 h-3 bg-amber-500 rounded-full animate-pulse"></span>
                  Onay Bekleyen Kullanıcılar ({pendingUsers.length})
                </h2>
                <div className="space-y-3">
                  {pendingUsers.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between p-4 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-100 dark:border-amber-900/30"
                    >
                      <div>
                        <p className="font-bold text-slate-800 dark:text-white">
                          {u.username}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400">
                          {new Date(u.createdAt).toLocaleString("tr-TR")}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => approveUser(u.id)}
                          className="px-4 py-2 bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600 transition-colors"
                        >
                          ✓ Onayla
                        </button>
                        <PopConfirm
                          title="Kullanıcıyı reddetmek istediğinize emin misiniz?"
                          description={`${u.username} kalıcı olarak silinecektir.`}
                          onConfirm={() => deleteUser(u.id)}
                          confirmText="Reddet"
                          variant="danger"
                        >
                          <button className="px-4 py-2 bg-rose-500 text-white rounded-lg font-medium hover:bg-rose-600 transition-colors">
                            ✕ Reddet
                          </button>
                        </PopConfirm>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* All Users */}
            <div data-tour="users-directory" className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
              <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 dark:border-zinc-800 lg:flex-row lg:items-end lg:justify-between">
                <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-500">Ekip dizini</p><h2 className="mt-1 text-lg font-black text-slate-900 dark:text-white">Tüm kullanıcılar</h2><p className="mt-1 text-xs font-medium text-slate-500 dark:text-zinc-400">{filteredUsers.length} / {allUsers.length} kullanıcı gösteriliyor</p></div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder="Kullanıcı ara…" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-800" />
                  <select value={userRoleFilter} onChange={(event) => setUserRoleFilter(event.target.value as typeof userRoleFilter)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold outline-none dark:border-zinc-700 dark:bg-zinc-800"><option value="all">Tüm roller</option><option value="admin">Admin</option><option value="user">Kullanıcı</option></select>
                  <select value={userStatusFilter} onChange={(event) => setUserStatusFilter(event.target.value as typeof userStatusFilter)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold outline-none dark:border-zinc-700 dark:bg-zinc-800"><option value="all">Tüm durumlar</option><option value="approved">Aktif</option><option value="pending">Bekliyor</option></select>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 md:hidden">{[{ label: "Toplam", value: allUsers.length }, { label: "Aktif", value: allUsers.filter((item) => item.approved).length }, { label: "Admin", value: allUsers.filter((item) => item.role === "admin").length }].map((stat) => <div key={stat.label} className="rounded-2xl bg-slate-50 p-3 text-center dark:bg-zinc-800"><p className="text-lg font-black text-indigo-600 dark:text-indigo-300">{stat.value}</p><p className="text-[9px] font-bold uppercase text-slate-400">{stat.label}</p></div>)}</div>

              <div className="mt-4 space-y-3 md:hidden">
                {filteredUsers.map((candidate) => <article key={candidate.id} className="rounded-2xl border border-slate-200 p-4 dark:border-zinc-800"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-sm font-black text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300">{candidate.username.slice(0, 2).toLocaleUpperCase("tr-TR")}</span><div className="min-w-0"><p className="truncate text-sm font-black">{candidate.username}</p>{candidate.profileComplete && <p className="truncate text-[10px] font-semibold text-slate-500 dark:text-zinc-400">{candidate.name} {candidate.surname}</p>}<p className="mt-0.5 text-[10px] font-semibold text-slate-400">{candidate.role === "admin" ? "Admin" : "Kullanıcı"} · {candidate.approved ? "Aktif" : "Onay bekliyor"}</p></div></div><button type="button" onClick={() => setEditingUser({ id: candidate.id, username: candidate.username, name: candidate.name, surname: candidate.surname, approved: candidate.approved, role: candidate.role, newPassword: "", showPassword: false })} className="rounded-xl bg-slate-100 px-3 py-2 text-[10px] font-black text-indigo-600 dark:bg-zinc-800 dark:text-indigo-300">Düzenle</button></div><div className="mt-3 flex gap-2 text-[10px] font-bold text-slate-500"><span className="rounded-lg bg-slate-50 px-2 py-1 dark:bg-zinc-800">{candidate.stats.totalOrders} sipariş</span><span className="rounded-lg bg-slate-50 px-2 py-1 dark:bg-zinc-800">₺{candidate.stats.totalSpent.toLocaleString("tr-TR")}</span></div></article>)}
              </div>
              <div className="overflow-x-auto">
                <table className="mt-4 hidden w-full md:table">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-zinc-700">
                      <th className="text-left py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Kullanıcı
                      </th>
                      <th className="text-center py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Rol
                      </th>
                      <th className="text-center py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Durum
                      </th>
                      <th className="text-center py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Siparişler
                      </th>
                      <th className="text-center py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Harcama
                      </th>
                      <th className="text-center py-3 px-4 text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase">
                        Aksiyon
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr
                        key={u.id}
                        className="border-b border-slate-100 dark:border-zinc-800"
                      >
                        {editingUser?.id === u.id && false ? (
                          /* ── Inline edit row ── */
                          <td colSpan={6} className="py-2 px-4">
                            <div className="flex items-center gap-4 bg-slate-50 dark:bg-zinc-700/50 border border-slate-200 dark:border-zinc-600 rounded-xl px-4 py-3">
                              {/* Username field */}
                              <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-zinc-500 tracking-wider">
                                    Kullanıcı Adı
                                  </span>
                                  <span
                                    className={`text-[10px] font-semibold tabular-nums ${editingUser?.username?.replace(/\s/g, "").length >= 25 ? "text-rose-400" : "text-slate-400 dark:text-zinc-500"}`}
                                  >
                                    {
                                      editingUser?.username?.replace(/\s/g, "")
                                        .length
                                    }
                                    /25
                                  </span>
                                </div>
                                <input
                                  type="text"
                                  value={editingUser?.username}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val.replace(/\s/g, "").length <= 25)
                                      setEditingUser({
                                        ...editingUser,
                                        username: val,
                                      });
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") updateUser();
                                    if (e.key === "Escape")
                                      setEditingUser(null);
                                  }}
                                  className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                  autoFocus
                                />
                              </div>

                              {/* Divider */}
                              <div className="h-10 w-px bg-slate-200 dark:bg-zinc-600 shrink-0" />

                              {/* Status toggle */}
                              <div className="flex flex-col gap-1.5 shrink-0">
                                <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-zinc-500 tracking-wider">
                                  Durum
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingUser({
                                      ...editingUser,
                                      approved: !editingUser.approved,
                                    })
                                  }
                                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-semibold transition-colors w-20 justify-center ${
                                    editingUser?.approved
                                      ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                                      : "bg-slate-100 dark:bg-zinc-700 border-slate-200 dark:border-zinc-600 text-slate-500 dark:text-zinc-400"
                                  }`}
                                >
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${editingUser?.approved ? "bg-emerald-500" : "bg-slate-400"}`}
                                  />
                                  <span>
                                    {editingUser?.approved ? "Aktif" : "Pasif"}
                                  </span>
                                </button>
                              </div>

                              {/* Divider */}
                              <div className="h-10 w-px bg-slate-200 dark:bg-zinc-600 shrink-0" />

                              {/* Role toggle */}
                              <div className="flex flex-col gap-1.5 shrink-0">
                                <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-zinc-500 tracking-wider">
                                  Rol
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingUser({
                                      ...editingUser,
                                      role:
                                        editingUser?.role === "admin"
                                          ? "user"
                                          : "admin",
                                    })
                                  }
                                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-semibold transition-colors w-28 justify-center ${
                                    editingUser?.role === "admin"
                                      ? "bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300"
                                      : "bg-slate-100 dark:bg-zinc-700 border-slate-200 dark:border-zinc-600 text-slate-500 dark:text-zinc-400"
                                  }`}
                                >
                                  <span className="text-base leading-none">
                                    {editingUser?.role === "admin" ? "👑" : "👤"}
                                  </span>
                                  <span>
                                    {" "}
                                    {editingUser?.role === "admin"
                                      ? "Admin"
                                      : "Kullanıcı"}
                                  </span>
                                </button>
                              </div>

                              {/* Divider */}
                              <div className="h-10 w-px bg-slate-200 dark:bg-zinc-600 shrink-0" />

                              {/* New Password */}
                              <div className="flex flex-col gap-1 min-w-[160px]">
                                <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-zinc-500 tracking-wider">
                                  Yeni Şifre
                                </span>
                                <div className="relative flex items-center">
                                  <input
                                    type={editingUser?.showPassword ? "text" : "password"}
                                    value={editingUser?.newPassword}
                                    onChange={(e) =>
                                      setEditingUser({ ...editingUser, newPassword: e.target.value })
                                    }
                                    placeholder="Değiştirmek için yaz…"
                                    autoComplete="new-password"
                                    className="w-full px-3 py-2 pr-8 text-sm rounded-lg border border-slate-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 placeholder:text-slate-300 dark:placeholder:text-zinc-600"
                                  />
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() =>
                                      setEditingUser({ ...editingUser, showPassword: !editingUser?.showPassword })
                                    }
                                    className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300"
                                  >
                                    {editingUser?.showPassword ? (
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                                        <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                                      </svg>
                                    ) : (
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                                        <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.064 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                                      </svg>
                                    )}
                                  </button>
                                </div>
                              </div>

                              {/* Divider */}
                              <div className="h-10 w-px bg-slate-200 dark:bg-zinc-600 shrink-0" />

                              {/* Actions */}
                              <div className="flex flex-col gap-1.5 shrink-0 ml-auto">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                                  İşlem
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={updateUser}
                                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-bold transition-colors flex items-center gap-1.5"
                                  >
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-4 w-4"
                                      viewBox="0 0 20 20"
                                      fill="currentColor"
                                    >
                                      <path
                                        fillRule="evenodd"
                                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                        clipRule="evenodd"
                                      />
                                    </svg>
                                    Kaydet
                                  </button>
                                  <button
                                    onClick={() => setEditingUser(null)}
                                    className="px-4 py-2 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-600 text-slate-600 dark:text-zinc-300 rounded-lg text-sm font-bold hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
                                  >
                                    İptal
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>
                        ) : (
                          <>
                            <td className="text-left py-3 px-4 font-medium text-slate-800 dark:text-white">
                              <span className="block">{u.username}</span>
                              {u.profileComplete && <span className="mt-0.5 block text-[10px] font-semibold text-slate-400">{u.name} {u.surname}</span>}
                            </td>
                            <td className="text-center py-3 px-4">
                              <span
                                className={`p-2 rounded-lg text-xs font-bold ${
                                  u.role === "admin"
                                    ? "bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400"
                                    : "bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300"
                                }`}
                              >
                                {u.role === "admin" ? "Admin" : "Kullanıcı"}
                              </span>
                            </td>
                            <td className="text-center py-3 px-4">
                              <span
                                className={`px-2 py-1 rounded-lg text-xs font-bold ${
                                  u.approved
                                    ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
                                    : "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
                                }`}
                              >
                                {u.approved ? "Aktif" : "Bekliyor"}
                              </span>
                            </td>
                            <td className="text-center py-3 px-4 text-slate-600 dark:text-zinc-300">
                              {u.stats?.totalOrders || 0}
                            </td>
                            <td className="text-center py-3 px-4 text-slate-600 dark:text-zinc-300">
                              ₺{u.stats?.totalSpent || 0}
                            </td>
                            <td className="text-center py-3 px-4">
                              <div className="flex flex-wrap items-center justify-center gap-2">
                                <button
                                  onClick={() =>
                                    setEditingUser({
                                      id: u.id,
                                      username: u.username,
                                      name: u.name,
                                      surname: u.surname,
                                      approved: u.approved,
                                      role: u.role,
                                      newPassword: "",
                                      showPassword: false,
                                    })
                                  }
                                  className="text-indigo-600 dark:text-indigo-400 font-medium text-sm bg-slate-100 dark:bg-zinc-700 rounded-lg px-3 py-1 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 transition-colors flex items-center gap-1"
                                >
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    className="h-4 w-4"
                                    viewBox="0 0 20 20"
                                    fill="currentColor"
                                  >
                                    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                                  </svg>
                                  Düzenle
                                </button>
                                {u.role !== "admin" && (
                                  <PopConfirm
                                    title="Bu kullanıcıyı silmek istediğinize emin misiniz?"
                                    description={`${u.username} ve tüm verileri kalıcı olarak silinecektir.`}
                                    onConfirm={() => deleteUser(u.id)}
                                    confirmText="Sil"
                                    variant="danger"
                                  >
                                    <button className="text-rose-500 hover:text-rose-600 font-medium text-sm bg-rose-100 dark:bg-rose-900/30 rounded-lg px-3 py-1 transition-colors flex items-center gap-1">
                                      <Trash size={16} />
                                      <span> Sil </span>
                                    </button>
                                  </PopConfirm>
                                )}
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        {editingUser && (
          <div className="fixed inset-0 z-[120] flex items-end justify-center p-0 sm:items-center sm:p-4">
            <button
              type="button"
              aria-label="Kullanıcı düzenlemeyi kapat"
              onClick={() => setEditingUser(null)}
              disabled={userUpdateSaving}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm disabled:cursor-wait"
            />
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-user-title"
              className="relative z-10 flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[2rem] border border-slate-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 sm:rounded-[2rem]"
            >
              <header className="relative shrink-0 overflow-hidden border-b border-slate-100 px-5 py-5 dark:border-zinc-800 sm:px-6">
                <div className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-indigo-100/70 blur-3xl dark:bg-indigo-500/10" />
                <div className="relative flex items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-sm font-black text-white shadow-lg shadow-indigo-600/20">
                    {editingUser.username.slice(0, 2).toLocaleUpperCase("tr-TR") || "?"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-500">
                      Kullanıcı yönetimi
                    </p>
                    <h2 id="edit-user-title" className="mt-1 truncate text-xl font-black tracking-tight text-slate-950 dark:text-white">
                      Kullanıcıyı düzenle
                    </h2>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                      Kullanıcı #{editingUser.id}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    disabled={userUpdateSaving}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-wait disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:hover:text-white"
                    aria-label="Kapat"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </header>

              <div className="space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label htmlFor="edit-username" className="text-xs font-black text-slate-700 dark:text-zinc-200">
                      Kullanıcı adı
                    </label>
                    <span className={`text-[10px] font-bold tabular-nums ${editingUser.username.length >= 23 ? "text-amber-500" : "text-slate-400"}`}>
                      {editingUser.username.length}/25
                    </span>
                  </div>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="edit-username"
                      autoFocus
                      value={editingUser.username}
                      maxLength={25}
                      onChange={(event) => setEditingUser({ ...editingUser, username: event.target.value })}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-10 pr-4 text-sm font-bold text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:hover:border-zinc-600 dark:focus:border-indigo-500 dark:focus:bg-zinc-900"
                    />
                  </div>
                  <p className="mt-1.5 text-[10px] font-medium text-slate-400">Siparişlerde ve listelerde görünecek ad.</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-user-name" className="mb-2 block text-xs font-black text-slate-700 dark:text-zinc-200">Ad</label>
                    <input
                      id="edit-user-name"
                      value={editingUser.name}
                      maxLength={50}
                      onChange={(event) => setEditingUser({ ...editingUser, name: event.target.value })}
                      placeholder="Kullanıcının adı"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm font-bold text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:border-indigo-500 dark:focus:bg-zinc-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-user-surname" className="mb-2 block text-xs font-black text-slate-700 dark:text-zinc-200">Soyad</label>
                    <input
                      id="edit-user-surname"
                      value={editingUser.surname}
                      maxLength={50}
                      onChange={(event) => setEditingUser({ ...editingUser, surname: event.target.value })}
                      placeholder="Kullanıcının soyadı"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm font-bold text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:border-indigo-500 dark:focus:bg-zinc-900"
                    />
                  </div>
                  <p className="-mt-2 text-[10px] font-medium text-slate-400 sm:col-span-2">Ad ve soyad birlikte girilmelidir. İkisi de boşsa rol, durum ve şifre yine güncellenebilir.</p>
                </div>

                <fieldset>
                  <legend className="text-xs font-black text-slate-700 dark:text-zinc-200">Yetki rolü</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {[
                      { value: "user", label: "Kullanıcı", detail: "Sipariş ve oyun erişimi", Icon: UserRound },
                      { value: "admin", label: "Yönetici", detail: "Tüm yönetim yetkileri", Icon: ShieldCheck },
                    ].map(({ value, label, detail, Icon }) => {
                      const selected = editingUser.role === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setEditingUser({ ...editingUser, role: value })}
                          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                            selected
                              ? "border-indigo-300 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:border-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-800"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          }`}
                        >
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${selected ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400"}`}>
                            <Icon className="h-4 w-4" />
                          </span>
                          <span><span className="block text-xs font-black">{label}</span><span className="mt-0.5 block text-[10px] font-medium opacity-70">{detail}</span></span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="text-xs font-black text-slate-700 dark:text-zinc-200">Hesap durumu</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={editingUser.approved}
                      onClick={() => setEditingUser({ ...editingUser, approved: true })}
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${editingUser.approved ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300" : "border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"}`}
                    >
                      <CheckCircle2 className="h-4 w-4" /> Aktif
                    </button>
                    <button
                      type="button"
                      aria-pressed={!editingUser.approved}
                      onClick={() => setEditingUser({ ...editingUser, approved: false })}
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-black transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${!editingUser.approved ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-500/10 dark:text-amber-300" : "border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"}`}
                    >
                      <Clock3 className="h-4 w-4" /> Onay bekliyor
                    </button>
                  </div>
                </fieldset>

                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-zinc-700 dark:bg-zinc-800/60">
                  <div className="flex items-center gap-2">
                    <LockKeyhole className="h-4 w-4 text-slate-400" />
                    <label htmlFor="edit-user-password" className="text-xs font-black text-slate-700 dark:text-zinc-200">Yeni şifre</label>
                    <span className="text-[10px] font-semibold text-slate-400">Opsiyonel</span>
                  </div>
                  <div className="relative mt-2.5">
                    <input
                      id="edit-user-password"
                      type={editingUser.showPassword ? "text" : "password"}
                      value={editingUser.newPassword}
                      onChange={(event) => setEditingUser({ ...editingUser, newPassword: event.target.value })}
                      placeholder="Değiştirmeyecekseniz boş bırakın"
                      className="w-full rounded-2xl border border-slate-200 bg-white py-3.5 pl-4 pr-12 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setEditingUser({ ...editingUser, showPassword: !editingUser.showPassword })}
                      className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-zinc-800 dark:hover:text-white"
                      aria-label={editingUser.showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    >
                      {editingUser.showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className={`mt-1.5 text-[10px] font-medium ${editingUser.newPassword && editingUser.newPassword.trim().length < 4 ? "text-rose-500" : "text-slate-400"}`}>
                    {editingUser.newPassword && editingUser.newPassword.trim().length < 4 ? "Şifre en az 4 karakter olmalıdır." : "Boş bırakıldığında mevcut şifre korunur."}
                  </p>
                </div>
              </div>

              <footer className="flex shrink-0 gap-3 border-t border-slate-100 bg-slate-50/80 px-5 py-4 dark:border-zinc-800 dark:bg-zinc-950/40 sm:px-6">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  disabled={userUpdateSaving}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  onClick={() => void updateUser()}
                  disabled={userUpdateSaving || editingUser.username.trim().length < 2 || !isOptionalIdentityValid(editingUser.name, editingUser.surname) || Boolean(editingUser.newPassword && editingUser.newPassword.trim().length < 4)}
                  className="flex flex-[1.5] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-black text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 hover:shadow-indigo-600/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-zinc-900"
                >
                  <Save className={`h-4 w-4 ${userUpdateSaving ? "animate-pulse" : ""}`} />
                  {userUpdateSaving ? "Kaydediliyor…" : "Değişiklikleri Kaydet"}
                </button>
              </footer>
            </section>
          </div>
        )}
    </>
  );
};

export default AdminUsersTab;
