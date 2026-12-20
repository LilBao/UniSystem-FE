'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Code2,
  FileCode2,
  FileText,
  Layers,
  Network,
  RefreshCw,
  Loader2,
  ShieldCheck,
  Search,
  Copy,
  Check,
  Sparkles,
  X,
  Clock,
  Cpu,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { EvaluationSubNav } from '@/components/layout/EvaluationSubNav';
import { Button } from '@/components/ui/Button';
import { CodeReportGraphView } from '@/components/evaluation/CodeReportGraphView';
import {
  PdfEvidenceViewer,
  PdfHighlightTarget,
  PdfJumpRequest,
} from '@/components/evaluation/PdfEvidenceViewer';
import {
  pipelineService,
  submissionService,
  projectService,
  groupService,
} from '@/services';
import {
  ClaimCodeConsistencyDetail,
  ClaimCodeEvidenceLocation,
  CodeHighlightItem,
  GraphFilterMode,
  Pipeline3DetailResult,
  VisualGraphResponse,
} from '@/types';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface GroupedEvidenceFile {
  path: string;
  fileName: string;
  folder: string;
  lines: Array<{ start: number; end: number }>;
  count: number;
}

function groupEvidenceByFile(items: ClaimCodeEvidenceLocation[]): GroupedEvidenceFile[] {
  const byPath = new Map<string, Array<{ start: number; end: number }>>();
  for (const item of items || []) {
    if (!item.path) continue;
    const arr = byPath.get(item.path) || [];
    const start = Number(item.start_line) || 1;
    const end = Number(item.end_line) || start;
    if (!arr.some((x) => x.start === start && x.end === end)) {
      arr.push({ start, end });
    }
    byPath.set(item.path, arr);
  }

  return Array.from(byPath.entries()).map(([path, lines]) => {
    lines.sort((a, b) => a.start - b.start);
    const parts = path.split('/');
    const fileName = parts[parts.length - 1] || path;
    const folder = parts.length > 1 ? parts.slice(0, -1).join('/') : '';
    return {
      path,
      fileName,
      folder,
      lines,
      count: lines.length,
    };
  });
}

function getVerdictMeta(verdict: string) {
  switch (verdict) {
    case 'CONSISTENT':
      return {
        label: 'Khớp mã nguồn',
        shortLabel: 'Khớp',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500',
        icon: CheckCircle2,
      };
    case 'INCONSISTENT':
      return {
        label: 'Mâu thuẫn',
        shortLabel: 'Mâu thuẫn',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
        dotClass: 'bg-rose-500',
        icon: XCircle,
      };
    case 'PARTIAL':
      return {
        label: 'Khớp một phần',
        shortLabel: 'Một phần',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        dotClass: 'bg-amber-500',
        icon: AlertTriangle,
      };
    default:
      return {
        label: 'Chưa đủ chứng cứ',
        shortLabel: 'Chưa đủ chứng cứ',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        dotClass: 'bg-amber-400',
        icon: AlertTriangle,
      };
  }
}

function getConsistencyRank(percent: number, mismatchCount: number) {
  if (mismatchCount > 0) return 'Phát hiện sai lệch';
  if (percent >= 80) return 'Nhất quán cao';
  if (percent >= 65) return 'Khá nhất quán';
  if (percent >= 45) return 'Cần đối soát thêm';
  return 'Độ khớp thấp';
}

const LAYER_BADGE: Record<string, string> = {
  controller: 'bg-sky-50 text-sky-700 border-sky-200',
  service: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  repository: 'bg-violet-50 text-violet-700 border-violet-200',
  entity: 'bg-amber-50 text-amber-700 border-amber-200',
  infrastructure: 'bg-slate-100 text-slate-700 border-slate-200',
  component: 'bg-teal-50 text-teal-700 border-teal-200',
};

const CLAIM_TYPE_LABEL: Record<string, string> = {
  implementation: 'Cài đặt kỹ thuật',
  factual: 'Khẳng định hệ thống',
  text: 'Mô tả công nghệ',
  metric: 'Chỉ số hiệu năng',
};

export default function CodeAuditPage() {
  const params = useParams();
  const routeId = typeof params.id === 'string' ? params.id : '';
  const targetSubmissionId = UUID_REGEX.test(routeId) ? routeId : '';

  // Core data state
  const [loading, setLoading] = useState(true);
  const [runningP3, setRunningP3] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [p3Result, setP3Result] = useState<Pipeline3DetailResult | null>(null);

  // Submission metadata
  const [meta, setMeta] = useState({
    projectTitle: 'Đang tải thông tin đề án...',
    groupName: 'Đang tải...',
    attemptNo: 1,
  });

  // Visual graph state
  const [visualGraph, setVisualGraph] = useState<VisualGraphResponse | null>(null);
  const [loadingGraph, setLoadingGraph] = useState(false);
  const [graphFilter, setGraphFilter] = useState<GraphFilterMode>('all');
  const [minImportance, setMinImportance] = useState<number>(0);

  // UI view state
  const [activeTab, setActiveTab] = useState<'claims' | 'highlights' | 'graph'>('claims');
  const [claimFilter, setClaimFilter] = useState<'all' | 'mismatch' | 'review' | 'consistent'>(
    'all'
  );
  const [claimSearch, setClaimSearch] = useState('');
  const [expandedClaimId, setExpandedClaimId] = useState<string | null>(null);

  const [highlightLayer, setHighlightLayer] = useState<string>('all');
  const [highlightSearch, setHighlightSearch] = useState('');
  const [expandedHighlightId, setExpandedHighlightId] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  // PDF Evidence Modal (reuses PdfEvidenceViewer for jumping straight to claim page)
  const [pdfClaim, setPdfClaim] = useState<ClaimCodeConsistencyDetail | null>(null);
  const [pdfJumpRequest, setPdfJumpRequest] = useState<PdfJumpRequest | null>(null);
  const [currentPdfPage, setCurrentPdfPage] = useState<number>(1);

  const loadGraphData = useCallback(
    async (filter: GraphFilterMode, minImp: number) => {
      setLoadingGraph(true);
      try {
        const graph = await pipelineService.getPipeline3Graph(targetSubmissionId, {
          filter,
          min_importance: minImp,
        });
        setVisualGraph(graph);
      } catch {
        setVisualGraph(null);
      } finally {
        setLoadingGraph(false);
      }
    },
    [targetSubmissionId]
  );

  const loadCodeAuditData = useCallback(async () => {
    if (!targetSubmissionId) {
      setLoading(false);
      setLoadError('Mã bài nộp không hợp lệ.');
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [subRes, p3Res] = await Promise.all([
        submissionService.getSubmissionDetail(targetSubmissionId).catch(() => null),
        pipelineService.getPipeline3Results(targetSubmissionId).catch(() => null),
      ]);

      if (subRes) {
        let projectTitle = 'Đồ án chuyên ngành';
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
        });
      }

      setP3Result(p3Res || null);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải dữ liệu đối soát Pipeline 3.'
      );
    } finally {
      setLoading(false);
    }
  }, [targetSubmissionId]);

  useEffect(() => {
    loadCodeAuditData();
  }, [loadCodeAuditData]);

  // Load Visual Graph on demand when user opens the Graph tab or changes graph filters
  useEffect(() => {
    if (activeTab === 'graph' && p3Result) {
      loadGraphData(graphFilter, minImportance);
    }
  }, [activeTab, p3Result, graphFilter, minImportance, loadGraphData]);

  const handleRunPipeline3 = async (forceRerun = false) => {
    setRunningP3(true);
    setLoadError(null);
    try {
      await pipelineService.runPipeline3(targetSubmissionId, { force_rerun: forceRerun });
      await loadCodeAuditData();
      if (activeTab === 'graph') {
        await loadGraphData(graphFilter, minImportance);
      }
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Không thể chạy Pipeline 3. Vui lòng kiểm tra Backend, Layer 1 CodeGraph và Ollama/LLM.'
      );
    } finally {
      setRunningP3(false);
    }
  };

  const handleCopyPath = (path: string) => {
    navigator.clipboard?.writeText(path);
    setCopiedPath(path);
    setTimeout(() => setCopiedPath(null), 1600);
  };

  const handleOpenClaimPdf = (claim: ClaimCodeConsistencyDetail) => {
    const page = claim.page_no && claim.page_no > 0 ? claim.page_no : 1;
    setPdfClaim(claim);
    setCurrentPdfPage(page);
    setPdfJumpRequest({
      page,
      nonce: Date.now(),
    });
  };

  // Computed KPI stats
  const claims = useMemo(() => p3Result?.claims || [], [p3Result]);
  const highlights = useMemo(() => p3Result?.important_highlights || [], [p3Result]);
  const mismatches = useMemo(() => p3Result?.mismatch_witnesses || [], [p3Result]);

  const stats = useMemo(() => {
    const total = claims.length;
    const consistent = claims.filter((c) => c.verdict === 'CONSISTENT').length;
    const inconsistent = claims.filter((c) => c.verdict === 'INCONSISTENT').length;
    const partial = claims.filter((c) => c.verdict === 'PARTIAL').length;
    const nei = claims.filter((c) => c.verdict === 'NEI').length;
    const review = claims.filter((c) => c.requires_review || c.verdict !== 'CONSISTENT').length;
    const scorePct = total > 0 ? Math.round((consistent / total) * 100) : 0;
    const graphNodes =
      typeof p3Result?.metrics?.graph_total_nodes === 'number'
        ? p3Result.metrics.graph_total_nodes
        : visualGraph?.metrics.total_nodes || 0;
    const graphEdges =
      typeof p3Result?.metrics?.graph_total_edges === 'number'
        ? p3Result.metrics.graph_total_edges
        : visualGraph?.metrics.total_edges || 0;

    return {
      total,
      consistent,
      inconsistent,
      partial,
      nei,
      review,
      scorePct,
      graphNodes,
      graphEdges,
    };
  }, [claims, p3Result, visualGraph]);

  // Filtered claims list
  const filteredClaims = useMemo(() => {
    const q = claimSearch.trim().toLowerCase();
    return claims.filter((c) => {
      if (claimFilter === 'consistent' && c.verdict !== 'CONSISTENT') return false;
      if (
        claimFilter === 'mismatch' &&
        c.verdict !== 'INCONSISTENT' &&
        (c.mismatch_witnesses?.length || 0) === 0
      ) {
        return false;
      }
      if (claimFilter === 'review' && !(c.requires_review || c.verdict !== 'CONSISTENT')) {
        return false;
      }
      if (q) {
        const inText = c.claim_text.toLowerCase().includes(q);
        const inRationale = (c.rationale || '').toLowerCase().includes(q);
        const inPath = (c.evidence_locations || []).some((e) =>
          (e.path || '').toLowerCase().includes(q)
        );
        return inText || inRationale || inPath;
      }
      return true;
    });
  }, [claims, claimFilter, claimSearch]);

  // Layer distribution & filtered highlights
  const layerCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const h of highlights) {
      for (const l of h.layers || []) {
        counts[l] = (counts[l] || 0) + 1;
      }
    }
    return counts;
  }, [highlights]);

  const filteredHighlights = useMemo(() => {
    const q = highlightSearch.trim().toLowerCase();
    return highlights.filter((h) => {
      if (highlightLayer !== 'all' && !(h.layers || []).includes(highlightLayer)) {
        return false;
      }
      if (q) {
        const inTitle = h.title.toLowerCase().includes(q);
        const inDesc = h.description.toLowerCase().includes(q);
        const inComp = (h.components || []).some((c) => c.toLowerCase().includes(q));
        const inPath = (h.member_paths || []).some((p) => p.toLowerCase().includes(q));
        return inTitle || inDesc || inComp || inPath;
      }
      return true;
    });
  }, [highlights, highlightLayer, highlightSearch]);

  // Active PDF highlight target for modal
  const pdfHighlightTarget: PdfHighlightTarget | null = useMemo(() => {
    if (!pdfClaim) return null;
    const verdictLabel = getVerdictMeta(pdfClaim.verdict).shortLabel;
    return {
      id: pdfClaim.claim_id,
      page: pdfClaim.page_no && pdfClaim.page_no > 0 ? pdfClaim.page_no : 1,
      label: `Khẳng định · ${verdictLabel}`,
      section: pdfClaim.section_title || 'Khẳng định kỹ thuật trong báo cáo',
      quote: pdfClaim.claim_text,
      type:
        pdfClaim.verdict === 'CONSISTENT'
          ? 'positive'
          : pdfClaim.verdict === 'INCONSISTENT'
            ? 'issue'
            : 'warning',
    };
  }, [pdfClaim]);

  const pdfUrl = `/api/v1/submissions/${targetSubmissionId}/report-pdf`;

  // Hero Ring SVG math
  const ringRadius = 35;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (stats.scorePct / 100) * ringCircumference;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <Topbar
        breadcrumbs={[
          { label: 'Danh sách bài nộp', href: '/evaluations' },
          {
            label: meta.projectTitle,
            href: `/evaluations/${routeId || targetSubmissionId}`,
          },
          { label: 'Code – Báo cáo' },
        ]}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* 1. Compact Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Link
              href={`/evaluations/${routeId || targetSubmissionId}`}
              className="mt-0.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors shrink-0"
              title="Quay lại tổng hợp đánh giá"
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
                {p3Result?.model_version && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="w-3 h-3 text-slate-400" />
                      {p3Result.model_version}
                    </span>
                  </>
                )}
                {typeof p3Result?.duration_seconds === 'number' && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {p3Result.duration_seconds.toFixed(1)}s
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {p3Result && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRunPipeline3(true)}
                disabled={runningP3}
                icon={
                  runningP3 ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )
                }
              >
                {runningP3 ? 'Đang đối soát...' : 'Chạy lại P3'}
              </Button>
            )}
          </div>
        </div>

        {/* Sub-navigation */}
        <EvaluationSubNav evaluationId={routeId || targetSubmissionId} />

        {/* Error banner */}
        {loadError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-700">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setLoadError(null)}
              className="text-rose-500 hover:text-rose-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Loading / Empty / Main content */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-[#0F5B46]" />
            <p className="text-sm font-medium">Đang tải kết quả đối soát Code – Báo cáo...</p>
          </div>
        ) : !p3Result ? (
          /* Clean Empty State with 1-click Run Pipeline 3 */
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center max-w-xl mx-auto shadow-2xs space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#0F5B46] flex items-center justify-center mx-auto">
              <Code2 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-slate-900">
                Chưa có kết quả đối soát Code – Báo cáo (Pipeline 3)
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Pipeline 3 sẽ phân tích đồ thị AST mã nguồn đã nộp, tự động đối chiếu từng khẳng
                định kỹ thuật trong báo cáo PDF với source code thực tế, phát hiện sai lệch và làm
                nổi bật các cụm tính năng cốt lõi.
              </p>
            </div>

            {runningP3 && (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-4 py-2.5 text-xs text-[#0F5B46] flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>
                  Đang đối soát AST và thẩm định ngữ nghĩa bằng AI (quá trình có thể mất 1–2 phút)...
                </span>
              </div>
            )}

            <div className="flex items-center justify-center gap-2.5 pt-1">
              <Button
                variant="primary"
                size="md"
                onClick={() => handleRunPipeline3(false)}
                disabled={runningP3}
                icon={
                  runningP3 ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )
                }
              >
                {runningP3 ? 'Đang chạy Pipeline 3...' : 'Chạy đối soát Pipeline 3'}
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={loadCodeAuditData}
                disabled={runningP3}
                icon={<RefreshCw className="w-4 h-4" />}
              >
                Tải lại
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* 2. Hero Consistency Summary Card (Matches /evaluations/[id] Emerald Aesthetic) */}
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
                {/* Left: Consistency Ring + Rank + Meta */}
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
                        stroke={
                          stats.inconsistent > 0
                            ? '#FDA4AF'
                            : stats.scorePct >= 70
                              ? '#6EE7B7'
                              : '#FCD34D'
                        }
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="transition-all duration-300"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-extrabold tracking-tight leading-none text-white">
                        {stats.scorePct}%
                      </span>
                      <span className="text-[10px] font-medium text-emerald-200/80 mt-0.5">
                        Nhất quán
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xl font-bold tracking-tight text-white">
                        {getConsistencyRank(stats.scorePct, stats.inconsistent)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          stats.inconsistent > 0
                            ? 'bg-rose-400/20 text-rose-100 border-rose-300/40'
                            : stats.review > 0
                              ? 'bg-amber-400/20 text-amber-100 border-amber-300/40'
                              : 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            stats.inconsistent > 0
                              ? 'bg-rose-300'
                              : stats.review > 0
                                ? 'bg-amber-300'
                                : 'bg-emerald-300'
                          }`}
                        />
                        {stats.inconsistent > 0
                          ? `${stats.inconsistent} mâu thuẫn`
                          : stats.review > 0
                            ? `${stats.review} mục cần xem xét`
                            : 'Đã xác minh'}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-100/80">
                      {stats.total} khẳng định kỹ thuật · {highlights.length} cụm tính năng cốt lõi
                      {stats.graphNodes > 0
                        ? ` · ${stats.graphNodes.toLocaleString()} nút AST`
                        : ''}
                    </p>
                  </div>
                </div>

                {/* Right: 4 Clean Glassmorphic Clickable KPI Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('claims');
                      setClaimFilter((prev) => (prev === 'consistent' ? 'all' : 'consistent'));
                    }}
                    className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2.5 text-center transition-colors cursor-pointer"
                  >
                    <div className="text-base font-bold text-white leading-tight">
                      {stats.consistent}/{stats.total}
                    </div>
                    <div className="text-[11px] text-emerald-100/80 mt-0.5 whitespace-nowrap">
                      Khớp mã nguồn
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('claims');
                      setClaimFilter((prev) => (prev === 'review' ? 'all' : 'review'));
                    }}
                    className={`rounded-xl border px-3.5 py-2.5 text-center transition-colors cursor-pointer ${
                      stats.nei + stats.partial > 0
                        ? 'bg-amber-400/15 hover:bg-amber-400/25 border-amber-300/30'
                        : 'bg-white/10 hover:bg-white/15 border-white/15'
                    }`}
                  >
                    <div
                      className={`text-base font-bold leading-tight ${
                        stats.nei + stats.partial > 0 ? 'text-amber-200' : 'text-white'
                      }`}
                    >
                      {stats.nei + stats.partial}
                    </div>
                    <div className="text-[11px] text-emerald-100/85 mt-0.5 whitespace-nowrap">
                      Chưa đủ chứng cứ
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('claims');
                      setClaimFilter((prev) => (prev === 'mismatch' ? 'all' : 'mismatch'));
                    }}
                    className={`rounded-xl border px-3.5 py-2.5 text-center transition-colors cursor-pointer ${
                      stats.inconsistent > 0 || mismatches.length > 0
                        ? 'bg-rose-400/20 hover:bg-rose-400/30 border-rose-300/40'
                        : 'bg-white/10 hover:bg-white/15 border-white/15'
                    }`}
                  >
                    <div
                      className={`text-base font-bold leading-tight ${
                        stats.inconsistent > 0 || mismatches.length > 0
                          ? 'text-rose-200'
                          : 'text-emerald-200'
                      }`}
                    >
                      {Math.max(stats.inconsistent, mismatches.length)}
                    </div>
                    <div className="text-[11px] text-emerald-100/85 mt-0.5 whitespace-nowrap">
                      Mâu thuẫn
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('highlights')}
                    className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2.5 text-center transition-colors cursor-pointer"
                  >
                    <div className="text-base font-bold text-white leading-tight">
                      {highlights.length}
                    </div>
                    <div className="text-[11px] text-emerald-100/80 mt-0.5 whitespace-nowrap">
                      Cụm tính năng
                    </div>
                  </button>
                </div>
              </div>
            </section>

            {/* Conditional Mismatch Alert Strip */}
            {mismatches.length > 0 && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-rose-800">
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold">
                      Phát hiện {mismatches.length} điểm mâu thuẫn giữa báo cáo và mã nguồn
                    </p>
                    <p className="text-rose-700/85 mt-0.5">
                      Cần đối chất trực tiếp với nhóm sinh viên tại các file mã nguồn được đánh dấu.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('claims');
                    setClaimFilter('mismatch');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Lọc mục mâu thuẫn
                </button>
              </div>
            )}

            {/* 3. Clean Segmented Tab Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-xl bg-slate-200/70 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setActiveTab('claims')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'claims'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F5B46]" />
                  Đối soát khẳng định ({claims.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('highlights')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'highlights'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-[#0F5B46]" />
                  Điểm nhấn kiến trúc ({highlights.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('graph')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'graph'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Network className="w-3.5 h-3.5 text-[#0F5B46]" />
                  Sơ đồ liên kết
                </button>
              </div>

              {mismatches.length === 0 && activeTab === 'claims' && (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-3 py-1.5 rounded-xl">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Không phát hiện mâu thuẫn khai khống tính năng
                </div>
              )}
            </div>

            {/* 4. Tab Content */}
            {activeTab === 'claims' ? (
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                {/* Filter + Search bar */}
                <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setClaimFilter('all')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        claimFilter === 'all'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Tất cả ({stats.total})
                    </button>
                    <button
                      type="button"
                      onClick={() => setClaimFilter('review')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        claimFilter === 'review'
                          ? 'bg-amber-600 text-white'
                          : 'text-amber-700 hover:bg-amber-50'
                      }`}
                    >
                      Cần xem xét ({stats.review})
                    </button>
                    <button
                      type="button"
                      onClick={() => setClaimFilter('mismatch')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        claimFilter === 'mismatch'
                          ? 'bg-rose-600 text-white'
                          : 'text-rose-700 hover:bg-rose-50'
                      }`}
                    >
                      Mâu thuẫn ({stats.inconsistent})
                    </button>
                    <button
                      type="button"
                      onClick={() => setClaimFilter('consistent')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        claimFilter === 'consistent'
                          ? 'bg-[#0F5B46] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Khớp ({stats.consistent})
                    </button>
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={claimSearch}
                      onChange={(e) => setClaimSearch(e.target.value)}
                      placeholder="Tìm khẳng định hoặc tên file..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0F5B46]"
                    />
                  </div>
                </div>

                {/* Ultra-clean Collapsed Claim Rows (Click "Chi tiết" to expand) */}
                {filteredClaims.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    Không có khẳng định nào phù hợp bộ lọc hiện tại.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredClaims.map((claim, idx) => {
                      const vMeta = getVerdictMeta(claim.verdict);
                      const isExpanded = expandedClaimId === claim.claim_id;
                      const groupedFiles = groupEvidenceByFile(claim.evidence_locations);
                      const needsAttention = claim.requires_review || claim.verdict !== 'CONSISTENT';

                      return (
                        <div
                          key={claim.claim_id}
                          className={`px-5 py-3.5 transition-colors ${
                            isExpanded
                              ? 'bg-slate-50/75'
                              : claim.verdict === 'INCONSISTENT'
                                ? 'bg-rose-50/20 hover:bg-rose-50/40'
                                : needsAttention
                                  ? 'bg-amber-50/15 hover:bg-amber-50/35'
                                  : 'hover:bg-slate-50/60'
                          }`}
                        >
                          {/* Compact 1-row summary */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                              <span className="text-[11px] font-mono text-slate-400 w-5 shrink-0">
                                #{idx + 1}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${vMeta.badgeClass}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${vMeta.dotClass}`} />
                                {vMeta.shortLabel}
                              </span>
                              <p
                                className={`text-sm font-medium text-slate-800 min-w-0 ${
                                  isExpanded ? '' : 'truncate'
                                }`}
                                title={claim.claim_text}
                              >
                                {claim.claim_text}
                              </p>
                            </div>

                            <div className="flex items-center justify-end gap-2.5 shrink-0 pl-8 sm:pl-0">
                              {claim.page_no && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenClaimPdf(claim)}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-[#0F5B46] text-[11px] font-semibold transition-colors cursor-pointer"
                                  title="Mở & highlight trên PDF"
                                >
                                  Tr.{claim.page_no}
                                </button>
                              )}

                              {groupedFiles.length > 0 && (
                                <span className="text-[11px] font-medium text-slate-500">
                                  {groupedFiles.length} file
                                </span>
                              )}

                              <span className="text-xs font-semibold text-slate-600 tabular-nums w-9 text-right">
                                {Math.round(claim.confidence * 100)}%
                              </span>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedClaimId(isExpanded ? null : claim.claim_id)
                                }
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                  isExpanded
                                    ? 'bg-[#0F5B46] text-white'
                                    : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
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

                          {/* Expanded Detail Drawer */}
                          {isExpanded && (
                            <div className="mt-4 pt-4 border-t border-slate-200/80 space-y-4 pl-0 sm:pl-8">
                              {/* Metadata & PDF action row */}
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                                    {CLAIM_TYPE_LABEL[claim.claim_type] || claim.claim_type}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                                    Tầng:{' '}
                                    {claim.stage_history && claim.stage_history.length > 0
                                      ? claim.stage_history.join(' → ')
                                      : claim.verification_stage}
                                  </span>
                                  {claim.section_title && (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#0F5B46] font-medium">
                                      Mục: {claim.section_title}
                                    </span>
                                  )}
                                </div>

                                {claim.page_no && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenClaimPdf(claim)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#0F5B46] text-xs font-semibold border border-emerald-200/70 transition-colors cursor-pointer"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    Xem &amp; Highlight trên PDF (Trang {claim.page_no})
                                  </button>
                                )}
                              </div>

                              {/* AI Rationale */}
                              {claim.rationale && (
                                <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 space-y-1">
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Nhận định đối soát AI
                                  </p>
                                  <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                                    {claim.rationale}
                                  </p>
                                </div>
                              )}

                              {/* Mismatch Witnesses (Side-by-side Expected vs Actual) */}
                              {claim.mismatch_witnesses && claim.mismatch_witnesses.length > 0 && (
                                <div className="space-y-2.5">
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                                    Bằng chứng mâu thuẫn phát hiện ({claim.mismatch_witnesses.length})
                                  </p>
                                  {claim.mismatch_witnesses.map((mw, mIdx) => (
                                    <div
                                      key={`${mw.claim_id}-${mIdx}`}
                                      className="rounded-xl bg-rose-50/70 border border-rose-200 p-3.5 space-y-3"
                                    >
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div className="rounded-lg bg-white p-3 border border-rose-100">
                                          <span className="text-[10px] font-bold uppercase text-slate-400">
                                            Báo cáo khẳng định
                                          </span>
                                          <p className="text-xs font-semibold text-slate-800 mt-1">
                                            {mw.expected_behavior}
                                          </p>
                                        </div>
                                        <div className="rounded-lg bg-white p-3 border border-rose-200">
                                          <span className="text-[10px] font-bold uppercase text-rose-500">
                                            Thực tế trong mã nguồn
                                          </span>
                                          <p className="text-xs font-semibold text-rose-800 mt-1">
                                            {mw.actual_behavior}
                                          </p>
                                        </div>
                                      </div>
                                      <div className="rounded-lg bg-slate-900 text-slate-100 p-3 font-mono text-[11px] overflow-x-auto">
                                        <div className="text-rose-300 mb-1">
                                          {mw.code_location.path}:{mw.code_location.start_line}–
                                          {mw.code_location.end_line}
                                        </div>
                                        <pre className="whitespace-pre-wrap">{mw.code_snippet}</pre>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Grouped Code Evidence Files */}
                              <div className="space-y-2">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                  Vết mã nguồn chứng minh ({groupedFiles.length} file
                                  {claim.evidence_locations.length > groupedFiles.length
                                    ? ` · ${claim.evidence_locations.length} vị trí`
                                    : ''}
                                  )
                                </p>

                                {groupedFiles.length === 0 ? (
                                  <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-3.5 py-3 text-xs text-amber-800 leading-relaxed">
                                    Không tìm thấy dấu vết mã nguồn trực tiếp trong gói source code
                                    nộp kèm. Khẳng định này có thể thuộc repository khác (ví dụ
                                    Frontend), hạ tầng triển khai bên ngoài, hoặc chỉ số hiệu năng
                                    runtime cần hỏi sinh viên khi vấn đáp.
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    {groupedFiles.map((file) => (
                                      <div
                                        key={file.path}
                                        className="rounded-xl bg-white border border-slate-200/80 p-3 flex flex-col gap-2"
                                      >
                                        <div className="flex items-start justify-between gap-2">
                                          <div className="flex items-start gap-2 min-w-0">
                                            <FileCode2 className="w-4 h-4 text-[#0F5B46] mt-0.5 shrink-0" />
                                            <div className="min-w-0">
                                              <p className="text-xs font-semibold font-mono text-slate-800 truncate">
                                                {file.fileName}
                                              </p>
                                              {file.folder && (
                                                <p
                                                  className="text-[10.5px] font-mono text-slate-400 truncate"
                                                  title={file.path}
                                                >
                                                  {file.folder}
                                                </p>
                                              )}
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => handleCopyPath(file.path)}
                                            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                                            title="Sao chép đường dẫn file"
                                          >
                                            {copiedPath === file.path ? (
                                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                                            ) : (
                                              <Copy className="w-3.5 h-3.5" />
                                            )}
                                          </button>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1 pl-6">
                                          {file.lines.slice(0, 8).map((ln, lIdx) => (
                                            <span
                                              key={`${ln.start}-${ln.end}-${lIdx}`}
                                              className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px]"
                                            >
                                              {ln.start === ln.end
                                                ? `L${ln.start}`
                                                : `L${ln.start}–${ln.end}`}
                                            </span>
                                          ))}
                                          {file.lines.length > 8 && (
                                            <span className="text-[10px] text-slate-400 font-medium">
                                              +{file.lines.length - 8} vị trí
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : activeTab === 'highlights' ? (
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                {/* Layer Filter Bar */}
                <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setHighlightLayer('all')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        highlightLayer === 'all'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Tất cả ({highlights.length})
                    </button>
                    {Object.entries(layerCounts).map(([layer, count]) => (
                      <button
                        key={layer}
                        type="button"
                        onClick={() =>
                          setHighlightLayer((prev) => (prev === layer ? 'all' : layer))
                        }
                        className={`px-2.5 py-1.5 rounded-lg font-semibold capitalize transition-colors cursor-pointer ${
                          highlightLayer === layer
                            ? 'bg-[#0F5B46] text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {layer} ({count})
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={highlightSearch}
                      onChange={(e) => setHighlightSearch(e.target.value)}
                      placeholder="Tìm tính năng, class, file..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0F5B46]"
                    />
                  </div>
                </div>

                {filteredHighlights.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    Không tìm thấy cụm tính năng nào khớp bộ lọc.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredHighlights.map((hl: CodeHighlightItem, idx: number) => {
                      const isExpanded = expandedHighlightId === hl.id;
                      const scorePct = Math.min(
                        100,
                        Math.round(((hl.importance_score || 0) / 0.25) * 100)
                      );

                      return (
                        <div
                          key={hl.id}
                          className={`px-5 py-3.5 transition-colors ${
                            isExpanded ? 'bg-slate-50/75' : 'hover:bg-slate-50/60'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span className="text-[11px] font-mono text-slate-400 w-5 shrink-0">
                                #{idx + 1}
                              </span>
                              <span className="text-sm font-bold text-slate-900 truncate">
                                {hl.title.replace(/^Feature:\s*/i, '')}
                              </span>
                              <div className="hidden md:flex items-center gap-1 flex-wrap">
                                {(hl.layers || []).map((layer) => (
                                  <span
                                    key={layer}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                                      LAYER_BADGE[layer] ||
                                      'bg-slate-50 text-slate-600 border-slate-200'
                                    }`}
                                  >
                                    {layer}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-3 shrink-0 pl-8 sm:pl-0">
                              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                                {hl.member_paths?.length || 1} file ·{' '}
                                {hl.member_node_ids?.length || hl.components?.length || 0} nút
                              </span>

                              <div
                                className="hidden sm:flex items-center gap-1.5 w-24"
                                title={`PageRank importance: ${(hl.importance_score || 0).toFixed(4)}`}
                              >
                                <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#0F5B46]"
                                    style={{ width: `${Math.max(12, scorePct)}%` }}
                                  />
                                </div>
                                <span className="text-[10.5px] font-mono text-slate-500 w-8 text-right">
                                  {((hl.importance_score || 0) * 100).toFixed(0)}%
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedHighlightId(isExpanded ? null : hl.id)
                                }
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                  isExpanded
                                    ? 'bg-[#0F5B46] text-white'
                                    : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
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

                          {isExpanded && (
                            <div className="mt-4 pt-4 border-t border-slate-200/80 space-y-3.5 pl-0 sm:pl-8">
                              <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                                {hl.description}
                              </p>

                              {hl.components && hl.components.length > 0 && (
                                <div>
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                                    Lớp / Hàm tiêu biểu
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {hl.components.map((comp) => (
                                      <span
                                        key={comp}
                                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200/80 text-xs font-mono text-slate-700"
                                      >
                                        {comp}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {hl.member_paths && hl.member_paths.length > 0 && (
                                <div>
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                                    Danh sách file thuộc cụm ({hl.member_paths.length})
                                  </p>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                                    {hl.member_paths.map((p) => (
                                      <div
                                        key={p}
                                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200/70 text-[11px] font-mono text-slate-700"
                                      >
                                        <span className="truncate" title={p}>
                                          {p}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleCopyPath(p)}
                                          className="text-slate-400 hover:text-slate-700 shrink-0 cursor-pointer"
                                          title="Sao chép đường dẫn"
                                        >
                                          {copiedPath === p ? (
                                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                                          ) : (
                                            <Copy className="w-3.5 h-3.5" />
                                          )}
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {hl.code_snippet && (
                                <pre className="rounded-xl bg-slate-900 text-slate-100 p-3.5 text-[11px] font-mono overflow-x-auto">
                                  {hl.code_snippet}
                                </pre>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : (
              <CodeReportGraphView
                claims={claims}
                highlights={highlights}
                visualGraph={visualGraph}
                loadingGraph={loadingGraph}
                graphFilter={graphFilter}
                minImportance={minImportance}
                onChangeFilter={setGraphFilter}
                onChangeMinImportance={setMinImportance}
                onReloadGraph={() => loadGraphData(graphFilter, minImportance)}
                onOpenClaimPdf={handleOpenClaimPdf}
              />
            )}
          </>
        )}
      </main>

      {/* PDF Evidence Overlay Modal for instant Claim verification on Report PDF */}
      {pdfClaim && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/80">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#0F5B46] shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0F5B46]">
                    Đối chiếu khẳng định trên báo cáo PDF (Trang {currentPdfPage})
                  </span>
                </div>
                <p className="text-xs text-slate-700 truncate mt-0.5">{pdfClaim.claim_text}</p>
              </div>
              <button
                type="button"
                onClick={() => setPdfClaim(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <PdfEvidenceViewer
                pdfUrl={pdfUrl}
                totalPages={36}
                currentPage={currentPdfPage}
                jumpRequest={pdfJumpRequest}
                activeEvidence={pdfHighlightTarget}
                highlightEnabled={true}
                onPageChange={setCurrentPdfPage}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
