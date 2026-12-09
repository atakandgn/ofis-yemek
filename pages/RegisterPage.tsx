import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import { Input } from '../components/ui/FormElements';
import MoltenMetal from '@/components/backgrounds/MoltenMetal';
import LightRays from '@/components/backgrounds/LightRays';
import LightTunnel from '@/components/LightTunnel';
import PrismaticBurst from '@/components/backgrounds/PrismaticBurst';
import ChristmasBackdrop from '@/components/christmas/ChristmasBackdrop';
import { useThemeColor } from '@/context/ThemeColorContext';

const RegisterPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();
  const { isChristmas } = useThemeColor();

  const backgrounds = [LightTunnel, LightRays, MoltenMetal];

  const [Background] = useState(
    () => backgrounds[Math.floor(Math.random() * backgrounds.length)],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim() || !password.trim() || !confirmPassword.trim()) {
      toast.error('Tüm alanları doldurun');
      return;
    }

    if (username.trim().length < 2) {
      toast.error('Kullanıcı adı en az 2 karakter olmalı');
      return;
    }

    if (username.trim().length > 30) {
      toast.error('Kullanıcı adı en fazla 30 karakter olabilir');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Şifreler eşleşmiyor');
      return;
    }

    if (password.length < 4) {
      toast.error('Şifre en az 4 karakter olmalı');
      return;
    }

    setIsLoading(true);

    try {
      const message = await register(username, password);

      toast.success(message);

      navigate('/login');
    } catch (error: any) {
      toast.error(error.message || 'Kayıt başarısız');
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

      {/* Decorative Blur */}
      <div
        className="
          pointer-events-none
          absolute
          left-1/2
          top-1/2
          z-[1]
          h-[500px]
          w-[500px]
          -translate-x-1/2
          -translate-y-1/2
          rounded-full
          bg-indigo-500/20
          blur-[120px]
        "
      />

      {/* Content */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-6">
        <div className="w-full max-w-[430px]">
          {/* Header */}
          <div className="mb-6">
            {/* Brand */}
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
              <span
                className="
                  h-1.5
                  w-1.5
                  rounded-full
                  bg-violet-400
                  shadow-[0_0_12px_rgb(var(--c-violet-400)/0.8)]
                "
              />

              <span
                className="
                  text-[10px]
                  font-bold
                  uppercase
                  tracking-[0.22em]
                  text-white/60
                "
              >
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
              Hesap oluştur.
            </h1>

            <p className="mt-3 max-w-sm text-sm leading-6 text-white/50">
              Foody Office'e katılın. Hesabınız oluşturulduktan sonra admin
              onayıyla giriş yapabilirsiniz.
            </p>
          </div>

          {/* Form Card */}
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
                placeholder="Örn: Falanca Filanca"
                maxLength={30}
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
                placeholder="En az 4 karakter"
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

              {/* Confirm Password */}
              <Input
                label="Şifre Tekrar"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Şifrenizi tekrar girin"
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
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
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

                      Hesap oluşturuluyor...
                    </span>
                  ) : (
                    <span className="relative z-10 flex items-center gap-3">
                      <span>Hesap Oluştur</span>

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

            {/* Admin Approval Info */}
            {/* Approval Step */}
            <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-4">
              <div className="flex items-center gap-3">
                {/* Step Icon */}
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-violet-400/10" />

                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="relative h-4 w-4 text-violet-300"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                    />
                  </svg>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-white/80">
                      Kayıt sonrası onay
                    </p>

                    <span
                      className="
            shrink-0
            rounded-full
            border border-violet-400/15
            bg-violet-400/10
            px-2.5 py-1
            text-[9px]
            font-bold
            uppercase
            tracking-[0.14em]
            text-violet-300
          "
                    >
                      2. Adım
                    </span>
                  </div>

                  <p className="mt-1 text-xs leading-5 text-white/35">
                    Hesabınız oluşturulduktan sonra yönetici onayına gönderilir.
                  </p>
                </div>
              </div>
            </div>

            {/* Login Link */}
            <div className="mt-6 border-t border-white/10 pt-6 text-center">
              <p className="text-sm text-white/40">
                Zaten hesabınız var mı?{' '}
                <Link
                  to="/login"
                  className="
                    font-bold
                    text-white
                    transition-opacity
                    hover:opacity-70
                  "
                >
                  Giriş Yap
                </Link>
              </p>
            </div>
          </div>

          {/* Footer */}
          <div
            className="
              mt-6
              flex
              items-center
              justify-between
              px-1
              text-[10px]
              font-medium
              uppercase
              tracking-[0.16em]
              text-white/25
            "
          >
            <span>ETE Foody Office</span>
            <span>Secure Registration</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;