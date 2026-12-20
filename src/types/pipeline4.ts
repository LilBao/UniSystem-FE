export type AISignalLevel = 'low' | 'moderate' | 'high';

export interface InstructorIntegrityNote {
  id: string;
  note: string;
  segment_id?: string | null;
  author_name: string;
  created_at: string;
}

export interface SegmentStylometryMetrics {
  word_count: number;
  sentence_count: number;
  avg_sentence_length: number;
  sentence_length_std: number;
  burstiness_index: number;
  uniformity_score: number;
  lexical_diversity: number;
  repetition_score: number;
  template_marker_score: number;
  specificity_score: number;
  style_shift_score: number;
  matched_markers: string[];
}

export interface SegmentSignalDetail {
  segment_id: string;
  page_no: number;
  section_title?: string | null;
  text_excerpt: string;
  word_count: number;
  stylometry_score: number;
  llm_audit_score?: number | null;
  combined_score: number;
  level: AISignalLevel;
  reasons: string[];
  llm_rationale?: string | null;
  verification_question?: string | null;
  metrics: SegmentStylometryMetrics;
}

export interface SectionStyleProfile {
  section_title: string;
  page_start: number;
  segment_count: number;
  word_count: number;
  mean_signal_score: number;
  level: AISignalLevel;
  style_shift_from_doc: number;
}

export interface EligibilitySummary {
  total_blocks: number;
  eligible_blocks: number;
  excluded_blocks: number;
  analyzed_segments?: number;
  analyzed_word_count: number;
  exclusion_breakdown: Record<string, number>;
}

export interface Pipeline4DetailResult {
  submission_id: string;
  pipeline_run_id: string;
  ai_signal_id: string;
  status: string;
  level: AISignalLevel;
  raw_score: number;
  confidence: number;
  uncertainty: number;
  requires_review: boolean;
  language: string;
  domain: string;
  threshold_profile: string;
  detector_version: string;
  model_version?: string | null;
  duration_seconds?: number | null;
  academic_score_effect: number;
  disclaimer: string;
  recommendation: string;
  warning_reasons: string[];
  eligibility: EligibilitySummary;
  aggregate_metrics: Record<string, number>;
  section_profiles: SectionStyleProfile[];
  segments: SegmentSignalDetail[];
  instructor_notes: InstructorIntegrityNote[];
  created_at?: string | null;
}

export interface InstructorNotesResponse {
  submission_id: string;
  instructor_notes: InstructorIntegrityNote[];
}
