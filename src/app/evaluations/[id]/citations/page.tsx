'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  HelpCircle,
  FileText,
  BookOpen,
  MessageSquare,
  RefreshCw,
  Play,
  ExternalLink,
  Eye,
  Check,
  Search,
  Bookmark,
  Sparkles,
  ChevronLeft,
  Cpu,
  Clock,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { EvaluationSubNav } from '@/components/layout/EvaluationSubNav';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { pipelineService } from '@/services/pipeline.service';
import { referenceService } from '@/services/reference.service';
import { submissionService } from '@/services/submission.service';
import { projectService } from '@/services/project.service';
import { groupService } from '@/services/group.service';
import {
  Pipeline2DetailResult,
  ResolvedReferenceDetail,
  ClaimCitationDetail,
} from '@/types';

function isUuid(val?: string): boolean {
  if (!val) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

function getMarkerNumber(marker?: string): number {
  if (!marker) return 999;
  const match = marker.match(/\d+/);
  return match ? parseInt(match[0], 10) : 999;
}

function formatAuthors(authors?: any[]): string {
  if (!authors || !authors.length) return '';
  const names = authors
    .map((a) => {
      if (typeof a === 'string') return a;
      if (a.name) return a.name;
      if (a.family && a.given) return `${a.given} ${a.family}`;
      if (a.family) return a.family;
      if (a.given) return a.given;
      return null;
    })
    .filter(Boolean) as string[];

  const unique = Array.from(new Set(names));
  return unique.join(', ');
}

function getResolverProvider(ref: ResolvedReferenceDetail): string {
  if (ref.doi || ref.canonical_url?.includes('doi.org') || ref.canonical_url?.includes('crossref')) {
    return 'Crossref DOI';
  }
  if (ref.canonical_url?.includes('openlibrary.org') || ref.canonical_url?.includes('isbn')) {
    return 'Open Library';
  }
  if (ref.canonical_url?.includes('datatracker.ietf.org') || ref.canonical_url?.includes('rfc')) {
    return 'IETF RFC Catalog';
  }
  return 'Web Metadata';
}

function getIdentifier(ref: ResolvedReferenceDetail): string {
  if (ref.doi) return ref.doi;
  if (ref.canonical_url) {
    if (ref.canonical_url.includes('openlibrary.org/works/')) {
      const parts = ref.canonical_url.split('/works/');
      return parts[1] || ref.canonical_url;
    }
    if (ref.canonical_url.includes('rfc')) {
      const match = ref.canonical_url.match(/rfc\d+/i);
      return match ? match[0].toUpperCase() : 'RFC';
    }
    try {
      const url = new URL(ref.canonical_url);
      return url.hostname + url.pathname;
    } catch {
      return ref.canonical_url;
    }
  }
  return '—';
}

function CitationsContent() {
  const params = useParams();
  const rawId = typeof params?.id === 'string' ? params.id : '';
  const submissionId = isUuid(rawId) ? rawId : '';

  // Submission metadata (synchronized with P1, P3, P4)
  const [meta, setMeta] = useState({
    projectTitle: 'Đang tải thông tin đề án...',
    groupName: 'Đang tải...',
    attemptNo: 1,
  });

  // Tab xem: 'references' (danh mục tài liệu tham khảo) hoặc 'citations' (đối soát trích dẫn chi tiết)
  const [activeTab, setActiveTab] = useState<'references' | 'citations'>('references');

  // Bộ lọc danh mục tài liệu tham khảo: chỉ gồm 'all', 'cited', 'uncited'
  const [refFilter, setRefFilter] = useState<'all' | 'cited' | 'uncited'>('all');

  // Bộ lọc đối soát trích dẫn
  const [verdictFilter, setVerdictFilter] = useState<'all' | 'NEI' | 'SUPPORT' | 'REFUTE'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Dữ liệu thẩm định gọi trực tiếp từ API BE
  const [p2Result, setP2Result] = useState<Pipeline2DetailResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // Modals
  const [selectedReference, setSelectedReference] = useState<ResolvedReferenceDetail | null>(null);
  const [selectedCitation, setSelectedCitation] = useState<ClaimCitationDetail | null>(null);

  // Ghi chú và review
  const [reviewedClaims, setReviewedClaims] = useState<Record<string, boolean>>({});
  const [teacherNotes, setTeacherNotes] = useState<Record<string, string>>({});
  const [currentNote, setCurrentNote] = useState('');
  const [runningAction, setRunningAction] = useState<'resolve' | 'p2' | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Fetch dữ liệu từ API Backend: GET /api/v1/submissions/{submission_id} & /pipelines/p2/results
  const fetchP2Results = useCallback(async () => {
    if (!submissionId) {
      setLoading(false);
      setApiError('Mã bài nộp không hợp lệ.');
      return;
    }
    try {
      setLoading(true);
      setApiError(null);
      const [subRes, data] = await Promise.all([
        submissionService.getSubmissionDetail(submissionId).catch(() => null),
        pipelineService.getPipeline2Results(submissionId),
      ]);
      if (subRes) {
        let projectTitle = `Bài nộp ${submissionId.slice(0, 8)}`;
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
      setP2Result(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi khi gọi API kết quả Pipeline 2';
      setApiError(msg);
      setP2Result(null);
    } finally {
      setLoading(false);
    }
  }, [submissionId]);

  useEffect(() => {
    fetchP2Results();
  }, [fetchP2Results]);

  // Sắp xếp danh sách tài liệu tham khảo theo thứ tự nhãn [1], [2], ... [11]
  const referencesList = useMemo(() => {
    if (!p2Result?.references) return [];
    return [...p2Result.references].sort(
      (a, b) => getMarkerNumber(a.marker) - getMarkerNumber(b.marker)
    );
  }, [p2Result]);

  // Tìm kiếm liên kết giữa tài liệu tham khảo và claim trích dẫn
  const getCitationStatusForRef = useCallback(
    (ref: ResolvedReferenceDetail) => {
      const marker = ref.marker?.trim();
      const matchedCitation = p2Result?.citations?.find(
        (c) =>
          c.citation_marker?.trim() === marker ||
          (c.submission_reference_id && c.submission_reference_id === ref.id)
      );

      if (!matchedCitation) {
        return { isCited: false, status: 'uncited' as const, badgeText: 'Chưa trích dẫn' };
      }

      if (matchedCitation.verdict === 'NEI' || matchedCitation.requires_review) {
        return {
          isCited: true,
          status: 'review' as const,
          badgeText: 'Cần duyệt (NEI)',
          verdict: matchedCitation.verdict,
          citation: matchedCitation,
        };
      }

      if (matchedCitation.verdict === 'REFUTE') {
        return {
          isCited: true,
          status: 'refute' as const,
          badgeText: 'Mâu thuẫn (REFUTE)',
          verdict: matchedCitation.verdict,
          citation: matchedCitation,
        };
      }

      return {
        isCited: true,
        status: 'verified' as const,
        badgeText: 'Đã thẩm định',
        verdict: matchedCitation.verdict || 'SUPPORT',
        citation: matchedCitation,
      };
    },
    [p2Result]
  );

  // Đếm số lượng theo bộ lọc (Đã trích dẫn vs Chưa trích dẫn)
  const counts = useMemo(() => {
    let cited = 0;
    let uncited = 0;
    referencesList.forEach((ref) => {
      const statusInfo = getCitationStatusForRef(ref);
      if (statusInfo.isCited) cited++;
      else uncited++;
    });
    return {
      total: referencesList.length,
      cited,
      uncited,
    };
  }, [referencesList, getCitationStatusForRef]);

  // Lọc tài liệu tham khảo theo bộ lọc: 'all' | 'cited' | 'uncited' và từ khóa
  const filteredReferences = useMemo(() => {
    let list = referencesList;

    if (refFilter === 'cited') {
      list = list.filter((r) => getCitationStatusForRef(r).isCited);
    } else if (refFilter === 'uncited') {
      list = list.filter((r) => !getCitationStatusForRef(r).isCited);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((r) => {
        const raw = r.raw_citation?.toLowerCase() || '';
        const title = r.title?.toLowerCase() || '';
        const marker = r.marker?.toLowerCase() || '';
        const authors = formatAuthors(r.authors).toLowerCase();
        const doi = r.doi?.toLowerCase() || '';
        return raw.includes(q) || title.includes(q) || marker.includes(q) || authors.includes(q) || doi.includes(q);
      });
    }

    return list;
  }, [referencesList, refFilter, searchQuery, getCitationStatusForRef]);

  // Lọc danh sách đối soát trích dẫn
  const filteredCitations = useMemo(() => {
    if (!p2Result?.citations) return [];
    return p2Result.citations.filter((c) => {
      if (verdictFilter !== 'all' && c.verdict !== verdictFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          c.claim_text?.toLowerCase().includes(q) ||
          c.citation_marker?.toLowerCase().includes(q) ||
          c.rationale?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [p2Result, verdictFilter, searchQuery]);

  // Hành động kích hoạt lại
  const handleRunPipeline2 = async () => {
    setRunningAction('p2');
    setApiError(null);
    setActionSuccessMessage(null);
    try {
      await pipelineService.runPipeline2(submissionId);
      setActionSuccessMessage('Đã kích hoạt chạy lại Pipeline 2 thẩm định trích dẫn thành công!');
      await fetchP2Results();
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Lỗi khi kích hoạt Pipeline 2');
    } finally {
      setRunningAction(null);
    }
  };

  const handleResolveReferences = async () => {
    setRunningAction('resolve');
    setApiError(null);
    setActionSuccessMessage(null);
    try {
      const summary = await referenceService.resolveReferences(submissionId);
      setActionSuccessMessage(`Đã định danh ${summary.resolved}/${summary.total} tài liệu thành công!`);
      await fetchP2Results();
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Lỗi khi định danh tài liệu');
    } finally {
      setRunningAction(null);
    }
  };

  const handleToggleReview = (claimId: string) => {
    setReviewedClaims((prev) => ({ ...prev, [claimId]: !prev[claimId] }));
  };

  const handleSaveNote = (claimId: string) => {
    if (!currentNote.trim()) return;
    setTeacherNotes((prev) => ({ ...prev, [claimId]: currentNote }));
    setCurrentNote('');
  };

  // Helper hiển thị badge trạng thái thẩm định cho bảng tài liệu tham khảo
  const renderRefStatusBadge = (status: 'verified' | 'review' | 'refute' | 'uncited') => {
    switch (status) {
      case 'verified':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
            Đã thẩm định
          </span>
        );
      case 'review':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]">
            Cần duyệt (NEI)
          </span>
        );
      case 'refute':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
            Mâu thuẫn (REFUTE)
          </span>
        );
      case 'uncited':
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-500">
            Chưa trích dẫn
          </span>
        );
    }
  };

  // Helper hiển thị badge đơn vị phân giải
  const renderResolverBadge = (provider: string) => {
    switch (provider) {
      case 'Crossref DOI':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-medium bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]">
            Crossref DOI
          </span>
        );
      case 'Open Library':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-medium bg-[#FAF5FF] text-[#9333EA] border border-[#E9D5FF]">
            Open Library
          </span>
        );
      case 'IETF RFC Catalog':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-medium bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
            IETF RFC Catalog
          </span>
        );
      case 'Web Metadata':
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-medium bg-[#F0FDFA] text-[#0D9488] border border-[#99F6E4]">
            Web Metadata
          </span>
        );
    }
  };

  const getVerdictBadge = (verdict?: string | null) => {
    switch (verdict?.toUpperCase()) {
      case 'SUPPORT':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
            Khớp nguồn (SUPPORT)
          </span>
        );
      case 'NEI':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            Chưa đủ căn cứ (NEI)
          </span>
        );
      case 'REFUTE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
            <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
            Mâu thuẫn nguồn (REFUTE)
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-50 text-gray-700 border border-gray-200">
            <HelpCircle className="w-3.5 h-3.5 text-gray-500" />
            Chưa xác định
          </span>
        );
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC] min-h-screen">
      <Topbar
        breadcrumbs={[
          { label: 'Danh sách bài đánh giá', href: '/overview' },
          { label: meta.projectTitle, href: `/evaluations/${rawId || submissionId}` },
          { label: 'Thẩm định trích dẫn' },
        ]}
      />

      <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Compact Header (synchronized with P1, P3, P4) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Link
              href={`/evaluations/${rawId || submissionId}`}
              className="mt-0.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors shrink-0"
              title="Quay lại tổng hợp đánh giá"
            >
              <ChevronLeft className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {meta.projectTitle}
                </h1>
                {!p2Result && !loading && (
                  <Badge variant="neutral" size="sm">
                    Chưa có dữ liệu
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 mt-0.5">
                <span className="font-medium text-slate-700">{meta.groupName}</span>
                <span>·</span>
                <span>Lần nộp #{meta.attemptNo}</span>
                {p2Result?.model_version && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="w-3 h-3 text-slate-400" />
                      {p2Result.model_version}
                    </span>
                  </>
                )}
                {typeof p2Result?.duration_seconds === 'number' && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {p2Result.duration_seconds.toFixed(1)}s
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={handleResolveReferences}
              disabled={runningAction !== null}
              icon={<RefreshCw className={`w-3.5 h-3.5 ${runningAction === 'resolve' ? 'animate-spin' : ''}`} />}
            >
              {runningAction === 'resolve' ? 'Đang phân giải...' : 'Định danh nguồn'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleRunPipeline2}
              disabled={runningAction !== null}
              icon={<Play className="w-3.5 h-3.5" />}
            >
              {runningAction === 'p2' ? 'Đang thẩm định...' : 'Chạy lại Pipeline 2'}
            </Button>
          </div>
        </div>

        {/* Sub Navigation */}
        <Suspense fallback={<div className="h-10 bg-gray-100 rounded-xl animate-pulse mb-6" />}>
          <EvaluationSubNav evaluationId={rawId || submissionId} />
        </Suspense>

        {/* Thông báo thông tin / lỗi nếu có */}
        {apiError && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start justify-between gap-3 text-xs text-red-800">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Lỗi khi gọi API:</p>
                <p className="mt-0.5">{apiError}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={fetchP2Results}>
              Thử lại
            </Button>
          </div>
        )}

        {actionSuccessMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-xs text-emerald-800">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccessMessage}</span>
          </div>
        )}

        {/* 5 Thẻ Thống Kê Tổng Quan (gồm đủ SUPPORT / REFUTE / NEI / Chưa trích dẫn) */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card padding="md" className="bg-white border-gray-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Tổng nguồn tham khảo
              </span>
              <BookOpen className="w-4 h-4 text-gray-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-gray-900">
                {loading ? '...' : counts.total}
              </span>
              <span className="text-xs text-gray-500">tài liệu</span>
            </div>
            <div className="mt-2 text-[11px] text-gray-500">
              Trích xuất từ phần References
            </div>
          </Card>

          <Card padding="md" className="bg-white border-emerald-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                Khớp nguồn (SUPPORT)
              </span>
              <CheckCircle className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-emerald-700">
                {loading ? '...' : (p2Result?.metrics?.support ?? 0)}
              </span>
              <span className="text-xs font-semibold text-emerald-600">
                {counts.cited > 0
                  ? `${Math.round(((p2Result?.metrics?.support ?? 0) / counts.cited) * 100)}% cặp`
                  : ''}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-emerald-600 font-medium">
              Khớp với bằng chứng tài liệu nguồn
            </div>
          </Card>

          <Card padding="md" className="bg-white border-red-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-red-700 uppercase tracking-wider">
                Bác bỏ (REFUTE)
              </span>
              <AlertTriangle className="w-4 h-4 text-red-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-red-700">
                {loading ? '...' : (p2Result?.metrics?.refute ?? 0)}
              </span>
              <span className="text-xs font-semibold text-red-600">cặp</span>
            </div>
            <div className="mt-2 text-[11px] text-red-600 font-medium">
              Mâu thuẫn nguồn (cần GV kiểm tra)
            </div>
          </Card>

          <Card padding="md" className="bg-white border-amber-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-800 uppercase tracking-wider">
                Chưa đủ bằng chứng (NEI)
              </span>
              <AlertCircle className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-amber-700">
                {loading ? '...' : (p2Result?.metrics?.nei ?? 0)}
              </span>
              <span className="text-xs font-semibold text-amber-800">cặp</span>
            </div>
            <div className="mt-2 text-[11px] text-amber-700 font-medium">
              Cần đối chiếu thêm tài liệu gốc
            </div>
          </Card>

          <Card padding="md" className="bg-white border-blue-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-800 uppercase tracking-wider">
                Chưa có trích dẫn
              </span>
              <Bookmark className="w-4 h-4 text-blue-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-blue-800">
                {loading ? '...' : counts.uncited}
              </span>
              <span className="text-xs text-blue-700 font-semibold">tài liệu</span>
            </div>
            <div className="mt-2 text-[11px] text-blue-700 font-medium">
              Có trong References nhưng chưa ghép cặp
            </div>
          </Card>
        </div>

        {/* Tab chuyển đổi chế độ xem */}
        <div className="flex items-center justify-between border-b border-gray-200">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setActiveTab('references')}
              className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === 'references'
                  ? 'border-[#0F5B46] text-[#0F5B46]'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Danh mục tài liệu tham khảo ({counts.total})</span>
            </button>
            <button
              onClick={() => setActiveTab('citations')}
              className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === 'citations'
                  ? 'border-[#0F5B46] text-[#0F5B46]'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Đối soát trích dẫn chi tiết ({p2Result?.citations?.length || 0})</span>
            </button>
          </div>

          <div className="pb-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={activeTab === 'references' ? 'Tìm trích dẫn, tiêu đề, tác giả...' : 'Tìm trích dẫn...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-lg w-60 focus:outline-hidden focus:ring-1 focus:ring-[#0F5B46]"
              />
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* PHẦN 1: BẢNG DANH MỤC THAM KHẢO CHUẨN HÓA (DỮ LIỆU TỪ API)     */}
        {/* ============================================================== */}
        {activeTab === 'references' && (
          <div className="bg-white border border-gray-200/90 rounded-2xl shadow-xs overflow-hidden">
            {/* Header của bảng danh mục tham khảo */}
            <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-base font-bold text-gray-900">
                    Danh mục {counts.total} Tài liệu Tham khảo đã chuẩn hóa
                  </h3>
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
                    Trang 36
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Dữ liệu trích xuất từ phần References của báo cáo đồ án, đã đối soát qua Crossref, Open Library và IETF RFC.
                </p>
              </div>

              {/* Chỉ hiển thị 3 nút lọc: Tất cả, Đã trích dẫn, Chưa trích dẫn */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setRefFilter('all')}
                  className={`px-3 py-1 text-xs rounded-full font-medium transition-all ${
                    refFilter === 'all'
                      ? 'bg-gray-900 text-white shadow-2xs'
                      : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  Tất cả ({counts.total})
                </button>

                <button
                  onClick={() => setRefFilter('cited')}
                  className={`px-3 py-1 text-xs rounded-full font-medium transition-all ${
                    refFilter === 'cited'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] hover:bg-emerald-100/60'
                  }`}
                >
                  Đã trích dẫn ({counts.cited})
                </button>

                <button
                  onClick={() => setRefFilter('uncited')}
                  className={`px-3 py-1 text-xs rounded-full font-medium transition-all ${
                    refFilter === 'uncited'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] hover:bg-amber-100/60'
                  }`}
                >
                  Chưa trích dẫn ({counts.uncited})
                </button>
              </div>
            </div>

            {/* Bảng dữ liệu 6 cột (đã bỏ cột Vị trí PDF) */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/60 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    <th className="px-4 py-3 w-14">REF</th>
                    <th className="px-4 py-3 w-32">TRẠNG THÁI</th>
                    <th className="px-4 py-3 min-w-[360px]">TRÍCH DẪN</th>
                    <th className="px-4 py-3 w-36 text-center">ĐƠN VỊ PHÂN GIẢI</th>
                    <th className="px-4 py-3 w-48">ĐỊNH DANH / DOI</th>
                    <th className="px-4 py-3 w-20 text-center">CHI TIẾT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-xs text-gray-400">
                        Đang tải danh mục tài liệu tham khảo từ Backend...
                      </td>
                    </tr>
                  ) : filteredReferences.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-xs text-gray-400">
                        Không có tài liệu nào phù hợp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    filteredReferences.map((item) => {
                      const statusInfo = getCitationStatusForRef(item);
                      const resolver = getResolverProvider(item);
                      const identifier = getIdentifier(item);
                      const authorsText = formatAuthors(item.authors);
                      const isNeiReview = statusInfo.status === 'review';

                      return (
                        <tr
                          key={item.id}
                          className={`hover:bg-gray-50/70 transition-colors ${
                            isNeiReview ? 'bg-amber-50/25' : ''
                          }`}
                        >
                          {/* Cột 1: REF */}
                          <td className="px-4 py-4 font-mono font-bold text-xs align-top">
                            <span
                              className={
                                isNeiReview
                                  ? 'text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200'
                                  : 'text-gray-900'
                              }
                            >
                              {item.marker || '[-]'}
                            </span>
                          </td>

                          {/* Cột 2: TRẠNG THÁI */}
                          <td className="px-4 py-4 align-top whitespace-nowrap">
                            {renderRefStatusBadge(statusInfo.status)}
                          </td>

                          {/* Cột 3: TRÍCH DẪN (Nội dung chính là Trích dẫn trong báo cáo, bên dưới là Tài liệu chuẩn hóa & tác giả) */}
                          <td className="px-4 py-4 align-top">
                            {/* Nội dung chính: Trích dẫn trong báo cáo */}
                            <div className="font-semibold text-gray-900 text-xs leading-relaxed">
                              {item.raw_citation || 'Chưa có thông tin trích dẫn thô'}
                            </div>

                            {/* Phần nhỏ bên dưới: Tài liệu chuẩn hóa & tác giả */}
                            <div className="text-[11px] text-gray-500 mt-1.5 flex flex-wrap items-center gap-1.5 leading-snug">
                              <span className="font-medium text-gray-700">Tài liệu chuẩn hóa:</span>
                              <span className="font-semibold text-gray-900">
                                {item.title || 'Chưa định danh tiêu đề'}
                              </span>
                              {authorsText && (
                                <span className="text-gray-500">— {authorsText}</span>
                              )}
                              {item.publication_year && (
                                <span className="text-gray-400">({item.publication_year})</span>
                              )}
                            </div>
                          </td>

                          {/* Cột 4: ĐƠN VỊ PHÂN GIẢI */}
                          <td className="px-4 py-4 align-top text-center whitespace-nowrap">
                            {renderResolverBadge(resolver)}
                          </td>

                          {/* Cột 5: ĐỊNH DANH / DOI */}
                          <td className="px-4 py-4 align-top font-mono text-[11px] whitespace-nowrap">
                            {item.canonical_url ? (
                              <a
                                href={item.canonical_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-gray-700 hover:text-blue-600 hover:underline group"
                              >
                                <span className="truncate max-w-[180px]">{identifier}</span>
                                <ExternalLink className="w-3 h-3 text-gray-400 group-hover:text-blue-600 shrink-0" />
                              </a>
                            ) : (
                              <span className="text-gray-600">{identifier}</span>
                            )}
                          </td>

                          {/* Cột 6: CHI TIẾT */}
                          <td className="px-4 py-4 align-top text-center whitespace-nowrap">
                            <button
                              onClick={() => setSelectedReference(item)}
                              className="text-xs font-semibold text-gray-600 hover:text-[#0F5B46] hover:underline"
                            >
                              Xem
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* PHẦN 2: DANH SÁCH ĐỐI SOÁT TRÍCH DẪN CHI TIẾT                   */}
        {/* ============================================================== */}
        {activeTab === 'citations' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 font-medium">Lọc theo kết luận:</span>
                <button
                  onClick={() => setVerdictFilter('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                    verdictFilter === 'all'
                      ? 'bg-gray-900 text-white shadow-2xs'
                      : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Tất cả ({p2Result?.citations?.length || 0})
                </button>
                <button
                  onClick={() => setVerdictFilter('NEI')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                    verdictFilter === 'NEI'
                      ? 'bg-amber-700 text-white shadow-2xs'
                      : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  Cần xem xét / NEI ({p2Result?.metrics?.nei ?? 0})
                </button>
                <button
                  onClick={() => setVerdictFilter('SUPPORT')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                    verdictFilter === 'SUPPORT'
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  Khớp nguồn / SUPPORT ({p2Result?.metrics?.support ?? 0})
                </button>
              </div>

              <div className="text-xs text-gray-500">
                Hiển thị <b>{filteredCitations.length}</b> mục đối soát
              </div>
            </div>

            <div className="space-y-3.5">
              {filteredCitations.map((citation, idx) => {
                const refItem = p2Result?.references?.find(
                  (r) =>
                    r.marker?.trim() === citation.citation_marker?.trim() ||
                    r.id === citation.submission_reference_id
                );
                const isReviewed = reviewedClaims[citation.claim_id];
                const teacherNote = teacherNotes[citation.claim_id];

                return (
                  <div
                    key={citation.claim_id || idx}
                    className="bg-white border border-gray-200/90 hover:border-gray-300 rounded-xl p-5 shadow-xs transition-all space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 bg-[#0F5B46] text-white font-mono font-bold text-xs rounded-md shadow-2xs">
                          {citation.citation_marker}
                        </span>
                        {getVerdictBadge(citation.verdict)}
                        {citation.requires_review && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                            <AlertTriangle className="w-3 h-3 text-amber-600" /> Cần giảng viên xem xét
                          </span>
                        )}
                        {isReviewed && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            <Check className="w-3 h-3 text-emerald-600" /> Đã kiểm tra
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="text-[11px] text-gray-400 block">Độ tin cậy AI</span>
                          <span className="text-xs font-bold text-gray-800">
                            {citation.confidence ? `${Math.round(citation.confidence * 100)}%` : '—'}
                          </span>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setSelectedCitation(citation)}
                          icon={<Eye className="w-3.5 h-3.5" />}
                        >
                          Xem chi tiết đối chiếu
                        </Button>
                      </div>
                    </div>

                    <div className="bg-gray-50 border border-gray-100 rounded-xl p-3.5 text-xs text-gray-800 leading-relaxed font-serif italic">
                      &ldquo;{citation.claim_text}&rdquo;
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-gray-100 text-xs">
                      <div className="flex items-start gap-2 text-gray-700">
                        <BookOpen className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold text-gray-900">
                            {refItem?.title || 'Tài liệu tham khảo ' + citation.citation_marker}
                          </span>
                          {refItem && (
                            <span className="text-gray-500 ml-1.5">
                              — {formatAuthors(refItem.authors)}
                              {refItem.publication_year ? ` (${refItem.publication_year})` : ''}
                            </span>
                          )}
                        </div>
                      </div>

                      {refItem?.canonical_url && (
                        <a
                          href={refItem.canonical_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#0F5B46] hover:underline font-medium shrink-0"
                        >
                          <span>Xem tài liệu gốc</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {citation.rationale && (
                      <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 text-xs text-slate-700 leading-relaxed flex items-start gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-[#0F5B46] shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold text-gray-900">Phân tích thẩm định: </span>
                          <span>{citation.rationale}</span>
                        </div>
                      </div>
                    )}

                    {teacherNote && (
                      <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-2.5 text-xs text-amber-900 flex items-start gap-2">
                        <MessageSquare className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold">Ghi chú của giảng viên: </span>
                          <span>{teacherNote}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* MODAL 1: XEM CHI TIẾT TÀI LIỆU THAM KHẢO TỪ BẢNG               */}
        {/* ============================================================== */}
        {selectedReference && (
          <Modal
            isOpen={true}
            onClose={() => setSelectedReference(null)}
            maxWidth="2xl"
            title={`Tài Liệu Tham Khảo ${selectedReference.marker || ''}`}
            footer={
              <div className="flex items-center justify-between w-full">
                {selectedReference.canonical_url ? (
                  <a
                    href={selectedReference.canonical_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-[#0F5B46] font-semibold hover:underline"
                  >
                    <span>Mở trang tài liệu gốc ({getResolverProvider(selectedReference)})</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <div />
                )}
                <Button variant="outline" onClick={() => setSelectedReference(null)}>
                  Đóng
                </Button>
              </div>
            }
          >
            {(() => {
              const statusInfo = getCitationStatusForRef(selectedReference);
              const resolver = getResolverProvider(selectedReference);
              const authorsText = formatAuthors(selectedReference.authors);

              return (
                <div className="space-y-4 text-xs">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      {renderRefStatusBadge(statusInfo.status)}
                      {renderResolverBadge(resolver)}
                    </div>
                    <h4 className="text-base font-bold text-gray-900 leading-snug">
                      {selectedReference.title || 'Chưa định danh tiêu đề'}
                    </h4>
                  </div>

                  <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 space-y-1.5">
                    <div>
                      <span className="text-gray-400 block text-[11px] font-semibold">Tác giả & Xuất bản</span>
                      <span className="font-semibold text-gray-900 block">
                        {authorsText || 'Chưa rõ tác giả'}
                        {selectedReference.publication_year ? ` (${selectedReference.publication_year})` : ''}
                      </span>
                    </div>
                    {selectedReference.doi && (
                      <div className="text-[11px] text-gray-600 font-mono">
                        DOI: <b>{selectedReference.doi}</b>
                      </div>
                    )}
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                      Trích dẫn trong báo cáo (Raw Citation)
                    </span>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px] text-slate-800 leading-relaxed">
                      {selectedReference.raw_citation}
                    </div>
                  </div>

                  {selectedReference.abstract && (
                    <div>
                      <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                        Trích yếu tài liệu (Abstract) dùng để đối soát
                      </span>
                      <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl leading-relaxed text-gray-700 max-h-56 overflow-y-auto">
                        {selectedReference.abstract}
                      </div>
                    </div>
                  )}

                  {/* Hiển thị câu trích dẫn liên quan nếu có */}
                  {statusInfo.citation && (
                    <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-1">
                      <span className="text-[11px] font-semibold text-emerald-800 block">
                        Khẳng định trong đồ án dẫn chứng tài liệu này:
                      </span>
                      <p className="text-gray-800 italic font-serif">
                        &ldquo;{statusInfo.citation.claim_text}&rdquo;
                      </p>
                      <div className="pt-1 text-[11px] text-emerald-700 font-medium">
                        Phán quyết: <b>{statusInfo.citation.verdict}</b> (Độ tin cậy: {statusInfo.citation.confidence ? `${Math.round(statusInfo.citation.confidence * 100)}%` : '—'})
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </Modal>
        )}

        {/* ============================================================== */}
        {/* MODAL 2: XEM CHI TIẾT ĐỐI CHIẾU TRÍCH DẪN                       */}
        {/* ============================================================== */}
        {selectedCitation && (
          <Modal
            isOpen={true}
            onClose={() => setSelectedCitation(null)}
            maxWidth="3xl"
            title={`Chi Tiết Đối Chiếu Trích Dẫn ${selectedCitation.citation_marker}`}
            footer={
              <div className="flex items-center justify-between w-full">
                <Button
                  variant="outline"
                  onClick={() => handleToggleReview(selectedCitation.claim_id)}
                  icon={<Check className="w-4 h-4" />}
                >
                  {reviewedClaims[selectedCitation.claim_id]
                    ? 'Bỏ đánh dấu kiểm tra'
                    : 'Đánh dấu đã kiểm tra'}
                </Button>
                <Button variant="outline" onClick={() => setSelectedCitation(null)}>
                  Đóng
                </Button>
              </div>
            }
          >
            {(() => {
              const refDoc = p2Result?.references?.find(
                (r) =>
                  r.marker?.trim() === selectedCitation.citation_marker?.trim() ||
                  r.id === selectedCitation.submission_reference_id
              );

              return (
                <div className="space-y-6 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
                    <div className="flex items-center gap-2.5">
                      <span className="px-3 py-1 bg-[#0F5B46] text-white font-mono font-bold text-sm rounded-lg shadow-2xs">
                        {selectedCitation.citation_marker}
                      </span>
                      {getVerdictBadge(selectedCitation.verdict)}
                      <span className="text-gray-500 font-medium">
                        Giai đoạn: <b>{selectedCitation.verification_stage || 'ABSTRACT'}</b>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-gray-500">Độ tin cậy AI:</span>
                      <span className="font-bold text-gray-900 bg-white px-2.5 py-1 rounded-md border border-gray-200">
                        {selectedCitation.confidence ? `${Math.round(selectedCitation.confidence * 100)}%` : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#0F5B46]" />
                      1. Câu khẳng định trong báo cáo đồ án
                    </span>
                    <div className="bg-amber-50/40 border border-amber-200/80 rounded-xl p-4 text-gray-900 font-serif italic leading-relaxed">
                      &ldquo;{selectedCitation.claim_text}&rdquo;
                    </div>

                    {selectedCitation.atomic_claims && selectedCitation.atomic_claims.length > 0 && (
                      <div className="pt-1 space-y-1.5">
                        <span className="text-[11px] font-semibold text-gray-500 block">
                          Tuyên bố nguyên tử (Atomic Claims):
                        </span>
                        {selectedCitation.atomic_claims.map((atom) => (
                          <div
                            key={atom.atom_id}
                            className="bg-gray-50 border border-gray-200/70 rounded-lg p-2.5 flex items-start gap-2"
                          >
                            <span className="font-mono font-bold text-[#0F5B46] text-[11px] bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                              {atom.atom_id}
                            </span>
                            <span className="text-gray-800">{atom.text_content}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <span className="font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-[#0F5B46]" />
                      2. Tài liệu tham khảo gốc được đối chiếu
                    </span>

                    {refDoc ? (
                      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h4 className="font-bold text-gray-900">{refDoc.title}</h4>
                            <p className="text-gray-600 mt-0.5">
                              {formatAuthors(refDoc.authors)}
                              {refDoc.publication_year ? ` (${refDoc.publication_year})` : ''}
                            </p>
                          </div>
                          {refDoc.canonical_url && (
                            <a
                              href={refDoc.canonical_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0F5B46] font-semibold hover:underline bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200 shrink-0"
                            >
                              <span>Tài liệu gốc</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 leading-relaxed text-slate-800 max-h-36 overflow-y-auto">
                          {refDoc.abstract || 'Không có đoạn trích yếu.'}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 text-gray-500 italic bg-gray-50 rounded-lg">
                        Không tìm thấy thông tin tài liệu tham khảo cho nhãn {selectedCitation.citation_marker}.
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <span className="font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#0F5B46]" />
                      3. Phân tích & Lập luận của AI (Reasoning Rationale)
                    </span>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 leading-relaxed text-slate-800">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-gray-500 font-medium">Mã lý do:</span>
                        {selectedCitation.reason_codes?.map((code) => (
                          <span
                            key={code}
                            className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-gray-200 text-gray-800"
                          >
                            {code}
                          </span>
                        ))}
                      </div>
                      <p>{selectedCitation.rationale}</p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-gray-200">
                    <span className="font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-[#0F5B46]" />
                      4. Ghi chú của Giảng viên
                    </span>
                    {teacherNotes[selectedCitation.claim_id] && (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
                        <b>Ghi chú:</b> {teacherNotes[selectedCitation.claim_id]}
                      </div>
                    )}
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={currentNote}
                        onChange={(e) => setCurrentNote(e.target.value)}
                        placeholder="Nhập ghi chú yêu cầu đính chính hoặc bổ sung nguồn..."
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl focus:outline-hidden focus:ring-1 focus:ring-[#0F5B46]"
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleSaveNote(selectedCitation.claim_id)}
                        disabled={!currentNote.trim()}
                        icon={<Check className="w-3.5 h-3.5" />}
                      >
                        Lưu ghi chú
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </Modal>
        )}
      </div>
    </div>
  );
}

export default function CitationsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-400 text-xs">Đang tải...</div>}>
      <CitationsContent />
    </Suspense>
  );
}
