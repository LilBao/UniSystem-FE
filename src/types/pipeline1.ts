export type ScoringMethod = 'zero_shot' | 'few_shot' | 'geval';
export type P1ResultStatus = 'succeeded' | 'requires_review' | 'failed';

export interface SingleScoreRun {
  run_index: number;
  raw_score: number;
  normalized_score: number;
  quality_band?: string | null;
  cot_steps: string[];
  rationale: string;
  strengths: string[];
  weaknesses: string[];
  cited_evidence: string[];
  improvement_suggestions: string[];
}

export interface CriterionScoringResult {
  criterion_id: string;
  criterion_code: string;
  criterion_title: string;
  weight: number;
  min_score: number;
  max_score: number;
  scoring_method: ScoringMethod | string;
  verdict: string;
  runs: SingleScoreRun[];
  mean_raw_score: number;
  mean_normalized_score: number;
  quality_band?: string | null;
  variance: number;
  std_dev: number;
  uncertainty_flag: boolean;
  consensus_rationale: string;
  strengths: string[];
  weaknesses: string[];
  cited_evidence: string[];
  improvement_suggestions: string[];
}

export interface Pipeline1DetailResult {
  submission_id: string;
  rubric_version_id: string;
  pipeline_run_id: string;
  status: P1ResultStatus | string;
  scoring_method: ScoringMethod | string;
  total_raw_score: number;
  total_max_score: number;
  total_normalized_score: number;
  mean_variance: number;
  requires_human_review: boolean;
  executive_summary: string;
  model_version?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  duration_seconds?: number | null;
  criteria_results: CriterionScoringResult[];
}

export interface Pipeline1Config {
  scoring_method?: ScoringMethod;
}

