export type CitationVerdict = 'SUPPORT' | 'REFUTE' | 'NEI';

export interface ResolvedReferenceDetail {
  id: string;
  marker: string;
  raw_citation: string;
  resolved_status?: string | null;
  doi?: string | null;
  title?: string | null;
  authors?: Array<{ name?: string; given?: string; family?: string; [key: string]: any }>;
  publication_year?: number | null;
  abstract?: string | null;
  canonical_url?: string | null;
}

export interface AtomicClaim {
  atom_id: string;
  text_content: string;
  qualifiers?: Record<string, any>;
}

export interface AtomAssessment {
  atom_id: string;
  verdict: CitationVerdict | string;
  confidence: number;
  rationale: string;
  supporting_evidence_ids?: string[];
  contradicting_evidence_ids?: string[];
}

export interface ClaimCitationDetail {
  claim_id: string;
  claim_text: string;
  citation_marker: string;
  submission_reference_id?: string | null;
  reference_document_id?: string | null;
  verdict?: CitationVerdict | string | null;
  confidence?: number | null;
  status: string;
  verification_stage: string;
  stage_history: string[];
  requires_review: boolean;
  reason_codes: string[];
  rationale?: string | null;
  atomic_claims?: AtomicClaim[];
  atom_assessments?: AtomAssessment[];
}

export interface Pipeline2Metrics {
  total_pairs?: number;
  total_atomic_claims?: number;
  support?: number;
  refute?: number;
  nei?: number;
  succeeded?: number;
  requires_review?: number;
  failed?: number;
  abstract_only_exits?: number;
  full_text_escalations?: number;
  low_confidence_escalations?: number;
  reference_resolution?: {
    total: number;
    resolved: number;
    ambiguous: number;
    not_found: number;
    retryable_error?: number;
  };
}

export interface Pipeline2DetailResult {
  submission_id: string;
  pipeline_run_id: string;
  status: string;
  model_version?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  duration_seconds?: number | null;
  metrics: Pipeline2Metrics;
  references: ResolvedReferenceDetail[];
  citations: ClaimCitationDetail[];
  created_at?: string | null;
}

