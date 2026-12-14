import { useEffect, useState } from 'react';
import { ArrowLeft, Check, ShieldCheck } from 'lucide-react';
import api, { getApiError } from '../api';
import './BillingPlans.css';

const labels = { seats: 'Team seats', warehouses: 'Warehouses', skus: 'Active SKUs', orders: 'Orders per month' };

export default function BillingPlans({ onBack, companyId }) {
  const [billing, setBilling] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [coupon, setCoupon] = useState('');

  const load = async () => {
    try { const { data } = await api.get('/billing/summary'); setBilling(data.data); }
    catch (e) { setError(getApiError(e)); }
  };
  useEffect(() => { load(); }, [companyId]);

  const complete = () => { setNotice('Your plan is active. Return to the team page to retry the invitation.'); setTimeout(onBack, 900); };

  const launchOrder = async (order, plan) => {
    setError(''); setNotice(''); setBusy(plan.id);
    try {
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script'); script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = resolve; script.onerror = () => reject(new Error('Could not load secure Razorpay Checkout.')); document.body.appendChild(script);
        });
      }
      const checkout = new window.Razorpay({ key: order.keyId, amount: order.amountPaise, currency: order.currency,
        name: 'WareFlow', description: `${plan.name} monthly plan`, order_id: order.orderId,
        handler: async (response) => {
          try {
            const result = await api.post('/billing/verify-checkout', response);
            if (result.data.data.accessStatus === 'active') complete();
            else {
              setNotice('Payment signature verified. Waiting for Razorpay’s signed capture confirmation…');
              for (let attempt = 0; attempt < 15; attempt += 1) {
                await new Promise(resolve => setTimeout(resolve, 1000));
                const summary = await api.get('/billing/summary');
                if (summary.data.data.subscription.plan === plan.id && summary.data.data.subscription.status === 'active') { complete(); return; }
              }
              setNotice('Payment signature verified, but the signed capture confirmation is still pending. Access remains unchanged until Razorpay confirms capture. Return here and refresh this page to check again.');
            }
          } catch (e) { setError(getApiError(e)); }
          finally { setBusy(''); }
        }, modal: { ondismiss: () => { setBusy(''); setNotice('Checkout closed. Your plan has not changed. You can resume this checkout or retry after it expires.'); } }, theme: { color: '#146f79' }
      });
      checkout.on('payment.failed', (event) => { setError(event.error?.description || 'Payment failed. No plan was changed. You can try again.'); setBusy(''); });
      checkout.open();
    } catch (e) { setError(getApiError(e)); setBusy(''); }
  };

  const choosePlan = async (plan) => {
    setError(''); setNotice(''); setBusy(plan.id);
    try {
      const key = `wf_${crypto.randomUUID().replaceAll('-', '')}`;
      const { data } = await api.post('/billing/checkout', { planId: plan.id }, { headers: { 'Idempotency-Key': key } });
      await launchOrder(data.data, plan);
    } catch (e) { setError(getApiError(e)); setBusy(''); }
  };

  const redeem = async (event) => {
    event.preventDefault(); setBusy('coupon'); setError(''); setNotice('');
    try { await api.post('/billing/redeem-coupon', { code: coupon }); complete(); }
    catch (e) { setError(getApiError(e)); }
    finally { setBusy(''); }
  };

  return <main className="billing-page">
    <button className="billing-back" onClick={onBack}><ArrowLeft size={16}/> Back to WareFlow</button>
    <header><span>WAREFLOW PLANS</span><h1>Choose the room your team needs</h1><p>Current plan: <strong>{billing?.subscription?.plan || 'Loading…'}</strong> · Monthly plans, priced in INR before applicable GST.</p><p className="billing-trial-note">A 14-day trial is available once per company, with no payment method required to start.</p></header>
    {error && <div role="alert" className="billing-alert">{error}</div>}{notice && <div role="status" className="billing-notice">{notice}</div>}
    {billing?.subscription?.status === 'trialing' && billing.subscription.trialEndsAt && <div className="billing-trial-status" role="status"><strong>Trial in progress</strong><span>Your 14-day trial ends {new Date(billing.subscription.trialEndsAt).toLocaleDateString()}.</span></div>}
    {billing?.openCheckout && <div className="billing-notice billing-resume"><span>Checkout for <strong>{billing.openCheckout.plan}</strong> is already in progress until {new Date(billing.openCheckout.expiresAt).toLocaleTimeString()}.</span><button disabled={!billing.plans?.some(plan => plan.id === billing.openCheckout.plan)} onClick={() => launchOrder(billing.openCheckout, billing.plans.find(plan => plan.id === billing.openCheckout.plan))}>Resume secure checkout</button></div>}
    {billing && <div className="billing-grid">{billing.plans.map(plan => <article className={`billing-card ${plan.id === billing.subscription.plan ? 'billing-current' : ''}`} key={plan.id}>
      {plan.id === billing.subscription.plan && <span className="billing-current-tag">CURRENT PLAN · {billing.subscription.status}</span>}<h2>{plan.name}</h2>
      <div className="billing-price">₹{plan.amountRupees.toLocaleString('en-IN')}<small> / month</small></div>
      <ul>{plan.features?.map(feature => <li key={feature}><Check size={16}/>{feature}</li>)}{Object.entries(plan.limits).map(([key, value]) => <li key={key}><Check size={16}/>{value.toLocaleString('en-IN')} {labels[key] || key}{plan.id === billing.subscription.plan && billing.subscription.usage?.[key] ? ` · ${billing.subscription.usage[key].used} used` : ''}</li>)}</ul>
      {plan.id === billing.subscription.plan ? <button disabled className="billing-plan-button">Current plan</button> : <button disabled={!billing.checkoutEnabled || Boolean(busy)} onClick={() => choosePlan(plan)} className="billing-plan-button">{busy === plan.id ? 'Opening checkout…' : 'Choose plan'}</button>}
    </article>)}</div>}
    {billing && !billing.checkoutEnabled && <p className="billing-muted">Secure checkout is disabled. Configure Razorpay Test Mode on the backend to enable sandbox payments.</p>}
    <form className="billing-coupon" onSubmit={redeem}><div><ShieldCheck size={19}/><span><strong>Have a private company coupon?</strong><small>Code is checked securely by WareFlow and is never part of the public plan catalog.</small></span></div><input aria-label="Private coupon code" autoComplete="off" value={coupon} onChange={e=>setCoupon(e.target.value)} placeholder="Enter coupon code"/><button disabled={!coupon.trim() || Boolean(busy)}>{busy === 'coupon' ? 'Applying…' : 'Redeem coupon'}</button></form>
  </main>;
}
