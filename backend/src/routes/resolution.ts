import path from 'node:path';
import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDatabase } from '../config/database.js';
import type { Env } from '../config/env.js';
import { getCollections } from '../db/collections.js';
import type { AuthenticatedUser } from '../middlewares/auth.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import {
  generateSafeFilename,
  uploadAttachment,
  validateUploadedBuffer,
} from '../middlewares/upload.js';
import {
  deleteEvidenceFile,
  readEvidenceBuffer,
  saveEvidenceFile,
} from '../services/evidenceStorage.js';
import {
  adminVerificationSchema,
  citizenFeedbackSchema,
  fieldInspectionSchema,
  resolutionReportSchema,
  workProgressSchema,
  type ComplaintDocument,
  type ComplaintResolutionReportDocument,
  type ComplaintStatus,
  type ResolutionEvidenceItem,
} from '../models/schemas.js';
import {
  analyzeVisualEvidenceWithAi,
  compareBeforeAfterWithAi,
  type VisionImageInput,
} from '../services/aiClient.js';
import { recordAuditLog } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';
import { emitComplaintEvent } from '../services/realtimeService.js';
import { AppError, asyncHandler } from '../utils/errors.js';

function assertComplaintAccess(complaint: ComplaintDocument, user: AuthenticatedUser): void {
  if (user.role === 'admin') {
    return;
  }
  if (user.role === 'citizen') {
    if (complaint.citizenId.toHexString() !== user.id) {
      throw new AppError(403, 'You do not have permission to access this complaint');
    }
    return;
  }
  if (user.role === 'officer') {
    const isDepartmentMatch = Boolean(user.department && complaint.department === user.department);
    const isAssigned = complaint.assignedOfficerId?.toHexString() === user.id;
    if (!isDepartmentMatch && !isAssigned) {
      throw new AppError(403, 'Complaint is outside your department or assignments');
    }
  }
}

async function getOrCreateDraftReport(
  complaintId: ObjectId,
  officerId: ObjectId,
): Promise<ComplaintResolutionReportDocument> {
  const { complaintResolutionReports } = getCollections(getDatabase());
  const existing = await complaintResolutionReports.findOne({ complaintId });
  if (existing) return existing;

  const now = new Date();
  const doc: ComplaintResolutionReportDocument = {
    complaintId,
    officerId,
    beforeEvidence: [],
    afterEvidence: [],
    verificationStatus: 'DRAFT',
    createdAt: now,
    updatedAt: now,
  };
  const result = await complaintResolutionReports.insertOne(doc);
  return { ...doc, _id: result.insertedId };
}

async function loadEvidenceBase64(
  items: Array<{ filename: string; mimeType: string; gridfsFileId?: ObjectId }>,
  label: 'CITIZEN' | 'BEFORE' | 'AFTER',
): Promise<VisionImageInput[]> {
  const results: VisionImageInput[] = [];
  for (const item of items.slice(0, 3)) {
    if (!item.mimeType.startsWith('image/')) continue;
    const buf = await readEvidenceBuffer(item.filename, item.gridfsFileId);
    if (!buf) continue;
    results.push({
      filename: item.filename,
      mime_type: item.mimeType,
      base64_data: buf.toString('base64'),
      label,
    });
  }
  return results;
}

export function createResolutionRouter(env: Env): Router {
  const router = Router();
  const auth = requireAuth(env);

  // Admin Resolution Verification Dashboard (counts + full report list)
  router.get(
    '/resolution-reports',
    auth,
    requireRole('admin'),
    asyncHandler(async (_req, res) => {
      const { complaintResolutionReports, complaints, users } = getCollections(getDatabase());
      const allReports = await complaintResolutionReports.find({}).sort({ updatedAt: -1 }).toArray();

      const counts = {
        awaitingVerification: allReports.filter(
          (r) => r.verificationStatus === 'PENDING_ADMIN_VERIFICATION',
        ).length,
        approvedResolutions: allReports.filter(
          (r) => r.verificationStatus === 'VERIFIED_COMPLETED',
        ).length,
        rejectedResolutions: allReports.filter((r) => r.verificationStatus === 'REJECTED').length,
        additionalEvidenceRequested: allReports.filter(
          (r) => r.verificationStatus === 'ADDITIONAL_EVIDENCE_REQUESTED',
        ).length,
        reopenedComplaints: allReports.filter((r) => r.verificationStatus === 'REOPENED').length,
      };

      const [allComplaints, allUsers] = await Promise.all([
        allReports.length ? complaints.find({}).toArray() : [],
        allReports.length ? users.find({}).toArray() : [],
      ]);
      const complaintMap = new Map(allComplaints.map((c) => [c._id!.toHexString(), c]));
      const userMap = new Map(allUsers.map((u) => [u._id!.toHexString(), u]));

      res.json({
        success: true,
        data: {
          counts,
          reports: allReports.map((r) => {
            const c = complaintMap.get(r.complaintId.toHexString());
            const officer = userMap.get(r.officerId.toHexString());
            return {
              id: r._id!.toHexString(),
              complaintId: r.complaintId.toHexString(),
              referenceId: c?.referenceId ?? '',
              title: c?.title ?? '',
              department: c?.department ?? '',
              complaintStatus: c?.status ?? '',
              officerId: r.officerId.toHexString(),
              officerName: officer?.name ?? 'Officer',
              verificationStatus: r.verificationStatus,
              beforeCount: r.beforeEvidence.length,
              afterCount: r.afterEvidence.length,
              apparentImprovement: r.aiComparisonResult?.apparent_improvement ?? null,
              citizenFeedback: r.citizenFeedback ?? null,
              submittedAt: r.updatedAt,
            };
          }),
        },
      });
    }),
  );

  // Admin pending verification queue (must be mounted before /:id)
  router.get(
    '/pending-verification',
    auth,
    requireRole('admin'),
    asyncHandler(async (_req, res) => {
      const { complaintResolutionReports, complaints, users } = getCollections(getDatabase());
      const allReports = await complaintResolutionReports.find({}).sort({ updatedAt: -1 }).toArray();
      const reports = allReports.filter(
        (r) =>
          r.verificationStatus === 'PENDING_ADMIN_VERIFICATION' ||
          r.verificationStatus === 'ADDITIONAL_EVIDENCE_REQUESTED',
      );

      const complaintIdSet = new Set(reports.map((r) => r.complaintId.toHexString()));
      const officerIdSet = new Set(reports.map((r) => r.officerId.toHexString()));
      const [allComplaints, allUsers] = await Promise.all([
        complaintIdSet.size ? complaints.find({}).toArray() : [],
        officerIdSet.size ? users.find({}).toArray() : [],
      ]);
      const complaintDocs = allComplaints.filter((c) => complaintIdSet.has(c._id!.toHexString()));
      const officerDocs = allUsers.filter((u) => officerIdSet.has(u._id!.toHexString()));

      const complaintMap = new Map(complaintDocs.map((c) => [c._id!.toHexString(), c]));
      const officerMap = new Map(officerDocs.map((u) => [u._id!.toHexString(), u]));

      res.json({
        success: true,
        data: reports.map((r) => {
          const c = complaintMap.get(r.complaintId.toHexString());
          const officer = officerMap.get(r.officerId.toHexString());
          return {
            id: r._id!.toHexString(),
            complaintId: r.complaintId.toHexString(),
            referenceId: c?.referenceId ?? '',
            title: c?.title ?? '',
            department: c?.department ?? '',
            status: c?.status ?? '',
            officerId: r.officerId.toHexString(),
            officerName: officer?.name ?? 'Officer',
            verificationStatus: r.verificationStatus,
            beforeCount: r.beforeEvidence.length,
            afterCount: r.afterEvidence.length,
            apparentImprovement: r.aiComparisonResult?.apparent_improvement ?? null,
            updatedAt: r.updatedAt,
          };
        }),
      });
    }),
  );

  // Get resolution report (sanitized for citizen, full for officer/admin)
  router.get(
    '/:id/resolution-report',
    auth,
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) throw new AppError(400, 'Invalid complaint ID');

      const { complaints, complaintResolutionReports } = getCollections(getDatabase());
      const complaint = await complaints.findOne({ _id: new ObjectId(rawId) });
      if (!complaint) throw new AppError(404, 'Complaint not found');
      assertComplaintAccess(complaint, req.user!);

      const report = await complaintResolutionReports.findOne({ complaintId: complaint._id! });
      if (!report) {
        res.json({ success: true, data: null });
        return;
      }

      if (req.user!.role === 'citizen') {
        res.json({
          success: true,
          data: {
            complaintId: report.complaintId.toHexString(),
            verificationStatus: report.verificationStatus,
            workDescription: report.workDescription ?? null,
            adminRemarks: report.adminRemarks ?? null,
            adminVerifiedAt: report.adminVerifiedAt ?? null,
            citizenFeedback: report.citizenFeedback ?? null,
            aiComparisonResult: report.aiComparisonResult
              ? {
                  apparent_improvement: report.aiComparisonResult.apparent_improvement,
                  comparison_summary: report.aiComparisonResult.comparison_summary ?? null,
                  visible_changes: report.aiComparisonResult.visible_changes,
                  remaining_visible_issues: report.aiComparisonResult.remaining_visible_issues,
                  limitations: report.aiComparisonResult.limitations,
                }
              : null,
            beforeEvidence: report.beforeEvidence.map((e) => ({
              filename: e.filename,
              originalName: e.originalName,
              mimeType: e.mimeType,
              evidenceType: e.evidenceType,
              uploadedAt: e.uploadedAt,
            })),
            afterEvidence: report.afterEvidence.map((e) => ({
              filename: e.filename,
              originalName: e.originalName,
              mimeType: e.mimeType,
              evidenceType: e.evidenceType,
              uploadedAt: e.uploadedAt,
            })),
            updatedAt: report.updatedAt,
          },
        });
        return;
      }

      res.json({
        success: true,
        data: {
          ...report,
          id: report._id!.toHexString(),
          complaintId: report.complaintId.toHexString(),
          officerId: report.officerId.toHexString(),
          adminId: report.adminId?.toHexString() ?? null,
        },
      });
    }),
  );

  // Record field inspection + optional GPS
  router.patch(
    '/:id/field-inspection',
    auth,
    requireRole('officer', 'admin'),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) throw new AppError(400, 'Invalid complaint ID');
      const input = fieldInspectionSchema.parse(req.body);

      const { complaints, complaintResolutionReports } = getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) throw new AppError(404, 'Complaint not found');
      assertComplaintAccess(complaint, req.user!);

      const report = await getOrCreateDraftReport(complaintId, new ObjectId(req.user!.id));
      const now = new Date();
      const capturedAt = input.inspectionTimestamp ? new Date(input.inspectionTimestamp) : now;

      const inspectionLocation = {
        ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
        ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
        ...(input.accuracyMeters !== undefined ? { accuracyMeters: input.accuracyMeters } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.inspectionNotes !== undefined ? { inspectionNotes: input.inspectionNotes } : {}),
        ...(input.manualCorrectionNote !== undefined
          ? { manualCorrectionNote: input.manualCorrectionNote }
          : {}),
        capturedAt,
      };

      await complaintResolutionReports.updateOne(
        { _id: report._id! },
        {
          $set: {
            inspectionLocation,
            inspectionTimestamp: capturedAt,
            updatedAt: now,
          },
        },
      );

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'FIELD_INSPECTION_RECORDED',
        resourceType: 'complaint',
        resourceId: rawId,
        metadata: {
          hasCoordinates: input.latitude !== undefined && input.longitude !== undefined,
          accuracyMeters: input.accuracyMeters ?? null,
        },
      });

      emitComplaintEvent('complaint:status_updated', {
        complaintId: rawId,
        referenceId: complaint.referenceId,
        citizenId: complaint.citizenId.toHexString(),
        department: complaint.department,
        assignedOfficerId: complaint.assignedOfficerId?.toHexString(),
        status: complaint.status,
      });

      const updated = await complaintResolutionReports.findOne({ _id: report._id! });
      res.json({ success: true, data: updated });
    }),
  );

  // Upload BEFORE or AFTER evidence with magic-byte content validation
  router.post(
    '/:id/evidence',
    auth,
    requireRole('officer', 'admin'),
    uploadAttachment.array('files', 3),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) throw new AppError(400, 'Invalid complaint ID');

      const evidenceType = String(req.body?.evidenceType ?? '').toUpperCase();
      if (evidenceType !== 'BEFORE' && evidenceType !== 'AFTER') {
        throw new AppError(400, 'evidenceType must be BEFORE or AFTER');
      }

      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (files.length === 0) {
        throw new AppError(400, 'At least one valid image or PDF file is required');
      }

      const { complaints, complaintResolutionReports } = getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) throw new AppError(404, 'Complaint not found');
      assertComplaintAccess(complaint, req.user!);

      for (const file of files) {
        validateUploadedBuffer(file.buffer, file.mimetype);
      }

      const report = await getOrCreateDraftReport(complaintId, new ObjectId(req.user!.id));
      const existingList = evidenceType === 'BEFORE' ? report.beforeEvidence : report.afterEvidence;
      if (existingList.length + files.length > 6) {
        throw new AppError(400, `Maximum 6 ${evidenceType} evidence files allowed per complaint`);
      }

      const latRaw = req.body?.latitude !== undefined ? Number(req.body.latitude) : undefined;
      const lngRaw = req.body?.longitude !== undefined ? Number(req.body.longitude) : undefined;
      const accRaw = req.body?.accuracyMeters !== undefined ? Number(req.body.accuracyMeters) : undefined;
      const gps =
        latRaw !== undefined &&
        lngRaw !== undefined &&
        !Number.isNaN(latRaw) &&
        !Number.isNaN(lngRaw) &&
        latRaw >= -90 &&
        latRaw <= 90 &&
        lngRaw >= -180 &&
        lngRaw <= 180
          ? {
              latitude: latRaw,
              longitude: lngRaw,
              ...(accRaw !== undefined && !Number.isNaN(accRaw) ? { accuracyMeters: accRaw } : {}),
            }
          : undefined;

      const now = new Date();
      const newItems: ResolutionEvidenceItem[] = await Promise.all(
        files.map(async (file) => {
          const filename = generateSafeFilename(file.originalname);
          const gridfsFileId = await saveEvidenceFile({
            buffer: file.buffer,
            filename,
            originalName: file.originalname,
            mimeType: file.mimetype,
            metadata: { complaintId: rawId, uploadedById: req.user!.id, evidenceType },
          });
          return {
            filename,
            originalName: file.originalname,
            mimeType: file.mimetype,
            sizeBytes: file.size,
            gridfsFileId,
            evidenceType: evidenceType as 'BEFORE' | 'AFTER',
            uploadedById: new ObjectId(req.user!.id),
            uploadedAt: now,
            ...(gps ? { gps } : {}),
          };
        }),
      );

      const targetField = evidenceType === 'BEFORE' ? 'beforeEvidence' : 'afterEvidence';
      await complaintResolutionReports.updateOne(
        { _id: report._id! },
        {
          $push: { [targetField]: { $each: newItems } },
          $set: { updatedAt: now },
        },
      );

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: `OFFICER_${evidenceType}_EVIDENCE_UPLOADED`,
        resourceType: 'complaint',
        resourceId: rawId,
        metadata: { count: newItems.length, evidenceType },
      });

      res.status(201).json({
        success: true,
        data: {
          complaintId: rawId,
          evidenceType,
          uploaded: newItems,
        },
      });
    }),
  );

  // Remove a BEFORE or AFTER evidence item (only while not verified completed)
  router.delete(
    '/:id/evidence/:evidenceType/:filename',
    auth,
    requireRole('officer', 'admin'),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) throw new AppError(400, 'Invalid complaint ID');
      const evidenceType = String(req.params.evidenceType).toUpperCase();
      if (evidenceType !== 'BEFORE' && evidenceType !== 'AFTER') {
        throw new AppError(400, 'evidenceType must be BEFORE or AFTER');
      }
      const safeFilename = path.basename(String(req.params.filename));

      const { complaints, complaintResolutionReports } = getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) throw new AppError(404, 'Complaint not found');
      assertComplaintAccess(complaint, req.user!);

      const report = await complaintResolutionReports.findOne({ complaintId });
      if (!report) throw new AppError(404, 'Resolution report not found');
      if (report.verificationStatus === 'VERIFIED_COMPLETED') {
        throw new AppError(400, 'Verified evidence cannot be removed');
      }

      const targetField = evidenceType === 'BEFORE' ? 'beforeEvidence' : 'afterEvidence';
      const existingItem = (
        evidenceType === 'BEFORE' ? report.beforeEvidence : report.afterEvidence
      ).find((item) => item.filename === safeFilename);

      await complaintResolutionReports.updateOne(
        { _id: report._id! },
        {
          $pull: { [targetField]: { filename: safeFilename } },
          $set: { updatedAt: new Date() },
        },
      );

      if (existingItem) {
        await deleteEvidenceFile(safeFilename, existingItem.gridfsFileId);
      }

      res.json({ success: true, data: { removed: safeFilename } });
    }),
  );

  // Request GPT/Gemini Visual Analysis
  router.post(
    '/:id/ai-visual-analysis',
    auth,
    requireRole('officer', 'admin'),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) throw new AppError(400, 'Invalid complaint ID');

      const { complaints, complaintResolutionReports } = getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) throw new AppError(404, 'Complaint not found');
      assertComplaintAccess(complaint, req.user!);

      const report = await getOrCreateDraftReport(complaintId, new ObjectId(req.user!.id));
      const images = [
        ...(await loadEvidenceBase64(complaint.attachments, 'CITIZEN')),
        ...(await loadEvidenceBase64(report.beforeEvidence, 'BEFORE')),
      ];

      const aiResult = await analyzeVisualEvidenceWithAi(env, {
        complaint_id: rawId,
        complaint_description: `${complaint.title}. ${complaint.description}`,
        department: complaint.department,
        approved_location: complaint.address ?? report.inspectionLocation?.address,
        images,
      });

      const now = new Date();
      const record = aiResult
        ? { ...aiResult, analyzedAt: now }
        : {
            visual_summary: 'AI vision service is currently unavailable.',
            observed_issues: ['Manual officer inspection required.'],
            possible_cause: 'Vision provider unreachable.',
            suggested_actions: ['Complete manual site inspection and document findings.'],
            visible_safety_concerns: ['Verify site safety in person.'],
            evidence_quality: 'INSUFFICIENT' as const,
            confidence: 0,
            requires_human_review: true,
            limitations: 'AI vision service unavailable or timed out.',
            provider: 'unavailable',
            analyzedAt: now,
          };

      await complaintResolutionReports.updateOne(
        { _id: report._id! },
        { $set: { aiVisualAnalysis: record, updatedAt: now } },
      );

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'AI_VISUAL_ANALYSIS_REQUESTED',
        resourceType: 'complaint',
        resourceId: rawId,
        metadata: { provider: record.provider, evidenceQuality: record.evidence_quality },
      });

      res.json({ success: true, data: record });
    }),
  );

  // Record work execution progress
  router.patch(
    '/:id/work-progress',
    auth,
    requireRole('officer', 'admin'),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) throw new AppError(400, 'Invalid complaint ID');
      const input = workProgressSchema.parse(req.body);

      const { complaints, complaintResolutionReports, complaintStatusHistory } =
        getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) throw new AppError(404, 'Complaint not found');
      assertComplaintAccess(complaint, req.user!);

      const report = await getOrCreateDraftReport(complaintId, new ObjectId(req.user!.id));
      const now = new Date();
      const nextStatus: ComplaintStatus = input.status ?? 'In Progress';

      await complaintResolutionReports.updateOne(
        { _id: report._id! },
        {
          $set: {
            workDescription: input.workDescription,
            ...(input.materialsUsed !== undefined ? { materialsUsed: input.materialsUsed } : {}),
            ...(input.actionsTaken !== undefined ? { actionsTaken: input.actionsTaken } : {}),
            ...(input.workStartedAt ? { workStartedAt: new Date(input.workStartedAt) } : {}),
            ...(input.workCompletedAt ? { workCompletedAt: new Date(input.workCompletedAt) } : {}),
            ...(input.remainingIssues !== undefined
              ? { remainingIssues: input.remainingIssues }
              : {}),
            ...(input.followUpRequired !== undefined
              ? { followUpRequired: input.followUpRequired }
              : {}),
            ...(input.officerRemarks !== undefined ? { officerRemarks: input.officerRemarks } : {}),
            updatedAt: now,
          },
        },
      );

      if (complaint.status !== nextStatus) {
        await complaints.updateOne(
          { _id: complaintId },
          { $set: { status: nextStatus, updatedAt: now } },
        );
        await complaintStatusHistory.insertOne({
          complaintId,
          fromStatus: complaint.status,
          toStatus: nextStatus,
          changedById: new ObjectId(req.user!.id),
          changedByRole: req.user!.role,
          note: input.officerRemarks ?? input.workDescription,
          createdAt: now,
          updatedAt: now,
        });
        await createNotification({
          userId: complaint.citizenId,
          complaintId,
          title: `Work Update: ${complaint.referenceId}`,
          message: `Your complaint "${complaint.title}" is now ${nextStatus}.`,
        });
      }

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'WORK_PROGRESS_UPDATED',
        resourceType: 'complaint',
        resourceId: rawId,
        metadata: { status: nextStatus },
      });

      emitComplaintEvent('complaint:status_updated', {
        complaintId: rawId,
        referenceId: complaint.referenceId,
        citizenId: complaint.citizenId.toHexString(),
        department: complaint.department,
        assignedOfficerId: complaint.assignedOfficerId?.toHexString(),
        status: nextStatus,
      });

      const updated = await complaintResolutionReports.findOne({ _id: report._id! });
      res.json({ success: true, data: updated });
    }),
  );

  // Request GPT Before-and-After Comparison
  router.post(
    '/:id/ai-comparison',
    auth,
    requireRole('officer', 'admin'),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) throw new AppError(400, 'Invalid complaint ID');

      const { complaints, complaintResolutionReports } = getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) throw new AppError(404, 'Complaint not found');
      assertComplaintAccess(complaint, req.user!);

      const report = await getOrCreateDraftReport(complaintId, new ObjectId(req.user!.id));
      const beforeImages = await loadEvidenceBase64(report.beforeEvidence, 'BEFORE');
      const afterImages = await loadEvidenceBase64(report.afterEvidence, 'AFTER');

      const compared = await compareBeforeAfterWithAi(env, {
        complaint_id: rawId,
        complaint_description: `${complaint.title}. ${complaint.description}`,
        department: complaint.department,
        work_performed: report.workDescription,
        before_images: beforeImages,
        after_images: afterImages,
      });

      const now = new Date();
      const record = compared
        ? { ...compared, comparedAt: now }
        : {
            before_observations: ['Manual review of before-work photos required.'],
            after_observations: ['Manual review of after-work photos required.'],
            visible_changes: ['AI comparison service unavailable.'],
            apparent_improvement: 'INSUFFICIENT_EVIDENCE' as const,
            remaining_visible_issues: ['Requires admin verification.'],
            evidence_sufficiency: 'INSUFFICIENT' as const,
            confidence: 0,
            requires_admin_verification: true,
            limitations: 'AI comparison service unavailable or timed out.',
            provider: 'unavailable',
            comparedAt: now,
          };

      await complaintResolutionReports.updateOne(
        { _id: report._id! },
        { $set: { aiComparisonResult: record, updatedAt: now } },
      );

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'AI_BEFORE_AFTER_COMPARISON_REQUESTED',
        resourceType: 'complaint',
        resourceId: rawId,
        metadata: {
          provider: record.provider,
          apparentImprovement: record.apparent_improvement,
        },
      });

      res.json({ success: true, data: record });
    }),
  );

  // Submit Final Officer Resolution Report -> Pending Admin Verification
  router.post(
    '/:id/resolution-report',
    auth,
    requireRole('officer', 'admin'),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) throw new AppError(400, 'Invalid complaint ID');
      const input = resolutionReportSchema.parse(req.body);

      const { complaints, complaintResolutionReports, complaintStatusHistory, users } =
        getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) throw new AppError(404, 'Complaint not found');
      assertComplaintAccess(complaint, req.user!);

      const report = await getOrCreateDraftReport(complaintId, new ObjectId(req.user!.id));
      const hasPhotos = report.beforeEvidence.length > 0 || report.afterEvidence.length > 0;
      if (!hasPhotos && (!input.photoExceptionReason || input.photoExceptionReason.trim().length < 5)) {
        throw new AppError(
          400,
          'Provide before/after photographs or document a photoExceptionReason (min 5 chars)',
        );
      }

      const now = new Date();
      await complaintResolutionReports.updateOne(
        { _id: report._id! },
        {
          $set: {
            officerId: new ObjectId(req.user!.id),
            workDescription: input.workDescription,
            ...(input.materialsUsed !== undefined ? { materialsUsed: input.materialsUsed } : {}),
            ...(input.actionsTaken !== undefined ? { actionsTaken: input.actionsTaken } : {}),
            ...(input.remainingIssues !== undefined
              ? { remainingIssues: input.remainingIssues }
              : {}),
            ...(input.followUpRequired !== undefined
              ? { followUpRequired: input.followUpRequired }
              : {}),
            officerRemarks: input.officerRemarks,
            ...(input.photoExceptionReason
              ? { photoExceptionReason: input.photoExceptionReason }
              : {}),
            verificationStatus: 'PENDING_ADMIN_VERIFICATION',
            updatedAt: now,
          },
        },
      );

      await complaints.updateOne(
        { _id: complaintId },
        { $set: { status: 'Pending Admin Verification', updatedAt: now } },
      );

      await complaintStatusHistory.insertOne({
        complaintId,
        fromStatus: complaint.status,
        toStatus: 'Pending Admin Verification',
        changedById: new ObjectId(req.user!.id),
        changedByRole: req.user!.role,
        note: `Resolution report submitted for Admin verification: ${input.officerRemarks}`,
        createdAt: now,
        updatedAt: now,
      });

      const admins = await users.find({ role: 'admin', isActive: true }).toArray();
      await Promise.all([
        createNotification({
          userId: complaint.citizenId,
          complaintId,
          title: `Resolution Submitted: ${complaint.referenceId}`,
          message: `Officer submitted a resolution report for "${complaint.title}". Pending admin verification.`,
        }),
        ...admins.map((admin) =>
          createNotification({
            userId: admin._id!,
            complaintId,
            title: `Verification Needed: ${complaint.referenceId}`,
            message: `Officer submitted a resolution report for "${complaint.title}".`,
          }),
        ),
      ]);

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'RESOLUTION_REPORT_SUBMITTED',
        resourceType: 'complaint',
        resourceId: rawId,
        metadata: {
          hasPhotos,
          photoExceptionReason: input.photoExceptionReason ?? null,
        },
      });

      emitComplaintEvent('complaint:status_updated', {
        complaintId: rawId,
        referenceId: complaint.referenceId,
        citizenId: complaint.citizenId.toHexString(),
        department: complaint.department,
        assignedOfficerId: complaint.assignedOfficerId?.toHexString(),
        status: 'Pending Admin Verification',
      });
      emitComplaintEvent('notification:new', {
        complaintId: rawId,
        referenceId: complaint.referenceId,
        citizenId: complaint.citizenId.toHexString(),
        department: complaint.department,
      });

      const updated = await complaintResolutionReports.findOne({ _id: report._id! });
      res.status(201).json({ success: true, data: updated });
    }),
  );

  // Admin Verification (Admin only; officers can never approve their own report)
  router.post(
    '/:id/admin-verification',
    auth,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) throw new AppError(400, 'Invalid complaint ID');
      const input = adminVerificationSchema.parse(req.body);

      const { complaints, complaintResolutionReports, complaintStatusHistory } =
        getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) throw new AppError(404, 'Complaint not found');

      const report = await complaintResolutionReports.findOne({ complaintId });
      if (!report) throw new AppError(404, 'No resolution report exists for this complaint');

      if (report.officerId.toHexString() === req.user!.id) {
        throw new AppError(403, 'Officers cannot verify their own resolution reports');
      }

      const now = new Date();
      let verificationStatus = report.verificationStatus;
      let nextComplaintStatus: ComplaintStatus = complaint.status;

      switch (input.action) {
        case 'VERIFY_COMPLETION':
          verificationStatus = 'VERIFIED_COMPLETED';
          nextComplaintStatus = 'Verified Completed';
          break;
        case 'REQUEST_ADDITIONAL_EVIDENCE':
          verificationStatus = 'ADDITIONAL_EVIDENCE_REQUESTED';
          nextComplaintStatus = 'In Progress';
          break;
        case 'REJECT_REPORT':
          verificationStatus = 'REJECTED';
          nextComplaintStatus = 'In Progress';
          break;
        case 'REOPEN_COMPLAINT':
          verificationStatus = 'REOPENED';
          nextComplaintStatus = 'Reopened';
          break;
      }

      await complaintResolutionReports.updateOne(
        { _id: report._id! },
        {
          $set: {
            verificationStatus,
            adminId: new ObjectId(req.user!.id),
            adminRemarks: input.reason,
            adminVerifiedAt: now,
            updatedAt: now,
          },
        },
      );

      await complaints.updateOne(
        { _id: complaintId },
        { $set: { status: nextComplaintStatus, updatedAt: now } },
      );

      await complaintStatusHistory.insertOne({
        complaintId,
        fromStatus: complaint.status,
        toStatus: nextComplaintStatus,
        changedById: new ObjectId(req.user!.id),
        changedByRole: req.user!.role,
        note: `Admin ${input.action}: ${input.reason}`,
        createdAt: now,
        updatedAt: now,
      });

      await Promise.all([
        createNotification({
          userId: complaint.citizenId,
          complaintId,
          title: `Admin Update: ${complaint.referenceId}`,
          message: `Status updated to "${nextComplaintStatus}".`,
        }),
        createNotification({
          userId: report.officerId,
          complaintId,
          title: `Verification Decision: ${complaint.referenceId}`,
          message: `Admin action ${input.action}: ${input.reason}`,
        }),
      ]);

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: `ADMIN_${input.action}`,
        resourceType: 'complaint',
        resourceId: rawId,
        metadata: { reason: input.reason, nextComplaintStatus },
      });

      emitComplaintEvent('complaint:status_updated', {
        complaintId: rawId,
        referenceId: complaint.referenceId,
        citizenId: complaint.citizenId.toHexString(),
        department: complaint.department,
        assignedOfficerId: complaint.assignedOfficerId?.toHexString(),
        status: nextComplaintStatus,
      });
      emitComplaintEvent('notification:new', {
        complaintId: rawId,
        referenceId: complaint.referenceId,
        citizenId: complaint.citizenId.toHexString(),
        assignedOfficerId: report.officerId.toHexString(),
        department: complaint.department,
      });

      const updated = await complaintResolutionReports.findOne({ _id: report._id! });
      res.json({ success: true, data: updated });
    }),
  );

  // Citizen feedback after Admin verification ("IS YOUR PROBLEM SOLVED?")
  router.post(
    '/:id/citizen-feedback',
    auth,
    requireRole('citizen'),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) throw new AppError(400, 'Invalid complaint ID');
      const input = citizenFeedbackSchema.parse(req.body);

      const { complaints, complaintResolutionReports, users } = getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) throw new AppError(404, 'Complaint not found');
      assertComplaintAccess(complaint, req.user!);

      const report = await complaintResolutionReports.findOne({ complaintId });
      if (!report) throw new AppError(404, 'Resolution report not found');

      const now = new Date();
      const citizenFeedback = {
        solved: input.solved,
        ...(input.comment ? { comment: input.comment } : {}),
        submittedAt: now,
      };

      await complaintResolutionReports.updateOne(
        { _id: report._id! },
        { $set: { citizenFeedback, updatedAt: now } },
      );

      const admins = await users.find({ role: 'admin', isActive: true }).toArray();
      await Promise.all(
        admins.map((admin) =>
          createNotification({
            userId: admin._id!,
            complaintId,
            title: `Citizen Feedback: ${complaint.referenceId}`,
            message: input.solved
              ? `Citizen confirmed "${complaint.title}" is solved.`
              : `Citizen reported "${complaint.title}" is still unresolved and requires admin review.`,
          }),
        ),
      );

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'CITIZEN_RESOLUTION_FEEDBACK',
        resourceType: 'complaint',
        resourceId: rawId,
        metadata: { solved: input.solved },
      });

      emitComplaintEvent('notification:new', {
        complaintId: rawId,
        referenceId: complaint.referenceId,
        department: complaint.department,
      });

      res.status(201).json({ success: true, data: citizenFeedback });
    }),
  );

  return router;
}
