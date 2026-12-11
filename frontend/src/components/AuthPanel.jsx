import { useState } from 'react';

export default function AuthPanel({ onSubmit, isLoading, error, onModeChange }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const isRegistering = mode === 'register';

  function changeMode(nextMode) {
    setMode(nextMode);
    onModeChange();
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit({ mode, name, email, password });
  }

  return (
    <section className="rounded-3xl border border-white/10 bg-white p-7 text-slate-900 shadow-2xl shadow-indigo-950/20 sm:p-9">
      <div className="mb-7">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Your next night out</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight">
          {isRegistering ? 'Create your account' : 'Welcome back'}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Sign in to explore upcoming events and manage your tickets.
        </p>
      </div>

      <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Account options">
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

      <form className="space-y-4" onSubmit={handleSubmit}>
        {isRegistering && (
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="auth-name">
              Full name
            </label>
            <input
              autoComplete="name"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="auth-name"
              maxLength={80}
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
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="auth-password">
            Password
          </label>
          <input
            autoComplete={isRegistering ? 'new-password' : 'current-password'}
            className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            id="auth-password"
            minLength={8}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </div>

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
