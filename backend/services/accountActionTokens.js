const crypto = require('crypto');
const AccountActionToken = require('../model/AccountActionToken');

function digestToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function issueAccountActionToken({ userId, purpose, session }) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + (purpose === 'email_verification' ? 24 * 60 * 60 * 1000 : 30 * 60 * 1000));
  await AccountActionToken.updateMany(
    { userId, purpose, consumedAt: null },
    { $set: { consumedAt: new Date() } },
    session ? { session } : undefined
  );
  await AccountActionToken.create([{
    tokenHash: digestToken(token), purpose, userId, expiresAt
  }], session ? { session } : undefined);
  return token;
}

module.exports = { digestToken, issueAccountActionToken };
