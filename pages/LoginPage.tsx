import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import { Input } from '../components/ui/FormElements';
import LightRays from '@/components/backgrounds/LightRays';
import LightTunnel from '@/components/LightTunnel';
import MoltenMetal from '@/components/backgrounds/MoltenMetal';
import PrismaticBurst from '@/components/backgrounds/PrismaticBurst';
import ChristmasBackdrop from '@/components/christmas/ChristmasBackdrop';
import { useThemeColor } from '@/context/ThemeColorContext';

const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const { isChristmas } = useThemeColor();

  const backgrounds = [LightTunnel, LightRays, MoltenMetal];

  const [Background] = useState(
    () => backgrounds[Math.floor(Math.random() * backgrounds.length)],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim() || !password.trim()) {
      toast.error('Kullanıcı adı ve şifre gerekli');
      return;
    }

    setIsLoading(true);

    try {
      await login(username, password);

      toast.success('Giriş başarılı! Hoş geldiniz 👋');

      navigate('/');
    } catch (error: any) {
      toast.error(error.message || 'Giriş başarısız');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-black">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        {isChristmas ? <ChristmasBackdrop /> : <Background />}
      </div>

      {/* Overlay */}
      <div className="pointer-events-none absolute inset-0 z-[1] bg-black/35" />

      {/* Decorative blur */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-[1] h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/20 blur-[120px]" />

      {/* Content */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-8">
        <div className="w-full max-w-[430px]">
          {/* Header */}
          <div className="mb-8">
            {/* Small Brand Label */}
            <div
              className="
                mb-5
                inline-flex
                items-center
                gap-2
                rounded-full
                border
                border-white/10
                bg-white/5
                px-3
                py-1.5
                backdrop-blur-md
              "
            >
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shadow-[0_0_12px_rgb(var(--c-violet-400)/0.8)]" />

              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/60">
                ETE • Foody Office
              </span>
            </div>

            {/* Title */}
            <h1
              className="
                text-[42px]
                font-black
                leading-[1.05]
                tracking-[-0.045em]
                text-white
              "
            >
              Hoş geldiniz.
            </h1>

            <p className="mt-3 max-w-sm text-sm leading-6 text-white/50">
              Hesabınıza giriş yaparak Foody Office'e devam edin.
            </p>
          </div>

          {/* Card */}
          <div
            className="
              rounded-[28px]
              border
              border-white/10
              bg-white/[0.08]
              p-7
              shadow-[0_25px_80px_rgba(0,0,0,0.45)]
              backdrop-blur-2xl
            "
          >
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Username */}
              <Input
                label="Kullanıcı Adı"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Kullanıcı adınız"
                disabled={isLoading}
                size="lg"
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
                      strokeWidth={1.8}
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                }
              />

              {/* Password */}
              <Input
                label="Şifre"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={isLoading}
                size="lg"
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
                      strokeWidth={1.8}
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                }
              />

              {/* Submit */}
              <button
                type="submit"
                disabled={isLoading}
                className="
    group
    relative
    mt-2
    flex
    w-full
    items-center
    justify-center
    overflow-hidden
    rounded-2xl
    p-[1px]
    transition-all
    duration-500
    hover:-translate-y-0.5
    hover:shadow-[0_18px_55px_rgb(var(--c-violet-500)/0.35)]
    active:translate-y-0
    disabled:cursor-not-allowed
    disabled:opacity-50
    disabled:hover:translate-y-0
  "
              >
                {/* Animated Gradient Border */}
                <span
                  className="
      absolute
      inset-[-150%]
      animate-[spin_5s_linear_infinite]
      bg-[conic-gradient(from_90deg_at_50%_50%,transparent_0deg,transparent_100deg,rgb(var(--c-violet-500))_150deg,#ffffff_180deg,rgb(var(--c-indigo-500))_210deg,transparent_260deg)]
      opacity-70
      transition-opacity
      duration-500
      group-hover:opacity-100
    "
                />

                {/* Button Background */}
                <span
                  className="
      relative
      flex
      w-full
      items-center
      justify-center
      overflow-hidden
      rounded-[15px]
      bg-white
      px-6
      py-4
      text-sm
      font-extrabold
      text-black
      transition-all
      duration-500
    "
                >
                  {/* Bottom Glow */}
                  <span
                    className="
        pointer-events-none
        absolute
        -bottom-10
        left-1/2
        h-20
        w-40
        -translate-x-1/2
        rounded-full
        bg-violet-500/20
        blur-2xl
        transition-all
        duration-500
        group-hover:-bottom-6
        group-hover:bg-violet-500/30
      "
                  />

                  {/* Shine Effect */}
                  <span
                    className="
        pointer-events-none
        absolute
        -left-[80%]
        top-0
        h-full
        w-[55%]
        skew-x-[-20deg]
        bg-gradient-to-r
        from-transparent
        via-white/80
        to-transparent
        opacity-0
        transition-all
        duration-700
        group-hover:left-[130%]
        group-hover:opacity-100
      "
                  />

                  {/* Top Highlight */}
                  <span
                    className="
        pointer-events-none
        absolute
        inset-x-5
        top-0
        h-px
        bg-gradient-to-r
        from-transparent
        via-white
        to-transparent
        opacity-80
      "
                  />

                  {isLoading ? (
                    <span className="relative z-10 flex items-center gap-2">
                      <svg
                        className="h-5 w-5 animate-spin"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-20"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                        />

                        <path
                          className="opacity-80"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                        />
                      </svg>

                      Giriş yapılıyor...
                    </span>
                  ) : (
                    <span className="relative z-10 flex items-center gap-3">
                      <span>Giriş Yap</span>

                      {/* Animated Light Dot */}
                      <span className="relative flex h-3 w-3 items-center justify-center">
                        <span
                          className="
              absolute
              h-3
              w-3
              rounded-full
              bg-violet-400/30
              transition-all
              duration-500
              group-hover:scale-[2.2]
              group-hover:bg-violet-400/20
            "
                        />

                        <span
                          className="
              relative
              h-1.5
              w-1.5
              rounded-full
              bg-violet-500
              shadow-[0_0_8px_rgb(var(--c-violet-500)/0.8)]
              transition-all
              duration-500
              group-hover:scale-125
              group-hover:bg-violet-600
              group-hover:shadow-[0_0_14px_rgb(var(--c-violet-500)/1)]
            "
                        />
                      </span>
                    </span>
                  )}
                </span>
              </button>
            </form>

            {/* Register */}
            <div className="mt-6 border-t border-white/10 pt-6 text-center">
              <p className="text-sm text-white/40">
                Henüz hesabınız yok mu?{' '}
                <Link
                  to="/register"
                  className="font-bold text-white transition-opacity hover:opacity-70"
                >
                  Kayıt Ol
                </Link>
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-6 flex items-center justify-between px-1 text-[10px] font-medium uppercase tracking-[0.16em] text-white/25">
            <span>ETE Foody Office</span>
            <span>Secure Access</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;