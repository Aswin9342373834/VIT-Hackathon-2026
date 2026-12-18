import crypto from 'node:crypto';
import path from 'node:path';
import { Router } from 'express';
import { ObjectId, type Filter } from 'mongodb';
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
  readEvidenceBuffer,
  saveEvidenceFile,
} from '../services/evidenceStorage.js';
import {
  assignComplaintSchema,
  createComplaintSchema,
  updateComplaintSchema,
  type ComplaintDocument,
} from '../models/schemas.js';
import { createResolutionRouter } from './resolution.js';
import { analyzeComplaintWithAi, normalizeAiUrgency } from '../services/aiClient.js';
import { recordAuditLog } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';
import { emitComplaintEvent } from '../services/realtimeService.js';
import { AppError, asyncHandler } from '../utils/errors.js';

function generateReferenceId(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `JS-${year}-${suffix}`;
}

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

function serializeComplaint(c: ComplaintDocument) {
  return {
    id: c._id!.toHexString(),
    referenceId: c.referenceId,
    citizenId: c.citizenId.toHexString(),
    title: c.title,
    description: c.description,
    department: c.department,
    urgency: c.urgency,
    status: c.status,
    assignedOfficerId: c.assignedOfficerId?.toHexString() ?? null,
    aiAnalysisId: c.aiAnalysisId?.toHexString() ?? null,
    address: c.address ?? null,
    locationDetails: c.locationDetails ?? null,
    location: c.location ?? null,
    attachments: c.attachments,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export function createComplaintsRouter(env: Env): Router {
  const router = Router();
  const auth = requireAuth(env);

  router.use('/', createResolutionRouter(env));

  router.post(
    '/',
    auth,
    requireRole('citizen', 'admin'),
    asyncHandler(async (req, res) => {
      const input = createComplaintSchema.parse(req.body);
      const { complaints, complaintStatusHistory, aiAnalysisResults } = getCollections(
        getDatabase(),
      );

      const now = new Date();
      const referenceId = generateReferenceId();
      const citizenObjectId = new ObjectId(req.user!.id);

      const recentCandidates = await complaints
        .find({})
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();

      const doc: ComplaintDocument = {
        referenceId,
        citizenId: citizenObjectId,
        title: input.title,
        description: input.description,
        department: input.department ?? 'General',
        urgency: input.urgency ?? 'Medium',
        status: 'Submitted',
        ...(input.address ? { address: input.address } : {}),
        ...(input.locationDetails ? { locationDetails: input.locationDetails } : {}),
        ...(input.location ? { location: input.location } : {}),
        attachments: [],
        createdAt: now,
        updatedAt: now,
      };

      const inserted = await complaints.insertOne(doc);
      const complaintId = inserted.insertedId;

      await complaintStatusHistory.insertOne({
        complaintId,
        toStatus: 'Submitted',
        changedById: citizenObjectId,
        changedByRole: req.user!.role,
        note: 'Complaint submitted',
        createdAt: now,
        updatedAt: now,
      });

      const aiResult = await analyzeComplaintWithAi(env, {
        complaint_id: referenceId,
        complaint_text: `${input.title}. ${input.description}`,
        ...(input.department ? { department_hint: input.department } : {}),
        existing_complaints: recentCandidates.map((c) => ({
          complaint_id: c.referenceId,
          text: `${c.title}. ${c.description}`,
          summary: c.title,
        })),
      });

      let aiAnalysisId: ObjectId | undefined;
      if (aiResult) {
        const aiNow = new Date();
        const aiInsert = await aiAnalysisResults.insertOne({
          complaintId,
          predictedDepartment: aiResult.predicted_department,
          departmentConfidence: aiResult.department_confidence,
          departmentExplanation: aiResult.explanation,
          predictedUrgency: normalizeAiUrgency(aiResult.predicted_urgency),
          urgencyExplanation: aiResult.urgency_explanation,
          summary: aiResult.summary,
          similarComplaints: aiResult.similar_complaints.map((m) => ({
            referenceId: m.complaint_id,
            similarityScore: m.similarity_score,
            summary: m.summary,
          })),
          urgencyConfidence: aiResult.urgency_confidence,
          requiresHumanReview: aiResult.requires_human_review,
          humanReviewReasons: aiResult.human_review_reasons,
          modelVersion: aiResult.model_version,
          processingTimeMs: aiResult.processing_time_ms,
          createdAt: aiNow,
          updatedAt: aiNow,
        });
        aiAnalysisId = aiInsert.insertedId;

        await complaints.updateOne(
          { _id: complaintId },
          { $set: { aiAnalysisId, updatedAt: aiNow } },
        );

        await recordAuditLog({
          actorId: req.user!.id,
          actorRole: req.user!.role,
          action: 'AI_TRIAGE_COMPLETED',
          resourceType: 'complaint',
          resourceId: complaintId.toHexString(),
          metadata: {
            referenceId,
            predictedDepartment: aiResult.predicted_department,
            requiresHumanReview: aiResult.requires_human_review,
          },
        });
      } else {
        await recordAuditLog({
          actorId: req.user!.id,
          actorRole: req.user!.role,
          action: 'AI_TRIAGE_UNAVAILABLE',
          resourceType: 'complaint',
          resourceId: complaintId.toHexString(),
          metadata: { referenceId },
        });
      }

      await createNotification({
        userId: citizenObjectId,
        complaintId,
        title: 'Complaint Submitted',
        message: `Your grievance has been registered with reference ID ${referenceId}.`,
      });

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'COMPLAINT_CREATED',
        resourceType: 'complaint',
        resourceId: complaintId.toHexString(),
        metadata: { referenceId },
      });

      emitComplaintEvent('complaint:created', {
        complaintId: complaintId.toHexString(),
        referenceId,
        citizenId: req.user!.id,
        department: doc.department,
        status: doc.status,
      });
      if (aiAnalysisId) {
        emitComplaintEvent('complaint:ai_updated', {
          complaintId: complaintId.toHexString(),
          referenceId,
          citizenId: req.user!.id,
          department: doc.department,
          status: doc.status,
        });
      }
      emitComplaintEvent('notification:new', {
        complaintId: complaintId.toHexString(),
        referenceId,
        citizenId: req.user!.id,
        department: doc.department,
      });

      res.status(201).json({
        success: true,
        data: serializeComplaint({
          ...doc,
          _id: complaintId,
          ...(aiAnalysisId ? { aiAnalysisId } : {}),
        }),
      });
    }),
  );

  router.get(
    '/',
    auth,
    asyncHandler(async (req, res) => {
      const { complaints } = getCollections(getDatabase());
      const filter: Filter<ComplaintDocument> = {};

      if (req.user!.role === 'citizen') {
        filter.citizenId = new ObjectId(req.user!.id);
      } else if (req.user!.role === 'officer') {
        const orFilters: Filter<ComplaintDocument>[] = [
          { assignedOfficerId: new ObjectId(req.user!.id) },
        ];
        if (req.user!.department) {
          orFilters.push({ department: req.user!.department });
        }
        filter.$or = orFilters;
      }

      if (typeof req.query.status === 'string' && req.query.status) {
        filter.status = req.query.status as ComplaintDocument['status'];
      }
      if (typeof req.query.urgency === 'string' && req.query.urgency) {
        filter.urgency = req.query.urgency as ComplaintDocument['urgency'];
      }
      if (
        typeof req.query.department === 'string' &&
        req.query.department &&
        req.user!.role === 'admin'
      ) {
        filter.department = req.query.department;
      }

      const list = await complaints.find(filter).sort({ createdAt: -1 }).limit(100).toArray();

      res.json({
        success: true,
        data: list.map(serializeComplaint),
      });
    }),
  );

  router.get(
    '/track/:referenceId',
    auth,
    asyncHandler(async (req, res) => {
      const referenceId = String(req.params.referenceId);
      const { complaints, complaintStatusHistory } = getCollections(getDatabase());
      const complaint = await complaints.findOne({ referenceId });
      if (!complaint) {
        throw new AppError(404, 'Complaint not found');
      }

      assertComplaintAccess(complaint, req.user!);

      const history = await complaintStatusHistory
        .find({ complaintId: complaint._id! })
        .sort({ createdAt: 1 })
        .toArray();

      res.json({
        success: true,
        data: {
          complaint: serializeComplaint(complaint),
          history: history.map((h) => ({
            id: h._id!.toHexString(),
            fromStatus: h.fromStatus ?? null,
            toStatus: h.toStatus,
            changedByRole: h.changedByRole,
            note: h.note ?? null,
            createdAt: h.createdAt,
          })),
        },
      });
    }),
  );

  router.get(
    '/:id',
    auth,
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) {
        throw new AppError(400, 'Invalid complaint ID');
      }

      const { complaints, complaintStatusHistory, aiAnalysisResults } = getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) {
        throw new AppError(404, 'Complaint not found');
      }

      assertComplaintAccess(complaint, req.user!);

      const [history, aiAnalysis] = await Promise.all([
        complaintStatusHistory.find({ complaintId }).sort({ createdAt: 1 }).toArray(),
        aiAnalysisResults.findOne({ complaintId }),
      ]);

      res.json({
        success: true,
        data: {
          complaint: serializeComplaint(complaint),
          aiAnalysis,
          history: history.map((h) => ({
            id: h._id!.toHexString(),
            fromStatus: h.fromStatus ?? null,
            toStatus: h.toStatus,
            changedByRole: h.changedByRole,
            note: h.note ?? null,
            createdAt: h.createdAt,
          })),
        },
      });
    }),
  );

  router.patch(
    '/:id',
    auth,
    requireRole('officer', 'admin'),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) {
        throw new AppError(400, 'Invalid complaint ID');
      }

      const input = updateComplaintSchema.parse(req.body);
      const { complaints, complaintStatusHistory } = getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const existing = await complaints.findOne({ _id: complaintId });
      if (!existing) {
        throw new AppError(404, 'Complaint not found');
      }

      assertComplaintAccess(existing, req.user!);

      const now = new Date();
      await complaints.updateOne(
        { _id: complaintId },
        {
          $set: {
            ...(input.status ? { status: input.status } : {}),
            ...(input.department ? { department: input.department } : {}),
            ...(input.urgency ? { urgency: input.urgency } : {}),
            updatedAt: now,
          },
        },
      );

      if (input.status && input.status !== existing.status) {
        await complaintStatusHistory.insertOne({
          complaintId,
          fromStatus: existing.status,
          toStatus: input.status,
          changedById: new ObjectId(req.user!.id),
          changedByRole: req.user!.role,
          ...(input.note ? { note: input.note } : {}),
          createdAt: now,
          updatedAt: now,
        });

        await createNotification({
          userId: existing.citizenId,
          complaintId,
          title: `Complaint ${existing.referenceId} Updated`,
          message: `Status changed from ${existing.status} to ${input.status}.`,
        });
      }

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'COMPLAINT_UPDATED',
        resourceType: 'complaint',
        resourceId: rawId,
        metadata: {
          ...(input.status ? { status: input.status } : {}),
          ...(input.department ? { department: input.department } : {}),
          ...(input.urgency ? { urgency: input.urgency } : {}),
        },
      });

      const updated = await complaints.findOne({ _id: complaintId });
      emitComplaintEvent('complaint:status_updated', {
        complaintId: rawId,
        referenceId: updated!.referenceId,
        citizenId: updated!.citizenId.toHexString(),
        department: updated!.department,
        assignedOfficerId: updated!.assignedOfficerId?.toHexString(),
        status: updated!.status,
      });
      if (input.status) {
        emitComplaintEvent('notification:new', {
          complaintId: rawId,
          referenceId: updated!.referenceId,
          citizenId: updated!.citizenId.toHexString(),
          department: updated!.department,
        });
      }
      res.json({
        success: true,
        data: serializeComplaint(updated!),
      });
    }),
  );

  router.post(
    '/:id/assign',
    auth,
    requireRole('officer', 'admin'),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) {
        throw new AppError(400, 'Invalid complaint ID');
      }

      const input = assignComplaintSchema.parse(req.body);
      if (!ObjectId.isValid(input.officerId)) {
        throw new AppError(400, 'Invalid officerId');
      }

      const { complaints, complaintAssignments, complaintStatusHistory, users } = getCollections(
        getDatabase(),
      );
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) {
        throw new AppError(404, 'Complaint not found');
      }

      assertComplaintAccess(complaint, req.user!);

      const officer = await users.findOne({ _id: new ObjectId(input.officerId) });
      if (!officer || officer.role !== 'officer') {
        throw new AppError(404, 'Target officer account not found');
      }

      const targetDepartment = input.department ?? officer.department ?? complaint.department;
      const now = new Date();

      await complaints.updateOne(
        { _id: complaintId },
        {
          $set: {
            assignedOfficerId: officer._id!,
            department: targetDepartment,
            status: 'Assigned',
            updatedAt: now,
          },
        },
      );

      await complaintAssignments.insertOne({
        complaintId,
        department: targetDepartment,
        officerId: officer._id!,
        assignedById: new ObjectId(req.user!.id),
        ...(input.notes ? { notes: input.notes } : {}),
        createdAt: now,
        updatedAt: now,
      });

      await complaintStatusHistory.insertOne({
        complaintId,
        fromStatus: complaint.status,
        toStatus: 'Assigned',
        changedById: new ObjectId(req.user!.id),
        changedByRole: req.user!.role,
        note: input.notes ?? `Assigned to ${officer.name}`,
        createdAt: now,
        updatedAt: now,
      });

      await createNotification({
        userId: officer._id!,
        complaintId,
        title: `New Assignment: ${complaint.referenceId}`,
        message: `You have been assigned complaint "${complaint.title}".`,
      });

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'COMPLAINT_ASSIGNED',
        resourceType: 'complaint',
        resourceId: rawId,
        metadata: { officerId: input.officerId, department: targetDepartment },
      });

      emitComplaintEvent('complaint:assigned', {
        complaintId: rawId,
        referenceId: complaint.referenceId,
        citizenId: complaint.citizenId.toHexString(),
        department: targetDepartment,
        assignedOfficerId: input.officerId,
        status: 'Assigned',
      });
      emitComplaintEvent('notification:new', {
        complaintId: rawId,
        referenceId: complaint.referenceId,
        assignedOfficerId: input.officerId,
        department: targetDepartment,
      });

      res.json({
        success: true,
        data: {
          complaintId: rawId,
          assignedOfficerId: input.officerId,
          department: targetDepartment,
          status: 'Assigned',
        },
      });
    }),
  );

  router.post(
    '/:id/attachments',
    auth,
    uploadAttachment.array('files', 3),
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) {
        throw new AppError(400, 'Invalid complaint ID');
      }

      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (files.length === 0) {
        throw new AppError(400, 'At least one valid file is required');
      }

      const { complaints } = getCollections(getDatabase());
      const complaintId = new ObjectId(rawId);
      const complaint = await complaints.findOne({ _id: complaintId });
      if (!complaint) {
        throw new AppError(404, 'Complaint not found');
      }

      assertComplaintAccess(complaint, req.user!);

      for (const file of files) {
        validateUploadedBuffer(file.buffer, file.mimetype);
      }

      const now = new Date();
      const newAttachments = await Promise.all(
        files.map(async (file) => {
          const filename = generateSafeFilename(file.originalname);
          const gridfsFileId = await saveEvidenceFile({
            buffer: file.buffer,
            filename,
            originalName: file.originalname,
            mimeType: file.mimetype,
            metadata: { complaintId: rawId, uploadedById: req.user!.id, evidenceType: 'CITIZEN' },
          });
          return {
            filename,
            originalName: file.originalname,
            mimeType: file.mimetype,
            sizeBytes: file.size,
            gridfsFileId,
            uploadedAt: now,
          };
        }),
      );

      await complaints.updateOne(
        { _id: complaintId },
        {
          $push: { attachments: { $each: newAttachments } },
          $set: { updatedAt: now },
        },
      );

      res.status(201).json({
        success: true,
        data: {
          complaintId: rawId,
          attachments: newAttachments,
        },
      });
    }),
  );

  router.get(
    '/:id/attachments/:filename',
    auth,
    asyncHandler(async (req, res) => {
      const rawId = String(req.params.id);
      if (!ObjectId.isValid(rawId)) {
        throw new AppError(400, 'Invalid complaint ID');
      }
      const safeFilename = path.basename(String(req.params.filename));
      const { complaints, complaintResolutionReports } = getCollections(getDatabase());
      const complaint = await complaints.findOne({ _id: new ObjectId(rawId) });
      if (!complaint) {
        throw new AppError(404, 'Complaint not found');
      }

      assertComplaintAccess(complaint, req.user!);

      let matched: { filename: string; mimeType: string; gridfsFileId?: ObjectId } | undefined =
        complaint.attachments.find((a) => a.filename === safeFilename);
      if (!matched) {
        const report = await complaintResolutionReports.findOne({ complaintId: complaint._id! });
        matched =
          report?.beforeEvidence.find((a) => a.filename === safeFilename) ??
          report?.afterEvidence.find((a) => a.filename === safeFilename);
      }
      if (!matched) {
        throw new AppError(404, 'Attachment not found');
      }

      const buffer = await readEvidenceBuffer(safeFilename, matched.gridfsFileId);
      if (!buffer) {
        throw new AppError(404, 'Attachment file missing in storage');
      }

      res.type(matched.mimeType);
      res.send(buffer);
    }),
  );

  return router;
}
