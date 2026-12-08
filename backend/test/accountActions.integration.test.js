const mongoose = require('mongoose');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const integrationUri = process.env.WAREFLOW_ACCOUNT_ACTION_TEST_URI;
const testDatabaseName = 'wareflow_account_flow_test';
const testReplicaSet = 'wareflowAccountFlowTest';
const mailpitUrl = process.env.MAILPIT_URL || 'http://127.0.0.1:8025';
const fixtureRecipients = new Set([
  'qa-admin@example.test', 'qa-new-user@example.test', 'qa-invitee@example.test'
]);

function assertDisposableTarget(uri) {
  const parsed = new URL(uri);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) || parsed.pathname !== `/${testDatabaseName}` || parsed.searchParams.get('replicaSet') !== testReplicaSet) {
    throw new Error(`Refusing account-flow integration tests unless the URI targets loopback /${testDatabaseName} on replica set ${testReplicaSet}.`);
  }
}

const suite = integrationUri ? describe : describe.skip;

suite('email invitation, verification, and recovery flows (disposable replica set)', () => {
  let app;
  let User;
  let Company;
  let CompanyMembership;
  let Warehouse;
  let CompanyInvitation;
  let AccountActionToken;
  let admin;
  let company;
  let warehouse;
  let adminPassword = 'StrongPass123!';
  const password = 'StrongPass123!';

  async function mailpitMessages() {
    const response = await fetch(`${mailpitUrl}/api/v1/messages?start=0&limit=100`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Mailpit API is not reachable. Start the local inbox catcher before running this suite.');
    return (await response.json()).messages || [];
  }

  async function clearMailpitMessages() {
    const messages = await mailpitMessages();
    const ids = messages.filter(message => message.To?.some(recipient => fixtureRecipients.has(recipient.Address)))
      .map(message => message.ID);
    if (!ids.length) return;
    const response = await fetch(`${mailpitUrl}/api/v1/messages`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ IDs: ids }),
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error('Could not clear this suite’s fictional messages from local Mailpit.');
  }

  async function waitForMail(to, subject) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const messages = await mailpitMessages();
      const match = messages.filter(message => message.Subject === subject && message.To?.some(recipient => recipient.Address === to))
        .sort((left, right) => new Date(right.Created) - new Date(left.Created))[0];
      if (match) {
        const detailResponse = await fetch(`${mailpitUrl}/api/v1/message/${encodeURIComponent(match.ID)}`, { signal: AbortSignal.timeout(5000) });
        if (!detailResponse.ok) throw new Error('Could not read the fictional test email from Mailpit.');
        return detailResponse.json();
      }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw new Error(`Timed out waiting for the local ${subject} message to ${to}.`);
  }

  function tokenFrom(message) {
    const match = `${message.Text || ''}\n${message.HTML || ''}`.match(/[?&]token=([A-Za-z0-9_-]+)/);
    if (!match) throw new Error('The captured local email did not contain a token link.');
    return match[1];
  }

  beforeAll(async () => {
    assertDisposableTarget(integrationUri);
    const parsedMailpit = new URL(mailpitUrl);
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsedMailpit.hostname) || parsedMailpit.protocol !== 'http:') {
      throw new Error('Account-flow integration tests may send messages only to local Mailpit.');
    }
    await clearMailpitMessages();
    process.env.SECRET_OR_KEY = 'wareflow-account-actions-integration-secret';
    process.env.EMAIL_TRANSPORT = 'mailpit';
    process.env.MAILPIT_URL = mailpitUrl;
    process.env.PUBLIC_APP_URL = 'http://localhost:5173';
    await mongoose.connect(integrationUri, { serverSelectionTimeoutMS: 5000 });
    await mongoose.connection.dropDatabase();
    [User, Company, CompanyMembership, Warehouse, CompanyInvitation, AccountActionToken] = [
      require('../model/User'), require('../model/Company'), require('../model/CompanyMembership'),
      require('../model/Warehouse'), require('../model/CompanyInvitation'), require('../model/AccountActionToken')
    ];
    await Promise.all([
      User.syncIndexes(), Company.syncIndexes(), CompanyMembership.syncIndexes(),
      Warehouse.syncIndexes(), CompanyInvitation.syncIndexes(), AccountActionToken.syncIndexes(),
      require('../model/AuthActionThrottle').syncIndexes()
    ]);
    admin = await User.create({
      name: 'QA Warehouse Admin', email: 'qa-admin@example.test', password: await bcrypt.hash(password, 4),
      role: 'staff', accountStatus: 'active', emailVerificationStatus: 'verified', authVersion: 0
    });
    company = await Company.create({ name: 'QA WareFlow Company', slug: 'qa-wareflow-company', status: 'active' });
    await CompanyMembership.create({ userId: admin._id, companyId: company._id, role: 'company_admin', status: 'active' });
    warehouse = await Warehouse.create({ name: 'QA Warehouse', code: 'QA01', companyId: company._id, ownerId: admin._id, active: true });
    app = require('../server');
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      // This database name and loopback replica set are validated above.
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
    await clearMailpitMessages();
  }, 30000);

  test('signup requires email verification and one-use verification enables login', async () => {
    const email = 'qa-new-user@example.test';
    const registered = await request(app).post('/api/auth/register').send({ name: 'QA New User', email, password });
    expect(registered.status).toBe(202);
    const before = await User.findOne({ email });
    expect(before.emailVerificationStatus).toBe('pending');
    expect(registered.body.token).toBeUndefined();
    const unverifiedLogin = await request(app).post('/api/auth/login').send({ email, password });
    expect(unverifiedLogin.status).toBe(401);
    const verificationMail = await waitForMail(email, 'Verify your WareFlow email');
    const token = tokenFrom(verificationMail);
    const storedVerification = await AccountActionToken.findOne({ purpose: 'email_verification' }).lean();
    expect(storedVerification.tokenHash).toHaveLength(64);
    expect(storedVerification.tokenHash).not.toBe(token);
    const verified = await request(app).post('/api/auth/verification/complete').send({ token });
    expect(verified.status).toBe(200);
    expect((await User.findOne({ email })).emailVerificationStatus).toBe('verified');
    expect((await request(app).post('/api/auth/login').send({ email, password })).status).toBe(200);
    expect((await request(app).post('/api/auth/verification/complete').send({ token })).status).toBe(400);
  }, 20000);

  test('recovery responses do not disclose account presence and a reset expires/revokes sessions', async () => {
    const unknown = await request(app).post('/api/auth/password-reset/request').send({ email: 'missing@example.test' });
    const known = await request(app).post('/api/auth/password-reset/request').send({ email: 'qa-admin@example.test' });
    expect(unknown.status).toBe(202);
    expect(known.status).toBe(202);
    expect(unknown.body).toEqual(known.body);
    const resetMail = await waitForMail('qa-admin@example.test', 'Reset your WareFlow password');
    const expiredToken = tokenFrom(resetMail);
    await AccountActionToken.updateOne({ purpose: 'password_reset' }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredReset = await request(app).post('/api/auth/password-reset/complete').send({ token: expiredToken, newPassword: 'ChangedPass123!' });
    expect(expiredReset.status).toBe(400);
    await clearMailpitMessages();
    await request(app).post('/api/auth/password-reset/request').send({ email: 'qa-admin@example.test' });
    const refreshedResetMail = await waitForMail('qa-admin@example.test', 'Reset your WareFlow password');
    const token = tokenFrom(refreshedResetMail);
    const oldSession = jwt.sign({ id: String(admin._id), authVersion: admin.authVersion }, process.env.SECRET_OR_KEY);
    const newPassword = 'ChangedPass123!';
    const reset = await request(app).post('/api/auth/password-reset/complete').send({ token, newPassword });
    expect(reset.status).toBe(200);
    expect(await bcrypt.compare(newPassword, (await User.findById(admin._id).select('+password')).password)).toBe(true);
    expect((await request(app).get('/api/auth/user').set('Authorization', `Bearer ${oldSession}`)).status).toBe(401);
    expect((await request(app).post('/api/auth/password-reset/complete').send({ token, newPassword })).status).toBe(400);
    adminPassword = newPassword;
  }, 20000);

  test('Team invitation remains pending until accepted, then rejects replay', async () => {
    const email = 'qa-invitee@example.test';
    const login = await request(app).post('/api/auth/login').send({ email: 'qa-admin@example.test', password: adminPassword });
    const adminToken = login.body.token;
    expect(login.status).toBe(200);
    const sent = await request(app).post(`/api/companies/${company._id}/invitations`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Company-Id', String(company._id)).send({
        email, role: 'warehouse_staff', assignedWarehouseIds: [String(warehouse._id)], reason: 'QA fictional invitation'
      });
    expect(sent.status).toBe(202);
    expect(await CompanyMembership.countDocuments({ companyId: company._id, status: 'active', userId: { $ne: admin._id } })).toBe(0);
    const pending = await request(app).get(`/api/companies/${company._id}/invitations`).set('Authorization', `Bearer ${adminToken}`).set('X-Company-Id', String(company._id));
    expect(pending.body.data).toHaveLength(1);
    const invitationMail = await waitForMail(email, 'Join QA WareFlow Company');
    const expiredInvitationToken = tokenFrom(invitationMail);
    await CompanyInvitation.updateOne({ companyId: company._id, email, status: 'pending' }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await request(app).post('/api/companies/invitations/accept').send({ token: expiredInvitationToken, name: 'QA Invitee', password })).status).toBe(400);
    await clearMailpitMessages();
    await request(app).post(`/api/companies/${company._id}/invitations`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Company-Id', String(company._id)).send({
        email, role: 'warehouse_staff', assignedWarehouseIds: [String(warehouse._id)], reason: 'QA renewed fictional invitation'
      });
    const renewedInvitationMail = await waitForMail(email, 'Join QA WareFlow Company');
    const token = tokenFrom(renewedInvitationMail);
    const accepted = await request(app).post('/api/companies/invitations/accept').send({ token, name: 'QA Invitee', password });
    expect(accepted.status).toBe(200);
    const invitee = await User.findOne({ email });
    const membership = await CompanyMembership.findOne({ companyId: company._id, userId: invitee._id });
    expect(membership).toMatchObject({ role: 'warehouse_staff', status: 'active' });
    expect(membership.assignedWarehouseIds.map(String)).toEqual([String(warehouse._id)]);
    expect((await User.findById(invitee._id)).emailVerificationStatus).toBe('verified');
    expect((await request(app).post('/api/companies/invitations/accept').send({ token, name: 'QA Invitee', password })).status).toBe(400);
  }, 20000);
});
