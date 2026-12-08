import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, LogOut } from 'lucide-react';
import api, { getApiError } from '../api';
import { StatusBadge } from '../components/ui';
import { BrandLogo } from '../components/BrandLogo';
import './CompanyRegistration.css';

function RegistrationStatus({ onLogout }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/companies/registration/status');
      setRows(data.data || []);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get('/companies/registration/status')
      .then(({ data }) => {
        if (active) setRows(data.data || []);
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="company-registration-page">
      <section className="registration-card status-card">
        <div className="registration-brand">
          <BrandLogo variant="full" surface="light" size="lg" />
        </div>
        <p className="registration-eyebrow">COMPANY APPLICATION</p>
        <h1>Registration status</h1>
        <p className="registration-intro">
          Applications are reviewed by a platform administrator. Pending companies cannot access
          operational features.
        </p>
        <button
          className="registration-secondary"
          type="button"
          onClick={load}
          disabled={loading}
          style={{ marginTop: 18 }}
        >
          <RefreshCw size={15} /> Refresh status
        </button>
        {error && (
          <div className="registration-error" role="alert">
            {error}
          </div>
        )}
        {loading ? (
          <p className="registration-hint">Loading your applications…</p>
        ) : rows.length ? (
          rows.map((row) => (
            <article className="application-status" key={row.reference}>
              <div className="application-status-head">
                <strong>{row.companyName}</strong>
                <StatusBadge status={row.status} />
              </div>
              <span>
                Reference: <span className="wf-sku-pill">{row.reference}</span>
              </span>
              <span>
                Submitted: {row.submittedAt ? new Date(row.submittedAt).toLocaleString() : '—'}
              </span>
              <span>
                Workspace status: <StatusBadge status={row.companyStatus} />
              </span>
              <span>Email verification: {row.emailVerificationStatus || 'pending'}</span>
              {row.feedback && <p>Review feedback: {row.feedback}</p>}
              {row.status === 'rejected' && (
                <p>
                  Contact WareFlow support with your reference if you need clarification before
                  submitting a new application.
                </p>
              )}
              {row.status === 'verified' && row.companyStatus === 'pending' && (
                <p>Your details were verified. A Super Admin still needs to activate your workspace.</p>
              )}
              {row.companyStatus === 'active' && (
                <p>Your workspace is active. Log out and sign in again to select it.</p>
              )}
            </article>
          ))
        ) : (
          <p className="registration-hint">
            No application was found for this account. Sign in with the administrator email used
            during registration.
          </p>
        )}
        <button type="button" className="registration-text-button" onClick={onLogout}>
          <LogOut size={15} /> Log out
        </button>
      </section>
    </main>
  );
}

export default RegistrationStatus;
