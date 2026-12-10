import React, { lazy, Suspense, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AdminShell, { type AdminSection } from "../components/admin/AdminShell";
import AdminOverview from "../components/admin/AdminOverview";
import AdminReports from "../components/admin/AdminReports";
import AdminNotifications from "../components/admin/AdminNotifications";
import { useAdminData } from "../components/admin/useAdminData";
import PageLoader from "../components/ui/PageLoader";

// Sekmeler yalnızca açıldığında yüklenir.
const AdminUsersTab = lazy(() => import("../components/admin/AdminUsersTab"));
const AdminMenuTab = lazy(() => import("../components/admin/AdminMenuTab"));
const AdminSettingsTab = lazy(() => import("../components/admin/AdminSettingsTab"));

const AdminPage: React.FC = () => {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSection = searchParams.get("section");
  const validSections: AdminSection[] = [
    "overview",
    "users",
    "menu",
    "notifications",
    "settings",
    "reports",
  ];
  const activeTab: AdminSection = validSections.includes(
    requestedSection as AdminSection,
  )
    ? (requestedSection as AdminSection)
    : "overview";
  const setActiveTab = (section: AdminSection) => {
    setSearchParams({ section });
  };

  useEffect(() => {
    if (!validSections.includes(requestedSection as AdminSection)) {
      setSearchParams({ section: "overview" }, { replace: true });
    }
  }, [requestedSection, setSearchParams]);

  const admin = useAdminData();
  const { pendingUsers, allUsers, notificationSettings, setNotificationSettings, notificationSettingsSaving, dashboardRefreshKey, saveNotificationSettings } = admin;

  if (!user || user.role !== "admin") return null;

  return (
    <AdminShell
      activeSection={activeTab}
      onSectionChange={setActiveTab}
      pendingCount={pendingUsers.length}
      username={user.username}
      onOrders={() => navigate("/")}
      onAccount={() => navigate("/settings")}
      onLogout={logout}
    >
      <div>
        {activeTab === "overview" && <AdminOverview refreshKey={dashboardRefreshKey} />}

        {activeTab === "notifications" && token && (
          <AdminNotifications
            token={token}
            users={allUsers}
            settings={notificationSettings}
            onSettingsChange={setNotificationSettings}
            onSaveSettings={saveNotificationSettings}
            settingsSaving={notificationSettingsSaving}
          />
        )}

        {activeTab === "reports" && <AdminReports refreshKey={dashboardRefreshKey} />}

        <Suspense fallback={<PageLoader label="Sekme yükleniyor" fullScreen={false} />}>
          {activeTab === "users" && <AdminUsersTab admin={admin} />}
          {activeTab === "menu" && <AdminMenuTab admin={admin} />}
          {activeTab === "settings" && <AdminSettingsTab admin={admin} />}
        </Suspense>
      </div>
    </AdminShell>
  );
};

export default AdminPage;
