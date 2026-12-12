import { useState } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';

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
    ['length', '8-64 characters', password.length >= 8 && password.length <= 64],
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
    onSubmit({ mode, name, email, password, confirmPassword });
  }

  return (
    <section className="auth-enter auth-enter-delay w-full rounded-3xl border border-slate-200/80 bg-white p-6 text-slate-900 shadow-[0_24px_72px_-36px_rgba(15,23,42,0.38)] sm:p-8 lg:p-10">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">Your next night out</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.75rem]">
          {isRegistering ? 'Create your account' : 'Welcome back'}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Sign in to explore upcoming events and manage your tickets.
        </p>
      </div>

      <div className="relative mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1" onKeyDown={(event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          changeMode(isRegistering ? 'login' : 'register');
          document.getElementById(isRegistering ? 'sign-in-tab' : 'register-tab')?.focus();
        }
      }} role="tablist" aria-label="Account options">
        <span aria-hidden="true" className={`absolute bottom-1 left-1 top-1 w-[calc(50%-0.25rem)] rounded-lg bg-white shadow-sm transition-transform duration-200 ease-out ${isRegistering ? 'translate-x-full' : 'translate-x-0'}`} />
        <button aria-controls="auth-form" aria-selected={!isRegistering} className={`relative z-10 min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors duration-150 ${!isRegistering ? 'text-indigo-700' : 'text-slate-500 hover:text-slate-800'}`} id="sign-in-tab" onClick={() => changeMode('login')} role="tab" tabIndex={!isRegistering ? 0 : -1} type="button">Sign in</button>
        <button aria-controls="auth-form" aria-selected={isRegistering} className={`relative z-10 min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors duration-150 ${isRegistering ? 'text-indigo-700' : 'text-slate-500 hover:text-slate-800'}`} id="register-tab" onClick={() => changeMode('register')} role="tab" tabIndex={isRegistering ? 0 : -1} type="button">Create account</button>
      </div>

      <form aria-labelledby={isRegistering ? 'register-tab' : 'sign-in-tab'} className="space-y-4" id="auth-form" role="tabpanel" onSubmit={handleSubmit}>
        {isRegistering && <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="auth-name">Full name</label>
          <input autoComplete="name" className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition duration-150 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" id="auth-name" maxLength={50} minLength={2} onChange={(event) => setName(event.target.value)} placeholder="Your full name" required value={name} />
        </div>}

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="auth-email">Email address</label>
          <div className="relative">
            <Mail aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input autoComplete="email" className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm outline-none transition duration-150 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" id="auth-email" aria-describedby="auth-email-help" aria-invalid={Boolean(email) && !emailIsValid} onChange={(event) => setEmail(event.target.value)} pattern="[A-Za-z0-9._%+-]+@gmail[.]com" placeholder="you@gmail.com" required type="email" title="Enter an email address ending in @gmail.com" value={email} />
          </div>
          <p className={`mt-2 text-xs ${email && !emailIsValid ? 'text-rose-600' : emailIsValid && email ? 'text-emerald-700' : 'text-slate-500'}`} id="auth-email-help">
            {email && !emailIsValid ? 'Use a valid email address ending in @gmail.com.' : 'Gmail addresses only.'}
          </p>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <label className="text-sm font-semibold text-slate-700" htmlFor="auth-password">Password</label>
            {!isRegistering && <span className="text-xs font-medium text-slate-400">Use your Gatherly password</span>}
          </div>
          <div className="relative">
            <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input autoComplete={isRegistering ? 'new-password' : 'current-password'} className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-12 text-sm outline-none transition duration-150 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" id="auth-password" minLength={8} maxLength={isRegistering ? 64 : undefined} onChange={(event) => setPassword(event.target.value)} pattern={isRegistering ? "(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9\\s])(?!.*\\s).{8,64}" : undefined} placeholder={isRegistering ? 'Create a password' : 'Enter your password'} required type={showPassword ? 'text' : 'password'} title={isRegistering ? 'Use 8-64 characters with uppercase, lowercase, a number, a special character, and no spaces' : undefined} value={password} />
            <button aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={() => setShowPassword((visible) => !visible)} type="button">{showPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}</button>
          </div>
          {isRegistering && <ul aria-label="Password requirements" className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">{passwordRules.map(([key, label, satisfied]) => <li className={satisfied ? 'font-medium text-emerald-700' : 'text-slate-500'} key={key}><span aria-hidden="true">{satisfied ? '✓' : '○'}</span> {label}</li>)}</ul>}
        </div>

        {isRegistering && <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="auth-confirm-password">Confirm password</label>
          <input autoComplete="new-password" className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition duration-150 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" id="auth-confirm-password" onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password" type="password" value={confirmPassword} />
        </div>}

        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">{error}</p>}

        <button className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-600/25 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0" disabled={isLoading} type="submit">
          {isLoading && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          {isLoading ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
        </button>
      </form>

      <p className="mt-5 border-t border-slate-100 pt-4 text-center text-sm text-slate-500">
        {isRegistering ? <>Already have an account? <button className="font-semibold text-indigo-700 hover:text-violet-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={() => changeMode('login')} type="button">Sign in</button></> : <>New here? <button className="font-semibold text-indigo-700 hover:text-violet-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={() => changeMode('register')} type="button">Create an account</button></>}
      </p>
    </section>
  );
}
