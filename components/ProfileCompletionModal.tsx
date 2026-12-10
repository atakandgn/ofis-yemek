import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  LoaderCircle,
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import LightRays from "./backgrounds/LightRays";
import ChristmasBackdrop from "./christmas/ChristmasBackdrop";
import { useThemeColor } from "../context/ThemeColorContext";
import {
  PERSON_NAME_MAX_LENGTH,
  validatePersonName,
} from "../src/utils/personName";

const ProfileCompletionModal: React.FC = () => {
  const { completeProfile, logout } = useAuth();
  const { isChristmas } = useThemeColor();
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [touched, setTouched] = useState({ name: false, surname: false });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const nameResult = useMemo(() => validatePersonName(name, "Ad"), [name]);
  const surnameResult = useMemo(
    () => validatePersonName(surname, "Soyad"),
    [surname],
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched({ name: true, surname: true });
    setSubmitError("");
    if (!nameResult.valid || !surnameResult.valid) return;

    setSubmitting(true);
    try {
      await completeProfile(nameResult.value, surnameResult.value);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Bilgiler kaydedilemedi",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass = (invalid: boolean) =>
    `peer w-full rounded-2xl border bg-white/[0.07] px-4 pb-3 pt-7 text-[15px] font-bold text-white outline-none transition-all duration-300 placeholder:text-transparent disabled:cursor-not-allowed disabled:opacity-60 ${
      invalid
        ? "border-rose-400/70 bg-rose-500/[0.08] ring-4 ring-rose-500/10"
        : "border-white/10 hover:border-white/20 focus:border-violet-400/70 focus:bg-white/[0.10] focus:ring-4 focus:ring-violet-500/10"
    }`;

  const nameError = touched.name && nameResult.valid === false;
  const surnameError = touched.surname && surnameResult.valid === false;
  const formValid = nameResult.valid && surnameResult.valid;
  const fullName = formValid
    ? `${nameResult.value} ${surnameResult.value}`
    : "Adınız Soyadınız";

  return (
    <main className="fixed inset-0 z-[1000] min-h-[100dvh] overflow-y-auto bg-black">
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        {isChristmas ? (
          <ChristmasBackdrop />
        ) : (
          <LightRays
            raysOrigin="top-center"
            raysSpeed={0.45}
            lightSpread={0.8}
            rayLength={1.6}
            pulsating
            fadeDistance={0.9}
            followMouse
            mouseInfluence={0.05}
            noiseAmount={0.02}
            className="h-full w-full opacity-70"
          />
        )}
        <div className="absolute inset-0 bg-black/40" />
        <div className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500/15 blur-[120px]" />
      </div>

      <div className="relative z-10 flex min-h-[100dvh] items-center justify-center px-4 py-8 sm:py-12">
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="identity-title"
          aria-describedby="identity-description"
          className="w-full max-w-[460px] animate-fade-in-up"
        >
          <header className="mb-7 px-1">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shadow-[0_0_12px_rgb(var(--c-violet-400)/0.9)]" />
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/60">
                ETE • Foody Office
              </span>
            </div>
            <h1
              id="identity-title"
              className="text-[38px] font-black leading-[1.05] tracking-[-0.045em] text-white sm:text-[42px]"
            >
              Son bir adım.
            </h1>
            <p
              id="identity-description"
              className="mt-3 max-w-md text-sm font-medium leading-6 text-white/50"
            >
              Ekip arkadaşlarınızın sizi tanıyabilmesi için profil bilgilerinizi tamamlayın.
            </p>
          </header>

          <div className="rounded-[28px] border border-white/10 bg-white/[0.08] p-5 shadow-[0_25px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-white/10 pb-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-white">
                <UserRound className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <div className="min-w-0">
                <p className={`truncate text-sm font-extrabold transition-colors ${formValid ? "text-white" : "text-white/75"}`}>
                  {fullName}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-white/35">
                  Aktif siparişlerde görünecek ad
                </p>
              </div>
              {formValid && (
                <span className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/20">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
              )}
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <div className="relative">
                  <input
                    id="identity-name"
                    autoFocus
                    autoComplete="given-name"
                    value={name}
                    maxLength={PERSON_NAME_MAX_LENGTH}
                    disabled={submitting}
                    aria-invalid={nameError}
                    aria-describedby="identity-name-help"
                    onBlur={() => setTouched((current) => ({ ...current, name: true }))}
                    onChange={(event) => {
                      setName(event.target.value);
                      setSubmitError("");
                    }}
                    className={fieldClass(nameError)}
                    placeholder="Ad"
                  />
                  <label
                    htmlFor="identity-name"
                    className={`pointer-events-none absolute left-4 top-2.5 text-[10px] font-black uppercase tracking-[0.14em] transition-colors ${nameError ? "text-rose-300" : "text-white/35 peer-focus:text-violet-300"}`}
                  >
                    Ad
                  </label>
                  {name && nameResult.valid && (
                    <Check className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-300" strokeWidth={2.5} />
                  )}
                </div>
                <p id="identity-name-help" aria-live="polite" className={`mt-1.5 min-h-4 px-1 text-[11px] font-semibold ${nameError ? "text-rose-300" : "text-white/30"}`}>
                  {nameError ? nameResult.error : "Birleşik adlar için boşluk kullanabilirsiniz."}
                </p>
              </div>

              <div>
                <div className="relative">
                  <input
                    id="identity-surname"
                    autoComplete="family-name"
                    value={surname}
                    maxLength={PERSON_NAME_MAX_LENGTH}
                    disabled={submitting}
                    aria-invalid={surnameError}
                    aria-describedby="identity-surname-help"
                    onBlur={() => setTouched((current) => ({ ...current, surname: true }))}
                    onChange={(event) => {
                      setSurname(event.target.value);
                      setSubmitError("");
                    }}
                    className={fieldClass(surnameError)}
                    placeholder="Soyad"
                  />
                  <label
                    htmlFor="identity-surname"
                    className={`pointer-events-none absolute left-4 top-2.5 text-[10px] font-black uppercase tracking-[0.14em] transition-colors ${surnameError ? "text-rose-300" : "text-white/35 peer-focus:text-violet-300"}`}
                  >
                    Soyad
                  </label>
                  {surname && surnameResult.valid && (
                    <Check className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-300" strokeWidth={2.5} />
                  )}
                </div>
                <p id="identity-surname-help" aria-live="polite" className={`mt-1.5 min-h-4 px-1 text-[11px] font-semibold ${surnameError ? "text-rose-300" : "text-white/30"}`}>
                  {surnameError ? surnameResult.error : ""}
                </p>
              </div>

              {submitError && (
                <div role="alert" className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-xs font-semibold leading-5 text-rose-200">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !formValid}
                className="group mt-1 flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-4 text-sm font-extrabold text-black shadow-[0_15px_40px_rgba(0,0,0,0.25)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_55px_rgb(var(--c-violet-500)/0.30)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:translate-y-0"
              >
                {submitting ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Kaydediliyor...
                  </>
                ) : (
                  <>
                    Profili tamamla
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-center gap-2 border-t border-white/10 pt-5 text-[10px] font-semibold text-white/30">
              <ShieldCheck className="h-3.5 w-3.5" />
              Bu bilgiyi daha sonra hesap ayarlarından değiştirebilirsiniz.
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            disabled={submitting}
            className="mx-auto mt-5 flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white/35 transition hover:bg-white/5 hover:text-white/70 disabled:opacity-40"
          >
            <LogOut className="h-3.5 w-3.5" />
            Farklı hesapla giriş yap
          </button>
        </section>
      </div>
    </main>
  );
};

export default ProfileCompletionModal;
