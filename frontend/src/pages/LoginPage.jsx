import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import logoImg from '../assets/logo.png'; // Make sure the logo is saved here

// Simple eye icon components
function EyeIcon({ open }) {
  return open ? (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  ) : (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
    </svg>
  );
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate   = useNavigate();

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Identifiants incorrects. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex font-sans">
      {/* ── LEFT PANEL ──────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col items-center justify-center p-12"
           style={{ background: 'linear-gradient(135deg, #0f395b 0%, #085a8f 45%, #1886c5 100%)' }}>

        {/* Decorative circles */}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full opacity-10"
             style={{ background: 'radial-gradient(circle, white, transparent)' }} />
        <div className="absolute -bottom-32 -right-16 w-80 h-80 rounded-full opacity-10"
             style={{ background: 'radial-gradient(circle, white, transparent)' }} />
        <div className="absolute top-1/3 right-8 w-40 h-40 rounded-full opacity-5"
             style={{ background: 'radial-gradient(circle, white, transparent)' }} />

        <div className="relative z-10 text-white text-center max-w-md flex flex-col items-center">
          {/* Logo Container */}
          <div className="mb-10 w-full flex justify-center">
             <div className="bg-white p-6 rounded-2xl shadow-2xl flex items-center justify-center w-64 h-auto">
               <img src={logoImg} alt="CHU Hassan II Logo" className="w-full h-auto object-contain" />
             </div>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight mb-3">PICU</h1>
          <p className="text-xl font-medium text-sky-100 mb-2">
            Plateforme Intelligente de
          </p>
          <p className="text-xl font-medium text-sky-100 mb-8">
            Coordination des Urgences
          </p>
          <p className="text-sky-200 text-sm leading-relaxed">
            Système de gestion intelligent des urgences du CHU Hassan II — 
            optimisez le flux patient, réduisez les temps d'attente et améliorez 
            la coordination des équipes médicales.
          </p>

          {/* Stats row */}
          <div className="mt-12 grid grid-cols-3 gap-4">
            {[
              { label: 'Patients/jour', value: '200+' },
              { label: 'Priorités', value: 'P1–P5' },
              { label: 'Zones', value: '6' },
            ].map(stat => (
              <div key={stat.label}
                   className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/20">
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className="text-xs text-sky-300 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL ─────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 bg-gray-50">
        <div className="w-full max-w-md">

          {/* Mobile logo */}
          <div className="lg:hidden mb-8 flex items-center justify-center">
            <div className="bg-white p-3 rounded-xl shadow-md flex items-center justify-center w-40 h-auto">
              <img src={logoImg} alt="CHU Hassan II Logo" className="w-full h-auto object-contain" />
            </div>
          </div>

          {/* Heading */}
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-gray-900 leading-tight">Bon retour 👋</h2>
            <p className="text-gray-500 mt-2 leading-relaxed">Connectez-vous à votre compte</p>
          </div>

          {/* Error banner */}
          {error && (
            <div id="login-error" role="alert" aria-live="assertive" className="mb-5 flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form id="login-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Email */}
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-gray-700 mb-1.5">
                Adresse e-mail
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                aria-required="true"
                aria-describedby="login-email-error"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="vous@chu-hassanii.ma"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900
                           placeholder:text-gray-400 text-sm transition-all outline-none
                           focus:border-sky-500 focus:ring-3 focus:ring-sky-100
                           hover:border-gray-300"
              />
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-sm font-medium text-gray-700">
                  Mot de passe
                </label>
                <button type="button"
                        className="text-xs text-sky-600 hover:text-sky-700 font-medium transition-colors underline">
                  Mot de passe oublié ?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  aria-required="true"
                  aria-describedby="login-password-error"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 pr-12 rounded-xl border border-gray-200 bg-white text-gray-900
                             placeholder:text-gray-400 text-sm transition-all outline-none
                             focus:border-sky-500 focus:ring-3 focus:ring-sky-100
                             hover:border-gray-300"
                />
                <button
                  type="button"
                  id="toggle-password"
                  onClick={() => setShowPwd(!showPwd)}
                  aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  aria-pressed={showPwd}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1 rounded hover:bg-gray-100"
                >
                  <EyeIcon open={showPwd} />
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              id="login-submit"
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl text-white font-semibold text-sm
                         transition-all duration-200 shadow-lg shadow-sky-500/30
                         disabled:opacity-60 disabled:cursor-not-allowed
                         hover:shadow-xl hover:shadow-sky-500/40 hover:-translate-y-0.5 active:translate-y-0"
              style={{ background: loading ? '#94a3b8' : 'linear-gradient(135deg, #0369a1, #0ea5e9)' }}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Connexion en cours…
                </span>
              ) : 'Se connecter'}
            </button>
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center gap-4">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400">ou</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          {/* Patient Tracking Link */}
          <div className="mb-6">
            <Link to="/suivi"
                  className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-xl border border-sky-200 text-sky-700 bg-sky-50 font-semibold text-sm transition-all hover:bg-sky-100 hover:border-sky-300">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              Je suis un patient : Suivre mon statut
            </Link>
          </div>

          {/* Register link */}
          <p className="text-center text-sm text-gray-500">
            Pas encore de compte ?{' '}
            <Link id="go-to-register" to="/register"
                  className="text-sky-600 hover:text-sky-700 font-semibold transition-colors">
              Créer un compte
            </Link>
          </p>

          {/* Footer */}
          <p className="mt-10 text-center text-xs text-gray-400">
            CHU Hassan II · Fès · Urgences © 2026
          </p>
        </div>
      </div>
    </div>
  );
}
