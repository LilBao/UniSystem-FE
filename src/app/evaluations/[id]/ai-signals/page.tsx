'use client';

import React, { useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Info,
  Sparkles,
  RefreshCw,
  Loader2,
  AlertTriangle,
  FileText,
  BarChart3,
  MessageSquare,
  HelpCircle,
  Search,
  Copy,
  Check,
  Trash2,
  X,
  Clock,
  Cpu,
  ShieldAlert,
  BookOpen,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { EvaluationSubNav } from '@/components/layout/EvaluationSubNav';
import { Button } from '@/components/ui/Button';
import {
  PdfEvidenceViewer,
  PdfHighlightTarget,
  PdfJumpRequest,
} from '@/components/evaluation/PdfEvidenceViewer';
import { AiSignalVisualDashboard } from '@/components/evaluation/AiSignalVisualDashboard';
import {
  pipelineService,
  submissionService,
  projectService,
  groupService,
} from '@/services';
import {
  AISignalLevel,
  Pipeline4DetailResult,
  SegmentSignalDetail,
} from '@/types';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_REAL_SUBMISSION_ID = '2387a33f-cb2d-40ef-808b-291348cb17c9';

const LEVEL_META: Record<
  AISignalLevel,
  {
    label: string;
    shortLabel: string;
    heroHeadline: string;
    badgeClass: string;
    dotClass: string;
    barClass: string;
  }
> = {
  low: {
    label: 'Tự nhiên (Người viết)',
    shortLabel: 'Tự nhiên',
    heroHeadline: 'Nghiêng về Người viết · Ít dấu hiệu AI',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    barClass: 'bg-emerald-500',
  },
  moderate: {
    label: 'Pha trộn / Có dấu hiệu hỗ trợ AI',
    shortLabel: 'Nghi hỗ trợ AI',
    heroHeadline: 'Văn phong Pha trộn · Có dấu hiệu hỗ trợ AI',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
    barClass: 'bg-amber-500',
  },
  high: {
    label: 'Đậm văn phong AI (Cần đối chất)',
    shortLabel: 'Đậm văn phong AI',
    heroHeadline: 'Nghiêng về Văn phong AI · Cần trao đổi SV',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
    barClass: 'bg-rose-500',
  },
};

const LANGUAGE_LABEL: Record<string, string> = {
  vi: 'Tiếng Việt',
  en: 'Tiếng Anh',
  mixed_vi_en: 'Song ngữ Việt – Anh (CSE)',
};

function AiSignalsContent() {
  const params = useParams();
  const routeId = typeof params.id === 'string' ? params.id : '';
  const targetSubmissionId = UUID_REGEX.test(routeId)
    ? routeId
    : DEFAULT_REAL_SUBMISSION_ID;

  // Core state
  const [loading, setLoading] = useState(true);
  const [runningP4, setRunningP4] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [p4Result, setP4Result] = useState<Pipeline4DetailResult | null>(null);

  // Submission metadata
  const [meta, setMeta] = useState({
    projectTitle: 'Đồ án chuyên ngành',
    groupName: 'Nhóm sinh viên',
    attemptNo: 1,
  });

  // UI view state (default to visual diagrams for instant instructor overview)
  const [activeTab, setActiveTab] = useState<'visual' | 'segments' | 'notes'>('visual');
  const [levelFilter, setLevelFilter] = useState<'all' | 'high' | 'moderate' | 'low' | 'llm'>(
    'all'
  );
  const [segmentSearch, setSegmentSearch] = useState('');
  const [expandedSegmentId, setExpandedSegmentId] = useState<string | null>(null);
  const [copiedQuestionId, setCopiedQuestionId] = useState<string | null>(null);

  // Instructor Notes state
  const [noteInput, setNoteInput] = useState('');
  const [noteSegmentId, setNoteSegmentId] = useState<string>('');
  const [savingNote, setSavingNote] = useState(false);

  // PDF Evidence Overlay
  const [pdfSegment, setPdfSegment] = useState<SegmentSignalDetail | null>(null);
  const [pdfJumpRequest, setPdfJumpRequest] = useState<PdfJumpRequest | null>(null);
  const [currentPdfPage, setCurrentPdfPage] = useState<number>(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [subRes, p4Res] = await Promise.all([
        submissionService.getSubmissionDetail(targetSubmissionId).catch(() => null),
        pipelineService.getPipeline4Results(targetSubmissionId).catch(() => null),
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

      setP4Result(p4Res || null);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải kết quả phân tích Pipeline 4.'
      );
    } finally {
      setLoading(false);
    }
  }, [targetSubmissionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunPipeline4 = async (forceRerun = false) => {
    setRunningP4(true);
    setLoadError(null);
    try {
      await pipelineService.runPipeline4(targetSubmissionId, {
        force_rerun: forceRerun,
        use_llm_audit: true,
      });
      await loadData();
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Không thể chạy Pipeline 4. Vui lòng kiểm tra Backend và Layer 1.'
      );
    } finally {
      setRunningP4(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setSavingNote(true);
    setLoadError(null);
    try {
      const res = await pipelineService.addPipeline4Note(targetSubmissionId, {
        note: noteInput.trim(),
        segment_id: noteSegmentId || null,
      });
      setP4Result((prev) =>
        prev ? { ...prev, instructor_notes: res.instructor_notes } : prev
      );
      setNoteInput('');
      setNoteSegmentId('');
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Không thể lưu ghi chú giảng viên.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      const res = await pipelineService.deletePipeline4Note(targetSubmissionId, noteId);
      setP4Result((prev) =>
        prev ? { ...prev, instructor_notes: res.instructor_notes } : prev
      );
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Không thể xóa ghi chú.');
    }
  };

  const handleOpenSegmentPdf = (seg: SegmentSignalDetail) => {
    const page = seg.page_no > 0 ? seg.page_no : 1;
    setPdfSegment(seg);
    setCurrentPdfPage(page);
    setPdfJumpRequest({
      page,
      nonce: Date.now(),
    });
  };

  const handleCopyQuestion = (segId: string, q: string) => {
    navigator.clipboard?.writeText(q);
    setCopiedQuestionId(segId);
    setTimeout(() => setCopiedQuestionId(null), 1600);
  };

  const segments = useMemo(() => p4Result?.segments || [], [p4Result]);
  const notes = useMemo(() => p4Result?.instructor_notes || [], [p4Result]);

  const counts = useMemo(() => {
    const high = segments.filter((s) => s.level === 'high').length;
    const moderate = segments.filter((s) => s.level === 'moderate').length;
    const low = segments.filter((s) => s.level === 'low').length;
    const llm = segments.filter((s) => s.llm_audit_score !== null && s.llm_audit_score !== undefined).length;
    return { total: segments.length, high, moderate, low, llm };
  }, [segments]);

  const filteredSegments = useMemo(() => {
    const q = segmentSearch.trim().toLowerCase();
    return segments.filter((seg) => {
      if (levelFilter === 'high' && seg.level !== 'high') return false;
      if (levelFilter === 'moderate' && seg.level !== 'moderate') return false;
      if (levelFilter === 'low' && seg.level !== 'low') return false;
      if (levelFilter === 'llm' && (seg.llm_audit_score === null || seg.llm_audit_score === undefined)) {
        return false;
      }
      if (q) {
        const inText = seg.text_excerpt.toLowerCase().includes(q);
        const inSec = (seg.section_title || '').toLowerCase().includes(q);
        const inReason = seg.reasons.some((r) => r.toLowerCase().includes(q));
        return inText || inSec || inReason;
      }
      return true;
    });
  }, [segments, levelFilter, segmentSearch]);

  const segmentLookup = useMemo(() => {
    const m = new Map<string, SegmentSignalDetail>();
    for (const s of segments) m.set(s.segment_id, s);
    return m;
  }, [segments]);

  const pdfHighlightTarget: PdfHighlightTarget | null = useMemo(() => {
    if (!pdfSegment) return null;
    const metaLevel = LEVEL_META[pdfSegment.level] || LEVEL_META.moderate;
    return {
      id: pdfSegment.segment_id,
      page: pdfSegment.page_no > 0 ? pdfSegment.page_no : 1,
      label: `Tín hiệu ${metaLevel.shortLabel}`,
      section: pdfSegment.section_title || `Trang ${pdfSegment.page_no}`,
      quote: pdfSegment.text_excerpt.replace(/…$/, ''),
      type:
        pdfSegment.level === 'high'
          ? 'issue'
          : pdfSegment.level === 'moderate'
            ? 'warning'
            : 'positive',
    };
  }, [pdfSegment]);

  const pdfUrl = `/api/v1/submissions/${targetSubmissionId}/report-pdf`;
  const levelInfo = p4Result ? LEVEL_META[p4Result.level] || LEVEL_META.low : LEVEL_META.low;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <Topbar
        breadcrumbs={[
          { label: 'Danh sách bài nộp', href: '/evaluations' },
          {
            label: meta.projectTitle,
            href: `/evaluations/${routeId || targetSubmissionId}`,
          },
          { label: 'Tín hiệu văn bản AI' },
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
                {p4Result?.model_version && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="w-3 h-3 text-slate-400" />
                      {p4Result.model_version}
                    </span>
                  </>
                )}
                {typeof p4Result?.duration_seconds === 'number' && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {p4Result.duration_seconds.toFixed(1)}s
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {p4Result && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRunPipeline4(true)}
                disabled={runningP4}
                icon={
                  runningP4 ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )
                }
              >
                {runningP4 ? 'Đang phân tích...' : 'Chạy lại P4'}
              </Button>
            )}
          </div>
        </div>

        {/* Sub Navigation */}
        <EvaluationSubNav evaluationId={routeId || targetSubmissionId} />

        {/* Ethical Academic Integrity Disclaimer */}
        <div className="rounded-xl bg-amber-50/80 border border-amber-200/80 px-4 py-3 flex items-start gap-3">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-900/90 leading-relaxed">
            <b className="text-amber-950">Tín hiệu tham khảo, không phải kết luận vi phạm.</b>{' '}
            Hệ thống không xuất &quot;% AI Generated&quot;, không tự động trừ điểm (ảnh hưởng điểm
            học thuật = <b>0</b>) và chỉ dùng để hỗ trợ giảng viên kiểm chứng khi vấn đáp.
          </p>
        </div>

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

        {/* Loading / Empty / Main Workspace */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-[#0F5B46]" />
            <p className="text-sm font-medium">Đang tải kết quả tín hiệu văn bản AI...</p>
          </div>
        ) : !p4Result ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center max-w-xl mx-auto shadow-2xs space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#0F5B46] flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-slate-900">
                Chưa có kết quả phân tích tín hiệu văn bản AI (Pipeline 4)
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Pipeline 4 kết hợp phân tích văn phong định lượng (Burstiness, mẫu câu công thức,
                độ cụ thể kỹ thuật, lệch văn phong liên chương) và thẩm định chọn lọc bằng LLM
                trên các đoạn nghi vấn nhất (~15–25 giây).
              </p>
            </div>

            {runningP4 && (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-4 py-2.5 text-xs text-[#0F5B46] flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Đang phân tích văn phong &amp; thẩm định các đoạn nghi vấn...</span>
              </div>
            )}

            <div className="flex items-center justify-center gap-2.5 pt-1">
              <Button
                variant="primary"
                size="md"
                onClick={() => handleRunPipeline4(false)}
                disabled={runningP4}
                icon={
                  runningP4 ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )
                }
              >
                {runningP4 ? 'Đang chạy Pipeline 4...' : 'Chạy phân tích Pipeline 4'}
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={loadData}
                disabled={runningP4}
                icon={<RefreshCw className="w-4 h-4" />}
              >
                Tải lại
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* 2. Hero Signal Card (Cohesive Emerald Gradient + 3-tier Visual Meter) */}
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
                {/* Left: Clear Human-vs-AI Spectrum Indicator + Context */}
                <div className="space-y-3 min-w-0 max-w-xl">
                  <div className="space-y-1">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-200/80 block">
                      Xu hướng văn phong (Người viết ↔ AI tạo sinh)
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-lg sm:text-xl font-bold tracking-tight text-white">
                        {levelInfo.heroHeadline}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          p4Result.level === 'high'
                            ? 'bg-rose-400/20 text-rose-100 border-rose-300/40'
                            : p4Result.level === 'moderate'
                              ? 'bg-amber-400/20 text-amber-100 border-amber-300/40'
                              : 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            p4Result.level === 'high'
                              ? 'bg-rose-300'
                              : p4Result.level === 'moderate'
                                ? 'bg-amber-300'
                                : 'bg-emerald-300'
                          }`}
                        />
                        Tin cậy phân tích {Math.round(p4Result.confidence * 100)}%
                      </span>
                    </div>
                  </div>

                  {/* Clear 3-zone Human ↔ AI Spectrum with live position needle */}
                  <div className="max-w-md space-y-1.5 pt-0.5">
                    <div className="relative">
                      <div className="grid grid-cols-3 gap-1.5 h-2.5">
                        <div
                          className={`rounded-l-full transition-all ${
                            p4Result.level === 'low'
                              ? 'bg-emerald-300 ring-2 ring-white/80'
                              : 'bg-emerald-300/35'
                          }`}
                        />
                        <div
                          className={`transition-all ${
                            p4Result.level === 'moderate'
                              ? 'bg-amber-300 ring-2 ring-white/80'
                              : 'bg-amber-300/30'
                          }`}
                        />
                        <div
                          className={`rounded-r-full transition-all ${
                            p4Result.level === 'high'
                              ? 'bg-rose-300 ring-2 ring-white/80'
                              : 'bg-rose-300/30'
                          }`}
                        />
                      </div>
                      {/* Position marker on spectrum */}
                      <div
                        className="absolute -top-1 w-4 h-4 rounded-full bg-white border-2 border-[#0F5B46] shadow-md -translate-x-1/2 transition-all"
                        style={{
                          left: `${Math.max(4, Math.min(96, Math.round(p4Result.raw_score * 100)))}%`,
                        }}
                        title="Vị trí ước lượng trên phổ Người viết ↔ AI"
                      />
                    </div>
                    <div className="grid grid-cols-3 text-[10.5px] font-medium text-emerald-100/75 pt-0.5">
                      <span
                        className={`text-left ${p4Result.level === 'low' ? 'text-white font-bold' : ''}`}
                      >
                        Tự nhiên (Người viết)
                      </span>
                      <span
                        className={`text-center ${p4Result.level === 'moderate' ? 'text-amber-200 font-bold' : ''}`}
                      >
                        Pha trộn / Hỗ trợ AI
                      </span>
                      <span
                        className={`text-right ${p4Result.level === 'high' ? 'text-rose-200 font-bold' : ''}`}
                      >
                        Đậm văn phong AI
                      </span>
                    </div>
                  </div>

                  {/* Plain-language takeaway */}
                  <p className="text-xs text-emerald-50/90 leading-relaxed">
                    {p4Result.level === 'low'
                      ? `${counts.low}/${counts.total} đoạn mang văn phong tự nhiên của sinh viên; ${
                          counts.high + counts.moderate > 0
                            ? `có ${counts.high + counts.moderate} đoạn mang dấu hiệu công thức nhẹ cần xem qua.`
                            : 'không phát hiện đoạn nào đậm dấu hiệu AI.'
                        }`
                      : p4Result.level === 'moderate'
                        ? `Có ${counts.high + counts.moderate}/${counts.total} đoạn mang dấu hiệu biên tập hoặc hỗ trợ AI xen kẽ với ${counts.low} đoạn tự nhiên — nên hỏi nhanh sinh viên ở các đoạn nổi bật.`
                        : `Có ${counts.high}/${counts.total} đoạn mang dấu hiệu văn phong AI rõ rệt — khuyến nghị dùng các câu hỏi gợi ý để trao đổi trực tiếp với sinh viên.`}
                  </p>
                  <p className="text-[11px] text-emerald-200/70">
                    {LANGUAGE_LABEL[p4Result.language] || p4Result.language} · {p4Result.domain} ·
                    Chỉ dùng tham khảo vấn đáp (không trừ điểm)
                  </p>
                </div>

                {/* Right: 4 Clickable Glass KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('segments');
                      setLevelFilter((prev) => (prev === 'high' ? 'all' : 'high'));
                    }}
                    className={`rounded-xl border px-3.5 py-2.5 text-center transition-colors cursor-pointer ${
                      counts.high > 0
                        ? 'bg-rose-400/20 hover:bg-rose-400/30 border-rose-300/40'
                        : 'bg-white/10 hover:bg-white/15 border-white/15'
                    }`}
                  >
                    <div
                      className={`text-base font-bold leading-tight ${
                        counts.high > 0 ? 'text-rose-200' : 'text-white'
                      }`}
                    >
                      {counts.high}
                    </div>
                    <div className="text-[11px] text-emerald-100/80 mt-0.5 whitespace-nowrap">
                      Đậm dấu hiệu AI
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('segments');
                      setLevelFilter((prev) => (prev === 'moderate' ? 'all' : 'moderate'));
                    }}
                    className={`rounded-xl border px-3.5 py-2.5 text-center transition-colors cursor-pointer ${
                      counts.moderate > 0
                        ? 'bg-amber-400/15 hover:bg-amber-400/25 border-amber-300/30'
                        : 'bg-white/10 hover:bg-white/15 border-white/15'
                    }`}
                  >
                    <div
                      className={`text-base font-bold leading-tight ${
                        counts.moderate > 0 ? 'text-amber-200' : 'text-white'
                      }`}
                    >
                      {counts.moderate}
                    </div>
                    <div className="text-[11px] text-emerald-100/85 mt-0.5 whitespace-nowrap">
                      Nghi hỗ trợ AI
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('visual')}
                    className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2.5 text-center transition-colors cursor-pointer"
                  >
                    <div className="text-base font-bold text-white leading-tight">
                      {p4Result.eligibility.analyzed_word_count.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-emerald-100/80 mt-0.5 whitespace-nowrap">
                      Từ hợp lệ
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('notes')}
                    className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2.5 text-center transition-colors cursor-pointer"
                  >
                    <div className="text-base font-bold text-white leading-tight">
                      {notes.length}
                    </div>
                    <div className="text-[11px] text-emerald-100/80 mt-0.5 whitespace-nowrap">
                      Ghi chú GV
                    </div>
                  </button>
                </div>
              </div>
            </section>

            {/* 3. Segmented Tab Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-xl bg-slate-200/70 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setActiveTab('visual')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'visual'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 text-[#0F5B46]" />
                  Tổng quan trực quan
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('segments')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'segments'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#0F5B46]" />
                  Chi tiết đoạn văn ({counts.total})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('notes')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'notes'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#0F5B46]" />
                  Ghi chú giảng viên ({notes.length})
                </button>
              </div>

              <span className="text-[11px] text-slate-500">
                Đã loại <b>{p4Result.eligibility.excluded_blocks}</b> khối phi văn xuôi (bảng, code,
                mục lục, OCR lỗi) để tránh báo oan
              </span>
            </div>

            {/* 4. Tab Content */}
            {activeTab === 'visual' ? (
              <AiSignalVisualDashboard
                result={p4Result}
                onOpenSegmentPdf={handleOpenSegmentPdf}
                onInspectSegmentInList={(seg) => {
                  setExpandedSegmentId(seg.segment_id);
                  setLevelFilter('all');
                  setSegmentSearch('');
                  setActiveTab('segments');
                }}
                onAddNoteForSegment={(seg) => {
                  setNoteSegmentId(seg.segment_id);
                  setActiveTab('notes');
                }}
              />
            ) : activeTab === 'segments' ? (
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                {/* Filter + Search */}
                <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setLevelFilter('all')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        levelFilter === 'all'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Tất cả ({counts.total})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLevelFilter('high')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        levelFilter === 'high'
                          ? 'bg-rose-600 text-white'
                          : 'text-rose-700 hover:bg-rose-50'
                      }`}
                    >
                      Đậm dấu hiệu AI ({counts.high})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLevelFilter('moderate')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        levelFilter === 'moderate'
                          ? 'bg-amber-600 text-white'
                          : 'text-amber-700 hover:bg-amber-50'
                      }`}
                    >
                      Nghi hỗ trợ AI ({counts.moderate})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLevelFilter('low')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                        levelFilter === 'low'
                          ? 'bg-[#0F5B46] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Tự nhiên ({counts.low})
                    </button>
                    {counts.llm > 0 && (
                      <button
                        type="button"
                        onClick={() => setLevelFilter('llm')}
                        className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                          levelFilter === 'llm'
                            ? 'bg-indigo-600 text-white'
                            : 'text-indigo-700 hover:bg-indigo-50'
                        }`}
                      >
                        Đã thẩm định AI ({counts.llm})
                      </button>
                    )}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={segmentSearch}
                      onChange={(e) => setSegmentSearch(e.target.value)}
                      placeholder="Tìm nội dung đoạn hoặc tên mục..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0F5B46]"
                    />
                  </div>
                </div>

                {/* Ultra-clean Collapsed Rows */}
                {filteredSegments.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    Không có đoạn văn nào phù hợp bộ lọc hiện tại.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredSegments.map((seg, idx) => {
                      const lm = LEVEL_META[seg.level] || LEVEL_META.low;
                      const isExpanded = expandedSegmentId === seg.segment_id;
                      const hasLlm =
                        seg.llm_audit_score !== null && seg.llm_audit_score !== undefined;

                      return (
                        <div
                          key={seg.segment_id}
                          className={`px-5 py-3.5 transition-colors ${
                            isExpanded
                              ? 'bg-slate-50/75'
                              : seg.level === 'high'
                                ? 'bg-rose-50/20 hover:bg-rose-50/40'
                                : seg.level === 'moderate'
                                  ? 'bg-amber-50/15 hover:bg-amber-50/35'
                                  : 'hover:bg-slate-50/60'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                              <span className="text-[11px] font-mono text-slate-400 w-5 shrink-0">
                                #{idx + 1}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${lm.badgeClass}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${lm.dotClass}`} />
                                {lm.shortLabel}
                              </span>
                              <p
                                className={`text-sm text-slate-800 min-w-0 ${
                                  isExpanded ? 'font-medium' : 'truncate'
                                }`}
                                title={seg.text_excerpt}
                              >
                                {seg.text_excerpt}
                              </p>
                            </div>

                            <div className="flex items-center justify-end gap-2 shrink-0 pl-8 sm:pl-0">
                              {hasLlm && (
                                <span
                                  className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/70 text-[10px] font-semibold"
                                  title="Đã được LLM thẩm định chi tiết"
                                >
                                  LLM
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => handleOpenSegmentPdf(seg)}
                                className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-[#0F5B46] text-[11px] font-semibold transition-colors cursor-pointer"
                                title="Mở & highlight trên PDF"
                              >
                                Tr.{seg.page_no}
                              </button>

                              <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                                {seg.word_count} từ
                              </span>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSegmentId(isExpanded ? null : seg.segment_id)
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
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  {seg.section_title && (
                                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-[#0F5B46] font-medium">
                                      Mục: {seg.section_title}
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                                    {seg.metrics.sentence_count} câu · TB{' '}
                                    {seg.metrics.avg_sentence_length} từ/câu
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setNoteSegmentId(seg.segment_id);
                                      setActiveTab('notes');
                                    }}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-semibold cursor-pointer"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    Ghi chú đoạn này
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSegmentPdf(seg)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#0F5B46] text-xs font-semibold border border-emerald-200/70 cursor-pointer"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    Xem trên PDF (Tr.{seg.page_no})
                                  </button>
                                </div>
                              </div>

                              {/* Excerpt */}
                              <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed font-serif">
                                “{seg.text_excerpt}”
                              </div>

                              {/* 5 Transparent Mini Stylometry Bars */}
                              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                                {[
                                  {
                                    name: 'Đều câu',
                                    val: seg.metrics.uniformity_score,
                                    invert: false,
                                  },
                                  {
                                    name: 'Mẫu công thức',
                                    val: seg.metrics.template_marker_score,
                                    invert: false,
                                  },
                                  {
                                    name: 'Lặp cấu trúc',
                                    val: seg.metrics.repetition_score,
                                    invert: false,
                                  },
                                  {
                                    name: 'Chi tiết kỹ thuật',
                                    val: seg.metrics.specificity_score,
                                    invert: true,
                                  },
                                  {
                                    name: 'Lệch văn phong',
                                    val: seg.metrics.style_shift_score,
                                    invert: false,
                                  },
                                ].map((item) => {
                                  const pct = Math.round(item.val * 100);
                                  const barColor = item.invert
                                    ? 'bg-emerald-500'
                                    : pct >= 60
                                      ? 'bg-rose-500'
                                      : pct >= 40
                                        ? 'bg-amber-500'
                                        : 'bg-slate-400';
                                  return (
                                    <div
                                      key={item.name}
                                      className="rounded-lg bg-white border border-slate-200/70 p-2.5 space-y-1.5"
                                    >
                                      <div className="flex items-center justify-between text-[10.5px]">
                                        <span className="text-slate-500 font-medium">
                                          {item.name}
                                        </span>
                                        <span className="font-mono font-semibold text-slate-700">
                                          {pct}%
                                        </span>
                                      </div>
                                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                        <div
                                          className={`h-full rounded-full ${barColor}`}
                                          style={{ width: `${Math.max(4, pct)}%` }}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              {/* Reasons + LLM Audit Rationale */}
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 space-y-2">
                                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Cơ sở chỉ số văn phong
                                  </p>
                                  <ul className="space-y-1.5 text-xs text-slate-700">
                                    {seg.reasons.map((r, rIdx) => (
                                      <li key={rIdx} className="flex items-start gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5 shrink-0" />
                                        <span>{r}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>

                                {seg.llm_rationale && (
                                  <div className="rounded-xl bg-indigo-50/50 border border-indigo-200/70 p-3.5 space-y-1.5">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                                      Nhận định thẩm định LLM
                                    </p>
                                    <p className="text-xs text-slate-700 leading-relaxed">
                                      {seg.llm_rationale}
                                    </p>
                                  </div>
                                )}
                              </div>

                              {/* Quick Oral Defense Verification Question */}
                              {seg.verification_question && (
                                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3.5 flex items-start justify-between gap-3">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <HelpCircle className="w-4 h-4 text-[#0F5B46] mt-0.5 shrink-0" />
                                    <div className="space-y-0.5">
                                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F5B46]">
                                        Gợi ý câu hỏi kiểm chứng nhanh khi vấn đáp
                                      </p>
                                      <p className="text-xs sm:text-[13px] font-medium text-slate-800 leading-relaxed">
                                        {seg.verification_question}
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopyQuestion(
                                        seg.segment_id,
                                        seg.verification_question || ''
                                      )
                                    }
                                    className="p-1.5 rounded-lg text-[#0F5B46] hover:bg-emerald-100 shrink-0 cursor-pointer"
                                    title="Sao chép câu hỏi"
                                  >
                                    {copiedQuestionId === seg.segment_id ? (
                                      <Check className="w-4 h-4" />
                                    ) : (
                                      <Copy className="w-4 h-4" />
                                    )}
                                  </button>
                                </div>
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
              /* Instructor Integrity Notes Tab (Persisted in PostgreSQL) */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <form
                  onSubmit={handleAddNote}
                  className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3.5"
                >
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Thêm ghi chú liêm chính học thuật
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ghi nhận kết quả trao đổi vấn đáp với sinh viên (được lưu bền vững vào CSDL).
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-slate-600 block">
                      Gắn với đoạn văn (tùy chọn)
                    </label>
                    <select
                      value={noteSegmentId}
                      onChange={(e) => setNoteSegmentId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 text-slate-700"
                    >
                      <option value="">— Ghi chú chung cho toàn báo cáo —</option>
                      {segments.slice(0, 20).map((seg) => (
                        <option key={seg.segment_id} value={seg.segment_id}>
                          Tr.{seg.page_no} · {seg.section_title || 'Đoạn văn'} (
                          {LEVEL_META[seg.level].shortLabel})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-slate-600 block">
                      Nội dung ghi chú của giảng viên
                    </label>
                    <textarea
                      rows={4}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="VD: Đã hỏi nhóm SV về phần kiến trúc tại Trang 6, sinh viên giải thích rõ luồng xử lý và chỉ dùng AI hỗ trợ rà soát ngữ pháp."
                      className="w-full px-3 py-2.5 rounded-xl text-xs bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0F5B46]"
                      required
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="w-full"
                    disabled={savingNote || !noteInput.trim()}
                    icon={
                      savingNote ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <MessageSquare className="w-4 h-4" />
                      )
                    }
                  >
                    {savingNote ? 'Đang lưu ghi chú...' : 'Lưu ghi chú giảng viên'}
                  </Button>
                </form>

                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      Nhật ký ghi chú ({notes.length})
                    </h3>
                  </div>

                  {notes.length === 0 ? (
                    <div className="p-10 text-center text-xs text-slate-500">
                      Chưa có ghi chú nào. Thêm ghi chú ở khung bên trái sau khi trao đổi với nhóm
                      sinh viên.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {notes.map((n) => {
                        const linkedSeg = n.segment_id ? segmentLookup.get(n.segment_id) : null;
                        return (
                          <div key={n.id} className="p-4 flex items-start justify-between gap-3">
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                <span className="font-semibold text-slate-800">
                                  {n.author_name}
                                </span>
                                <span>·</span>
                                <span>{new Date(n.created_at).toLocaleString('vi-VN')}</span>
                                {linkedSeg && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSegmentPdf(linkedSeg)}
                                    className="px-2 py-0.5 rounded bg-emerald-50 text-[#0F5B46] font-semibold cursor-pointer"
                                  >
                                    Tr.{linkedSeg.page_no}
                                  </button>
                                )}
                              </div>
                              <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                                {n.note}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteNote(n.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
                              title="Xóa ghi chú"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* PDF Evidence Overlay Modal */}
      {pdfSegment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/80">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#0F5B46] shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0F5B46]">
                    Đối chiếu đoạn văn trên báo cáo PDF (Trang {currentPdfPage})
                  </span>
                </div>
                <p className="text-xs text-slate-700 truncate mt-0.5">
                  {pdfSegment.section_title || pdfSegment.text_excerpt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPdfSegment(null)}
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

export default function AiSignalsPage() {
  return (
    <Suspense
      fallback={<div className="p-8 text-center text-slate-400 text-xs">Đang tải...</div>}
    >
      <AiSignalsContent />
    </Suspense>
  );
}
