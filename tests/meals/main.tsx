// Dev-only browser fixture. All requests are mocked; no real API is contacted.
import React from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider } from "../../context/AuthContext";
import MealReviews from "../../components/MealReviews";
import Summary from "../../components/Summary";
const state = { fail: false, calls: [] as unknown[] };
Object.assign(window, { mealTest: state });
localStorage.setItem("token", "fixture-only");
const meal = { historyId: 1, date: "2026-09-14T12:00:00Z", restaurantName: "Test Restoran", items: ["2 × Ayran"], review: null as { rating: number; comment: string } | null, average: null as number | null, count: 0 };
window.fetch = async (input, init) => {
  if (String(input).endsWith("/auth/me")) return Response.json({ id: 1, username: "Test", profileComplete: true, role: "user" });
  if (init?.method === "PUT") {
    if (state.fail) return Response.json({ error: "Test bağlantı hatası" }, { status: 503 });
    const data = JSON.parse(String(init.body)); state.calls.push(data);
    meal.review = data; meal.average = data.rating; meal.count = 1;
    return Response.json({ message: "Kaydedildi" });
  }
  return Response.json([meal]);
};
createRoot(document.getElementById("root")!).render(<React.StrictMode><AuthProvider><main className="mx-auto max-w-3xl p-4">
  <Summary orders={[{ userId: 1, name: "Test", choices: [{ item: "Ayran", quantity: 2, price: 12.5 }], totalPrice: 25, isPaid: 0, equippedBadge: null, createdAt: "2026-09-14", updatedAt: "2026-09-14" }]} menu={[{ id: 1, name: "Ayran", price: 999, active: true }]} />
  <MealReviews refreshKey={0} />
</main></AuthProvider></React.StrictMode>);
