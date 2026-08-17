import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import logoImg from '../assets/logo.png'; // Added logo

const ROLES = [
  { value: 'Admin',         label: 'Administrateur' },
  { value: 'Doctor',        label: 'Médecin' },
  { value: 'Nurse',         label: 'Infirmier(e)' },
  { value: 'Receptionist',  label: 'Réceptionniste' },
  { value: 'Chief',         label: 'Chef de service' },
  { value: 'Assistant',     label: 'Assistant(e)' },
];

function FieldInput({ id, label, type = 'text', value, onChange, placeholder, required = true, autoComplete }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
        className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900
                   placeholder:text-gray-400 text-sm transition-all outline-none
                   focus:border-sky-500 focus:ring-3 focus:ring-sky-100
                   hover:border-gray-300"
      />
    </div>
  );
}

// Password strength indicator
function PasswordStrength({ password }) {
  const checks = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];
  const score = checks.filter(Boolean).length;
  const colors = ['bg-red-400', 'bg-orange-400', 'bg-yellow-400', 'bg-green-400'];
  const labels = ['Trop faible', 'Faible', 'Moyen', 'Fort'];

  if (!password) return null;
  return (
    <div className="mt-2">
      <div className="flex gap-1 mb-1">
        {[0, 1, 2, 3].map(i => (
          <div key={i}
               className={`h-1 flex-1 rounded-full transition-all duration-300 ${i < score ? colors[score - 1] : 'bg-gray-200'}`} />
        ))}
      </div>
      <p className={`text-xs ${score < 2 ? 'text-red-500' : score < 4 ? 'text-yellow-600' : 'text-green-600'}`}>
        {labels[score - 1] || 'Trop faible'}
      </p>
    </div>
  );
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate      = useNavigate();

  const [form, setForm] = useState({
    first_name: '', last_name: '', email: '',
    phone: '', password: '', confirm_password: '', role: '',
  });
  const [showPwd,    setShowPwd]    = useState(false);
  const [showConf,   setShowConf]   = useState(false);
  const [error,      setError]      = useState('');
  const [fieldError, setFieldError] = useState({});
  const [loading,    setLoading]    = useState(false);
  const [step,       setStep]       = useState(1); // 2-step form

  const set = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.value }));

  function validateStep1() {
    const errs = {};
    if (!form.first_name.trim()) errs.first_name = 'Requis';
    if (!form.last_name.trim())  errs.last_name  = 'Requis';
    if (!form.email.includes('@')) errs.email = 'E-mail invalide';
    setFieldError(errs);
    return Object.keys(errs).length === 0;
  }

  function validateStep2() {
    const errs = {};
    if (form.password.length < 6) errs.password = 'Minimum 6 caractères';
    if (form.password !== form.confirm_password) errs.confirm_password = 'Les mots de passe ne correspondent pas';
    if (!form.role) errs.role = 'Sélectionnez un rôle';
    setFieldError(errs);
    return Object.keys(errs).length === 0;
  }

  function nextStep() {
    if (validateStep1()) setStep(2);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validateStep2()) return;
    setError('');
    setLoading(true);
    try {
      const { confirm_password, ...payload } = form;
      await register(payload);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Une erreur est survenue. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex font-sans">
      {/* ── LEFT PANEL ──────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-2/5 relative overflow-hidden flex-col items-center justify-center p-12"
           style={{ background: 'linear-gradient(150deg, #0f395b 0%, #085a8f 50%, #1886c5 100%)' }}>

        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full opacity-10"
             style={{ background: 'radial-gradient(circle, white, transparent)' }} />
        <div className="absolute bottom-10 -left-10 w-60 h-60 rounded-full opacity-10"
             style={{ background: 'radial-gradient(circle, white, transparent)' }} />

        <div className="relative z-10 text-white text-center max-w-xs flex flex-col items-center">
          {/* Logo Container */}
          <div className="mb-8 w-full flex justify-center">
             <div className="bg-white p-5 rounded-2xl shadow-2xl flex items-center justify-center w-56 h-auto">
               <img src={logoImg} alt="CHU Hassan II Logo" className="w-full h-auto object-contain" />
             </div>
          </div>
          <h1 className="text-3xl font-extrabold mb-2">Rejoignez PICU</h1>
          <p className="text-sky-100 text-sm leading-relaxed">
            Créez votre compte pour accéder à la plateforme de coordination des urgences du CHU Hassan II.
          </p>

          {/* Steps indicator */}
          <div className="mt-10">
            <p className="text-xs text-sky-300 mb-4 uppercase tracking-widest font-medium">Étapes</p>
            {[
              { num: 1, label: 'Informations personnelles' },
              { num: 2, label: 'Accès & sécurité' },
            ].map(s => (
              <div key={s.num}
                   className={`flex items-center gap-3 mb-3 transition-all duration-300 ${step === s.num ? 'opacity-100' : 'opacity-40'}`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all
                  ${step === s.num ? 'bg-white text-sky-700 border-white' :
                    step > s.num  ? 'bg-green-400 border-green-400 text-white' :
                                    'border-white/50 text-white'}`}>
                  {step > s.num ? '✓' : s.num}
                </div>
                <span className="text-sm font-medium">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL ─────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-gray-50 overflow-y-auto">
        <div className="w-full max-w-lg py-8">

          {/* Mobile logo */}
          <div className="lg:hidden mb-6 flex items-center justify-center">
            <div className="bg-white p-3 rounded-xl shadow-md flex items-center justify-center w-36 h-auto">
              <img src={logoImg} alt="CHU Hassan II Logo" className="w-full h-auto object-contain" />
            </div>
          </div>

          {/* Heading + step pills */}
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-gray-900">
              {step === 1 ? 'Créer un compte' : 'Accès & sécurité'}
            </h2>
            <p className="text-gray-500 text-sm mt-1">
              {step === 1 ? 'Entrez vos informations personnelles' : 'Choisissez votre mot de passe et votre rôle'}
            </p>
            {/* Step pills */}
            <div className="flex gap-2 mt-4">
              {[1, 2].map(n => (
                <div key={n}
                     className={`h-1.5 rounded-full transition-all duration-500 ${
                       n <= step ? 'flex-[2]' : 'flex-1'
                     }`}
                     style={n <= step
                       ? { background: 'linear-gradient(90deg, #0369a1, #0ea5e9)' }
                       : { background: '#e5e7eb' }} />
              ))}
            </div>
          </div>

          {/* Error */}
          {error && (
            <div id="register-error" className="mb-5 flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* ── STEP 1 ── */}
          {step === 1 && (
            <div id="register-step-1" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-first-name" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Prénom <span className="text-red-400">*</span>
                  </label>
                  <input id="reg-first-name" type="text" value={form.first_name}
                    onChange={set('first_name')} placeholder="Mohamed"
                    autoComplete="given-name"
                    className={`w-full px-4 py-3 rounded-xl border text-sm outline-none transition-all
                      focus:ring-3 hover:border-gray-300 bg-white text-gray-900 placeholder:text-gray-400
                      ${fieldError.first_name ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-gray-200 focus:border-sky-500 focus:ring-sky-100'}`}
                  />
                  {fieldError.first_name && <p className="text-xs text-red-500 mt-1">{fieldError.first_name}</p>}
                </div>

                <div>
                  <label htmlFor="reg-last-name" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Nom <span className="text-red-400">*</span>
                  </label>
                  <input id="reg-last-name" type="text" value={form.last_name}
                    onChange={set('last_name')} placeholder="Alami"
                    autoComplete="family-name"
                    className={`w-full px-4 py-3 rounded-xl border text-sm outline-none transition-all
                      focus:ring-3 hover:border-gray-300 bg-white text-gray-900 placeholder:text-gray-400
                      ${fieldError.last_name ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-gray-200 focus:border-sky-500 focus:ring-sky-100'}`}
                  />
                  {fieldError.last_name && <p className="text-xs text-red-500 mt-1">{fieldError.last_name}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-gray-700 mb-1.5">
                  E-mail professionnel <span className="text-red-400">*</span>
                </label>
                <input id="reg-email" type="email" value={form.email}
                  onChange={set('email')} placeholder="m.alami@chu-hassanii.ma"
                  autoComplete="email"
                  className={`w-full px-4 py-3 rounded-xl border text-sm outline-none transition-all
                    focus:ring-3 hover:border-gray-300 bg-white text-gray-900 placeholder:text-gray-400
                    ${fieldError.email ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-gray-200 focus:border-sky-500 focus:ring-sky-100'}`}
                />
                {fieldError.email && <p className="text-xs text-red-500 mt-1">{fieldError.email}</p>}
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-gray-700 mb-1.5">
                  Téléphone <span className="text-gray-400 text-xs font-normal">(optionnel)</span>
                </label>
                <input id="reg-phone" type="tel" value={form.phone}
                  onChange={set('phone')} placeholder="+212 6XX XXX XXX"
                  autoComplete="tel"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900
                             placeholder:text-gray-400 text-sm outline-none transition-all
                             focus:border-sky-500 focus:ring-3 focus:ring-sky-100 hover:border-gray-300"
                />
              </div>

              <button
                id="register-next"
                type="button"
                onClick={nextStep}
                className="w-full py-3 px-4 rounded-xl text-white font-semibold text-sm mt-2
                           transition-all duration-200 shadow-lg shadow-sky-500/30
                           hover:shadow-xl hover:shadow-sky-500/40 hover:-translate-y-0.5 active:translate-y-0"
                style={{ background: 'linear-gradient(135deg, #0369a1, #0ea5e9)' }}
              >
                Continuer →
              </button>
            </div>
          )}

          {/* ── STEP 2 ── */}
          {step === 2 && (
            <form id="register-form" onSubmit={handleSubmit} className="space-y-4">
              {/* Role */}
              <div>
                <label htmlFor="reg-role" className="block text-sm font-medium text-gray-700 mb-1.5">
                  Rôle <span className="text-red-400">*</span>
                </label>
                <select
                  id="reg-role"
                  value={form.role}
                  onChange={set('role')}
                  className={`w-full px-4 py-3 rounded-xl border text-sm outline-none transition-all bg-white text-gray-900
                    focus:ring-3 hover:border-gray-300
                    ${fieldError.role ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-gray-200 focus:border-sky-500 focus:ring-sky-100'}`}
                >
                  <option value="">-- Sélectionnez votre rôle --</option>
                  {ROLES.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
                {fieldError.role && <p className="text-xs text-red-500 mt-1">{fieldError.role}</p>}
              </div>

              {/* Password */}
              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-gray-700 mb-1.5">
                  Mot de passe <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPwd ? 'text' : 'password'}
                    value={form.password}
                    onChange={set('password')}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    className={`w-full px-4 py-3 pr-12 rounded-xl border text-sm outline-none transition-all bg-white
                      text-gray-900 placeholder:text-gray-400 focus:ring-3 hover:border-gray-300
                      ${fieldError.password ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-gray-200 focus:border-sky-500 focus:ring-sky-100'}`}
                  />
                  <button type="button" onClick={() => setShowPwd(!showPwd)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPwd ? (
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    )}
                  </button>
                </div>
                <PasswordStrength password={form.password} />
                {fieldError.password && <p className="text-xs text-red-500 mt-1">{fieldError.password}</p>}
              </div>

              {/* Confirm password */}
              <div>
                <label htmlFor="reg-confirm" className="block text-sm font-medium text-gray-700 mb-1.5">
                  Confirmer le mot de passe <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-confirm"
                    type={showConf ? 'text' : 'password'}
                    value={form.confirm_password}
                    onChange={set('confirm_password')}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    className={`w-full px-4 py-3 pr-12 rounded-xl border text-sm outline-none transition-all bg-white
                      text-gray-900 placeholder:text-gray-400 focus:ring-3 hover:border-gray-300
                      ${fieldError.confirm_password ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-gray-200 focus:border-sky-500 focus:ring-sky-100'}`}
                  />
                  <button type="button" onClick={() => setShowConf(!showConf)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showConf ? (
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    )}
                  </button>
                </div>
                {form.confirm_password && form.password === form.confirm_password && (
                  <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                    Les mots de passe correspondent
                  </p>
                )}
                {fieldError.confirm_password && <p className="text-xs text-red-500 mt-1">{fieldError.confirm_password}</p>}
              </div>

              {/* Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setStep(1); setFieldError({}); }}
                  className="flex-1 py-3 px-4 rounded-xl border border-gray-200 text-gray-600
                             font-semibold text-sm hover:bg-gray-100 transition-all"
                >
                  ← Retour
                </button>
                <button
                  id="register-submit"
                  type="submit"
                  disabled={loading}
                  className="flex-[2] py-3 px-4 rounded-xl text-white font-semibold text-sm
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
                      Création…
                    </span>
                  ) : 'Créer mon compte'}
                </button>
              </div>
            </form>
          )}

          {/* Login link */}
          <p className="text-center text-sm text-gray-500 mt-6">
            Déjà un compte ?{' '}
            <Link id="go-to-login" to="/login"
                  className="text-sky-600 hover:text-sky-700 font-semibold transition-colors">
              Se connecter
            </Link>
          </p>

          <p className="mt-8 text-center text-xs text-gray-400">
            CHU Hassan II · Fès · Urgences © 2026
          </p>
        </div>
      </div>
    </div>
  );
}
