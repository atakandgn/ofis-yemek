import { API_BASE_URL } from "../constants";
import type { AdminDashboardData } from "../types";

function headers(): Record<string, string> {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    return body.error ?? body.message ?? "Rapor yüklenemedi";
  } catch {
    return "Rapor yüklenemedi";
  }
}

export const adminDashboardService = {
  async getDashboard(from?: string, to?: string): Promise<AdminDashboardData> {
    const query = new URLSearchParams();
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    const response = await fetch(
      `${API_BASE_URL}/admin/dashboard${query.size ? `?${query}` : ""}`,
      { headers: headers() },
    );
    if (!response.ok) throw new Error(await apiError(response));
    return response.json();
  },

  async downloadCsv(from: string, to: string): Promise<void> {
    const query = new URLSearchParams({ from, to });
    const response = await fetch(
      `${API_BASE_URL}/admin/reports/orders.csv?${query}`,
      { headers: headers() },
    );
    if (!response.ok) throw new Error(await apiError(response));
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `foody-siparis-raporu-${from}-${to}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  },
};
