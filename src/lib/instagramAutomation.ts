import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";

// Typed wrapper for newly added Instagram Automation tables (keeps existing generated types untouched)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const igSupabase = supabase as any;

export const PROCESSING_STATUSES = [
  "PENDING",
  "PROCESSING",
  "ANALYZED",
  "REVIEW_REQUIRED",
  "APPROVED",
  "FAILED",
] as const;

export type ProcessingStatus = (typeof PROCESSING_STATUSES)[number];

export const PROCESSING_STATUS_STYLES: Record<ProcessingStatus, { label: string; className: string }> = {
  PENDING: { label: "Pending", className: "bg-slate-100 text-slate-700 border-slate-200" },
  PROCESSING: { label: "Processing", className: "bg-blue-50 text-blue-700 border-blue-200" },
  ANALYZED: { label: "Analyzed", className: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  REVIEW_REQUIRED: { label: "Review Required", className: "bg-amber-50 text-amber-800 border-amber-200" },
  APPROVED: { label: "Approved", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  FAILED: { label: "Failed", className: "bg-red-50 text-red-700 border-red-200" },
};

export const LEAD_STATUSES = [
  "New Enquiry",
  "DM Sent",
  "Interested",
  "Contacted",
  "Follow-up Required",
  "Meeting Scheduled",
  "Converted",
  "Not Interested",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_STYLES: Record<LeadStatus, string> = {
  "New Enquiry": "bg-sky-50 text-sky-700 border-sky-200",
  "DM Sent": "bg-indigo-50 text-indigo-700 border-indigo-200",
  Interested: "bg-amber-50 text-amber-800 border-amber-200",
  Contacted: "bg-violet-50 text-violet-700 border-violet-200",
  "Follow-up Required": "bg-orange-50 text-orange-700 border-orange-200",
  "Meeting Scheduled": "bg-cyan-50 text-cyan-700 border-cyan-200",
  Converted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Not Interested": "bg-neutral-100 text-neutral-600 border-neutral-200",
};

export const MESSAGE_STATUS_STYLES: Record<string, string> = {
  queued: "bg-slate-100 text-slate-700 border-slate-200",
  sent: "bg-emerald-50 text-emerald-700 border-emerald-200",
  delivered: "bg-emerald-100 text-emerald-800 border-emerald-300",
  failed: "bg-red-50 text-red-700 border-red-200",
  skipped: "bg-amber-50 text-amber-700 border-amber-200",
};

export interface ClaimItem {
  claim: string;
  source?: string;
  reason?: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface ReelRecord {
  id: string;
  ig_media_id: string;
  media_type: string;
  caption: string | null;
  permalink: string | null;
  thumbnail_url: string | null;
  media_url: string | null;
  fallback_audio_path: string | null;
  media_accessible: boolean;
  published_at: string | null;
  processing_status: ProcessingStatus;
  automation_enabled: boolean;
  detected_language: string | null;
  plan_id: string | null;
  retry_count: number;
  last_error: string | null;
  analyzed_at: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface VideoAnalysisRecord {
  id: string;
  reel_id: string;
  plan_id: string | null;
  analysis_source: string;
  detected_language: string | null;
  transcript: string | null;
  insurance_company: string | null;
  exact_policy_name: string | null;
  policy_number: string | null;
  policy_category: string | null;
  entry_age_min: string | null;
  entry_age_max: string | null;
  premium_payment_terms: string | null;
  policy_duration: string | null;
  maturity_benefits: string | null;
  death_benefits: string | null;
  tax_information: string | null;
  eligibility: string | null;
  riders: string | null;
  important_conditions: string | null;
  example_calculations: string | null;
  father_explanation: string | null;
  customer_questions_answered: string[];
  enquiry_instructions: string | null;
  mentioned_claims: ClaimItem[];
  verified_claims: ClaimItem[];
  unverified_claims: ClaimItem[];
  confidence_score: number;
  needs_manual_review: boolean;
  review_reason: string | null;
}

export interface GeneratedContentRecord {
  id: string;
  reel_id: string;
  detailed_summary: string | null;
  tamil_explanation: string | null;
  english_explanation: string | null;
  plan_details_json: Record<string, string | null | undefined>;
  customer_friendly_explanation: string | null;
  faqs: FaqItem[];
  instagram_caption: string | null;
  hashtags: string[];
  dm_response_text: string | null;
  source_references: string[];
  status: "draft" | "approved" | "rejected";
}

export interface InsurancePlanRecord {
  id: string;
  insurer: string;
  plan_name: string;
  plan_number: string | null;
  category: string;
  min_entry_age: string | null;
  max_entry_age: string | null;
  premium_paying_term: string | null;
  policy_term: string | null;
  maturity_benefits: string | null;
  death_benefits: string | null;
  tax_information: string | null;
  eligibility: string | null;
  riders: string | null;
  important_conditions: string | null;
  overview: string | null;
  official_source_url: string | null;
  verification_status: "draft" | "verified" | "archived";
  created_at: string;
}

export interface LeadRecord {
  id: string;
  reel_id: string | null;
  comment_id: string | null;
  ig_user_id: string | null;
  ig_username: string | null;
  customer_name: string | null;
  phone: string | null;
  comment_text: string | null;
  commented_at: string | null;
  reel_title: string | null;
  interested_policy: string | null;
  dm_status: string;
  status: LeadStatus;
  follow_up_notes: string | null;
  next_follow_up_at: string | null;
  source: string;
  created_at: string;
}

export function renderDmTemplate(body: string, vars: Record<string, string | null | undefined>): string {
  return body.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key) => {
    const val = vars[key];
    return val !== undefined && val !== null && val !== "" ? String(val) : "";
  });
}

export function matchAutomationKeyword(
  commentText: string,
  keywords: string[],
  matchType: "exact" | "contains" | "word" = "contains",
): string | null {
  const normalized = commentText.trim().toLowerCase();
  if (!normalized) return null;
  for (const rawKw of keywords) {
    const kw = rawKw.trim().toLowerCase();
    if (!kw) continue;
    if (matchType === "exact" && normalized === kw) return rawKw;
    if (matchType === "word") {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`(^|[\\s,.;!?])${escaped}([\\s,.;!?]|$)`, "i").test(normalized)) return rawKw;
    }
    if (matchType === "contains" && normalized.includes(kw)) return rawKw;
  }
  return null;
}

export function shouldFlagManualReview(exactPolicyName: string | null | undefined, confidenceScore: number, unverifiedCount = 0): boolean {
  if (!exactPolicyName || !exactPolicyName.trim()) return true;
  if (confidenceScore < 0.75) return true;
  if (unverifiedCount > 3 && confidenceScore < 0.85) return true;
  return false;
}

export async function invokeEdgeFunction<T = Record<string, unknown>>(
  name: string,
  body: Record<string, unknown> = {},
): Promise<T> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("You must be signed in as admin to run this action.");

  const { data, error } = await supabase.functions.invoke(name, {
    body,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (error) throw new Error(error.message || `Edge Function ${name} failed`);
  if (data && typeof data === "object" && "error" in data && (data as { error?: string }).error) {
    throw new Error(String((data as { error?: string }).error));
  }
  return data as T;
}

export function exportLeadsToExcel(leads: LeadRecord[], filename = "instagram-leads") {
  const rows = leads.map((l) => ({
    "Instagram Username": l.ig_username || "",
    "Instagram User ID": l.ig_user_id || "",
    "Customer Name": l.customer_name || "",
    Phone: l.phone || "",
    "Interested Policy": l.interested_policy || "",
    "Reel Title": l.reel_title || "",
    "Comment Text": l.comment_text || "",
    "Comment Date": l.commented_at ? new Date(l.commented_at).toLocaleString("en-IN") : "",
    "DM Status": l.dm_status,
    "Lead Status": l.status,
    "Next Follow-up": l.next_follow_up_at ? new Date(l.next_follow_up_at).toLocaleDateString("en-IN") : "",
    "Follow-up Notes": l.follow_up_notes || "",
    Created: new Date(l.created_at).toLocaleString("en-IN"),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Customer Leads");
  XLSX.writeFile(workbook, `${filename}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
