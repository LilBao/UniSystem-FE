import type {
  CodeLocationSpan,
  HighlightKind,
  HighlightSeverity,
  MismatchWitness,
} from './index';

export interface CodeHighlightItem {
  id: string;
  kind: HighlightKind;
  severity: HighlightSeverity;
  title: string;
  description: string;
  location: CodeLocationSpan;
  code_snippet?: string | null;
  importance_score?: number | null;
  related_claim_id?: string | null;
  feature_key?: string | null;
  layers: string[];
  components: string[];
  member_node_ids: string[];
  member_paths: string[];
}

export interface ClaimCodeEvidenceLocation {
  id?: string;
  path: string;
  start_line: number;
  end_line: number;
  source_type?: string;
  retrieval_score?: number | null;
}

export interface ClaimCodeConsistencyDetail {
  claim_id: string;
  claim_text: string;
  claim_type: string;
  verdict: 'CONSISTENT' | 'INCONSISTENT' | 'PARTIAL' | 'NEI' | string;
  confidence: number;
  verification_stage: string;
  stage_history: string[];
  requires_review: boolean;
  rationale: string;
  reason_codes: string[];
  page_no?: number | null;
  section_title?: string | null;
  evidence_locations: ClaimCodeEvidenceLocation[];
  mismatch_witnesses: MismatchWitness[];
}

export interface Pipeline3MetricsSummary {
  total_claims?: number;
  consistent_count?: number;
  inconsistent_count?: number;
  partial_count?: number;
  nei_count?: number;
  requires_review_count?: number;
  mismatches_found?: number;
  important_highlights_count?: number;
  consistency_score?: number;
  graph_total_nodes?: number;
  graph_total_edges?: number;
  graph_important_nodes?: number;
  [key: string]: unknown;
}

export interface Pipeline3DetailResult {
  submission_id: string;
  pipeline_run_id: string;
  status: string;
  model_version?: string | null;
  prompt_version?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  duration_seconds?: number | null;
  metrics: Pipeline3MetricsSummary;
  claims: ClaimCodeConsistencyDetail[];
  important_highlights: CodeHighlightItem[];
  mismatch_witnesses: MismatchWitness[];
  created_at?: string | null;
}
