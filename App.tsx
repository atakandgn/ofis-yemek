import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify'
//@ts-ignore;
import 'react-toastify/dist/ReactToastify.css';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeColorProvider, useThemeColor } from './context/ThemeColorContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
const OrderPage = lazy(() => import('./pages/OrderPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const UserSettingsPage = lazy(() => import('./pages/UserSettingsPage'));
//@ts-ignore
import './index.css';
import './components/christmas/christmas.css';
const SplashCursor = lazy(() => import('./components/backgrounds/SplashCursor'));
const ChristmasEffects = lazy(() => import('./components/christmas/ChristmasEffects'));
import { CursorAnimationProvider, useCursorAnimation } from './context/CursorAnimationContext';
import ProfileCompletionModal from './components/ProfileCompletionModal';
import PageLoader from './components/ui/PageLoader';

export const hslToHex = (h: number, s: number, l: number) => {
  s /= 100;
  l /= 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (value: number) =>
    Math.round((value + m) * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

// Protected Route component
const ProtectedRoute: React.FC<{ children: React.ReactNode; adminOnly?: boolean }> = ({
  children,
  adminOnly = false
}) => {
  const { user, loading, serverUnreachable } = useAuth();

  if (loading) {
    return <PageLoader label={serverUnreachable ? "Sunucuya bağlanılamıyor, tekrar deneniyor" : "Oturum kontrol ediliyor"} />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.profileComplete) {
    return <ProfileCompletionModal />;
  }

  if (adminOnly && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

// Public Route - redirect to home if already logged in
const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, serverUnreachable } = useAuth();

  if (loading) {
    return <PageLoader label={serverUnreachable ? "Sunucuya bağlanılamıyor, tekrar deneniyor" : "Oturum kontrol ediliyor"} />;
  }

  // Login/Register sayfalarına giriş yapmış kullanıcıları ana sayfaya yönlendir
  if (user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

const AppRoutes: React.FC = () => {
  const isDark = document.documentElement.classList.contains('dark');

  const { hue, isChristmas } = useThemeColor();
  const themeColor = hslToHex(hue, 70, 50);
  const {
    cursorAnimationEnabled,
    rainbowMode,
  } = useCursorAnimation();

  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={2000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme={isDark ? 'dark' : 'light'}
        aria-label={undefined}
      />


      {/* Noel efektleri: kar yağışı ve ışık dizisi (yalnızca Noel temasında) */}
      {isChristmas && (
        <Suspense fallback={null}>
          <ChristmasEffects />
        </Suspense>
      )}

      {/* Animated Cursor: Noel temasında kapalı, kayıtlı tercih korunur */}
      {cursorAnimationEnabled && !isChristmas && (
        <Suspense fallback={null}><SplashCursor

          /*
           * Hue veya Rainbow Mode değişirse
           * SplashCursor tekrar oluşturulsun.
           *
           * WebGL ayarlarının yeniden initialize
           * edilmesi açısından önemli.
           */
          key={`${hue}-${rainbowMode}`}

          DENSITY_DISSIPATION={3.5}
          VELOCITY_DISSIPATION={2}

          PRESSURE={0.1}

          CURL={3}

          SPLAT_RADIUS={0.2}

          SPLAT_FORCE={6000}

          COLOR_UPDATE_SPEED={10}

          SHADING

          /*
           * Kullanıcı tercihi
           */
          RAINBOW_MODE={rainbowMode}

          /*
           * Rainbow kapalı olduğunda
           * tema rengini kullan.
           */
          COLOR={themeColor}
        /></Suspense>
      )}

      <Suspense fallback={<PageLoader />}><Routes>
        {/* Public Routes */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <LoginPage />
            </PublicRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicRoute>
              <RegisterPage />
            </PublicRoute>
          }
        />

        {/* Main Order Page - only for authenticated users */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <OrderPage />
            </ProtectedRoute>
          }
        />

        {/* Admin Route */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <AdminPage />
            </ProtectedRoute>
          }
        />

        {/* User Settings Route */}
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <UserSettingsPage />
            </ProtectedRoute>
          }
        />

        {/* Catch all - redirect to home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes></Suspense>
    </>
  );
};

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ThemeColorProvider>
        <CursorAnimationProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </CursorAnimationProvider>
      </ThemeColorProvider>
    </BrowserRouter>
  );
};

export default App;
