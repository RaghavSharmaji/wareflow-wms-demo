const validator = require('validator');

const DEFAULT_MAILPIT_URL = 'http://127.0.0.1:8025';

function getMailpitUrl() {
  const base = new URL(process.env.MAILPIT_URL || DEFAULT_MAILPIT_URL);
  const isLoopback = ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname);
  if (base.protocol !== 'http:' || !isLoopback || base.username || base.password) {
    throw Object.assign(new Error('Mailpit must use an unauthenticated HTTP loopback URL during local development.'), { status: 503 });
  }
  return base.origin;
}

async function sendTransactionalEmail({ to, subject, text, html }) {
  if (!validator.isEmail(to)) throw new Error('Email recipient is invalid.');
  if (process.env.EMAIL_TRANSPORT && process.env.EMAIL_TRANSPORT !== 'mailpit') {
    throw Object.assign(new Error('Only the local Mailpit email transport is enabled in this development step.'), { status: 503 });
  }
  const mailpit = getMailpitUrl();
  const response = await fetch(`${mailpit}/api/v1/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(5000),
    body: JSON.stringify({
      From: { Email: process.env.EMAIL_FROM || 'noreply@wareflow.local', Name: 'WareFlow' },
      To: [{ Email: to }], Subject: subject, Text: text, HTML: html
    })
  });
  if (!response.ok) {
    throw Object.assign(new Error('Local email delivery failed. Check Mailpit is running on its configured loopback URL.'), { status: 503 });
  }
}

function actionLink(path, token) {
  const rawBase = process.env.PUBLIC_APP_URL || 'http://localhost:5173';
  const base = new URL(rawBase);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) {
    throw new Error('PUBLIC_APP_URL must be an HTTP or HTTPS URL without credentials.');
  }
  const link = new URL(path, base);
  link.searchParams.set('token', token);
  return link.toString();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
}

async function sendActionEmail({ to, purpose, token, companyName }) {
  const invitation = purpose === 'invitation';
  const verify = purpose === 'email_verification';
  const path = invitation ? '/accept-invitation' : verify ? '/verify-email' : '/reset-password';
  const link = actionLink(path, token);
  const label = invitation ? `Join ${companyName || 'your WareFlow company'}` : verify ? 'Verify your WareFlow email' : 'Reset your WareFlow password';
  const duration = invitation ? '7 days' : '30 minutes';
  await sendTransactionalEmail({
    to, subject: label,
    text: `${label}\n\nUse this one-time link within ${duration}:\n${link}\n\nIf you did not request this, you can ignore this message.`,
    html: `<p>${escapeHtml(label)}</p><p>This one-time link expires in ${duration}:</p><p><a href="${escapeHtml(link)}">Continue to WareFlow</a></p><p>If you did not request this, you can ignore this message.</p>`
  });
}

module.exports = { sendTransactionalEmail, sendActionEmail, actionLink };
