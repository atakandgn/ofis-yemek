import React, { useEffect, useState } from "react";
import { API_BASE_URL } from "../constants";
import { useAuth } from "../context/AuthContext";

interface Meal {
  historyId: number; date: string; restaurantName: string | null; items: string[];
  review: { rating: number; comment: string } | null;
  average: number | null; count: number;
}

function ReviewForm({ meal, token, onSaved }: { meal: Meal; token: string; onSaved: (rating: number, comment: string) => void }) {
  const [rating, setRating] = useState(meal.review?.rating ?? 0);
  const [comment, setComment] = useState(meal.review?.comment ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  return <form className="mt-4 space-y-3" onSubmit={async event => {
    event.preventDefault();
    if (saving || !rating) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/orders/history/${meal.historyId}/review`, {
        method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ rating, comment }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Değerlendirme kaydedilemedi");
      onSaved(rating, comment.trim()); setMessage("Değerlendirmen kaydedildi. Teşekkürler!");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Bağlantı hatası"); }
    finally { setSaving(false); }
  }}>
    <fieldset disabled={saving}><legend className="text-sm font-semibold">Yemeği nasıl buldun?</legend>
      <div className="mt-2 flex gap-3">{[1, 2, 3, 4, 5].map(value => <label key={value} className="cursor-pointer text-2xl">
        <input className="peer sr-only" type="radio" name={`rating-${meal.historyId}`} value={value} checked={rating === value} onChange={() => setRating(value)} required />
        <span className={`rounded peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500 ${value <= rating ? "text-amber-500" : "text-slate-400"}`} aria-hidden="true">★</span><span className="sr-only">{value} yıldız</span>
      </label>)}</div>
    </fieldset>
    <label className="block text-sm">Yorumun (isteğe bağlı)
      <textarea value={comment} disabled={saving} onChange={event => setComment(event.target.value)} maxLength={1000} rows={3} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900 focus:ring-2 focus:ring-indigo-500 dark:border-zinc-600 dark:bg-zinc-900 dark:text-white" placeholder="Lezzet, porsiyon veya teslimat hakkında…" />
    </label>
    <button disabled={saving || !rating} className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white disabled:opacity-50">{saving ? "Kaydediliyor…" : meal.review ? "Değerlendirmeyi güncelle" : "Değerlendirmeyi gönder"}</button>
    <p role="status" className="text-sm">{message}</p>
  </form>;
}

export default function MealReviews({ refreshKey }: { refreshKey: number }) {
  const { token } = useAuth();
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setLoading(true); setError("");
    fetch(`${API_BASE_URL}/orders/reviews/me`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(async response => { if (!response.ok) throw new Error("Değerlendirmeler yüklenemedi"); return response.json() as Promise<Meal[]>; })
      .then(setMeals).catch(error => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, refreshKey, retry]);
  return <section className="my-8 rounded-3xl border border-slate-200 bg-white p-6 text-slate-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-slate-100" aria-labelledby="meal-reviews-title">
    <h2 id="meal-reviews-title" className="text-xl font-extrabold">Yemek sonrası değerlendirme</h2>
    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Tamamlanıp arşivlenen siparişlerini değerlendir. Yalnızca sipariş verenler oy kullanabilir.</p>
    {loading ? <p role="status" className="mt-4">Yükleniyor…</p> : error ? <div role="alert" className="mt-4">{error} <button className="underline" onClick={() => setRetry(value => value + 1)}>Tekrar dene</button></div> : !meals.length ? <p className="mt-4">Değerlendirilecek tamamlanmış siparişin henüz yok.</p> :
      <div className="mt-4 max-h-[600px] space-y-3 overflow-y-auto">{meals.map(meal => <details key={meal.historyId} className="rounded-2xl border border-slate-200 p-4 dark:border-zinc-600">
        <summary className="cursor-pointer font-bold">{meal.restaurantName ?? "Yemek siparişi"} · {new Date(meal.date).toLocaleDateString("tr-TR")} · {meal.review ? `${meal.review.rating}/5 verdin` : "Değerlendir"}</summary>
        <p className="mt-3 text-sm">{meal.items.join(", ")}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{meal.count ? `Öğün ortalaması: ${meal.average?.toFixed(1)}/5 · ${meal.count} değerlendirme` : "Bu öğüne ilk değerlendirmeyi sen yap."}</p>
        {token && <ReviewForm meal={meal} token={token} onSaved={(rating, comment) => setMeals(current => current.map(item => {
          if (item.historyId !== meal.historyId) return item;
          const count = item.count + (item.review ? 0 : 1);
          return { ...item, count, average: ((item.average ?? 0) * item.count - (item.review?.rating ?? 0) + rating) / count, review: { rating, comment } };
        }))} />}
      </details>)}</div>}
  </section>;
}
