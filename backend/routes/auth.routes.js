const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const gravatar = require('gravatar');
const validator = require('validator');
const mongoose = require('mongoose');
const User = require('../model/User');
const auth = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const AuditLog = require('../model/AuditLog');
const { normalizeRole } = require('../middleware/roleCompatibility');
const AccountActionToken = require('../model/AccountActionToken');
const { digestToken, issueAccountActionToken } = require('../services/accountActionTokens');
const { sendActionEmail } = require('../services/emailDelivery');
const AuthActionThrottle = require('../model/AuthActionThrottle');

const router = express.Router();

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    clearance: user.clearance,
    role: normalizeRole(user.role || 'staff'),
    phone: user.phone || '',
    accountStatus: user.accountStatus || 'active',
    registeredAt: user.date,
    lastLoginAt: user.lastLoginAt || null,
    mustChangePassword: Boolean(user.mustChangePassword)
  };
}

function issueToken(user) {
  return jwt.sign({ id: user._id, authVersion: user.authVersion || 0 }, process.env.SECRET_OR_KEY, { expiresIn: '7d' });
}

function validTokenInput(token) { return typeof token === 'string' && token.length >= 32 && token.length <= 128; }
function validNewPassword(password) {
  return typeof password === 'string' && password.length >= 12 && password.length <= 128 &&
    /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password);
}
function scheduleActionEmail(payload) {
  setImmediate(() => sendActionEmail(payload).catch(() => {
    // Do not log addresses or one-time links. Users can safely request a fresh message.
    console.warn('A local account email could not be delivered. Check Mailpit and the email configuration.');
  }));
}
async function withinActionLimit(req, purpose, email, { limit, windowMs }) {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const keyHash = digestToken(`${req.ip || 'unknown'}:${purpose}:${email}`);
  let row;
  try {
    row = await AuthActionThrottle.findOneAndUpdate({ keyHash, windowStart }, {
      $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowStart.getTime() + windowMs * 2) }
    }, { upsert: true, new: true, setDefaultsOnInsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
    row = await AuthActionThrottle.findOneAndUpdate({ keyHash, windowStart }, { $inc: { count: 1 } }, { new: true });
  }
  return row.count <= limit;
}

async function register(req, res) {
  const { name, email, password } = req.body || {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    return res.status(400).json({ success: false, message: 'Name must be 2 to 80 characters' });
  }
  if (typeof email !== 'string' || !validator.isEmail(email)) {
    return res.status(400).json({ success: false, message: 'A valid email is required' });
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return res.status(400).json({ success: false, message: 'Password must be 8 to 128 characters' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  let user;
  try {
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      avatar: gravatar.url(normalizedEmail, { s: '200', r: 'r', d: 'mm' }),
      clearance: ['staff'], role: 'staff', accountStatus: 'active',
      emailVerificationStatus: 'pending', status: 'on'
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    user = await User.findOne({ email: normalizedEmail, accountStatus: 'active', emailVerificationStatus: 'pending' }).select('_id email').lean();
  }
  if (user) {
    const token = await issueAccountActionToken({ userId: user._id, purpose: 'email_verification' });
    scheduleActionEmail({ to: user.email, purpose: 'email_verification', token });
  }
  return res.status(202).json({
    success: true, verificationRequired: true,
    message: 'If registration can proceed, verification instructions will arrive shortly. If you already have an account, sign in.'
  });
}

async function login(req, res) {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required' });
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
  if (!user || user.accountStatus === 'inactive' || user.accountStatus === 'deleted' || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ success: false, message: 'Invalid email or password' });
  }
  if (user.emailVerificationStatus === 'pending') return res.status(401).json({ success: false, message: 'Invalid email or password' });
  if (mongoose.connection.readyState === 1) {
    user.lastLoginAt = new Date();
    await user.save();
    await AuditLog.create({ actor: user._id, targetUser: user._id, action: 'user.login' });
  }
  return res.status(200).json({ success: true, token: issueToken(user), user: publicUser(user) });
}

router.post('/register', asyncHandler(register));
router.post(['/login', '/'], asyncHandler(login));
router.post('/verification/request', asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (validator.isEmail(email)) {
    const allowed = await withinActionLimit(req, 'email_verification', email, { limit: 3, windowMs: 60 * 60 * 1000 });
    const user = await User.findOne({ email, accountStatus: 'active', emailVerificationStatus: 'pending' }).select('_id email').lean();
    if (allowed && user) {
      const token = await issueAccountActionToken({ userId: user._id, purpose: 'email_verification' });
      scheduleActionEmail({ to: user.email, purpose: 'email_verification', token });
    }
  }
  return res.status(202).json({ success: true, message: 'If this address has an unverified WareFlow account, a verification link will arrive shortly.' });
}));
router.post('/verification/complete', asyncHandler(async (req, res) => {
  const { token } = req.body || {};
  if (!validTokenInput(token)) return res.status(400).json({ success: false, message: 'This verification link is invalid or expired.' });
  const session = await mongoose.startSession();
  let user;
  try {
    await session.withTransaction(async () => {
      const action = await AccountActionToken.findOneAndUpdate({
        tokenHash: digestToken(token), purpose: 'email_verification', consumedAt: null, expiresAt: { $gt: new Date() }
      }, { $set: { consumedAt: new Date() } }, { new: true, session });
      if (!action) throw Object.assign(new Error('This verification link is invalid or expired.'), { status: 400, code: 'ACCOUNT_ACTION_TOKEN_INVALID' });
      user = await User.findOneAndUpdate({ _id: action.userId, accountStatus: 'active' }, {
        $set: { emailVerificationStatus: 'verified' }, $inc: { authVersion: 1 }
      }, { new: true, session });
      if (!user) throw Object.assign(new Error('This verification link is invalid or expired.'), { status: 400, code: 'ACCOUNT_ACTION_TOKEN_INVALID' });
      const Company = require('../model/Company');
      await Company.updateOne({ 'registration.applicantUserId': user._id }, {
        $set: { 'registration.emailVerificationStatus': 'verified' }
      }, { session });
      await AuditLog.create([{
        actor: user._id, targetUser: user._id, action: 'user.email-verified'
      }], { session });
    });
  } finally { await session.endSession(); }
  return res.json({ success: true, message: 'Email verified. You can now sign in.' });
}));
router.post('/password-reset/request', asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (validator.isEmail(email)) {
    const allowed = await withinActionLimit(req, 'password_reset', email, { limit: 5, windowMs: 30 * 60 * 1000 });
    const user = await User.findOne({ email, accountStatus: 'active', deletedAt: null }).select('_id email').lean();
    if (allowed && user) {
      const token = await issueAccountActionToken({ userId: user._id, purpose: 'password_reset' });
      scheduleActionEmail({ to: user.email, purpose: 'password_reset', token });
    }
  }
  return res.status(202).json({ success: true, message: 'If an active WareFlow account uses this address, password-reset instructions will arrive shortly.' });
}));
router.post('/password-reset/complete', asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!validTokenInput(token) || !validNewPassword(newPassword)) {
    return res.status(400).json({ success: false, message: 'Use a valid, unexpired link and a password of 12 to 128 characters with lowercase, uppercase, number, and symbol characters.' });
  }
  const password = await bcrypt.hash(newPassword, 12);
  const session = await mongoose.startSession();
  let user;
  try {
    await session.withTransaction(async () => {
      const action = await AccountActionToken.findOneAndUpdate({
        tokenHash: digestToken(token), purpose: 'password_reset', consumedAt: null, expiresAt: { $gt: new Date() }
      }, { $set: { consumedAt: new Date() } }, { new: true, session });
      if (!action) throw Object.assign(new Error('This reset link is invalid or expired.'), { status: 400, code: 'ACCOUNT_ACTION_TOKEN_INVALID' });
      user = await User.findOneAndUpdate({ _id: action.userId, accountStatus: 'active', deletedAt: null }, {
        $set: { password, mustChangePassword: false }, $inc: { authVersion: 1 }
      }, { new: true, session });
      if (!user) throw Object.assign(new Error('This reset link is invalid or expired.'), { status: 400, code: 'ACCOUNT_ACTION_TOKEN_INVALID' });
      await AccountActionToken.updateMany({ userId: user._id, consumedAt: null }, { $set: { consumedAt: new Date() } }, { session });
      await AuditLog.create([{
        actor: user._id, targetUser: user._id, action: 'user.password-recovered'
      }], { session });
    });
  } finally { await session.endSession(); }
  return res.json({ success: true, message: 'Password updated. Sign in with your new password.' });
}));
router.get('/user', auth, asyncHandler(async (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
}));
router.post('/change-password', auth, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 128) {
    return res.status(400).json({ success: false, message: 'Current password is required and new password must be 12 to 128 characters' });
  }
  const user = await User.findById(req.auth.id).select('+password');
  if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
    return res.status(400).json({ success: false, message: 'Current password is incorrect' });
  }
  user.password = await bcrypt.hash(newPassword, 12);
  user.mustChangePassword = false;
  user.authVersion = (user.authVersion || 0) + 1;
  await user.save();
  await AuditLog.create({ actor: user._id, targetUser: user._id, action: 'user.password-changed' });
  return res.json({ success: true, token: issueToken(user), user: publicUser(user) });
}));
router.post('/logout', auth, asyncHandler(async (req, res) => {
  res.json({ success: true, message: 'JWT logout is complete when the client discards the token' });
}));

module.exports = router;
module.exports.register = register;
