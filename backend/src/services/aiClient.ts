import { z } from 'zod';
import type { Env } from '../config/env.js';
import type { UrgencyLevel } from '../models/schemas.js';

export interface AiServiceResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

const triageResponseSchema = z.object({
  complaint_id: z.string(),
  predicted_department: z.string(),
  department_confidence: z.number().min(0).max(1),
  predicted_urgency: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  urgency_confidence: z.number().min(0).max(1),
  summary: z.string(),
  similar_complaints: z.array(
    z.object({
      complaint_id: z.string(),
      similarity_score: z.number().min(0).max(1),
      summary: z.string(),
      match_explanation: z.string().optional(),
    }),
  ),
  explanation: z.string(),
  urgency_explanation: z.string(),
  requires_human_review: z.boolean(),
  human_review_reasons: z.array(z.string()).default([]),
  model_version: z.string(),
  processing_time_ms: z.number().nonnegative(),
});

export type TriageAnalyzeResponse = z.infer<typeof triageResponseSchema>;

export interface TriageAnalyzePayload {
  complaint_id: string;
  complaint_text: string;
  department_hint?: string;
  existing_complaints?: Array<{
    complaint_id: string;
    text: string;
    summary?: string;
  }>;
}

export function normalizeAiUrgency(urgency: TriageAnalyzeResponse['predicted_urgency']): UrgencyLevel {
  switch (urgency) {
    case 'CRITICAL':
      return 'Critical';
    case 'HIGH':
      return 'High';
    case 'LOW':
      return 'Low';
    case 'MEDIUM':
    default:
      return 'Medium';
  }
}

/**
 * Calls the internal FastAPI AI service with the configured X-Internal-Token header.
 */
export async function callAiService<T = unknown>(
  env: Env,
  path: string,
  init: RequestInit = {},
): Promise<{ status: number; body: AiServiceResponse<T> }> {
  const url = new URL(path, env.AI_SERVICE_URL);
  const headers = new Headers(init.headers);
  headers.set('X-Internal-Token', env.INTERNAL_SERVICE_TOKEN);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...init,
    headers,
  });

  const body = (await response.json()) as AiServiceResponse<T>;
  return { status: response.status, body };
}

/**
 * Invokes POST /triage/analyze with timeout and Zod response validation.
 * Returns null if the AI service is unavailable, times out, or returns invalid data.
 */
export async function analyzeComplaintWithAi(
  env: Env,
  payload: TriageAnalyzePayload,
  timeoutMs = 4000,
): Promise<TriageAnalyzeResponse | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = new URL('/triage/analyze', env.AI_SERVICE_URL);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Token': env.INTERNAL_SERVICE_TOKEN,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const raw = await response.json();
    const parsed = triageResponseSchema.safeParse(raw);
    if (!parsed.success) {
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface VisionImageInput {
  filename: string;
  mime_type: string;
  base64_data: string;
  label: 'CITIZEN' | 'BEFORE' | 'AFTER';
}

export interface VisualAnalysisPayload {
  complaint_id: string;
  complaint_description: string;
  department: string;
  approved_location?: string;
  images: VisionImageInput[];
}

export interface VisualAnalysisResult {
  visual_summary: string;
  observed_issues: string[];
  possible_cause: string;
  suggested_actions: string[];
  visible_safety_concerns: string[];
  evidence_quality: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT';
  confidence: number;
  requires_human_review: boolean;
  limitations: string;
  provider: string;
}

export async function analyzeVisualEvidenceWithAi(
  env: Env,
  payload: VisualAnalysisPayload,
  timeoutMs = 20000,
): Promise<VisualAnalysisResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = new URL('/triage/visual-analysis', env.AI_SERVICE_URL);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Token': env.INTERNAL_SERVICE_TOKEN,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return (await response.json()) as VisualAnalysisResult;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface BeforeAfterComparisonPayload {
  complaint_id: string;
  complaint_description: string;
  department: string;
  work_performed?: string;
  before_images: VisionImageInput[];
  after_images: VisionImageInput[];
}

export interface BeforeAfterComparisonResult {
  before_observations: string[];
  after_observations: string[];
  visible_changes: string[];
  apparent_improvement:
    | 'VISIBLE_IMPROVEMENT'
    | 'PARTIAL_IMPROVEMENT'
    | 'NO_CLEAR_IMPROVEMENT'
    | 'INSUFFICIENT_EVIDENCE'
    | 'HUMAN_REVIEW_REQUIRED';
  remaining_visible_issues: string[];
  evidence_sufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT';
  confidence: number;
  requires_admin_verification: boolean;
  limitations: string;
  provider: string;
}

export async function compareBeforeAfterWithAi(
  env: Env,
  payload: BeforeAfterComparisonPayload,
  timeoutMs = 25000,
): Promise<BeforeAfterComparisonResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = new URL('/triage/before-after-comparison', env.AI_SERVICE_URL);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Token': env.INTERNAL_SERVICE_TOKEN,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return (await response.json()) as BeforeAfterComparisonResult;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
