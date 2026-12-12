import { useState } from 'react';

export default function AuthPanel({ onSubmit, isLoading, error, onModeChange }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const isRegistering = mode === 'register';
  const emailIsValid = /^[A-Z0-9._%+-]+@gmail\.com$/i.test(email.trim());
  const passwordRules = [
    ['length', '8–64 characters', password.length >= 8 && password.length <= 64],
    ['uppercase', 'One uppercase letter', /[A-Z]/.test(password)],
    ['lowercase', 'One lowercase letter', /[a-z]/.test(password)],
    ['digit', 'One number', /[0-9]/.test(password)],
    ['special', 'One special character', /[^A-Za-z0-9\s]/.test(password)],
    ['spaces', 'No spaces', !/\s/.test(password)],
  ];

  function changeMode(nextMode) {
    setMode(nextMode);
    onModeChange();
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (isRegistering && confirmPassword && password !== confirmPassword) {
      onSubmit({ mode, name, email, password, confirmPassword });
      return;
    }
    onSubmit({ mode, name, email, password, confirmPassword });
  }

  return (
    <section className="rounded-3xl border border-slate-100 bg-white p-5 text-slate-900 shadow-[0_24px_70px_-30px_rgba(30,41,59,0.32)] sm:p-7">
      <div className="mb-5">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Your next night out</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight">
          {isRegistering ? 'Create your account' : 'Welcome back'}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Sign in to explore upcoming events and manage your tickets.
        </p>
      </div>

      <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Account options">
        <button
          aria-selected={!isRegistering}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${!isRegistering ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          onClick={() => changeMode('login')}
          role="tab"
          type="button"
        >
          Sign in
        </button>
        <button
          aria-selected={isRegistering}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${isRegistering ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          onClick={() => changeMode('register')}
          role="tab"
          type="button"
        >
          Create account
        </button>
      </div>

      <form className="space-y-3" onSubmit={handleSubmit}>
        {isRegistering && (
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="auth-name">
              Full name
            </label>
            <input
              autoComplete="name"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="auth-name"
              maxLength={50}
              minLength={2}
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="auth-email">
            Email address
          </label>
          <input
            autoComplete="email"
            className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            id="auth-email"
            aria-describedby="auth-email-help"
            aria-invalid={Boolean(email) && !emailIsValid}
            onChange={(event) => setEmail(event.target.value)}
            pattern="[A-Za-z0-9._%+-]+@gmail[.]com"
            required
            type="email"
            title="Enter an email address ending in @gmail.com"
            value={email}
          />
          <p className={`mt-1.5 text-xs ${email && !emailIsValid ? 'text-rose-600' : 'text-slate-500'}`} id="auth-email-help">
            {email && !emailIsValid ? 'Use a valid email address ending in @gmail.com.' : 'Gmail addresses only.'}
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="auth-password">
            Password
          </label>
          <div className="relative">
          <input
            autoComplete={isRegistering ? 'new-password' : 'current-password'}
            className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            id="auth-password"
            minLength={8}
            maxLength={isRegistering ? 64 : undefined}
            onChange={(event) => setPassword(event.target.value)}
            pattern={isRegistering ? "(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9\\s])(?!.*\\s).{8,64}" : undefined}
            required
            type={showPassword ? 'text' : 'password'}
            title={isRegistering ? 'Use 8–64 characters with uppercase, lowercase, a number, a special character, and no spaces' : undefined}
            value={password}
          />
          <button
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-semibold text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            onClick={() => setShowPassword((visible) => !visible)}
            type="button"
          >{showPassword ? 'Hide' : 'Show'}</button>
          </div>
          {isRegistering && (
            <ul aria-label="Password requirements" className="mt-3 grid grid-cols-2 gap-2 text-xs">
              {passwordRules.map(([key, label, satisfied]) => (
                <li className={satisfied ? 'font-medium text-emerald-700' : 'text-slate-500'} key={key}>
                  <span aria-hidden="true">{satisfied ? '✓' : '○'}</span> {label}
                </li>
              ))}
            </ul>
          )}
        </div>

        {isRegistering && (
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="auth-confirm-password">
              Confirm password
            </label>
            <input
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="auth-confirm-password"
              onChange={(event) => setConfirmPassword(event.target.value)}
              type="password"
              value={confirmPassword}
            />
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
            {error}
          </p>
        )}

        <button
          className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isLoading}
          type="submit"
        >
          {isLoading ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
        </button>
      </form>
    </section>
  );
}
