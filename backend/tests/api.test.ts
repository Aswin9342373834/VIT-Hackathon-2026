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
import { getCollections } from '../src/db/collections.js';
import { provisionInitialAdmin } from '../src/services/adminProvisionService.js';
import {
  cleanupDemoAccounts,
  DEMO_ADMIN_EMAIL,
  DEMO_OFFICER_EMAIL,
  provisionDemoAccounts,
} from '../src/services/demoAccountsService.js';
import { provisionInitialOfficer } from '../src/services/officerProvisionService.js';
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

    const officerSpoofRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Officer Spoof',
      email: 'officer-spoof@example.com',
      password: 'Password123!',
      role: 'officer',
    });
    assert.equal(officerSpoofRes.status, 201);
    assert.equal(officerSpoofRes.body.data.user.role, 'citizen');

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

  it('supports optional locationDetails, authorized attachment retrieval, and admin workload analytics', async () => {
    const c1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Loc Citizen 1',
      email: 'loc1@example.com',
      password: 'Password123!',
    });
    const c2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Loc Citizen 2',
      email: 'loc2@example.com',
      password: 'Password123!',
    });
    const c1Token = c1.body.data.token as string;
    const c2Token = c2.body.data.token as string;

    const comp = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${c1Token}`)
      .send({
        title: 'Overflowing drain near Anna Nagar',
        description: 'Drainage overflowing onto street with strong odor.',
        department: 'Sanitation',
        address: '10 Anna Nagar',
        location: { type: 'Point', coordinates: [80.21, 13.08] },
        locationDetails: {
          area: 'Anna Nagar',
          district: 'Chennai',
          state: 'Tamil Nadu',
          pinCode: '600040',
          accuracyMeters: 12.5,
        },
      });
    assert.equal(comp.status, 201);
    assert.equal(comp.body.data.locationDetails.pinCode, '600040');
    const complaintId = comp.body.data.id as string;

    const up = await request(app)
      .post(`/api/v1/complaints/${complaintId}/attachments`)
      .set('Authorization', `Bearer ${c1Token}`)
      .attach('files', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
        filename: 'photo.png',
        contentType: 'image/png',
      });
    assert.equal(up.status, 201);
    const filename = up.body.data.attachments[0].filename as string;

    const ownerFetch = await request(app)
      .get(`/api/v1/complaints/${complaintId}/attachments/${filename}`)
      .set('Authorization', `Bearer ${c1Token}`);
    assert.equal(ownerFetch.status, 200);

    const otherFetch = await request(app)
      .get(`/api/v1/complaints/${complaintId}/attachments/${filename}`)
      .set('Authorization', `Bearer ${c2Token}`);
    assert.equal(otherFetch.status, 403);

    const adminToken = await seedAdmin();
    const overview = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(overview.status, 200);
    assert.ok(overview.body.data.usersByRole.citizen >= 2);
    assert.ok(Array.isArray(overview.body.data.officerWorkload));
  });

  it('supports officer field inspection, magic-byte validated evidence, resolution report, and admin verification RBAC', async () => {
    const adminToken = await seedAdmin();

    // Provision two officers in different departments
    const officerWaterRes = await request(app)
      .post('/api/v1/users/officers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Water Field Officer',
        email: 'water.field@example.com',
        password: 'Password123!',
        department: 'Water',
      });
    assert.equal(officerWaterRes.status, 201);

    const officerRoadsRes = await request(app)
      .post('/api/v1/users/officers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Roads Field Officer',
        email: 'roads.field@example.com',
        password: 'Password123!',
        department: 'Roads',
      });
    assert.equal(officerRoadsRes.status, 201);

    const waterLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'water.field@example.com', password: 'Password123!' });
    const waterToken = waterLogin.body.data.token as string;

    const roadsLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'roads.field@example.com', password: 'Password123!' });
    const roadsToken = roadsLogin.body.data.token as string;

    const citizenReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Field Citizen',
      email: 'field.citizen@example.com',
      password: 'Password123!',
    });
    assert.equal(citizenReg.status, 201);
    const citizenToken = citizenReg.body.data.token as string;
    const created = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        title: 'Broken main water valve',
        description: 'Water gushing from street valve near block B.',
        department: 'Water',
        address: 'Block B Avenue',
      });
    assert.equal(created.status, 201);
    const complaintId = created.body.data.id as string;

    // Cross-department officer cannot record field inspection
    const crossDeptRes = await request(app)
      .patch(`/api/v1/complaints/${complaintId}/field-inspection`)
      .set('Authorization', `Bearer ${roadsToken}`)
      .send({ latitude: 13.08, longitude: 80.27, accuracyMeters: 12 });
    assert.equal(crossDeptRes.status, 403);

    // Authorized officer records field inspection + GPS
    const inspectRes = await request(app)
      .patch(`/api/v1/complaints/${complaintId}/field-inspection`)
      .set('Authorization', `Bearer ${waterToken}`)
      .send({
        latitude: 13.0827,
        longitude: 80.2707,
        accuracyMeters: 8,
        address: 'Block B Avenue, Chennai',
      });
    assert.equal(inspectRes.status, 200);
    assert.equal(inspectRes.body.data.inspectionLocation.accuracyMeters, 8);

    // Spoofed PNG (wrong magic bytes) must be rejected
    const spoofedUpload = await request(app)
      .post(`/api/v1/complaints/${complaintId}/evidence`)
      .set('Authorization', `Bearer ${waterToken}`)
      .field('evidenceType', 'BEFORE')
      .attach('files', Buffer.from('not-actually-a-png'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    assert.equal(spoofedUpload.status, 400);

    // Valid BEFORE & AFTER PNG evidence uploads
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 1]);
    const beforeUpload = await request(app)
      .post(`/api/v1/complaints/${complaintId}/evidence`)
      .set('Authorization', `Bearer ${waterToken}`)
      .field('evidenceType', 'BEFORE')
      .attach('files', validPng, { filename: 'before.png', contentType: 'image/png' });
    assert.equal(beforeUpload.status, 201);
    assert.equal(beforeUpload.body.data.uploaded[0].evidenceType, 'BEFORE');

    const afterUpload = await request(app)
      .post(`/api/v1/complaints/${complaintId}/evidence`)
      .set('Authorization', `Bearer ${waterToken}`)
      .field('evidenceType', 'AFTER')
      .attach('files', validPng, { filename: 'after.png', contentType: 'image/png' });
    assert.equal(afterUpload.status, 201);
    assert.equal(afterUpload.body.data.uploaded[0].evidenceType, 'AFTER');

    // AI visual analysis & comparison degrade gracefully when AI service is unreachable
    const visualRes = await request(app)
      .post(`/api/v1/complaints/${complaintId}/ai-visual-analysis`)
      .set('Authorization', `Bearer ${waterToken}`)
      .send({});
    assert.equal(visualRes.status, 200);
    assert.equal(visualRes.body.data.requires_human_review, true);

    const compareRes = await request(app)
      .post(`/api/v1/complaints/${complaintId}/ai-comparison`)
      .set('Authorization', `Bearer ${waterToken}`)
      .send({});
    assert.equal(compareRes.status, 200);
    assert.equal(compareRes.body.data.requires_admin_verification, true);

    // Work progress update
    const workRes = await request(app)
      .patch(`/api/v1/complaints/${complaintId}/work-progress`)
      .set('Authorization', `Bearer ${waterToken}`)
      .send({
        status: 'In Progress',
        workDescription: 'Isolated main line and replaced damaged flange gasket.',
        materialsUsed: '100mm rubber gasket, bolts',
      });
    assert.equal(workRes.status, 200);

    // Submit resolution report -> Pending Admin Verification
    const submitReportRes = await request(app)
      .post(`/api/v1/complaints/${complaintId}/resolution-report`)
      .set('Authorization', `Bearer ${waterToken}`)
      .send({
        workDescription: 'Replaced damaged flange gasket and restored normal pressure.',
        materialsUsed: '100mm rubber gasket, 4 bolts',
        remainingIssues: 'None observed on surface.',
        officerRemarks: 'Tested valve for 15 minutes with zero leakage.',
      });
    assert.equal(submitReportRes.status, 201);
    assert.equal(submitReportRes.body.data.verificationStatus, 'PENDING_ADMIN_VERIFICATION');

    // Officer cannot verify their own resolution report
    const officerVerifyAttempt = await request(app)
      .post(`/api/v1/complaints/${complaintId}/admin-verification`)
      .set('Authorization', `Bearer ${waterToken}`)
      .send({ action: 'VERIFY_COMPLETION', reason: 'Self approval' });
    assert.equal(officerVerifyAttempt.status, 403);

    // Citizen sees sanitized resolution report (no internal officerRemarks)
    const citizenReport = await request(app)
      .get(`/api/v1/complaints/${complaintId}/resolution-report`)
      .set('Authorization', `Bearer ${citizenToken}`);
    assert.equal(citizenReport.status, 200);
    assert.equal(citizenReport.body.data.officerRemarks, undefined);
    assert.equal(citizenReport.body.data.beforeEvidence.length, 1);

    // Admin sees pending verification queue and verifies completion
    const queueRes = await request(app)
      .get('/api/v1/complaints/pending-verification')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(queueRes.status, 200);
    assert.ok(queueRes.body.data.some((item: { complaintId: string }) => item.complaintId === complaintId));

    const verifyRes = await request(app)
      .post(`/api/v1/complaints/${complaintId}/admin-verification`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        action: 'VERIFY_COMPLETION',
        reason: 'Before and after photos confirm valve repair.',
      });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.data.verificationStatus, 'VERIFIED_COMPLETED');

    // Scenario 5: Citizen reports whether problem is solved -> notifies admin, preserves history
    const feedbackRes = await request(app)
      .post(`/api/v1/complaints/${complaintId}/citizen-feedback`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ solved: false, comment: 'Minor seepage still visible in evening.' });
    assert.equal(feedbackRes.status, 201);
    assert.equal(feedbackRes.body.data.solved, false);

    // Non-citizen (officer) cannot submit citizen feedback
    const officerFeedbackAttempt = await request(app)
      .post(`/api/v1/complaints/${complaintId}/citizen-feedback`)
      .set('Authorization', `Bearer ${waterToken}`)
      .send({ solved: true });
    assert.equal(officerFeedbackAttempt.status, 403);

    // Scenario 2 & 3: Admin resolution-reports dashboard + reject / request additional evidence
    const reqMoreRes = await request(app)
      .post(`/api/v1/complaints/${complaintId}/admin-verification`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        action: 'REQUEST_ADDITIONAL_EVIDENCE',
        reason: 'Please upload evening valve inspection photo.',
      });
    assert.equal(reqMoreRes.status, 200);
    assert.equal(reqMoreRes.body.data.verificationStatus, 'ADDITIONAL_EVIDENCE_REQUESTED');

    const dashboardRes = await request(app)
      .get('/api/v1/complaints/resolution-reports')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dashboardRes.status, 200);
    assert.equal(dashboardRes.body.data.counts.additionalEvidenceRequested, 1);
    assert.ok(dashboardRes.body.data.reports.length >= 1);

    // GridFS persistence, retrieval, missing file 404, and deletion verification
    const beforeFilename = beforeUpload.body.data.uploaded[0].filename as string;
    assert.ok(beforeUpload.body.data.uploaded[0].gridfsFileId);

    const fetchBefore = await request(app)
      .get(`/api/v1/complaints/${complaintId}/attachments/${beforeFilename}`)
      .set('Authorization', `Bearer ${waterToken}`);
    assert.equal(fetchBefore.status, 200);
    assert.ok(Buffer.isBuffer(fetchBefore.body));
    assert.equal(fetchBefore.body.length, validPng.length);

    const missingFile = await request(app)
      .get(`/api/v1/complaints/${complaintId}/attachments/nonexistent-file.png`)
      .set('Authorization', `Bearer ${waterToken}`);
    assert.equal(missingFile.status, 404);

    const unauthFile = await request(app)
      .get(`/api/v1/complaints/${complaintId}/attachments/${beforeFilename}`)
      .set('Authorization', `Bearer ${roadsToken}`);
    assert.equal(unauthFile.status, 403);

    const delBefore = await request(app)
      .delete(`/api/v1/complaints/${complaintId}/evidence/BEFORE/${beforeFilename}`)
      .set('Authorization', `Bearer ${waterToken}`);
    assert.equal(delBefore.status, 200);

    const fetchDeleted = await request(app)
      .get(`/api/v1/complaints/${complaintId}/attachments/${beforeFilename}`)
      .set('Authorization', `Bearer ${waterToken}`);
    assert.equal(fetchDeleted.status, 404);
  });

  it('provisions initial admin securely with bcrypt hash, audit log, and duplicate prevention', async () => {
    const db = testDb as unknown as Db;
    const plainPassword = 'StrongAdminPassword!2026';

    const first = await provisionInitialAdmin(db, {
      name: 'Initial Admin',
      email: 'initial.admin@example.com',
      password: plainPassword,
    });
    assert.equal(first.status, 'created');
    assert.ok(first.userId);

    const { users, auditLogs } = getCollections(db);
    const saved = await users.findOne({ email: 'initial.admin@example.com' });
    assert.ok(saved);
    assert.equal(saved.role, 'admin');
    assert.equal(saved.isActive, true);
    assert.notEqual(saved.passwordHash, plainPassword);
    assert.equal(await bcrypt.compare(plainPassword, saved.passwordHash), true);

    const audit = await auditLogs.findOne({ action: 'ADMIN_PROVISIONED' });
    assert.ok(audit);
    assert.equal(audit.actorRole, 'admin');
    assert.equal(audit.resourceId, first.userId);

    // Rerunning with same email is safe/idempotent
    const rerunSame = await provisionInitialAdmin(db, {
      email: 'initial.admin@example.com',
      password: plainPassword,
    });
    assert.equal(rerunSame.status, 'already_exists');

    // Provisioning a second admin with another email is prevented
    const secondAdmin = await provisionInitialAdmin(db, {
      email: 'second.admin@example.com',
      password: plainPassword,
    });
    assert.equal(secondAdmin.status, 'skipped');

    // Normal citizen registration still cannot assign admin role
    const citizenReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Normal Citizen',
      email: 'normal.citizen@example.com',
      password: 'Password123!',
      role: 'admin',
    });
    assert.equal(citizenReg.status, 201);
    assert.equal(citizenReg.body.data.user.role, 'citizen');
  });

  it('provisions initial officer securely with bcrypt hash, audit log, and duplicate prevention', async () => {
    const db = testDb as unknown as Db;
    const plainPassword = 'StrongOfficerPassword!2026';

    const first = await provisionInitialOfficer(db, {
      name: 'Field Officer One',
      email: 'initial.officer@example.com',
      password: plainPassword,
      department: 'Water',
    });
    assert.equal(first.status, 'created');
    assert.ok(first.userId);

    const { users, auditLogs } = getCollections(db);
    const saved = await users.findOne({ email: 'initial.officer@example.com' });
    assert.ok(saved);
    assert.equal(saved.role, 'officer');
    assert.equal(saved.department, 'Water');
    assert.equal(saved.isActive, true);
    assert.notEqual(saved.passwordHash, plainPassword);
    assert.equal(await bcrypt.compare(plainPassword, saved.passwordHash), true);

    const audit = await auditLogs.findOne({ action: 'OFFICER_PROVISIONED' });
    assert.ok(audit);
    assert.equal(audit.actorRole, 'officer');
    assert.equal(audit.resourceId, first.userId);

    // Rerunning with same email is safe/idempotent
    const rerunSame = await provisionInitialOfficer(db, {
      email: 'initial.officer@example.com',
      password: plainPassword,
    });
    assert.equal(rerunSame.status, 'already_exists');

    // Normal citizen registration still cannot assign officer role
    const citizenReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Normal Citizen 2',
      email: 'normal.citizen2@example.com',
      password: 'Password123!',
      role: 'officer',
    });
    assert.equal(citizenReg.status, 201);
    assert.equal(citizenReg.body.data.user.role, 'citizen');
  });

  it('provisions temporary demo accounts, verifies login + /auth/me, and cleans up only demo accounts', async () => {
    const db = testDb as unknown as Db;
    const { users } = getCollections(db);

    const citizenReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Keep Citizen',
      email: 'keep.citizen@example.com',
      password: 'Password123!',
    });
    assert.equal(citizenReg.status, 201);

    const demoAdminPassword = 'DemoAdminPass!2026';
    const demoOfficerPassword = 'DemoOfficerPass!2026';

    const provisioned = await provisionDemoAccounts(db, {
      adminPassword: demoAdminPassword,
      officerPassword: demoOfficerPassword,
    });
    assert.equal(provisioned.admin.status, 'created');
    assert.equal(provisioned.admin.email, DEMO_ADMIN_EMAIL);
    assert.equal(provisioned.officer.status, 'created');
    assert.equal(provisioned.officer.email, DEMO_OFFICER_EMAIL);

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: DEMO_ADMIN_EMAIL,
      password: demoAdminPassword,
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.data.user.role, 'admin');
    const adminMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminLogin.body.data.token}`);
    assert.equal(adminMe.status, 200);
    assert.equal(adminMe.body.data.role, 'admin');

    const officerLogin = await request(app).post('/api/v1/auth/login').send({
      email: DEMO_OFFICER_EMAIL,
      password: demoOfficerPassword,
    });
    assert.equal(officerLogin.status, 200);
    assert.equal(officerLogin.body.data.user.role, 'officer');
    const officerMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${officerLogin.body.data.token}`);
    assert.equal(officerMe.status, 200);
    assert.equal(officerMe.body.data.role, 'officer');

    const deactivated = await cleanupDemoAccounts(db, 'deactivate');
    assert.equal(deactivated.affectedCount, 2);

    const deactivatedLogin = await request(app).post('/api/v1/auth/login').send({
      email: DEMO_ADMIN_EMAIL,
      password: demoAdminPassword,
    });
    assert.equal(deactivatedLogin.status, 401);

    const keptCitizen = await users.findOne({ email: 'keep.citizen@example.com' });
    assert.ok(keptCitizen);
    assert.equal(keptCitizen.isActive, true);

    const deleted = await cleanupDemoAccounts(db, 'delete');
    assert.equal(deleted.affectedCount, 2);
    assert.equal(await users.findOne({ email: DEMO_ADMIN_EMAIL }), null);
    assert.equal(await users.findOne({ email: DEMO_OFFICER_EMAIL }), null);
    assert.ok(await users.findOne({ email: 'keep.citizen@example.com' }));
  });
});
