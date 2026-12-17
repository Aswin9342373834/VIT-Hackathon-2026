import bcrypt from 'bcryptjs';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import type { Db } from 'mongodb';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { setDatabaseForTesting } from '../src/config/database.js';
import type { Env } from '../src/config/env.js';
import { seedDefaultDepartments } from '../src/services/seedService.js';
import { InMemoryDb } from './inMemoryDb.js';

const testDb = new InMemoryDb();

const testEnv: Env = {
  APP_NAME: 'JANASETU AI',
  APP_DOMAIN: 'civic-grievance-triage',
  NODE_ENV: 'test',
  PORT: 5000,
  CORS_ORIGINS: 'http://localhost:4200',
  JWT_SECRET: 'test-jwt-secret-key-at-least-32-chars',
  JWT_EXPIRES_IN: '1h',
  MONGODB_URI: 'mongodb://127.0.0.1:27017',
  MONGODB_DB_NAME: 'janasetu_test_db',
  AI_SERVICE_URL: 'http://127.0.0.1:8000',
  INTERNAL_SERVICE_TOKEN: 'test-internal-token-16-chars',
  GEMINI_MODEL: 'gemini-2.5-flash',
  GEMINI_EMBEDDING_MODEL: 'text-embedding-004',
};

const app = createApp(testEnv);

async function seedAdmin(): Promise<string> {
  const users = testDb.collection('users');
  const now = new Date();
  const passwordHash = await bcrypt.hash('AdminPass123!', 10);
  await users.insertOne({
    name: 'Platform Admin',
    email: 'admin@janasetu.gov.in',
    passwordHash,
    role: 'admin',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@janasetu.gov.in', password: 'AdminPass123!' });
  return loginRes.body.data.token as string;
}

describe('JANASETU AI Backend Phase 2 API', () => {
  before(async () => {
    setDatabaseForTesting(testDb as unknown as Db);
    await seedDefaultDepartments(testDb as unknown as Db);
  });

  beforeEach(async () => {
    testDb.reset();
    await seedDefaultDepartments(testDb as unknown as Db);
  });

  after(() => {
    setDatabaseForTesting(null);
    const uploadsDir = path.resolve(__dirname, '../uploads');
    rmSync(uploadsDir, { recursive: true, force: true });
  });

  it('registers a citizen, ignores spoofed role, rejects duplicates, and validates input', async () => {
    const badRes = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: '123' });
    assert.equal(badRes.status, 400);

    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Citizen One',
      email: 'citizen1@example.com',
      password: 'Password123!',
      role: 'admin',
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.data.user.role, 'citizen');
    assert.ok(regRes.body.data.token);

    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Citizen One Dup',
      email: 'citizen1@example.com',
      password: 'Password123!',
    });
    assert.equal(dupRes.status, 409);
  });

  it('logs in valid users, rejects invalid credentials, and serves /auth/me', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Citizen Login',
      email: 'login@example.com',
      password: 'Password123!',
    });

    const badLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'login@example.com', password: 'WrongPassword!' });
    assert.equal(badLogin.status, 401);

    const okLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'login@example.com', password: 'Password123!' });
    assert.equal(okLogin.status, 200);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${okLogin.body.data.token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.email, 'login@example.com');
  });

  it('creates complaints with JS-YYYY-XXXXXX referenceId and enforces citizen isolation', async () => {
    const c1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Citizen A',
      email: 'citizena@example.com',
      password: 'Password123!',
    });
    const c2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Citizen B',
      email: 'citizenb@example.com',
      password: 'Password123!',
    });

    const tokenA = c1.body.data.token as string;
    const tokenB = c2.body.data.token as string;

    const createRes = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Water pipeline leakage on Main Road',
        description: 'Drinking water pipe has been leaking near Ward 12 since morning.',
        department: 'Water',
        urgency: 'High',
      });
    assert.equal(createRes.status, 201);
    const refId = createRes.body.data.referenceId as string;
    const complaintId = createRes.body.data.id as string;
    assert.match(refId, /^JS-\d{4}-[0-9A-F]{6}$/);

    const trackA = await request(app)
      .get(`/api/v1/complaints/track/${refId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(trackA.status, 200);
    assert.equal(trackA.body.data.history.length, 1);

    const trackB = await request(app)
      .get(`/api/v1/complaints/track/${refId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(trackB.status, 403);

    const getB = await request(app)
      .get(`/api/v1/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(getB.status, 403);
  });

  it('enforces officer department restrictions and admin-only department/audit management', async () => {
    const adminToken = await seedAdmin();

    const citRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Citizen C',
      email: 'citizenc@example.com',
      password: 'Password123!',
    });
    const citToken = citRes.body.data.token as string;

    const citizenCreateDept = await request(app)
      .post('/api/v1/departments')
      .set('Authorization', `Bearer ${citToken}`)
      .send({ name: 'Transport', code: 'TRANSPORT', description: 'Public buses' });
    assert.equal(citizenCreateDept.status, 403);

    const officerCreate = await request(app)
      .post('/api/v1/users/officers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Water Officer',
        email: 'water.officer@janasetu.gov.in',
        password: 'OfficerPass123!',
        department: 'Water',
      });
    assert.equal(officerCreate.status, 201);

    const officerLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'water.officer@janasetu.gov.in',
      password: 'OfficerPass123!',
    });
    const officerToken = officerLogin.body.data.token as string;

    const waterComplaint = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citToken}`)
      .send({
        title: 'Contaminated water supply',
        description: 'Muddy water coming from tap in Sector 4.',
        department: 'Water',
      });
    const elecComplaint = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citToken}`)
      .send({
        title: 'Streetlight pole sparking',
        description: 'Live spark observed on transformer pole near bus stand.',
        department: 'Electricity',
      });

    const allowedGet = await request(app)
      .get(`/api/v1/complaints/${waterComplaint.body.data.id}`)
      .set('Authorization', `Bearer ${officerToken}`);
    assert.equal(allowedGet.status, 200);

    const allowedPatch = await request(app)
      .patch(`/api/v1/complaints/${waterComplaint.body.data.id}`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ status: 'In Review', note: 'Inspection scheduled' });
    assert.equal(allowedPatch.status, 200);

    const forbiddenGet = await request(app)
      .get(`/api/v1/complaints/${elecComplaint.body.data.id}`)
      .set('Authorization', `Bearer ${officerToken}`);
    assert.equal(forbiddenGet.status, 403);

    const auditCitizen = await request(app)
      .get('/api/v1/analytics/audit-logs')
      .set('Authorization', `Bearer ${citToken}`);
    assert.equal(auditCitizen.status, 403);

    const auditAdmin = await request(app)
      .get('/api/v1/analytics/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(auditAdmin.status, 200);
    assert.ok(auditAdmin.body.data.length > 0);
  });

  it('validates file uploads (allows PNG, rejects executable)', async () => {
    const citRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Upload Citizen',
      email: 'upload@example.com',
      password: 'Password123!',
    });
    const token = citRes.body.data.token as string;

    const comp = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Road pothole hazard',
        description: 'Large pothole near school gate causing traffic accidents.',
        department: 'Roads',
      });
    const complaintId = comp.body.data.id as string;

    const okUpload = await request(app)
      .post(`/api/v1/complaints/${complaintId}/attachments`)
      .set('Authorization', `Bearer ${token}`)
      .attach('files', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'evidence.png',
        contentType: 'image/png',
      });
    assert.equal(okUpload.status, 201);
    assert.equal(okUpload.body.data.attachments.length, 1);

    const badUpload = await request(app)
      .post(`/api/v1/complaints/${complaintId}/attachments`)
      .set('Authorization', `Bearer ${token}`)
      .attach('files', Buffer.from('MZ'), {
        filename: 'payload.exe',
        contentType: 'application/x-msdownload',
      });
    assert.equal(badUpload.status, 400);
  });

  it('persists valid AI triage results and degrades gracefully when AI is unavailable or invalid', async () => {
    const citRes = await request(app).post('/api/v1/auth/register').send({
      name: 'AI Citizen',
      email: 'aicitizen@example.com',
      password: 'Password123!',
    });
    const token = citRes.body.data.token as string;
    const originalFetch = globalThis.fetch;

    try {
      // 1. Successful AI response
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            complaint_id: 'JS-2026-MOCK01',
            predicted_department: 'Electricity',
            department_confidence: 0.91,
            predicted_urgency: 'CRITICAL',
            urgency_confidence: 0.88,
            summary: 'Live wire sparking near school.',
            similar_complaints: [],
            explanation: 'Key terms: wire, sparking.',
            urgency_explanation: 'Key terms: sparking.',
            requires_human_review: true,
            human_review_reasons: ['Predicted urgency is CRITICAL'],
            model_version: 'baseline-tfidf-logreg-v1.0.0',
            processing_time_ms: 1.5,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )) as typeof fetch;

      const okComp = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Live electric wire sparking',
          description: 'Overhead electric wire snapped and is sparking near school gate.',
          department: 'Electricity',
        });
      assert.equal(okComp.status, 201);
      assert.equal(okComp.body.data.status, 'Submitted');
      assert.ok(okComp.body.data.aiAnalysisId);

      const detailRes = await request(app)
        .get(`/api/v1/complaints/${okComp.body.data.id}`)
        .set('Authorization', `Bearer ${token}`);
      assert.equal(detailRes.status, 200);
      assert.equal(detailRes.body.data.aiAnalysis.predictedDepartment, 'Electricity');
      assert.equal(detailRes.body.data.aiAnalysis.predictedUrgency, 'Critical');

      // 2. AI service unavailable -> complaint still saved
      globalThis.fetch = (async () => {
        throw new Error('ECONNREFUSED');
      }) as typeof fetch;

      const offlineComp = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Water supply stopped',
          description: 'No water in Ward 4 since morning.',
          department: 'Water',
        });
      assert.equal(offlineComp.status, 201);
      assert.equal(offlineComp.body.data.aiAnalysisId, null);

      // 3. Invalid AI response -> rejected by Zod, complaint still saved
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ invalid: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;

      const invalidAiComp = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Broken street light',
          description: 'Streetlight pole 9 has been dark for four nights.',
          department: 'Electricity',
        });
      assert.equal(invalidAiComp.status, 201);
      assert.equal(invalidAiComp.body.data.aiAnalysisId, null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
