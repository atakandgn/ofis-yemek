import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import { Input } from '../components/ui/FormElements';
import Galaxy from '../components/backgrounds/Galaxy';
import LightRays from '@/components/backgrounds/LightRays';
import LightTunnel from '@/components/LightTunnel';
import MoltenMetal from '@/components/backgrounds/MoltenMetal';

const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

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
  const backgrounds = [LightTunnel, LightRays, MoltenMetal];

  const [Background] = useState(
    () => backgrounds[Math.floor(Math.random() * backgrounds.length)]
  );

  return (
    <div className="relative min-h-screen overflow-hidden bg-black">

      <div className="absolute inset-0 z-0 h-full w-full">
        <Background />
      </div>

      {/* Galaxy üzerine hafif karartma */}
      <div className="pointer-events-none absolute inset-0 z-[1] bg-black/20" />

      {/* Login Content */}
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
                    d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5s3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                  />
                </svg>
              </div>

              <h1 className="text-2xl font-extrabold text-slate-800 dark:text-white">
                ETE{' '}
                <span className="text-indigo-600 dark:text-indigo-400">
                  Foody Office
                </span>
              </h1>

              <p className="mt-2 text-slate-500 dark:text-zinc-400">
                Hesabınıza giriş yapın
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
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
                      strokeWidth={2}
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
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
                    <svg
                      className="h-5 w-5 animate-spin"
                      viewBox="0 0 24 24"
                    >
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

                    Giriş yapılıyor...
                  </span>
                ) : (
                  'Giriş Yap'
                )}
              </button>
            </form>

            {/* Register Link */}
            <div className="mt-6 text-center">
              <p className="text-slate-500 dark:text-zinc-400">
                Hesabınız yok mu?{' '}
                <Link
                  to="/register"
                  className="font-bold text-indigo-600 transition-colors hover:text-violet-600 dark:text-indigo-400 dark:hover:text-violet-400"
                >
                  Kayıt Ol
                </Link>
              </p>
            </div>
          </div>

          {/* Alt bilgi */}
          <p className="mt-5 text-center text-xs font-medium text-white/40">
            ETE Foody Office
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;