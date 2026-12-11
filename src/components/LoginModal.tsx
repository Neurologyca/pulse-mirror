import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { pulseSignIn } from "../engine2/auth";
import { BackendError } from "../engine2/backendClient";

interface Props {
  onClose: () => void;
}

// Optional one-click login for local development (the backend demo user).
const devEmail = import.meta.env.VITE_DEV_EMAIL as string | undefined;
const devPassword = import.meta.env.VITE_DEV_PASSWORD as string | undefined;
const hasDevLogin = !!(devEmail && devPassword);

// Email + password sign-in against the backend. Registration, Google and
// other providers are left to the integrator (see README, "Auth").
export default function LoginModal({ onClose }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function signInError(e: unknown): string {
    const code = e instanceof BackendError ? e.code : "";
    if (code === "E_INVALID_CREDENTIALS") return t("loginInvalidCredentials");
    if (code === "E_TOO_MANY_ATTEMPTS") return t("loginTooManyAttempts");
    return t("loginUnavailable");
  }

  async function signIn(emailValue: string, passwordValue: string) {
    setIsLoading(true);
    setError(null);
    try {
      await pulseSignIn(emailValue, passwordValue);
      navigate("/home", { replace: true });
    } catch (e) {
      setError(signInError(e));
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError(t("loginMissingFields"));
      return;
    }
    await signIn(email, password);
  }

  const errorMessage = error && (
    <p role="alert" className="text-pulse-error text-sm">
      {error}
    </p>
  );
  const passwordToggle = (
    <button
      type="button"
      onClick={() => setShowPassword((v) => !v)}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-pulse-grey hover:text-pulse-dark-grey"
      tabIndex={-1}
    >
      {showPassword ? <EyeOffIcon /> : <EyeIcon />}
    </button>
  );
  const spinner = <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
      style={{ background: "rgba(27, 27, 27, 0.5)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-modal-title"
        className="bg-white rounded-2xl shadow-modal w-full max-w-md px-8 py-8 flex flex-col gap-6 my-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-1">
            <h2 id="login-modal-title" className="text-2xl font-semibold leading-tight text-pulse-black">
              {t("loginWelcome")}
            </h2>
            <p className="text-sm text-[#575757] dark:text-[#8590A8]">{t("loginSubtitle")}</p>
          </div>
          <button
            onClick={onClose}
            aria-label={t("register.close")}
            className="text-pulse-grey hover:text-pulse-black transition-colors p-1 ml-6 flex-shrink-0 mt-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pulse-primary"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
          <FieldGroup id="login-email" label={t("loginEmailLabel")}>
            <input
              id="login-email"
              className="login-input"
              type="email"
              placeholder={t("loginEmailLabel")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              autoComplete="username"
            />
          </FieldGroup>

          <FieldGroup id="login-password" label={t("loginPasswordLabel")}>
            <div className="relative">
              <input
                id="login-password"
                className="login-input pr-11"
                type={showPassword ? "text" : "password"}
                placeholder={t("loginPasswordLabel")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                autoComplete="current-password"
              />
              {passwordToggle}
            </div>
          </FieldGroup>

          {errorMessage}

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full py-2.5 mt-1 flex items-center justify-center"
          >
            {isLoading ? spinner : t("loginSubmit")}
          </button>

          {hasDevLogin && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => {
                setEmail(devEmail!);
                setPassword(devPassword!);
                void signIn(devEmail!, devPassword!);
              }}
              className="w-full py-2.5 rounded-btn bg-[#1A2060] text-white text-sm font-semibold
                         hover:bg-[#222A76] transition-colors disabled:opacity-50 disabled:cursor-not-allowed
                         dark:bg-[#2A3890] dark:hover:bg-[#3347A8]"
            >
              Sign in as dev
            </button>
          )}

        </form>
      </div>
    </div>
  );
}

// ─── Small internal components ────────────────────────────────────────────────

function FieldGroup({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[#4C4C4C] dark:text-[#8590A8]">
        {label}
      </label>
      {children}
    </div>
  );
}

function CloseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}
