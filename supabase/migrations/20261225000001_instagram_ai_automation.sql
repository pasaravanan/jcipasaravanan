-- Instagram AI Insurance Audio & Lead Automation Schema
-- Strict RLS using existing public.has_role(auth.uid(), 'admin') helper

create type public.ig_processing_status as enum (
  'PENDING',
  'PROCESSING',
  'ANALYZED',
  'REVIEW_REQUIRED',
  'APPROVED',
  'FAILED'
);

create type public.ig_verification_status as enum (
  'draft',
  'verified',
  'archived'
);

create type public.ig_content_status as enum (
  'draft',
  'approved',
  'rejected'
);

create type public.ig_message_status as enum (
  'queued',
  'sent',
  'delivered',
  'failed',
  'skipped'
);

create type public.ig_lead_status as enum (
  'New Enquiry',
  'DM Sent',
  'Interested',
  'Contacted',
  'Follow-up Required',
  'Meeting Scheduled',
  'Converted',
  'Not Interested'
);

-- Updated-at trigger helper
create or replace function public.ig_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. instagram_accounts (sensitive tokens strictly server-side / service_role only)
create table public.instagram_accounts (
  id uuid primary key default gen_random_uuid(),
  ig_user_id text not null unique,
  ig_username text,
  account_name text,
  page_id text,
  page_name text,
  profile_picture_url text,
  access_token text,
  app_id text,
  app_secret text,
  token_expires_at timestamptz,
  permissions text[] default '{}',
  webhook_subscribed boolean not null default false,
  status text not null default 'connected' check (status in ('connected', 'expired', 'disconnected', 'error')),
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_instagram_accounts_updated_at
  before update on public.instagram_accounts
  for each row execute function public.ig_set_updated_at();

grant all on public.instagram_accounts to service_role;
revoke all on public.instagram_accounts from anon, authenticated;

alter table public.instagram_accounts enable row level security;
-- No SELECT policy for anon/authenticated: raw tokens are NEVER exposed to the browser.
-- Admin UI reads masked metadata via the ig-oauth Edge Function or safe view below.

create or replace view public.instagram_accounts_safe as
select
  id,
  ig_user_id,
  ig_username,
  account_name,
  page_id,
  page_name,
  profile_picture_url,
  token_expires_at,
  permissions,
  webhook_subscribed,
  status,
  last_synced_at,
  last_error,
  (access_token is not null and length(access_token) > 0) as has_token,
  created_at,
  updated_at
from public.instagram_accounts
where public.has_role(auth.uid(), 'admin'::public.app_role);

grant select on public.instagram_accounts_safe to authenticated;

-- 2. insurance_plans (verified Knowledge Base catalog)
create table public.insurance_plans (
  id uuid primary key default gen_random_uuid(),
  insurer text not null default 'LIC of India',
  plan_name text not null,
  plan_number text,
  category text not null default 'Endowment',
  min_entry_age text,
  max_entry_age text,
  premium_paying_term text,
  policy_term text,
  maturity_benefits text,
  death_benefits text,
  tax_information text,
  eligibility text,
  riders text,
  important_conditions text,
  overview text,
  official_source_url text,
  verified_claims jsonb not null default '[]'::jsonb,
  verification_status public.ig_verification_status not null default 'draft',
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index idx_insurance_plans_insurer_number
  on public.insurance_plans (lower(insurer), plan_number)
  where plan_number is not null and plan_number <> '';
create index idx_insurance_plans_status on public.insurance_plans (verification_status);

create trigger trg_insurance_plans_updated_at
  before update on public.insurance_plans
  for each row execute function public.ig_set_updated_at();

-- 3. insurance_documents (official PDFs/brochures in insurance-docs bucket)
create table public.insurance_documents (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid references public.insurance_plans(id) on delete cascade,
  title text not null,
  document_type text not null default 'Brochure',
  storage_path text not null,
  file_name text not null,
  mime_type text,
  file_size_bytes bigint,
  official_url text,
  extracted_text text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_insurance_documents_plan_id on public.insurance_documents (plan_id);

create trigger trg_insurance_documents_updated_at
  before update on public.insurance_documents
  for each row execute function public.ig_set_updated_at();

-- 4. instagram_reels
create table public.instagram_reels (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references public.instagram_accounts(id) on delete set null,
  ig_media_id text not null unique,
  media_type text not null default 'REELS',
  caption text,
  permalink text,
  thumbnail_url text,
  media_url text,
  fallback_audio_path text,
  media_accessible boolean not null default false,
  published_at timestamptz,
  processing_status public.ig_processing_status not null default 'PENDING',
  automation_enabled boolean not null default false,
  detected_language text,
  plan_id uuid references public.insurance_plans(id) on delete set null,
  retry_count integer not null default 0,
  last_error text,
  analyzed_at timestamptz,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_instagram_reels_status on public.instagram_reels (processing_status);
create index idx_instagram_reels_account on public.instagram_reels (account_id, published_at desc);

create trigger trg_instagram_reels_updated_at
  before update on public.instagram_reels
  for each row execute function public.ig_set_updated_at();

-- 5. video_analysis (audio-only speech understanding + 3-tier verification)
create table public.video_analysis (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid not null unique references public.instagram_reels(id) on delete cascade,
  plan_id uuid references public.insurance_plans(id) on delete set null,
  analysis_source text not null default 'audio_only',
  detected_language text,
  transcript text,
  insurance_company text,
  exact_policy_name text,
  policy_number text,
  policy_category text,
  entry_age_min text,
  entry_age_max text,
  premium_payment_terms text,
  policy_duration text,
  maturity_benefits text,
  death_benefits text,
  tax_information text,
  eligibility text,
  riders text,
  important_conditions text,
  example_calculations text,
  father_explanation text,
  customer_questions_answered jsonb not null default '[]'::jsonb,
  enquiry_instructions text,
  mentioned_claims jsonb not null default '[]'::jsonb,
  verified_claims jsonb not null default '[]'::jsonb,
  unverified_claims jsonb not null default '[]'::jsonb,
  confidence_score numeric(4,3) not null default 0,
  needs_manual_review boolean not null default true,
  review_reason text,
  raw_ai_response jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_video_analysis_reel_id on public.video_analysis (reel_id);
create index idx_video_analysis_review on public.video_analysis (needs_manual_review);

create trigger trg_video_analysis_updated_at
  before update on public.video_analysis
  for each row execute function public.ig_set_updated_at();

-- 6. generated_content (10 generated deliverables per Reel)
create table public.generated_content (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid not null unique references public.instagram_reels(id) on delete cascade,
  detailed_summary text,
  tamil_explanation text,
  english_explanation text,
  plan_details_json jsonb not null default '{}'::jsonb,
  customer_friendly_explanation text,
  faqs jsonb not null default '[]'::jsonb,
  instagram_caption text,
  hashtags text[] default '{}',
  dm_response_text text,
  pdf_storage_path text,
  docx_storage_path text,
  source_references jsonb not null default '[]'::jsonb,
  status public.ig_content_status not null default 'draft',
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_generated_content_reel_id on public.generated_content (reel_id);

create trigger trg_generated_content_updated_at
  before update on public.generated_content
  for each row execute function public.ig_set_updated_at();

-- 7. dm_templates
create table public.dm_templates (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid references public.instagram_reels(id) on delete cascade,
  name text not null,
  language text not null default 'bilingual' check (language in ('tamil', 'english', 'bilingual')),
  body text not null,
  is_default boolean not null default false,
  is_approved boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_dm_templates_reel_id on public.dm_templates (reel_id);

create trigger trg_dm_templates_updated_at
  before update on public.dm_templates
  for each row execute function public.ig_set_updated_at();

-- 8. automation_rules
create table public.automation_rules (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid references public.instagram_reels(id) on delete cascade,
  name text not null,
  keywords text[] not null default '{}',
  match_type text not null default 'contains' check (match_type in ('exact', 'contains', 'word')),
  language text not null default 'both' check (language in ('tamil', 'english', 'both')),
  dm_template_id uuid references public.dm_templates(id) on delete set null,
  priority integer not null default 10,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_automation_rules_reel_active on public.automation_rules (reel_id, is_active);

create trigger trg_automation_rules_updated_at
  before update on public.automation_rules
  for each row execute function public.ig_set_updated_at();

-- 9. instagram_comments (deduplicated by ig_comment_id)
create table public.instagram_comments (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid references public.instagram_reels(id) on delete set null,
  ig_media_id text not null,
  ig_comment_id text not null unique,
  commenter_ig_id text,
  commenter_username text,
  comment_text text not null,
  commented_at timestamptz not null default now(),
  matched_rule_id uuid references public.automation_rules(id) on delete set null,
  matched_keyword text,
  processing_status text not null default 'received' check (processing_status in ('received', 'matched', 'ignored', 'dm_queued', 'dm_sent', 'failed')),
  raw_payload jsonb,
  created_at timestamptz not null default now()
);

create index idx_instagram_comments_reel on public.instagram_comments (reel_id, commented_at desc);
create index idx_instagram_comments_media on public.instagram_comments (ig_media_id);

-- 10. instagram_messages (idempotent outbound private replies)
create table public.instagram_messages (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid references public.instagram_reels(id) on delete set null,
  comment_id uuid references public.instagram_comments(id) on delete set null,
  recipient_ig_id text,
  recipient_username text,
  direction text not null default 'outbound' check (direction in ('outbound', 'inbound')),
  message_text text not null,
  template_id uuid references public.dm_templates(id) on delete set null,
  ig_message_id text,
  idempotency_key text not null unique,
  status public.ig_message_status not null default 'queued',
  retry_count integer not null default 0,
  error_message text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_instagram_messages_comment on public.instagram_messages (comment_id);
create index idx_instagram_messages_reel_status on public.instagram_messages (reel_id, status);

create trigger trg_instagram_messages_updated_at
  before update on public.instagram_messages
  for each row execute function public.ig_set_updated_at();

-- 11. customer_leads (CRM)
create table public.customer_leads (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid references public.instagram_reels(id) on delete set null,
  comment_id uuid references public.instagram_comments(id) on delete set null,
  plan_id uuid references public.insurance_plans(id) on delete set null,
  ig_user_id text,
  ig_username text,
  customer_name text,
  phone text,
  comment_text text,
  commented_at timestamptz,
  reel_title text,
  interested_policy text,
  dm_status public.ig_message_status not null default 'queued',
  status public.ig_lead_status not null default 'New Enquiry',
  follow_up_notes text,
  next_follow_up_at timestamptz,
  source text not null default 'instagram_comment',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_customer_leads_status on public.customer_leads (status);
create index idx_customer_leads_followup on public.customer_leads (next_follow_up_at);
create index idx_customer_leads_reel on public.customer_leads (reel_id);
create index idx_customer_leads_ig_user on public.customer_leads (ig_user_id);

create trigger trg_customer_leads_updated_at
  before update on public.customer_leads
  for each row execute function public.ig_set_updated_at();

-- 12. lead_followups
create table public.lead_followups (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.customer_leads(id) on delete cascade,
  channel text not null default 'whatsapp' check (channel in ('call', 'whatsapp', 'instagram_dm', 'meeting', 'email', 'note')),
  note text not null,
  follow_up_date timestamptz,
  completed boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_lead_followups_lead_date on public.lead_followups (lead_id, follow_up_date);

-- 13. automation_logs
create table public.automation_logs (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  level text not null default 'info' check (level in ('info', 'warn', 'error')),
  reel_id uuid references public.instagram_reels(id) on delete set null,
  comment_id uuid references public.instagram_comments(id) on delete set null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_automation_logs_created on public.automation_logs (created_at desc);
create index idx_automation_logs_event_level on public.automation_logs (event_type, level);

-- 14. automation_settings (singleton)
create table public.automation_settings (
  id integer primary key default 1 check (id = 1),
  default_reply_language text not null default 'bilingual' check (default_reply_language in ('tamil', 'english', 'bilingual')),
  require_manual_approval boolean not null default true,
  auto_analyze_new_reels boolean not null default true,
  max_retry_attempts integer not null default 3,
  advisor_name text not null default 'JC.HGF.PA.SARAVANAN',
  advisor_title text not null default 'Financial Consultant | HRD Trainer',
  advisor_phone text not null default '+91 7010105335',
  advisor_whatsapp text not null default '+91 98423 62462',
  advisor_email text not null default 'pasaravananlic@gmail.com',
  advisor_address text not null default 'LIC Premium Point, Anantham Illam, 22, Besant Nagar, Karaikal – 609602',
  default_disclaimer text not null default 'Disclaimer: Policy benefits, bonuses, eligibility, and tax advantages are subject to official insurer terms, conditions, and prevailing tax laws. Information summarized from video audio must be verified with official LIC / insurer brochures before purchase.',
  updated_at timestamptz not null default now()
);

insert into public.automation_settings (id) values (1) on conflict (id) do nothing;

-- Seed default global DM template & keyword rule (Tamil + English)
insert into public.dm_templates (name, language, body, is_default, is_approved, is_active)
values (
  'Default Bilingual Reel Enquiry Reply',
  'bilingual',
  E'Vanakkam! Thank you for your interest in {{policy_name}}.\n\nIn this video, I explained the policy benefits, eligibility, and premium payment details.\n\nWould you like me to explain this plan according to your age and requirements?\n\nYou can reply here, or WhatsApp me at {{contact_whatsapp}} and I will be happy to help you.',
  true,
  true,
  true
);

insert into public.automation_rules (name, keywords, match_type, language, dm_template_id, priority, is_active)
select
  'Default Plan Enquiry Keywords (EN + TA)',
  array['PLAN', 'DETAILS', 'INTERESTED', 'PREMIUM', 'INFO', 'விவரம்', 'திட்டம்', 'பாலிசி', 'பிரீமியம்', 'தகவல்'],
  'contains',
  'both',
  id,
  100,
  true
from public.dm_templates
where is_default = true
limit 1;

-- Enable RLS & Admin-only policies on all operational tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'insurance_plans',
    'insurance_documents',
    'instagram_reels',
    'video_analysis',
    'generated_content',
    'dm_templates',
    'automation_rules',
    'instagram_comments',
    'instagram_messages',
    'customer_leads',
    'lead_followups',
    'automation_logs',
    'automation_settings'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated;', tbl);
    execute format('grant all on public.%I to service_role;', tbl);
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('create policy "Admin full access on %s" on public.%I for all to authenticated using (public.has_role(auth.uid(), ''admin''::public.app_role)) with check (public.has_role(auth.uid(), ''admin''::public.app_role));', tbl, tbl);
  end loop;
end $$;

-- Storage buckets (private)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('insurance-docs', 'insurance-docs', false, 26214400, array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']),
  ('reel-audio-fallback', 'reel-audio-fallback', false, 52428800, array['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/aac', 'audio/flac']),
  ('generated-docs', 'generated-docs', false, 26214400, array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

create policy "Admin can manage automation storage objects"
  on storage.objects for all to authenticated
  using (
    bucket_id in ('insurance-docs', 'reel-audio-fallback', 'generated-docs')
    and public.has_role(auth.uid(), 'admin'::public.app_role)
  )
  with check (
    bucket_id in ('insurance-docs', 'reel-audio-fallback', 'generated-docs')
    and public.has_role(auth.uid(), 'admin'::public.app_role)
  );
