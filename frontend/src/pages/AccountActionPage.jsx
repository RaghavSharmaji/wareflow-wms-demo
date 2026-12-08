import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import api, { getApiError } from '../api';
import { BrandLogo } from '../components/BrandLogo';
import './AccountActionPage.css';

const ACTIONS = {
  '/verify-email': { title: 'Verify your email', endpoint: '/auth/verification/complete', button: 'Verify email' },
  '/reset-password': { title: 'Choose a new password', endpoint: '/auth/password-reset/complete', button: 'Update password' },
  '/accept-invitation': { title: 'Accept your invitation', endpoint: '/companies/invitations/accept', button: 'Accept invitation' },
};

export default function AccountActionPage({ path, onNavigate }) {
  const action = ACTIONS[path];
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!token) return setError('This link is missing its one-time token. Request a new link.');
    if (path === '/reset-password' || path === '/accept-invitation') {
      if (password && password !== confirmPassword) return setError('The passwords do not match.');
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const body = { token };
      if (path === '/reset-password') body.newPassword = password;
      if (path === '/accept-invitation') {
        if (name.trim()) body.name = name.trim();
        if (password) body.password = password;
      }
      const { data } = await api.post(action.endpoint, body);
      setNotice(data.message || 'Done.');
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="account-action-card">
        <BrandLogo variant="full" surface="light" size="lg" />
        <p className="auth-eyebrow">SECURE ACCOUNT ACTION</p>
        <h1>{action.title}</h1>
        {path === '/accept-invitation' && <p className="account-action-copy">If you are new to WareFlow, enter your name and set a strong password. Existing account holders can accept with this email link.</p>}
        {path === '/reset-password' && <p className="account-action-copy">Use 12–128 characters with lowercase, uppercase, a number, and a symbol.</p>}
        <form className="auth-form" onSubmit={submit}>
          {path === '/accept-invitation' && <label>Name (for a new account)<input autoComplete="name" minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>}
          {(path === '/reset-password' || path === '/accept-invitation') && <>
            <label>New password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} required={path === '/reset-password'} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            <label>Confirm password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} required={path === '/reset-password'} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
          </>}
          {error && <div className="auth-error" role="alert">{error}</div>}
          {notice && <div className="auth-success" role="status">{notice}</div>}
          {!notice && <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : action.button}<ArrowRight size={16} /></button>}
        </form>
        {notice && <p className="auth-footer"><button type="button" onClick={() => onNavigate('/')}>Continue to sign in</button></p>}
      </div>
    </main>
  );
}
