'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  FileText,
  CheckCircle,
  AlertTriangle,
  MessageSquare,
  Check,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  MapPin,
  GripVertical,
  X,
  Highlighter,
  ListChecks,
  Minus,
  Plus,
  Sparkles,
  Lightbulb,
  RefreshCw,
  Loader2,
  AlertCircle,
  Activity,
  HelpCircle,
  Copy,
  Trash2,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { EvaluationSubNav } from '@/components/layout/EvaluationSubNav';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
  PdfEvidenceViewer,
  PdfJumpRequest,
  PdfHighlightTarget,
} from '@/components/evaluation/PdfEvidenceViewer';
import {
  pipelineService,
  submissionService,
  projectService,
  groupService,
} from '@/services';
import {
  CriterionEvidenceItem,
  CriterionScoringResult,
  Pipeline1DetailResult,
} from '@/types';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface UiEvidenceItem extends PdfHighlightTarget {
  blockType: string;
  relevanceScore?: number | null;
}

interface UiCriterionItem {
  id: string;
  code: string;
  title: string;
  weightPercent: number;
  score: number;
  aiMeanScore: number;
  maxScore: number;
  qualityBand: string;
  verdict: string;
  variance: number;
  uncertaintyFlag: boolean;
  rationale: string;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  runScores: number[];
  evidences: UiEvidenceItem[];
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<tr[^>]*>/gi, ' ')
    .replace(/<\/t[dh]>/gi, ' · ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s*·\s*·\s*/g, ' · ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripConsensusPrefix(text: string): string {
  const cleaned = text.replace(/^Đánh giá đồng thuận[^\n]*:\s*\n?/i, '').trim();
  return cleaned || text.trim();
}

function dedupeBullets(items: string[], limit = 4): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const cleaned = raw.trim().replace(/\.$/, '');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) continue;
    // Skip near-duplicates where one is already a prefix of another
    let duplicate = false;
    for (const prev of seen) {
      if (prev.includes(key) || key.includes(prev)) {
        duplicate = true;
        break;
      }
    }
    if (duplicate) continue;
    seen.add(key);
    out.push(raw.trim());
    if (out.length >= limit) break;
  }
  return out;
}

function parseCitedEvidenceString(raw: string): { page: number | null; section: string } {
  const pageMatch = raw.match(/Trang\s*(\d+)/i);
  const page = pageMatch ? Number(pageMatch[1]) : null;
  const secMatch = raw.match(/Mục:\s*([^\]|)]+)/i);
  let section = secMatch ? secMatch[1].trim() : raw.replace(/^\[|\]$/g, '').trim();
  section = section.replace(/^(Bằng chứng\s*\[[^\]]+\]\s*\(?)/i, '').trim();
  return { page, section };
}

function getEvidenceTone(
  score: number,
  uncertaintyFlag: boolean
): 'positive' | 'warning' | 'issue' {
  if (score < 5.0) return 'issue';
  if (score < 7.0 || uncertaintyFlag) return 'warning';
  return 'positive';
}

function buildEvidencesForCriterion(crit: CriterionScoringResult): UiEvidenceItem[] {
  const tone = getEvidenceTone(crit.mean_raw_score, crit.uncertainty_flag);
  const rawItems: CriterionEvidenceItem[] = crit.evidence_items || [];
  const results: UiEvidenceItem[] = [];
  const usedKeys = new Set<string>();

  const pushEvidence = (
    page: number,
    section: string,
    quote: string,
    blockType: string,
    relevanceScore?: number | null
  ) => {
    const normSec = section.toLowerCase().trim();
    const key = `${page}:${normSec.slice(0, 32)}`;
    if (usedKeys.has(key)) return;
    usedKeys.add(key);
    results.push({
      id: `${crit.criterion_id}-ev-${results.length + 1}`,
      page,
      label: section || `Trang ${page}`,
      section: section ? `${section} (Trang ${page})` : `Trang ${page}`,
      quote: stripHtmlTags(quote).slice(0, 360),
      type: tone,
      blockType,
      relevanceScore,
    });
  };

  // 1. Prioritize evidences explicitly cited by the LLM and match them with real DB text_snapshot
  for (const cited of crit.cited_evidence || []) {
    const { page, section } = parseCitedEvidenceString(cited);
    if (!page || page < 1) continue;

    const matchedDb = rawItems.find(
      (item) =>
        item.page_no === page &&
        item.section_title &&
        section &&
        (item.section_title.toLowerCase().includes(section.toLowerCase().slice(0, 14)) ||
          section.toLowerCase().includes(item.section_title.toLowerCase().slice(0, 14)))
    ) || rawItems.find((item) => item.page_no === page && item.text.trim().length > 25);

    pushEvidence(
      page,
      matchedDb?.section_title || section,
      matchedDb?.text || section || cited,
      matchedDb?.block_type || 'text',
      matchedDb?.relevance_score
    );
    if (results.length >= 4) break;
  }

  // 2. Fill up to 4 items from top retrieved evidence_items with valid page numbers
  for (const item of rawItems) {
    if (results.length >= 4) break;
    if (!item.page_no || item.page_no < 1) continue;
    if (item.text.trim().length < 20) continue;
    pushEvidence(
      item.page_no,
      item.section_title || `Trang ${item.page_no}`,
      item.text,
      item.block_type || 'text',
      item.relevance_score
    );
  }

  return results;
}

function mapPipeline1ToUiCriteria(detail: Pipeline1DetailResult): UiCriterionItem[] {
  return detail.criteria_results.map((c) => ({
    id: c.criterion_id,
    code: c.criterion_code,
    title: c.criterion_title,
    weightPercent: Math.round(Number(c.weight) * 1000) / 10,
    score: Number(c.mean_raw_score.toFixed(1)),
    aiMeanScore: c.mean_raw_score,
    maxScore: c.max_score || 10,
    qualityBand: c.quality_band || (c.mean_raw_score >= 7.0 ? 'good' : 'average'),
    verdict: c.verdict || 'PASS',
    variance: c.variance,
    uncertaintyFlag: c.uncertainty_flag,
    rationale: stripConsensusPrefix(c.consensus_rationale || ''),
    strengths: dedupeBullets(c.strengths || [], 4),
    weaknesses: dedupeBullets(c.weaknesses || [], 4),
    suggestions: dedupeBullets(c.improvement_suggestions || [], 3),
    runScores: (c.runs || []).map((r) => r.raw_score),
    evidences: buildEvidencesForCriterion(c),
  }));
}

function getRankLabel(score: number): string {
  if (score >= 8.5) return 'Xuất sắc';
  if (score >= 7.0) return 'Khá – Tốt';
  if (score >= 5.0) return 'Trung bình';
  return 'Cần cải thiện';
}

function EvaluationDetailMinimal() {
  const params = useParams();
  const routeId = typeof params?.id === 'string' ? params.id : '';
  const targetSubmissionId = UUID_REGEX.test(routeId) ? routeId : '';

  // Live Pipeline 1 & Submission Metadata State
  const [loading, setLoading] = useState(true);
  const [runningP1, setRunningP1] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [p1Result, setP1Result] = useState<Pipeline1DetailResult | null>(null);
  const [criteriaList, setCriteriaList] = useState<UiCriterionItem[]>([]);
  const [hasManualScoreEdit, setHasManualScoreEdit] = useState(false);

  const [meta, setMeta] = useState<{
    projectTitle: string;
    groupName: string;
    attemptNo: number;
    pdfTotalPages: number;
  }>({
    projectTitle: 'Đang tải thông tin đề án...',
    groupName: 'Đang tải...',
    attemptNo: 1,
    pdfTotalPages: 1,
  });

  // UI view state
  const [activeTab, setActiveTab] = useState<'grading' | 'defense' | 'summary'>('grading');
  const [criterionFilter, setCriterionFilter] = useState<'all' | 'review' | 'good'>('all');
  const [expandedCriterionId, setExpandedCriterionId] = useState<string | null>(null);
  const [copiedQuestionIdx, setCopiedQuestionIdx] = useState<number | null>(null);

  // Defense questions interactive state
  const [generatingQuestions, setGeneratingQuestions] = useState(false);
  const [questionTargetCrit, setQuestionTargetCrit] = useState<string>('');
  const [isAddQuestionModalOpen, setIsAddQuestionModalOpen] = useState(false);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [manualQuestion, setManualQuestion] = useState({
    topic: '',
    related_criterion_code: '',
    page_no: '',
    question: '',
    expected_points: '',
  });

  // Approval & instructor comment
  const [isApproved, setIsApproved] = useState(false);
  const [isCommentModalOpen, setIsCommentModalOpen] = useState(false);
  const [teacherComment, setTeacherComment] = useState('');

  // Full-screen Split PDF & Evidence Highlight Workspace
  const [isPdfOverlayOpen, setIsPdfOverlayOpen] = useState(false);
  const [currentPdfPage, setCurrentPdfPage] = useState<number>(4);
  const [jumpRequest, setJumpRequest] = useState<PdfJumpRequest | null>(null);
  const [activeCriterionId, setActiveCriterionId] = useState<string | null>(null);
  const [activeEvidence, setActiveEvidence] = useState<UiEvidenceItem | null>(null);
  const [highlightEnabled, setHighlightEnabled] = useState<boolean>(true);

  // Resizable split pane
  const [leftPanePercent, setLeftPanePercent] = useState<number>(58);
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  const loadEvaluationData = useCallback(async () => {
    if (!targetSubmissionId) {
      setLoading(false);
      setLoadError('Mã bài nộp không hợp lệ.');
      return;
    }
    setLoading(true);
    setLoadError(null);
    setHasManualScoreEdit(false);
    try {
      const [subRes, p1Res] = await Promise.all([
        submissionService.getSubmissionDetail(targetSubmissionId).catch(() => null),
        pipelineService.getPipeline1Results(targetSubmissionId).catch(() => null),
      ]);

      let maxEvidencePage = 1;
      if (p1Res && p1Res.criteria_results && p1Res.criteria_results.length > 0) {
        setP1Result(p1Res);
        const mapped = mapPipeline1ToUiCriteria(p1Res);
        setCriteriaList(mapped);
        setTeacherComment((prev) => prev || p1Res.executive_summary || '');
        for (const c of mapped) {
          for (const ev of c.evidences) {
            if (ev.page > maxEvidencePage) maxEvidencePage = ev.page;
          }
        }
        if (mapped[0]) {
          setActiveCriterionId(mapped[0].id);
          setActiveEvidence(mapped[0].evidences[0] || null);
        }
      } else {
        setP1Result(null);
        setCriteriaList([]);
      }

      if (subRes) {
        let projectTitle = `Bài nộp ${targetSubmissionId.slice(0, 8)}`;
        let groupName = 'Nhóm sinh viên';
        try {
          const [proj, groupsRes] = await Promise.all([
            projectService.getProject(subRes.project_id).catch(() => null),
            groupService.listGroups(subRes.project_id).catch(() => null),
          ]);
          if (proj?.title) projectTitle = proj.title;
          const grp = groupsRes?.items.find((g) => g.id === subRes.group_id);
          if (grp?.name) groupName = grp.name;
        } catch {
          // keep fallback metadata
        }
        setMeta({
          projectTitle,
          groupName,
          attemptNo: subRes.attempt_no || 1,
          pdfTotalPages: maxEvidencePage,
        });
      }
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải kết quả đánh giá Pipeline 1.'
      );
    } finally {
      setLoading(false);
    }
  }, [targetSubmissionId]);

  useEffect(() => {
    loadEvaluationData();
  }, [loadEvaluationData]);

  const handleRunPipeline1 = async (forceRerun = false) => {
    setRunningP1(true);
    setLoadError(null);
    try {
      await pipelineService.runPipeline1(targetSubmissionId, {
        scoring_method: 'geval',
        force_rerun: forceRerun,
      });
      await loadEvaluationData();
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Không thể chạy Pipeline 1. Vui lòng kiểm tra Backend và Ollama/LLM.'
      );
    } finally {
      setRunningP1(false);
    }
  };

  const handleCopyQuestion = (idx: number, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedQuestionIdx(idx);
    setTimeout(() => setCopiedQuestionIdx(null), 1800);
  };

  const handleGenerateMoreQuestions = async () => {
    setGeneratingQuestions(true);
    setLoadError(null);
    try {
      const res = await pipelineService.generateMoreDefenseQuestions(targetSubmissionId, {
        count: 3,
        criterion_code: questionTargetCrit || null,
      });
      setP1Result((prev) =>
        prev ? { ...prev, defense_questions: res.defense_questions } : prev
      );
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể sinh thêm câu hỏi phản biện.'
      );
    } finally {
      setGeneratingQuestions(false);
    }
  };

  const handleAddManualQuestion = async () => {
    if (!manualQuestion.topic.trim() || !manualQuestion.question.trim()) return;
    setSavingQuestion(true);
    setLoadError(null);
    try {
      const pageNum = manualQuestion.page_no.trim()
        ? Number(manualQuestion.page_no.trim())
        : null;
      const res = await pipelineService.addManualDefenseQuestion(targetSubmissionId, {
        topic: manualQuestion.topic.trim(),
        related_criterion_code: manualQuestion.related_criterion_code || null,
        page_no: pageNum && pageNum > 0 ? pageNum : null,
        question: manualQuestion.question.trim(),
        expected_points: manualQuestion.expected_points.trim(),
      });
      setP1Result((prev) =>
        prev ? { ...prev, defense_questions: res.defense_questions } : prev
      );
      setIsAddQuestionModalOpen(false);
      setManualQuestion({
        topic: '',
        related_criterion_code: '',
        page_no: '',
        question: '',
        expected_points: '',
      });
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể lưu câu hỏi phản biện.'
      );
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (idx: number) => {
    setLoadError(null);
    try {
      const res = await pipelineService.deleteDefenseQuestion(targetSubmissionId, idx);
      setP1Result((prev) =>
        prev ? { ...prev, defense_questions: res.defense_questions } : prev
      );
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể xóa câu hỏi phản biện.'
      );
    }
  };

  const calculatedTotalScore = useMemo(() => {
    if (criteriaList.length === 0) return 0;
    if (!hasManualScoreEdit && typeof p1Result?.total_raw_score === 'number') {
      return Number(p1Result.total_raw_score.toFixed(2));
    }
    const totalWeight = criteriaList.reduce((acc, item) => acc + item.weightPercent, 0) || 100;
    const sum = criteriaList.reduce(
      (acc, item) => acc + item.score * (item.weightPercent / totalWeight),
      0
    );
    return Number(sum.toFixed(2));
  }, [criteriaList, hasManualScoreEdit, p1Result]);

  const dynamicChapters = useMemo(() => {
    const seen = new Map<string, number>();
    for (const c of criteriaList) {
      for (const ev of c.evidences) {
        const title = (ev.section || ev.label || '').trim();
        if (!title) continue;
        const existing = seen.get(title);
        if (existing === undefined || ev.page < existing) {
          seen.set(title, ev.page);
        }
      }
    }
    return Array.from(seen.entries())
      .map(([title, page]) => ({ title, page }))
      .sort((a, b) => a.page - b.page)
      .slice(0, 20);
  }, [criteriaList]);

  const needReviewCount = useMemo(
    () => criteriaList.filter((c) => c.uncertaintyFlag || c.score < 7.0).length,
    [criteriaList]
  );

  const filteredCriteria = useMemo(() => {
    return criteriaList.filter((c) => {
      const needsAttention = c.uncertaintyFlag || c.score < 7.0;
      if (criterionFilter === 'review') return needsAttention;
      if (criterionFilter === 'good') return !needsAttention;
      return true;
    });
  }, [criteriaList, criterionFilter]);

  const handleUpdateCriterionScore = (criterionId: string, newScore: number) => {
    const clamped = Math.max(0, Math.min(10, Number(newScore.toFixed(1))));
    setHasManualScoreEdit(true);
    setCriteriaList((prev) =>
      prev.map((c) => (c.id === criterionId ? { ...c, score: clamped } : c))
    );
  };

  const triggerPdfJump = useCallback((page: number, evidenceId?: string) => {
    setCurrentPdfPage(page);
    setJumpRequest({ page, evidenceId, nonce: Date.now() + Math.random() });
  }, []);

  const openPdfAtEvidence = useCallback(
    (criterion: UiCriterionItem, evidence?: UiEvidenceItem) => {
      const targetEv = evidence || criterion.evidences[0] || null;
      const targetPage = targetEv ? targetEv.page : 1;
      setActiveCriterionId(criterion.id);
      setActiveEvidence(targetEv);
      setHighlightEnabled(true);
      setIsPdfOverlayOpen(true);
      triggerPdfJump(targetPage, targetEv?.id);
    },
    [triggerPdfJump]
  );

  // Drag split bar
  useEffect(() => {
    if (!isDraggingSplit) return;
    const handleMouseMove = (e: MouseEvent) => {
      if (!splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const rawPercent = ((e.clientX - rect.left) / rect.width) * 100;
      setLeftPanePercent(Number(Math.max(30, Math.min(72, rawPercent)).toFixed(1)));
    };
    const handleMouseUp = () => setIsDraggingSplit(false);

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingSplit]);

  // Lock background scroll & Escape shortcut when PDF overlay is open
  useEffect(() => {
    if (!isPdfOverlayOpen) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPdfOverlayOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isPdfOverlayOpen]);

  // Hero Score Ring geometry (88x88)
  const ringRadius = 36;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (calculatedTotalScore / 10) * ringCircumference;

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC] min-h-screen">
      <Topbar
        breadcrumbs={[
          { label: 'Danh sách bài đánh giá', href: '/overview' },
          { label: meta.projectTitle },
        ]}
      />

      <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* 1. Compact Header (synchronized with P2, P3, P4) */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Link
              href="/overview"
              className="mt-0.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors shrink-0"
              title="Quay lại danh sách bài đánh giá"
            >
              <ChevronLeft className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                {meta.projectTitle}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 mt-0.5">
                <span className="font-medium text-slate-700">{meta.groupName}</span>
                <span>·</span>
                <span>Lần nộp #{meta.attemptNo}</span>
                {p1Result?.model_version && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="w-3 h-3 text-slate-400" />
                      {p1Result.model_version}
                    </span>
                  </>
                )}
                {typeof p1Result?.duration_seconds === 'number' && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {p1Result.duration_seconds.toFixed(1)}s
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsCommentModalOpen(true)}
              icon={<MessageSquare className="w-3.5 h-3.5" />}
            >
              Nhận xét
            </Button>

            {criteriaList.length > 0 && (
              <Button
                variant={isApproved ? 'secondary' : 'primary'}
                size="sm"
                onClick={() => setIsApproved(true)}
                icon={<CheckCircle className="w-3.5 h-3.5" />}
              >
                {isApproved
                  ? `Đã duyệt · ${calculatedTotalScore.toFixed(2)}`
                  : `Duyệt điểm · ${calculatedTotalScore.toFixed(2)}`}
              </Button>
            )}
          </div>
        </header>

        {/* Sub-navigation across Evaluation modules */}
        <Suspense fallback={<div className="h-10 bg-slate-100 rounded-xl animate-pulse" />}>
          <EvaluationSubNav evaluationId={targetSubmissionId} />
        </Suspense>

        {/* Error Alert */}
        {loadError && (
          <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-xs text-red-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setLoadError(null)}
              className="p-1 rounded hover:bg-red-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-28 rounded-2xl bg-slate-200/70" />
            <div className="h-96 rounded-2xl bg-slate-200/60" />
          </div>
        ) : !p1Result || criteriaList.length === 0 ? (
          /* Empty State when submission has not been scored by Pipeline 1 yet */
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#EBF8F2] text-[#0F5B46] flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-base font-bold text-slate-900">
                Chưa có kết quả chấm điểm Pipeline 1
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Bài nộp này chưa chạy đánh giá Rubric G-EVAL hoặc chưa hoàn tất Layer 1. Bạn có thể kích hoạt chấm điểm ngay bên dưới.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3">
              <Button
                variant="primary"
                size="md"
                disabled={runningP1}
                onClick={() => handleRunPipeline1(false)}
                icon={
                  runningP1 ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )
                }
              >
                {runningP1 ? 'Đang chấm điểm G-EVAL...' : 'Chạy đánh giá Pipeline 1'}
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={loadEvaluationData}
                icon={<RefreshCw className="w-4 h-4" />}
              >
                Tải lại
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* 2. Hero Score Card (Refined Emerald Gradient + Glass KPIs) */}
            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F5B46] via-[#0D4E3C] to-[#083528] text-white p-5 sm:p-6 shadow-md">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full bg-emerald-400/15 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-teal-300/10 blur-3xl"
              />

              <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                {/* Left: Score Ring + Rank + Status */}
                <div className="flex items-center gap-5 min-w-0">
                  <div className="relative w-[88px] h-[88px] flex items-center justify-center shrink-0">
                    <svg className="w-[88px] h-[88px] -rotate-90" viewBox="0 0 88 88">
                      <circle
                        cx="44"
                        cy="44"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(255,255,255,0.16)"
                        strokeWidth="7"
                      />
                      <circle
                        cx="44"
                        cy="44"
                        r={ringRadius}
                        fill="none"
                        stroke={calculatedTotalScore >= 7.0 ? '#6EE7B7' : '#FCD34D'}
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="transition-all duration-300"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-extrabold tracking-tight leading-none text-white">
                        {calculatedTotalScore.toFixed(2)}
                      </span>
                      <span className="text-[11px] font-medium text-emerald-200/80 mt-0.5">
                        / 10
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xl font-bold tracking-tight text-white">
                        {getRankLabel(calculatedTotalScore)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          isApproved
                            ? 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40'
                            : p1Result.requires_human_review
                              ? 'bg-amber-400/20 text-amber-100 border-amber-300/40'
                              : 'bg-white/15 text-white border-white/25'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isApproved
                              ? 'bg-emerald-300'
                              : p1Result.requires_human_review
                                ? 'bg-amber-300'
                                : 'bg-white'
                          }`}
                        />
                        {isApproved
                          ? 'Đã phê duyệt'
                          : p1Result.requires_human_review
                            ? 'Cần GV xem xét'
                            : 'Đề xuất G-EVAL'}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-100/80">
                      Đánh giá {p1Result.scoring_method.toUpperCase()} · {criteriaList.length} tiêu
                      chí
                      {p1Result.model_version ? ` · ${p1Result.model_version}` : ''}
                    </p>
                  </div>
                </div>

                {/* Right: 3 Clean Metric Tiles + Primary PDF Action */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 shrink-0">
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('grading');
                        setCriterionFilter((prev) => (prev === 'good' ? 'all' : 'good'));
                      }}
                      className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2.5 text-center transition-colors cursor-pointer"
                    >
                      <div className="text-base font-bold text-white leading-tight">
                        {criteriaList.length - needReviewCount}/{criteriaList.length}
                      </div>
                      <div className="text-[11px] text-emerald-100/80 mt-0.5 whitespace-nowrap">
                        Đạt ổn định
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('grading');
                        setCriterionFilter((prev) => (prev === 'review' ? 'all' : 'review'));
                      }}
                      className={`rounded-xl border px-3.5 py-2.5 text-center transition-colors cursor-pointer ${
                        needReviewCount > 0
                          ? 'bg-amber-400/15 hover:bg-amber-400/25 border-amber-300/30'
                          : 'bg-white/10 hover:bg-white/15 border-white/15'
                      }`}
                    >
                      <div
                        className={`text-base font-bold leading-tight ${
                          needReviewCount > 0 ? 'text-amber-200' : 'text-white'
                        }`}
                      >
                        {needReviewCount} mục
                      </div>
                      <div className="text-[11px] text-emerald-100/85 mt-0.5 whitespace-nowrap">
                        Cần lưu ý
                      </div>
                    </button>

                    <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-center">
                      <div className="text-base font-bold text-white leading-tight">
                        {p1Result.mean_variance.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-emerald-100/80 mt-0.5 whitespace-nowrap">
                        Phương sai
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openPdfAtEvidence(criteriaList[0], criteriaList[0].evidences[0])}
                    className="px-4 py-3 rounded-xl bg-white hover:bg-emerald-50 text-[#0F5B46] font-semibold text-xs sm:text-sm shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>Đối chiếu PDF song song</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Clean Dedicated Segmented Tab Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-xl bg-slate-200/70 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setActiveTab('grading')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'grading'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5 text-[#0F5B46]" />
                  Chấm điểm ({criteriaList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('defense')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'defense'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#0F5B46]" />
                  Phản biện ({p1Result.defense_questions?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('summary')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'summary'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#0F5B46]" />
                  Tổng quan AI
                </button>
              </div>
            </div>

            {/* 3. Main Focused Workspace */}
            {activeTab === 'grading' ? (
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                {/* Minimal Filter Bar */}
                <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setCriterionFilter('all')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        criterionFilter === 'all'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Tất cả ({criteriaList.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCriterionFilter('review')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        criterionFilter === 'review'
                          ? 'bg-amber-600 text-white'
                          : 'text-amber-700 hover:bg-amber-50'
                      }`}
                    >
                      Cần xem xét ({needReviewCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCriterionFilter('good')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        criterionFilter === 'good'
                          ? 'bg-[#0F5B46] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Đạt tốt ({criteriaList.length - needReviewCount})
                    </button>
                  </div>

                  <span className="text-[11px] text-slate-400">
                    Bấm <b>Chi tiết</b> ở từng tiêu chí để xem nhận xét &amp; bằng chứng PDF
                  </span>
                </div>

                {/* Ultra-clean Compact Criteria Rows (Title + Score + Chi tiết button only) */}
                <div className="divide-y divide-slate-100">
                  {filteredCriteria.map((c) => {
                    const needsAttention = c.uncertaintyFlag || c.score < 7.0;
                    const isExpanded = expandedCriterionId === c.id;

                    return (
                      <div
                        key={c.id}
                        className={`px-5 py-3.5 transition-colors ${
                          isExpanded
                            ? 'bg-slate-50/70'
                            : needsAttention
                              ? 'bg-amber-50/15 hover:bg-amber-50/35'
                              : 'hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          {/* Left: Only Code + Criterion Title + Weight + optional quiet warning */}
                          <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
                            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 shrink-0">
                              {c.code}
                            </span>
                            <h2 className="text-sm font-semibold text-slate-900 truncate">
                              {c.title}
                            </h2>
                            <span className="text-[11px] text-slate-400 font-medium shrink-0">
                              {c.weightPercent}%
                            </span>
                            {c.uncertaintyFlag && (
                              <span
                                title={`3 lượt G-EVAL: ${c.runScores.join(' · ')} (phương sai ${c.variance.toFixed(2)})`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100/80 text-amber-800 text-[10px] font-semibold shrink-0"
                              >
                                <Activity className="w-3 h-3" />
                                Dao động
                              </span>
                            )}
                          </div>

                          {/* Right: Quick Score Stepper + Chi tiết toggle button */}
                          <div className="flex items-center justify-end gap-2.5 shrink-0">
                            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateCriterionScore(c.id, c.score - 0.5)
                                }
                                className="p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                                title="Giảm 0.5 điểm"
                                aria-label={`Giảm điểm ${c.title}`}
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <div className="w-14 text-center">
                                <span
                                  className={`text-sm font-extrabold ${
                                    needsAttention ? 'text-amber-700' : 'text-[#0F5B46]'
                                  }`}
                                >
                                  {c.score.toFixed(1)}
                                </span>
                                <span className="text-[10px] text-slate-400">/10</span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateCriterionScore(c.id, c.score + 0.5)
                                }
                                className="p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                                title="Tăng 0.5 điểm"
                                aria-label={`Tăng điểm ${c.title}`}
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCriterionId((prev) => (prev === c.id ? null : c.id))
                              }
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                isExpanded
                                  ? 'bg-[#0F5B46] text-white border-[#0F5B46]'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#0F5B46] hover:text-[#0F5B46]'
                              }`}
                            >
                              <span>{isExpanded ? 'Thu gọn' : 'Chi tiết'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Progressive Disclosure: Revealed ONLY when instructor clicks "Chi tiết" */}
                        {isExpanded && (
                          <div className="mt-3.5 pt-3.5 border-t border-slate-200/70 space-y-3.5 text-xs animate-in fade-in duration-150">
                            {/* Rationale */}
                            <p className="text-slate-700 leading-relaxed bg-white p-3.5 rounded-xl border border-slate-200/80">
                              {c.rationale}
                            </p>

                            {/* 3 G-EVAL runs + Clickable PDF Evidences */}
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                              {c.evidences.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1 mr-1">
                                    <Highlighter className="w-3.5 h-3.5 text-emerald-600" />
                                    Bằng chứng PDF:
                                  </span>
                                  {c.evidences.map((ev) => {
                                    const chipTone =
                                      ev.type === 'issue'
                                        ? 'bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border-rose-200'
                                        : ev.type === 'warning'
                                          ? 'bg-amber-50 hover:bg-amber-600 text-amber-800 hover:text-white border-amber-200'
                                          : 'bg-[#EBF8F2] hover:bg-[#0F5B46] text-[#0F5B46] hover:text-white border-emerald-200/80';
                                    return (
                                      <button
                                        key={ev.id}
                                        type="button"
                                        onClick={() => openPdfAtEvidence(c, ev)}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${chipTone}`}
                                      >
                                        <MapPin className="w-3 h-3 shrink-0" />
                                        <span>Trang {ev.page}</span>
                                        <span className="font-normal opacity-80 hidden sm:inline max-w-[180px] truncate">
                                          · {ev.label}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}

                              {c.runScores.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                  <span className="font-medium text-slate-600">G-EVAL:</span>
                                  {c.runScores.map((rs, idx) => (
                                    <span
                                      key={idx}
                                      className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-mono font-semibold"
                                    >
                                      L{idx + 1}: {rs.toFixed(1)}
                                    </span>
                                  ))}
                                  <span>· σ²={c.variance.toFixed(2)}</span>
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {c.strengths.length > 0 && (
                                <div className="rounded-xl bg-emerald-50/50 border border-emerald-200/70 p-3 space-y-1">
                                  <div className="font-semibold text-emerald-900 flex items-center gap-1.5">
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    Điểm đạt
                                  </div>
                                  <ul className="space-y-1 text-slate-700 list-disc list-inside leading-relaxed">
                                    {c.strengths.map((s, i) => (
                                      <li key={i}>{s}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {c.weaknesses.length > 0 && (
                                <div className="rounded-xl bg-amber-50/50 border border-amber-200/70 p-3 space-y-1">
                                  <div className="font-semibold text-amber-900 flex items-center gap-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                    Cần lưu ý
                                  </div>
                                  <ul className="space-y-1 text-slate-700 list-disc list-inside leading-relaxed">
                                    {c.weaknesses.map((w, i) => (
                                      <li key={i}>{w}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>

                            {c.suggestions.length > 0 && (
                              <div className="rounded-xl bg-sky-50/50 border border-sky-200/70 p-3 space-y-1">
                                <div className="font-semibold text-sky-900 flex items-center gap-1.5">
                                  <Lightbulb className="w-3.5 h-3.5 text-sky-600" />
                                  Gợi ý cải thiện
                                </div>
                                <ul className="space-y-1 text-slate-700 list-disc list-inside leading-relaxed">
                                  {c.suggestions.map((sg, i) => (
                                    <li key={i}>{sg}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : activeTab === 'defense' ? (
              /* Defense Questions Tab: AI-generated + On-demand + Manual instructor questions */
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-[#0F5B46]" />
                      Gợi ý câu hỏi phản biện &amp; vấn đáp (
                      {p1Result.defense_questions?.length || 0})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Sinh nhanh thêm câu hỏi mới theo tiêu chí bất kỳ hoặc tự thêm câu hỏi riêng của giảng viên.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Chọn tiêu chí trọng tâm khi tạo thêm câu hỏi"
                      value={questionTargetCrit}
                      onChange={(e) => setQuestionTargetCrit(e.target.value)}
                      className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:border-[#0F5B46] cursor-pointer"
                    >
                      <option value="">Tất cả tiêu chí</option>
                      {criteriaList.map((c) => (
                        <option key={c.id} value={c.code}>
                          {c.code} · {c.title.slice(0, 28)}
                        </option>
                      ))}
                    </select>

                    <Button
                      variant="primary"
                      size="sm"
                      disabled={generatingQuestions || runningP1}
                      onClick={handleGenerateMoreQuestions}
                      icon={
                        generatingQuestions ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )
                      }
                    >
                      {generatingQuestions ? 'Đang sinh câu hỏi...' : '+ Gợi ý thêm 3 câu'}
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      disabled={generatingQuestions}
                      onClick={() => setIsAddQuestionModalOpen(true)}
                      icon={<Plus className="w-3.5 h-3.5" />}
                    >
                      Tự thêm
                    </Button>
                  </div>
                </div>

                {!p1Result.defense_questions || p1Result.defense_questions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    Chưa có câu hỏi phản biện. Hãy bấm &quot;+ Gợi ý thêm 3 câu&quot; để AI tạo ngay.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {p1Result.defense_questions.map((q, idx) => {
                      const matchedCrit = criteriaList.find(
                        (c) =>
                          q.related_criterion_code &&
                          c.code.toUpperCase() === q.related_criterion_code.toUpperCase()
                      );
                      const targetPage = q.page_no || matchedCrit?.evidences[0]?.page || null;

                      return (
                        <div
                          key={`${q.related_criterion_code || 'q'}-${idx}`}
                          className="group p-4 rounded-xl border border-slate-200/80 hover:border-[#0F5B46]/50 transition-colors space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-[#0F5B46] text-white text-[11px] font-bold">
                                #{idx + 1}
                              </span>
                              {q.related_criterion_code && (
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                                  {q.related_criterion_code}
                                </span>
                              )}
                              <span className="text-xs font-bold text-slate-900">{q.topic}</span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {targetPage && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (matchedCrit) {
                                      const matchedEv =
                                        matchedCrit.evidences.find((e) => e.page === targetPage) ||
                                        matchedCrit.evidences[0];
                                      openPdfAtEvidence(matchedCrit, matchedEv);
                                    } else {
                                      setHighlightEnabled(true);
                                      setIsPdfOverlayOpen(true);
                                      triggerPdfJump(targetPage);
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#EBF8F2] hover:bg-[#0F5B46] text-[#0F5B46] hover:text-white text-[11px] font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <MapPin className="w-3 h-3" />
                                  Tr.{targetPage}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleCopyQuestion(idx, q.question)}
                                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-medium transition-colors inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                                {copiedQuestionIdx === idx ? 'Đã chép' : 'Chép'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteQuestion(idx)}
                                title="Xóa câu hỏi này"
                                aria-label={`Xóa câu hỏi ${idx + 1}`}
                                className="p-1 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <p className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed">
                            “{q.question}”
                          </p>

                          {q.expected_points && (
                            <p className="text-[11px] text-slate-500 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100 leading-relaxed">
                              <strong className="text-slate-700">Ý kỳ vọng SV làm rõ: </strong>
                              {q.expected_points}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : (
              /* Secondary Tab: Structured AI Overview + Key Strengths/Weaknesses + 10-Criteria Bar */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Executive Summary + Key Highlights */}
                <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#0F5B46]" />
                      Nhận xét tổng quan từ Pipeline 1
                    </h2>
                    {p1Result.duration_seconds != null && (
                      <span className="text-[11px] text-slate-400">
                        {p1Result.model_version} · {Math.round(p1Result.duration_seconds)}s
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {p1Result.executive_summary}
                  </p>

                  {((p1Result.key_strengths && p1Result.key_strengths.length > 0) ||
                    (p1Result.key_weaknesses && p1Result.key_weaknesses.length > 0)) && (
                    <div className="grid grid-cols-1 gap-3 pt-2 border-t border-slate-100 text-xs">
                      {p1Result.key_strengths && p1Result.key_strengths.length > 0 && (
                        <div className="rounded-xl bg-emerald-50/50 border border-emerald-200/70 p-3 space-y-1">
                          <div className="font-semibold text-emerald-900 flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            Điểm sáng nổi bật
                          </div>
                          <ul className="space-y-1 text-slate-700 list-disc list-inside leading-relaxed">
                            {p1Result.key_strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {p1Result.key_weaknesses && p1Result.key_weaknesses.length > 0 && (
                        <div className="rounded-xl bg-amber-50/50 border border-amber-200/70 p-3 space-y-1">
                          <div className="font-semibold text-amber-900 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            Điểm cần lưu ý nhất
                          </div>
                          <ul className="space-y-1 text-slate-700 list-disc list-inside leading-relaxed">
                            {p1Result.key_weaknesses.map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Compact 10-Criteria Score Chart */}
                <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-3.5">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Phân bổ điểm theo từng tiêu chí Rubric
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Bấm vào tiêu chí bất kỳ để mở PDF và xem bằng chứng tương ứng.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {criteriaList.map((c) => {
                      const isLow = c.score < 7.0 || c.uncertaintyFlag;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => openPdfAtEvidence(c, c.evidences[0])}
                          className="w-full text-left p-2 rounded-xl hover:bg-slate-50 transition-colors space-y-1 cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-slate-800 group-hover:text-[#0F5B46] truncate">
                              <span className="font-mono font-bold text-slate-500 mr-1.5">
                                {c.code}
                              </span>
                              {c.title}
                            </span>
                            <span
                              className={`font-bold shrink-0 ${
                                isLow ? 'text-amber-700' : 'text-[#0F5B46]'
                              }`}
                            >
                              {c.score.toFixed(1)}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isLow ? 'bg-amber-500' : 'bg-[#0F5B46]'
                              }`}
                              style={{ width: `${(c.score / 10) * 100}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ==================================================================== */}
      {/* FULL-SCREEN SPLIT VIEW: CONTINUOUS PDF WITH LIVE HIGHLIGHT + GRADING */}
      {/* ==================================================================== */}
      {isPdfOverlayOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col w-screen h-screen overflow-hidden animate-in fade-in duration-150">
          {/* Minimalist Top Bar */}
          <div className="h-12 px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0 text-white">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsPdfOverlayOpen(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Quay lại</span>
              </button>
              <span className="text-xs font-semibold text-slate-200 truncate hidden sm:block">
                {meta.projectTitle}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="px-2.5 py-1 rounded-lg bg-emerald-950 border border-emerald-700/60 text-xs">
                <span className="text-emerald-300">Tổng: </span>
                <strong className="text-white">{calculatedTotalScore.toFixed(2)}</strong>
                <span className="text-emerald-400">/10</span>
              </div>

              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setIsApproved(true);
                  setIsPdfOverlayOpen(false);
                }}
                icon={<CheckCircle className="w-3.5 h-3.5" />}
              >
                Duyệt điểm
              </Button>

              <button
                type="button"
                onClick={() => setIsPdfOverlayOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Resizable Split Panes */}
          <div
            ref={splitContainerRef}
            className="flex-1 flex min-h-0 w-full relative select-none"
          >
            {/* Left Pane: Continuous Scrollable PDF Viewer with Live Highlighting */}
            <div style={{ width: `${leftPanePercent}%` }} className="h-full min-w-0">
              <PdfEvidenceViewer
                pdfUrl={`/api/v1/submissions/${targetSubmissionId}/report-pdf`}
                totalPages={meta.pdfTotalPages}
                currentPage={currentPdfPage}
                onPageChange={setCurrentPdfPage}
                jumpRequest={jumpRequest}
                chapters={dynamicChapters}
                activeEvidence={activeEvidence}
                highlightEnabled={highlightEnabled}
                onToggleHighlight={() => setHighlightEnabled((v) => !v)}
              />
            </div>

            {/* Slim Drag Resizer */}
            <div
              onMouseDown={() => setIsDraggingSplit(true)}
              title="Kéo để thay đổi tỷ lệ PDF / Bảng điểm"
              className={`w-2.5 h-full cursor-col-resize flex items-center justify-center transition-colors z-20 shrink-0 ${
                isDraggingSplit
                  ? 'bg-[#0F5B46] text-white'
                  : 'bg-slate-800 hover:bg-[#0F5B46] text-slate-400 hover:text-white'
              }`}
            >
              <GripVertical className="w-3.5 h-3.5" />
            </div>

            {/* Right Pane: Toggleable Accordion Criteria + Real Evidence Selector */}
            <div
              style={{ width: `${100 - leftPanePercent}%` }}
              className="h-full flex flex-col bg-[#F8FAFC] min-w-0 select-text"
            >
              {/* Right Header */}
              <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-bold text-slate-900">
                  Tiêu chí &amp; Bằng chứng (Pipeline 1)
                </span>
                <div className="flex items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setCriterionFilter('all')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      criterionFilter === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Tất cả ({criteriaList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCriterionFilter('review')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      criterionFilter === 'review'
                        ? 'bg-amber-600 text-white'
                        : 'text-amber-700 hover:bg-amber-50'
                    }`}
                  >
                    Lưu ý ({needReviewCount})
                  </button>
                </div>
              </div>

              {/* Accordion Criteria List (Click to expand, click again to collapse) */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                {filteredCriteria.map((criterion) => {
                  const isActiveCrit = activeCriterionId === criterion.id;
                  const needsAttention = criterion.uncertaintyFlag || criterion.score < 7.0;

                  return (
                    <div
                      key={criterion.id}
                      className={`rounded-xl border transition-all overflow-hidden ${
                        isActiveCrit
                          ? 'bg-white border-[#0F5B46] ring-2 ring-[#0F5B46]/12 shadow-xs'
                          : 'bg-white border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      {/* Criterion Compact Header Row */}
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (isActiveCrit) {
                            setActiveCriterionId(null);
                            return;
                          }
                          setActiveCriterionId(criterion.id);
                          const firstEv = criterion.evidences[0];
                          if (firstEv) {
                            setActiveEvidence(firstEv);
                            setHighlightEnabled(true);
                            triggerPdfJump(firstEv.page, firstEv.id);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveCriterionId(isActiveCrit ? null : criterion.id);
                          }
                        }}
                        className="px-3.5 py-3 flex items-center justify-between gap-2.5 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {isActiveCrit ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#0F5B46] shrink-0" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span
                            className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                              isActiveCrit
                                ? 'bg-[#0F5B46] text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {criterion.code}
                          </span>
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {criterion.title}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {criterion.weightPercent}%
                          </span>
                        </div>

                        {/* Compact Score Stepper */}
                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateCriterionScore(criterion.id, criterion.score - 0.5)
                            }
                            className="w-6 h-6 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
                            aria-label="Giảm 0.5"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`w-9 text-center text-xs font-extrabold ${
                              needsAttention ? 'text-amber-700' : 'text-[#0F5B46]'
                            }`}
                          >
                            {criterion.score.toFixed(1)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateCriterionScore(criterion.id, criterion.score + 0.5)
                            }
                            className="w-6 h-6 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
                            aria-label="Tăng 0.5"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Expanded Body: Fuller criterion details + Evidence cards */}
                      {isActiveCrit && (
                        <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-100 space-y-3 bg-slate-50/40 animate-in fade-in duration-150">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-medium">
                                Đóng góp:{' '}
                                <strong className="text-slate-800">
                                  {((criterion.score * criterion.weightPercent) / 100).toFixed(2)}đ
                                </strong>
                              </span>
                              {criterion.runScores.length > 0 && (
                                <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-mono">
                                  G-EVAL: {criterion.runScores.map((r) => r.toFixed(1)).join(' · ')}
                                </span>
                              )}
                              {criterion.uncertaintyFlag && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100/80 text-amber-800 font-semibold">
                                  Dao động ({criterion.variance.toFixed(2)})
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-slate-700 leading-relaxed">
                              {criterion.rationale}
                            </p>
                          </div>

                          {/* Điểm đạt & Cần lưu ý */}
                          {(criterion.strengths.length > 0 || criterion.weaknesses.length > 0) && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                              {criterion.strengths.length > 0 && (
                                <div className="p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200/70 space-y-1">
                                  <div className="font-semibold text-emerald-900 flex items-center gap-1">
                                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span>Điểm đạt</span>
                                  </div>
                                  <ul className="space-y-0.5 text-slate-700 list-disc list-inside leading-relaxed">
                                    {criterion.strengths.slice(0, 3).map((s, i) => (
                                      <li key={i}>{s}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {criterion.weaknesses.length > 0 && (
                                <div className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200/70 space-y-1">
                                  <div className="font-semibold text-amber-900 flex items-center gap-1">
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    <span>Cần lưu ý</span>
                                  </div>
                                  <ul className="space-y-0.5 text-slate-700 list-disc list-inside leading-relaxed">
                                    {criterion.weaknesses.slice(0, 3).map((w, i) => (
                                      <li key={i}>{w}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Gợi ý cải thiện */}
                          {criterion.suggestions.length > 0 && (
                            <div className="p-2.5 rounded-lg bg-sky-50/60 border border-sky-200/70 space-y-1 text-[11px]">
                              <div className="font-semibold text-sky-900 flex items-center gap-1">
                                <Lightbulb className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                <span>Gợi ý cải thiện</span>
                              </div>
                              <ul className="space-y-0.5 text-slate-700 list-disc list-inside leading-relaxed">
                                {criterion.suggestions.slice(0, 2).map((sg, i) => (
                                  <li key={i}>{sg}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Evidence Cards */}
                          <div className="space-y-2">
                            <div className="text-[11px] font-semibold text-slate-500">
                              Bằng chứng trích xuất ({criterion.evidences.length})
                            </div>
                            {criterion.evidences.length === 0 ? (
                              <p className="text-[11px] text-slate-400">
                                Không có đoạn trích có số trang gắn với tiêu chí này.
                              </p>
                            ) : (
                              criterion.evidences.map((ev) => {
                                const isSelectedEv = activeEvidence?.id === ev.id;
                                const activeCardTone =
                                  ev.type === 'issue'
                                    ? 'bg-rose-50/80 border-rose-400 shadow-2xs'
                                    : ev.type === 'warning'
                                      ? 'bg-amber-50/80 border-amber-400 shadow-2xs'
                                      : 'bg-emerald-50/85 border-[#0F5B46] shadow-2xs';
                                const activeBadgeTone =
                                  ev.type === 'issue'
                                    ? 'bg-rose-600 text-white'
                                    : ev.type === 'warning'
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-[#0F5B46] text-white';

                                return (
                                  <button
                                    key={ev.id}
                                    type="button"
                                    onClick={() => {
                                      setActiveEvidence(ev);
                                      setHighlightEnabled(true);
                                      triggerPdfJump(ev.page, ev.id);
                                    }}
                                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                                      isSelectedEv
                                        ? activeCardTone
                                        : 'bg-white border-slate-200 hover:border-[#0F5B46]/50'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-semibold text-slate-900 truncate">
                                        {ev.label}
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                                          isSelectedEv
                                            ? activeBadgeTone
                                            : 'bg-[#EBF8F2] text-[#0F5B46]'
                                        }`}
                                      >
                                        {isSelectedEv ? (
                                          <Highlighter className="w-3 h-3" />
                                        ) : (
                                          <MapPin className="w-3 h-3" />
                                        )}
                                        Tr.{ev.page}
                                      </span>
                                    </div>

                                    {ev.quote && (
                                      <p className="text-[11px] text-slate-600 italic leading-relaxed line-clamp-3">
                                        “{ev.quote}”
                                      </p>
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Tự thêm câu hỏi phản biện */}
      <Modal
        isOpen={isAddQuestionModalOpen}
        onClose={() => !savingQuestion && setIsAddQuestionModalOpen(false)}
        title="Thêm câu hỏi phản biện của giảng viên"
        maxWidth="lg"
        footer={
          <>
            <Button
              variant="outline"
              disabled={savingQuestion}
              onClick={() => setIsAddQuestionModalOpen(false)}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={
                savingQuestion || !manualQuestion.topic.trim() || !manualQuestion.question.trim()
              }
              onClick={handleAddManualQuestion}
            >
              {savingQuestion ? 'Đang lưu...' : 'Thêm câu hỏi'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Chủ đề câu hỏi <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="VD: Cơ chế khóa ghế khi thanh toán timeout"
                value={manualQuestion.topic}
                onChange={(e) => setManualQuestion({ ...manualQuestion, topic: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Trang PDF
              </label>
              <input
                type="number"
                min={1}
                placeholder="VD: 15"
                value={manualQuestion.page_no}
                onChange={(e) => setManualQuestion({ ...manualQuestion, page_no: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tiêu chí liên quan
            </label>
            <select
              value={manualQuestion.related_criterion_code}
              onChange={(e) =>
                setManualQuestion({ ...manualQuestion, related_criterion_code: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
            >
              <option value="">Không gắn tiêu chí cụ thể</option>
              {criteriaList.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nội dung câu hỏi <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              placeholder="Nhập câu hỏi dự kiến hỏi sinh viên khi bảo vệ..."
              value={manualQuestion.question}
              onChange={(e) => setManualQuestion({ ...manualQuestion, question: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ý kỳ vọng sinh viên trả lời (tùy chọn)
            </label>
            <input
              type="text"
              placeholder="VD: Trình bày được TTL của Redis hoặc Pessimistic Lock ở DB"
              value={manualQuestion.expected_points}
              onChange={(e) =>
                setManualQuestion({ ...manualQuestion, expected_points: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
            />
          </div>
        </div>
      </Modal>

      {/* Modal: Instructor Comment */}
      <Modal
        isOpen={isCommentModalOpen}
        onClose={() => setIsCommentModalOpen(false)}
        title="Nhận xét gửi nhóm sinh viên"
        maxWidth="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsCommentModalOpen(false)}>
              Đóng
            </Button>
            <Button variant="primary" onClick={() => setIsCommentModalOpen(false)}>
              Lưu nhận xét
            </Button>
          </>
        }
      >
        <textarea
          rows={6}
          value={teacherComment}
          onChange={(e) => setTeacherComment(e.target.value)}
          placeholder="Nhập nhận xét ngắn gọn cho nhóm..."
          className="w-full p-3 border border-slate-200 rounded-xl text-sm leading-relaxed focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46] outline-none"
        />
      </Modal>
    </div>
  );
}

export default function EvaluationSummaryPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-slate-400 text-xs">
          Đang tải trang đánh giá...
        </div>
      }
    >
      <EvaluationDetailMinimal />
    </Suspense>
  );
}
