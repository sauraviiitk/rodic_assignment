import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { isValidEmail } from '@/utils/validate';

export const LoginScreen: React.FC = () => {
  const { login, register, loginDemo, isLoading, error, clearError } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('contractor@rodic.com');
  const [password, setPassword] = useState('ChangeMe123!');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);

  const displayError = localError || error;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    if (!isValidEmail(email) || !password.trim()) {
      setLocalError('Please enter a valid contractor email and password.');
      return;
    }

    if (mode === 'register' && !name.trim()) {
      setLocalError('Please enter your full name to register.');
      return;
    }

    if (mode === 'register' && password.length < 8) {
      setLocalError('Password must be at least 8 characters long.');
      return;
    }

    try {
      if (mode === 'login') {
        await login({ email: email.trim(), password });
      } else {
        await register({
          name: name.trim(),
          email: email.trim(),
          password,
          role: 'contractor',
        });
      }
      navigate('/dashboard');
    } catch {
      // Error surfaced via AuthContext
    }
  };

  const handleDemoPreview = () => {
    loginDemo();
    navigate('/dashboard');
  };

  return (
    <div className="bg-primary text-on-surface font-body antialiased min-h-screen flex flex-col justify-between relative overflow-x-hidden">
      {/* Subtle architectural grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-10"
        aria-hidden="true"
        style={{
          backgroundImage:
            'linear-gradient(to right, #FFFFFF 1px, transparent 1px), linear-gradient(to bottom, #FFFFFF 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top corporate bar */}
      <header className="relative z-10 w-full max-w-[1280px] mx-auto px-2xl py-xl flex items-center justify-between">
        <div className="flex items-center gap-md">
          <div className="w-10 h-10 rounded bg-surface flex items-center justify-center shadow-sm">
            <svg className="w-6 h-6 text-primary" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 20V6L12 3L20 6V20"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M9 20V12H15V20"
                stroke="#F47732"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <p className="font-headline text-title-lg text-on-primary tracking-tight">
              RODIC CONSULTANTS
            </p>
            <p className="font-body text-label-md text-light-blue">
              Site Inspection Management System
            </p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-sm px-md py-xs rounded-full bg-deep-navy border border-secondary text-light-blue">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            verified_user
          </span>
          <span className="font-label text-label-md">Contractor Portal v2.4</span>
        </div>
      </header>

      {/* Centered Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-lg py-2xl">
        <div className="w-full max-w-[440px] bg-surface border border-border rounded-lg shadow-xl p-3xl">
          <div className="mb-2xl">
            <div className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-blue text-on-light-blue mb-md">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                engineering
              </span>
              <span className="font-label text-label-md">Contractor Access</span>
            </div>
            <h1 className="font-headline text-headline-lg text-on-surface mb-xs">
              {mode === 'login' ? 'Welcome Back' : 'Create Contractor Account'}
            </h1>
            <p className="font-body text-body-md text-secondary-text">
              {mode === 'login'
                ? 'Sign in to create RFIs, monitor engineer inspections, and resolve site observations.'
                : 'Register your contractor profile to submit site inspection requests.'}
            </p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-xl" noValidate>
            {mode === 'register' && (
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-on-surface">Full Name</span>
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-[18px] text-muted-text absolute left-md pointer-events-none"
                  >
                    person
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Vikramaditya Rao"
                    className="w-full rounded border-border bg-surface text-on-surface font-body text-body-md pl-3xl pr-md py-md focus:border-primary focus:ring-1 focus:ring-primary placeholder:text-muted-text"
                  />
                </div>
              </label>
            )}

            {/* Contractor Email */}
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">Contractor Email</span>
              <div className="relative flex items-center">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px] text-muted-text absolute left-md pointer-events-none"
                >
                  mail
                </span>
                <input
                  id="email-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contractor@company.in"
                  className="w-full rounded border-border bg-surface text-on-surface font-body text-body-md pl-3xl pr-md py-md focus:border-primary focus:ring-1 focus:ring-primary placeholder:text-muted-text"
                />
              </div>
            </label>

            {/* Password */}
            <div className="flex flex-col gap-xs">
              <label htmlFor="password-input" className="font-label text-label-md text-on-surface">
                Password
              </label>
              <div className="relative flex items-center">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px] text-muted-text absolute left-md pointer-events-none"
                >
                  lock
                </span>
                <input
                  id="password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded border-border bg-surface text-on-surface font-body text-body-md pl-3xl pr-3xl py-md focus:border-primary focus:ring-1 focus:ring-primary placeholder:text-muted-text"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-md text-muted-text hover:text-primary transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {/* Remember me & Mode toggle */}
            <div className="flex items-center justify-between gap-md">
              <label className="inline-flex items-center gap-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-border-strong text-primary focus:ring-primary"
                />
                <span className="font-body text-body-sm text-on-surface-subtle">Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  clearError();
                  setLocalError(null);
                  setMode((prev) => (prev === 'login' ? 'register' : 'login'));
                }}
                className="font-label text-label-md text-secondary hover:text-primary transition-colors duration-state-change"
              >
                {mode === 'login' ? 'Register Contractor' : 'Back to Sign In'}
              </button>
            </div>

            {/* Error feedback container */}
            {displayError && (
              <div
                role="alert"
                className="rounded bg-error-bg border border-error px-md py-sm text-on-error-bg font-body text-body-sm flex items-center gap-sm"
              >
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  error
                </span>
                <span>{displayError}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full inline-flex items-center justify-center gap-sm px-xl py-md bg-primary hover:bg-deep-navy text-on-primary rounded font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
            >
              <span>
                {isLoading
                  ? 'Signing In...'
                  : mode === 'login'
                  ? 'Sign In to Portal'
                  : 'Register & Continue'}
              </span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>

            <button
              type="button"
              onClick={handleDemoPreview}
              className="w-full inline-flex items-center justify-center gap-sm px-xl py-sm bg-surface hover:bg-light-blue text-primary border border-border-strong rounded font-label text-label-md transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                preview
              </span>
              <span>Open Offline Demo Preview</span>
            </button>
          </form>

          <div className="mt-2xl pt-xl border-t border-border flex items-center justify-between gap-md text-body-sm text-secondary-text">
            <span>
              Active Project: <strong className="text-on-surface font-semibold">NH-48 Six-Laning</strong>
            </span>
            <span className="font-mono text-mono-sm text-primary">48h SLA</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-[1280px] mx-auto px-2xl py-lg flex flex-col sm:flex-row items-center justify-between gap-sm text-light-blue font-body text-body-sm">
        <p>© 2026 Rodic Consultants Pvt. Ltd. All rights reserved.</p>
        <p>Offline Site Inspection Management System · Enterprise Contractor Portal</p>
      </footer>
    </div>
  );
};
