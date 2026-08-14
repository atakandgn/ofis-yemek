import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import { Input } from '../components/ui/FormElements';
import Galaxy from '../components/backgrounds/Galaxy';
import MoltenMetal from '@/components/backgrounds/MoltenMetal';
import LightRays from '@/components/backgrounds/LightRays';
import LightTunnel from '@/components/LightTunnel';

const RegisterPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim() || !password.trim()) {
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

  const backgrounds = [LightTunnel, LightRays, MoltenMetal];

  const [Background] = useState(
    () => backgrounds[Math.floor(Math.random() * backgrounds.length)]
  );

  return (
    <div className="relative min-h-screen overflow-hidden bg-black">
       
       <div className="absolute inset-0 z-0 h-full w-full">
        <Background />
      </div>

      {/* Overlay */}
      <div className="pointer-events-none absolute inset-0 z-[1] bg-black/20" />

      {/* Content */}
      <div className="relative z-10 flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div
            className="
              rounded-3xl
              border border-white/20
              bg-white/90
              p-8
              shadow-2xl shadow-black/30
              backdrop-blur-xl
              dark:border-white/10
              dark:bg-zinc-900/85
            "
          >
            {/* Logo */}
            <div className="mb-8 text-center">
              <div
                className="
                  mx-auto mb-4
                  flex h-20 w-20
                  items-center justify-center
                  rounded-2xl
                  bg-gradient-to-br
                  from-indigo-600 to-violet-600
                  text-white
                  shadow-lg shadow-indigo-500/30
                "
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-10 w-10"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                  />
                </svg>
              </div>

              <h1 className="text-2xl font-extrabold text-slate-800 dark:text-white">
                Hesap Oluştur
              </h1>

              <p className="mt-2 text-slate-500 dark:text-zinc-400">
                Admin onayından sonra giriş yapabilirsiniz
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                label="Kullanıcı Adı"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Kullanıcı adınızı giriniz. (örn: Falanca Filanca)"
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
                      strokeWidth={2}
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                }
              />

              <Input
                label="Şifre"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="En az 4 karakter şifre giriniz."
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
                      strokeWidth={2}
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                }
              />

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
                      strokeWidth={2}
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                    />
                  </svg>
                }
              />

              <button
                type="submit"
                disabled={isLoading}
                className="
                  w-full
                  rounded-xl
                  bg-gradient-to-r
                  from-indigo-600 to-violet-600
                  py-4
                  font-bold
                  text-white
                  shadow-lg
                  shadow-indigo-500/20
                  transition-all
                  duration-300
                  hover:-translate-y-0.5
                  hover:from-indigo-700
                  hover:to-violet-700
                  hover:shadow-xl
                  hover:shadow-indigo-500/30
                  active:translate-y-0
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                  disabled:hover:translate-y-0
                "
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24">
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                        fill="none"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    Kayıt yapılıyor...
                  </span>
                ) : (
                  'Kayıt Ol'
                )}
              </button>
            </form>

            {/* Info */}
            <div className="mt-6 rounded-xl border border-amber-100 bg-amber-50 p-4 dark:border-amber-900/30 dark:bg-amber-900/20">
              <p className="text-center text-sm text-amber-700 dark:text-amber-400">
                ⚠️ Kayıt olduktan sonra admin onayı gereklidir
              </p>
            </div>

            {/* Login Link */}
            <div className="mt-6 text-center">
              <p className="text-slate-500 dark:text-zinc-400">
                Zaten hesabınız var mı?{' '}
                <Link
                  to="/login"
                  className="font-bold text-indigo-600 transition-colors hover:text-violet-600 dark:text-indigo-400 dark:hover:text-violet-400"
                >
                  Giriş Yap
                </Link>
              </p>
            </div>
          </div>

          {/* Bottom text */}
          <p className="mt-5 text-center text-xs font-medium text-white/40">
            ETE Foody Office
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;