import { useState } from 'react';
import { ArrowRight, Boxes, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import api, { getApiError } from '../api';
import { BrandLogo } from '../components/BrandLogo';
import './AuthPage.css';

function AuthPage({ onAuthenticated, onNavigateCompanyRegistration }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [emailAction, setEmailAction] = useState('');
  const isSignup = mode === 'signup';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const { data } = await api.post(`/auth/${isSignup ? 'register' : 'login'}`, form);
      if (data.verificationRequired) {
        setMode('login');
        setForm((current) => ({ ...current, password: '' }));
        setNotice(data.message || 'Check your email for a verification link before signing in.');
      } else {
        onAuthenticated(data);
      }
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  };

  const requestEmailAction = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const path = emailAction === 'reset' ? '/auth/password-reset/request' : '/auth/verification/request';
      const { data } = await api.post(path, { email: form.email });
      setNotice(data.message);
      setEmailAction('');
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <aside className="auth-aside">
          <div className="auth-aside-brand">
            <BrandLogo variant="full" surface="dark" size="lg" />
          </div>

          <div className="auth-aside-body">
            <span className="auth-aside-badge">Multi-Warehouse Operations</span>
            <h2>Precision control from receiving dock to dispatch.</h2>
            <p>
              Manage company workspaces, role-scoped permissions, pallet putaway, quality
              inspections, and outbound fulfillment from one unified SaaS console.
            </p>
            <ul className="auth-aside-points">
              <li>
                <CheckCircle2 size={16} /> Real-time stock &amp; quarantine ledger
              </li>
              <li>
                <ShieldCheck size={16} /> Role-based multi-tenant workspace isolation
              </li>
              <li>
                <Boxes size={16} /> End-to-end PO, GRN &amp; outbound order tracking
              </li>
            </ul>
          </div>
        </aside>

        <section className="auth-card">
          <div className="auth-card-brand">
            <BrandLogo variant="full" surface="light" size="md" />
          </div>
          <p className="auth-eyebrow">WAREHOUSE MANAGEMENT</p>
          <h1>{isSignup ? 'Create your account' : 'Welcome back'}</h1>
          <p className="auth-intro">
            {isSignup
              ? 'Sign up to get started with WareFlow.'
              : 'Sign in to access your authorized workspace.'}
          </p>

          <div className="auth-tabs" role="tablist" aria-label="Account access">
            <button
              type="button"
              className={!isSignup ? 'active' : ''}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Log in
            </button>
            <button
              type="button"
              className={isSignup ? 'active' : ''}
              onClick={() => {
                setMode('signup');
                setError('');
              }}
            >
              Sign up
            </button>
          </div>

          {emailAction ? (
            <form onSubmit={requestEmailAction} className="auth-form">
              <label>
                Email address
                <input type="email" autoComplete="email" required value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })} />
              </label>
              <p className="auth-intro">If an eligible account uses this address, instructions will arrive shortly.</p>
              {error && <div className="auth-error" role="alert">{error}</div>}
              <button className="auth-submit" type="submit" disabled={loading}>{loading ? 'Please wait…' : 'Send instructions'}<ArrowRight size={16} /></button>
              <p className="auth-footer"><button type="button" onClick={() => { setEmailAction(''); setError(''); }}>Back to sign in</button></p>
            </form>
          ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            {isSignup && (
              <label>
                Name
                <input
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Your full name"
                />
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                placeholder="you@company.com"
              />
            </label>
            <label>
              Password
              <span className="auth-password-wrap">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  required
                  minLength={isSignup ? 8 : undefined}
                  maxLength={128}
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}
            {notice && <div className="auth-success" role="status">{notice}</div>}
            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}
              <ArrowRight size={16} />
            </button>
          </form>
          )}

          {!emailAction && <p className="auth-footer">
            {isSignup ? 'Already have an account?' : 'New to WareFlow?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(isSignup ? 'login' : 'signup');
                setError('');
              }}
            >
              {isSignup ? 'Log in' : 'Create an account'}
            </button>
          </p>}
          {!emailAction && !isSignup && (
            <p className="auth-footer">
              <button type="button" onClick={() => setEmailAction('reset')}>Forgot password?</button>
              {' · '}
              <button type="button" onClick={() => setEmailAction('verify')}>Resend verification email</button>
            </p>
          )}
          {!emailAction && onNavigateCompanyRegistration && (
            <p className="auth-footer auth-footer-company">
              Register a business?{' '}
              <button type="button" onClick={onNavigateCompanyRegistration}>
                Apply for a company workspace
              </button>
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

export default AuthPage;
