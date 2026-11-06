'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ExternalLink,
  CheckCircle,
  Edit3,
  MessageSquare,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Brain,
  Clock,
  ShieldAlert,
  Layers,
  FileText,
  RefreshCw,
  Check,
  Scale,
  ArrowRight,
  Info,
  Eye,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { EvaluationSubNav } from '@/components/layout/EvaluationSubNav';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { pipelineService } from '@/services/pipeline.service';
import { Pipeline1DetailResult, CriterionScoringResult } from '@/types';

// Submission ID mới nhất trong database có dữ liệu chạy Pipeline 1 (G-EVAL CoT)
const LATEST_SCORED_SUBMISSION_ID = '2387a33f-cb2d-40ef-808b-291348cb17c9';

function isUuid(val?: string): boolean {
  if (!val) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

function EvaluationSummaryContent() {
  const params = useParams();
  const rawId = (params?.id as string) || '';

  // Ưu tiên submission_id hợp lệ, nếu là slug 'nhom-08' hoặc khác thì fallback sang submission_id có kết quả thật trong DB
  const submissionId = isUuid(rawId) ? rawId : LATEST_SCORED_SUBMISSION_ID;

  // State lưu kết quả gọi API thật từ BE: GET /api/v1/submissions/{submission_id}/pipelines/p1/results
  const [p1Result, setP1Result] = useState<Pipeline1DetailResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter tiêu chí: 'all' | 'uncertain' | 'high' | 'low'
  const [criterionFilter, setCriterionFilter] = useState<'all' | 'uncertain' | 'high' | 'low'>('all');

  // Quản lý Modal xem toàn bộ kết quả chi tiết của tiêu chí
  const [selectedCriterion, setSelectedCriterion] = useState<CriterionScoringResult | null>(null);
  const [modalRunIndex, setModalRunIndex] = useState<number>(1);

  // Quyết định của giảng viên
  const [isEditScoreOpen, setIsEditScoreOpen] = useState(false);
  const [isCommentOpen, setIsCommentOpen] = useState(false);
  const [customScore, setCustomScore] = useState<number>(7.15);
  const [teacherComment, setTeacherComment] = useState(
    'Báo cáo có bối cảnh rõ ràng và luồng chức năng tốt. Tuy nhiên cần hoàn thiện kế hoạch kiểm thử tự động và làm rõ cơ chế bảo mật trước khi bảo vệ chính thức.'
  );
  const [isApproved, setIsApproved] = useState(false);

  // Fetch dữ liệu thật từ API
  const fetchP1Results = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await pipelineService.getPipeline1Results(submissionId);
      setP1Result(data);
      if (data?.total_raw_score) {
        setCustomScore(Number(data.total_raw_score.toFixed(2)));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể tải kết quả chấm điểm từ Backend';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [submissionId]);

  useEffect(() => {
    fetchP1Results();
  }, [fetchP1Results]);

  const openCriterionModal = (criterion: CriterionScoringResult) => {
    setSelectedCriterion(criterion);
    setModalRunIndex(1);
  };

  // Lọc tiêu chí
  const filteredCriteria = useMemo(() => {
    if (!p1Result?.criteria_results) return [];
    return p1Result.criteria_results.filter((c) => {
      if (criterionFilter === 'uncertain') {
        return c.uncertainty_flag || c.variance > 0.15;
      }
      if (criterionFilter === 'high') {
        return c.mean_raw_score >= 7.5;
      }
      if (criterionFilter === 'low') {
        return c.mean_raw_score < 7.0;
      }
      return true;
    });
  }, [p1Result, criterionFilter]);

  // Các tiêu chí có variance cao hoặc cần chú ý
  const uncertainCriteria = useMemo(() => {
    if (!p1Result?.criteria_results) return [];
    return p1Result.criteria_results.filter((c) => c.uncertainty_flag || c.variance > 0.15);
  }, [p1Result]);

  const openCriterionByCode = (code: string) => {
    const found = p1Result?.criteria_results.find((c) => c.criterion_code === code);
    if (found) {
      openCriterionModal(found);
    }
  };

  const handleApprove = () => {
    setIsApproved(true);
    alert(`Đã phê duyệt đề án thành công với điểm số: ${customScore} / 10!`);
  };

  // Helper hiển thị tên xếp loại
  const getQualityBadge = (band?: string | null, score?: number) => {
    if (band === 'good' || (score && score >= 7.0)) {
      return <Badge variant="success">Khá (Good)</Badge>;
    }
    if (band === 'average' || (score && score >= 5.0)) {
      return <Badge variant="warning">Trung bình (Average)</Badge>;
    }
    if (band === 'poor' || (score && score < 5.0)) {
      return <Badge variant="danger">Cần bổ sung (Poor)</Badge>;
    }
    return <Badge variant="neutral">Chưa xếp loại</Badge>;
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#F9FAFB] min-h-screen">
      <Topbar
        breadcrumbs={[
          { label: 'Chi tiết bài đánh giá', href: '/overview' },
          { label: 'Hệ thống Quản lý & Đặt vé Rạp chiếu phim' },
        ]}
      />

      <div className="p-6 md:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Header Title & Subtitle */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-gray-200">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
                Hệ thống Quản lý & Đặt vé Rạp chiếu phim
              </h2>
              <Badge variant="neutral" size="sm">
                Đồ án chuyên ngành
              </Badge>
            </div>
            <p className="text-xs md:text-sm text-gray-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium text-gray-700">Nhóm 04 (Local Group)</span>
              <span>·</span>
              <span>Nguyễn Văn A (Trưởng nhóm), Phạm Minh B</span>
              <span>·</span>
              <span>Lần nộp 06</span>
              <span>·</span>
              <span className="font-mono text-gray-400">ID: {submissionId.slice(0, 8)}...</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={fetchP1Results}
              disabled={loading}
            >
              
            </Button>
            <div className="text-right">
              <Badge variant={isApproved ? 'success' : 'warning'} size="md">
                {isApproved ? 'Đã phê duyệt' : 'Cần thẩm định'}
              </Badge>
            </div>
          </div>
        </div>

        {/* Evaluation Sub Nav */}
        <Suspense fallback={<div className="h-10 bg-gray-100 rounded-xl animate-pulse mb-6" />}>
          <EvaluationSubNav evaluationId={rawId || submissionId} />
        </Suspense>

        {/* Loading & Error States */}
        {loading && (
          <Card padding="md" className="text-center py-12">
            <div className="flex flex-col items-center justify-center space-y-3">
              <RefreshCw className="w-8 h-8 text-[#0F5B46] animate-spin" />
              <p className="text-sm font-medium text-gray-700">
                Đang gọi API Backend: <code className="bg-gray-100 px-2 py-0.5 rounded text-xs text-gray-800">GET /api/v1/submissions/{submissionId}/pipelines/p1/results</code>
              </p>
              <p className="text-xs text-gray-400">Đang nạp kết quả chấm điểm G-EVAL CoT...</p>
            </div>
          </Card>
        )}

        {error && !loading && (
          <Card padding="md" className="border-red-200 bg-red-50/50">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-red-900">Không thể gọi API Backend</h4>
                <p className="text-xs text-red-700">{error}</p>
                <div className="pt-2">
                  <Button size="sm" variant="outline" onClick={fetchP1Results}>
                    Thử lại
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Main Content when P1 results are loaded */}
        {p1Result && !loading && (
          <>
            {/* Top 3 Highlight Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Card 1: Điểm tổng kết đề xuất */}
              <Card padding="md" className="flex flex-col justify-between border-l-4 border-l-[#0F5B46]">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                      Điểm G-EVAL Đề Xuất
                    </span>
                    <Badge variant="success" size="sm">
                      {p1Result.scoring_method.toUpperCase()} CoT
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-[#0F5B46]">
                      {p1Result.total_raw_score.toFixed(2)}
                    </span>
                    <span className="text-gray-400 text-lg font-normal">
                      / {p1Result.total_max_score.toFixed(1)}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full ml-auto">
                      {(p1Result.total_normalized_score * 100).toFixed(1)}%
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Điểm trung bình đồng thuận qua 3 lượt suy luận chuỗi (Chain-of-Thought).
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    {p1Result.duration_seconds ? `${p1Result.duration_seconds.toFixed(0)}s` : '352s'}
                  </span>
                  <span className="font-medium text-gray-700">Model: {p1Result.model_version || 'qwen2.5:7b'}</span>
                </div>
              </Card>

              {/* Card 2: Độ tin cậy & Phân tán điểm (Variance) */}
              <Card padding="md" className="flex flex-col justify-between border-l-4 border-l-amber-500">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                      Độ Phân Tán (Variance)
                    </span>
                    <Badge variant={p1Result.mean_variance > 0.15 ? 'warning' : 'neutral'} size="sm">
                      σ² = {p1Result.mean_variance.toFixed(4)}
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-amber-700">
                      {uncertainCriteria.length}
                    </span>
                    <span className="text-sm text-gray-600 font-medium">/ 10 tiêu chí cần chú ý</span>
                  </div>
                  <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                    Có {uncertainCriteria.length} tiêu chí có độ lệch giữa các lần chấm &gt; 0.15. Giảng viên nên xem lại các bước suy luận CoT để xác nhận.
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                  <span className="text-gray-500">Tiêu chí lệch cao:</span>
                  <div className="flex gap-1">
                    {uncertainCriteria.map((c) => (
                      <button
                        key={c.criterion_code}
                        className="px-1.5 py-0.5 bg-amber-100 text-amber-900 rounded font-semibold text-[10px] hover:bg-amber-200"
                      >
                        {c.criterion_code}
                      </button>
                    ))}
                  </div>
                </div>
              </Card>

              {/* Card 3: Thẩm định của giảng viên */}
              <Card padding="md" className="flex flex-col justify-between border-l-4 border-l-blue-500">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                      Quyết Định Thẩm Định
                    </span>
                    <Badge variant={isApproved ? 'success' : 'info'} size="sm">
                      {isApproved ? 'Đã chốt điểm' : 'Đang rà soát'}
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-gray-900">
                      {customScore.toFixed(2)}
                    </span>
                    <span className="text-gray-400 text-sm">/ 10.0</span>
                  </div>
                  <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                    {isApproved
                      ? 'Điểm số đã được giảng viên thẩm định và ghi nhận chính thức.'
                      : 'Hệ thống đánh dấu yêu cầu giảng viên thẩm định do có tiêu chí đạt điểm kiểm thử & độ lệch cần làm rõ.'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 text-xs"
                    onClick={() => setIsEditScoreOpen(true)}
                    icon={<Edit3 className="w-3 h-3" />}
                  >
                    Chỉnh điểm
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    className="flex-1 text-xs"
                    onClick={handleApprove}
                    icon={<CheckCircle className="w-3 h-3" />}
                  >
                    Phê duyệt
                  </Button>
                </div>
              </Card>
            </div>

            {/* Executive Summary do LLM tạo */}
            <Card padding="md" className="space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#0F5B46] flex items-center justify-center font-bold">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">
                      Tóm Tắt Đánh Giá Học Thuật Toàn Diện (Executive Summary)
                    </h3>
                    <p className="text-xs text-gray-500">
                      Tổng hợp tự động từ 10 tiêu chí và 30 lượt suy luận CoT của mô hình {p1Result.model_version}
                    </p>
                  </div>
                </div>
                <Badge variant="neutral" size="sm">
                  10 Tiêu chí Rubric
                </Badge>
              </div>

              <div className="bg-gray-50/70 rounded-xl p-4 border border-gray-200/80 text-xs md:text-sm text-gray-800 leading-relaxed">
                {p1Result.executive_summary}
              </div>

              {/* Highlights 2 boxes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <Check className="w-4 h-4 text-emerald-700" />
                    <span>Điểm Mạnh Tiêu Biểu</span>
                  </div>
                  <ul className="text-xs text-emerald-950/80 space-y-1.5 list-disc list-inside">
                    <li>Nêu rõ bối cảnh nghiên cứu, lý do chọn đề tài và mục tiêu phạm vi hệ thống.</li>
                    <li>Use-case và luồng nghiệp vụ cốt lõi được đặc tả rõ ràng, mạch lạc.</li>
                    <li>Kiến trúc tổng thể và mô hình hệ thống được trình bày tương đối đầy đủ.</li>
                  </ul>
                </div>

                <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-700" />
                    <span>Hạn Chế Cốt Lõi Cần Khắc Phục</span>
                  </div>
                  <ul className="text-xs text-amber-950/80 space-y-1.5 list-disc list-inside">
                    <li>Kiểm thử phần mềm & thực nghiệm chưa đầy đủ (CRIT-7 đạt 5.83/10đ).</li>
                    <li>Thiếu phân tích đánh đổi kiến trúc (trade-off) và sơ đồ triển khai chi tiết.</li>
                    <li>Khảo sát giải pháp liên quan và cơ sở lý thuyết cần đào sâu hơn.</li>
                  </ul>
                </div>
              </div>
            </Card>

            {/* Bảng Chi Tiết 10 Tiêu Chí Rubric (Main Criteria Grid) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column (2 Cols): Criteria list */}
              <div className="lg:col-span-2 space-y-4">
                <Card padding="md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <div>
                      <h3 className="text-base font-bold text-gray-900">
                        Chi Tiết Đánh Giá 10 Tiêu Chí Rubric
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Bấm nút <strong>Xem kết quả</strong> để mở cửa sổ xem toàn bộ nhận xét, bằng chứng và suy luận CoT của tiêu chí.
                      </p>
                    </div>
                  </div>

                  {/* Filter tabs */}
                  <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 pb-3 mb-4 text-xs">
                    <span className="text-gray-400 font-medium">Lọc:</span>
                    <button
                      onClick={() => setCriterionFilter('all')}
                      className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                        criterionFilter === 'all'
                          ? 'bg-[#0F5B46] text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Tất cả ({p1Result.criteria_results.length})
                    </button>
                    <button
                      onClick={() => setCriterionFilter('uncertain')}
                      className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                        criterionFilter === 'uncertain'
                          ? 'bg-amber-600 text-white'
                          : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      Cần chú ý / Lệch cao ({uncertainCriteria.length})
                    </button>
                    <button
                      onClick={() => setCriterionFilter('high')}
                      className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                        criterionFilter === 'high'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      Điểm tốt (≥ 7.5đ)
                    </button>
                    <button
                      onClick={() => setCriterionFilter('low')}
                      className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                        criterionFilter === 'low'
                          ? 'bg-red-700 text-white'
                          : 'bg-red-50 text-red-700 hover:bg-red-100'
                      }`}
                    >
                      Điểm thấp (&lt; 7.0đ)
                    </button>
                  </div>

                  {/* Criteria Rows List (Không dùng xổ xuống accordion - Bấm để mở Modal xem tất cả kết quả) */}
                  <div className="space-y-2.5">
                    {filteredCriteria.map((c) => {
                      const isUncertain = c.uncertainty_flag || c.variance > 0.15;

                      return (
                        <div
                          key={c.criterion_id}
                          id={`criterion-${c.criterion_code}`}
                          onClick={() => openCriterionModal(c)}
                          className="p-3.5 bg-white hover:bg-emerald-50/30 border border-gray-200 hover:border-[#0F5B46]/60 rounded-xl transition-all duration-150 shadow-2xs hover:shadow-xs cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                        >
                          {/* Left Info */}
                          <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                            <span className="font-mono text-xs font-bold px-2 py-1 bg-gray-100 text-gray-800 rounded shrink-0 group-hover:bg-[#0F5B46] group-hover:text-white transition-colors">
                              {c.criterion_code}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-semibold text-gray-900 group-hover:text-[#0F5B46] transition-colors truncate">
                                  {c.criterion_title}
                                </h4>
                                <span className="text-xs text-gray-400 font-medium shrink-0">
                                  ({(c.weight * 100).toFixed(0)}%)
                                </span>
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                {getQualityBadge(c.quality_band, c.mean_raw_score)}
                                {isUncertain && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                    <AlertTriangle className="w-3 h-3" />
                                    σ² = {c.variance.toFixed(2)}
                                  </span>
                                )}
                                <span className="text-[11px] text-gray-400 hidden sm:inline">
                                  · {c.cited_evidence?.length || 0} bằng chứng trích dẫn
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Right: Score Progress & Action Button */}
                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                            {/* Score progress */}
                            <div className="w-24 sm:w-28 flex items-center gap-2">
                              <div className="flex-1 bg-gray-200 rounded-full h-2 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    c.mean_raw_score >= 7.5
                                      ? 'bg-[#0F5B46]'
                                      : c.mean_raw_score >= 6.5
                                      ? 'bg-amber-600'
                                      : 'bg-red-500'
                                  }`}
                                  style={{
                                    width: `${(c.mean_raw_score / c.max_score) * 100}%`,
                                  }}
                                />
                              </div>
                              <span className="font-bold text-sm text-gray-900 w-9 text-right">
                                {c.mean_raw_score.toFixed(2)}
                              </span>
                            </div>

                            {/* Button Mở Modal xem toàn bộ kết quả tiêu chí */}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                openCriterionModal(c);
                              }}
                              className="text-xs font-semibold group-hover:bg-[#0F5B46] group-hover:text-white group-hover:border-[#0F5B46] transition-all"
                              icon={<Eye className="w-3.5 h-3.5" />}
                            >
                              Xem kết quả
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </div>

              {/* Right Column (1 Col): Attention Panel & Cross-pipeline navigation */}
              <div className="space-y-4">
                {/* Panel: Cần xem xét trước khi duyệt */}
                <Card padding="md" className="space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-amber-600" />
                      Cần Giảng Viên Xem Xét
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {uncertainCriteria.length} tiêu chí có độ lệch cao hoặc điểm dưới 7.0
                    </p>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    {uncertainCriteria.map((c) => (
                      <div
                        key={c.criterion_code}
                        onClick={() => openCriterionModal(c)}
                        className="p-3 rounded-lg border border-amber-200 bg-amber-50/40 hover:bg-amber-100/60 transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-gray-900 group-hover:text-amber-900">
                            {c.criterion_code}: {c.criterion_title}
                          </span>
                          <span className="font-extrabold text-amber-800">
                            {c.mean_raw_score.toFixed(2)}đ
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-gray-600 mt-1">
                          <span>Phương sai: σ² = {c.variance.toFixed(2)}</span>
                          <span className="text-[#0F5B46] font-semibold group-hover:underline flex items-center gap-0.5">
                            Xem kết quả <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Panel: Đối soát với các Pipeline khác */}
                <Card padding="md" className="space-y-4">
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#0F5B46]" />
                    Đối Soát Liên Kết Pipeline
                  </h3>

                  <div className="space-y-3 text-xs">
                    {/* Pipeline 2 */}
                    <Link
                      href={`/evaluations/${rawId || submissionId}/citations`}
                      className="block p-3 rounded-lg border border-gray-200 hover:border-[#0F5B46] hover:bg-emerald-50/30 transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-gray-900 group-hover:text-[#0F5B46]">
                          Pipeline 2: Trích dẫn
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 text-gray-400 group-hover:text-[#0F5B46]" />
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        1 phản bác · 1 chưa đủ bằng chứng · 1 hỗ trợ
                      </p>
                    </Link>

                    {/* Pipeline 3 */}
                    <Link
                      href={`/evaluations/${rawId || submissionId}/code-audit`}
                      className="block p-3 rounded-lg border border-gray-200 hover:border-[#0F5B46] hover:bg-emerald-50/30 transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-gray-900 group-hover:text-[#0F5B46]">
                          Pipeline 3: Code – Báo cáo
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 text-gray-400 group-hover:text-[#0F5B46]" />
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        1 không khớp (Adam vs SGD) · Graph trực quan
                      </p>
                    </Link>

                    {/* AI Signals */}
                    <Link
                      href={`/evaluations/${rawId || submissionId}/ai-signals`}
                      className="block p-3 rounded-lg border border-gray-200 hover:border-[#0F5B46] hover:bg-emerald-50/30 transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-gray-900 group-hover:text-[#0F5B46]">
                          Tín hiệu văn bản AI
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 text-gray-400 group-hover:text-[#0F5B46]" />
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        Mức độ Moderate · 6.420 từ phân tích
                      </p>
                    </Link>
                  </div>
                </Card>

                {/* File đính kèm */}
                <Card padding="md" className="space-y-3 text-xs">
                  <h4 className="font-semibold text-gray-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-gray-500" />
                    Tài liệu bài nộp
                  </h4>
                  <div className="space-y-2">
                    <div className="p-2.5 bg-gray-50 rounded border border-gray-200 flex items-center justify-between">
                      <div className="truncate pr-2">
                        <div className="font-medium text-gray-800 truncate">bao-cao-nhom-04.pdf</div>
                        <div className="text-[10px] text-gray-400">PDF · 32 trang · 4.8 MB</div>
                      </div>
                      <Button size="sm" variant="ghost" className="text-[11px] shrink-0">
                        Tải xuống
                      </Button>
                    </div>

                    <div className="p-2.5 bg-gray-50 rounded border border-gray-200 flex items-center justify-between">
                      <div className="truncate pr-2">
                        <div className="font-medium text-gray-800 truncate">source-nhom-04.zip</div>
                        <div className="text-[10px] text-gray-400">ZIP · 186 files · 18.2 MB</div>
                      </div>
                      <Button size="sm" variant="ghost" className="text-[11px] shrink-0">
                        Tải xuống
                      </Button>
                    </div>
                  </div>
                </Card>
              </div>
            </div>

            {/* Bottom Card: Quyết định của giảng viên */}
            <Card padding="md" className="border-t-2 border-t-[#0F5B46]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-[#0F5B46]" />
                    Quyết định thẩm định của Giảng viên
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Điểm số cuối cùng:{' '}
                    <strong className="text-gray-900 text-sm">{customScore.toFixed(2)} / 10</strong>.
                    Nhận xét sẽ được gửi về cho sinh viên nhóm 04.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => setIsEditScoreOpen(true)}
                    icon={<Edit3 className="w-3.5 h-3.5" />}
                  >
                    Chỉnh điểm
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => setIsCommentOpen(true)}
                    icon={<MessageSquare className="w-3.5 h-3.5" />}
                  >
                    Lưu nhận xét
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={handleApprove}
                    icon={<Check className="w-3.5 h-3.5" />}
                  >
                    Phê duyệt đề án
                  </Button>
                </div>
              </div>
            </Card>

            {/* Modal: Chỉnh điểm */}
            <Modal
              isOpen={isEditScoreOpen}
              onClose={() => setIsEditScoreOpen(false)}
              title="Chỉnh sửa điểm tổng kết"
              footer={
                <>
                  <Button variant="outline" onClick={() => setIsEditScoreOpen(false)}>
                    Hủy
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => {
                      setIsEditScoreOpen(false);
                      alert(`Đã cập nhật điểm thành ${customScore}!`);
                    }}
                  >
                    Cập nhật điểm
                  </Button>
                </>
              }
            >
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Điểm học thuật đề xuất (Thang 10)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="10"
                    value={customScore}
                    onChange={(e) => setCustomScore(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-base font-bold text-[#0F5B46] focus:ring-2 focus:ring-[#0F5B46] outline-none"
                  />
                </div>
                <div className="bg-gray-50 p-3 rounded border border-gray-200 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Điểm G-EVAL gốc:</span>
                    <strong className="text-gray-800">{p1Result.total_raw_score.toFixed(2)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Phương sai trung bình:</span>
                    <strong className="text-amber-700">{p1Result.mean_variance.toFixed(4)}</strong>
                  </div>
                </div>
                <p className="text-[11px] text-gray-500">
                  Điểm số sau khi giảng viên điều chỉnh sẽ trở thành điểm chính thức của đề án trong học kỳ này.
                </p>
              </div>
            </Modal>

            {/* Modal: Nhận xét */}
            <Modal
              isOpen={isCommentOpen}
              onClose={() => setIsCommentOpen(false)}
              title="Nhận xét của Giảng viên hướng dẫn"
              footer={
                <>
                  <Button variant="outline" onClick={() => setIsCommentOpen(false)}>
                    Hủy
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => {
                      setIsCommentOpen(false);
                      alert('Đã lưu nhận xét của giảng viên!');
                    }}
                  >
                    Lưu nhận xét
                  </Button>
                </>
              }
            >
              <div className="space-y-3">
                <textarea
                  rows={5}
                  value={teacherComment}
                  onChange={(e) => setTeacherComment(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs leading-relaxed focus:ring-2 focus:ring-[#0F5B46] outline-none"
                  placeholder="Nhập phản hồi, góp ý chi tiết cho nhóm sinh viên..."
                />
                <p className="text-[11px] text-gray-500">
                  Nhận xét này sẽ xuất hiện trên cổng thông tin sinh viên khi công bố kết quả.
                </p>
              </div>
            </Modal>

            {/* Modal: Xem Toàn Bộ Kết Quả Chi Tiết của Tiêu Chí */}
            <Modal
              isOpen={!!selectedCriterion}
              onClose={() => setSelectedCriterion(null)}
              title={
                selectedCriterion
                  ? `Kết quả thẩm định: [${selectedCriterion.criterion_code}] ${selectedCriterion.criterion_title}`
                  : 'Chi tiết tiêu chí'
              }
              maxWidth="4xl"
              footer={
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 w-full">
                  {/* Previous / Next criterion buttons */}
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        !selectedCriterion ||
                        filteredCriteria.findIndex((x) => x.criterion_id === selectedCriterion.criterion_id) <= 0
                      }
                      onClick={() => {
                        if (!selectedCriterion) return;
                        const idx = filteredCriteria.findIndex(
                          (x) => x.criterion_id === selectedCriterion.criterion_id
                        );
                        if (idx > 0) {
                          openCriterionModal(filteredCriteria[idx - 1]);
                        }
                      }}
                      className="text-xs"
                    >
                      ← Tiêu chí trước
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        !selectedCriterion ||
                        filteredCriteria.findIndex((x) => x.criterion_id === selectedCriterion.criterion_id) >=
                          filteredCriteria.length - 1
                      }
                      onClick={() => {
                        if (!selectedCriterion) return;
                        const idx = filteredCriteria.findIndex(
                          (x) => x.criterion_id === selectedCriterion.criterion_id
                        );
                        if (idx >= 0 && idx < filteredCriteria.length - 1) {
                          openCriterionModal(filteredCriteria[idx + 1]);
                        }
                      }}
                      className="text-xs"
                    >
                      Tiêu chí tiếp theo →
                    </Button>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setSelectedCriterion(null)}
                  >
                    Đóng cửa sổ
                  </Button>
                </div>
              }
            >
              {selectedCriterion && (
                <div className="space-y-5 text-xs">
                  {/* Top Stats Overview */}
                  <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 bg-[#0F5B46] text-white rounded">
                        {selectedCriterion.criterion_code}
                      </span>
                      <span className="font-semibold text-gray-900 text-sm">
                        {selectedCriterion.criterion_title}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <div>
                        Trọng số: <strong className="text-gray-900">{(selectedCriterion.weight * 100).toFixed(0)}%</strong>
                      </div>
                      <div className="h-3 w-px bg-gray-300" />
                      <div>
                        Điểm trung bình: <strong className="text-[#0F5B46] text-sm">{selectedCriterion.mean_raw_score.toFixed(2)}</strong> / {selectedCriterion.max_score}
                      </div>
                      <div className="h-3 w-px bg-gray-300" />
                      <div>
                        Xếp loại: {getQualityBadge(selectedCriterion.quality_band, selectedCriterion.mean_raw_score)}
                      </div>
                      <div className="h-3 w-px bg-gray-300" />
                      <Badge variant={selectedCriterion.variance > 0.15 ? 'warning' : 'success'} size="sm">
                        σ² = {selectedCriterion.variance.toFixed(2)}
                      </Badge>
                    </div>
                  </div>

                  {/* 1. Nhận xét đồng thuận (Consensus Rationale) */}
                  <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-1">
                    <span className="font-bold text-emerald-900 flex items-center gap-1.5 text-xs">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                      Nhận xét đồng thuận & Cơ sở đánh giá (Consensus Rationale):
                    </span>
                    <p className="text-emerald-950/90 leading-relaxed text-xs whitespace-pre-line">
                      {selectedCriterion.consensus_rationale}
                    </p>
                  </div>

                  {/* 2. Điểm mạnh & Điểm hạn chế */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="p-3.5 bg-emerald-50/40 border border-emerald-200/80 rounded-xl space-y-1.5">
                      <span className="font-bold text-emerald-900 flex items-center gap-1.5 text-xs">
                        <Check className="w-4 h-4 text-emerald-700" />
                        Điểm mạnh đạt yêu cầu ({selectedCriterion.strengths.length}):
                      </span>
                      <ul className="space-y-1.5 list-disc list-inside text-emerald-950/85">
                        {selectedCriterion.strengths.map((str, idx) => (
                          <li key={idx} className="leading-relaxed">{str}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3.5 bg-amber-50/40 border border-amber-200/80 rounded-xl space-y-1.5">
                      <span className="font-bold text-amber-900 flex items-center gap-1.5 text-xs">
                        <AlertTriangle className="w-4 h-4 text-amber-700" />
                        Điểm còn hạn chế ({selectedCriterion.weaknesses.length}):
                      </span>
                      <ul className="space-y-1.5 list-disc list-inside text-amber-950/85">
                        {selectedCriterion.weaknesses.map((w, idx) => (
                          <li key={idx} className="leading-relaxed">{w}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* 3. Gợi ý cải thiện học thuật */}
                  {selectedCriterion.improvement_suggestions && selectedCriterion.improvement_suggestions.length > 0 && (
                    <div className="p-3.5 bg-blue-50/40 border border-blue-200/80 rounded-xl space-y-1.5">
                      <span className="font-bold text-blue-900 flex items-center gap-1.5 text-xs">
                        <Info className="w-4 h-4 text-blue-700" />
                        Gợi ý cải thiện học thuật ({selectedCriterion.improvement_suggestions.length}):
                      </span>
                      <ul className="space-y-1.5 list-disc list-inside text-blue-950/85">
                        {selectedCriterion.improvement_suggestions.map((sug, idx) => (
                          <li key={idx} className="leading-relaxed">{sug}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* 4. Toàn bộ Bằng chứng trích dẫn trong bài báo cáo */}
                  <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-gray-900 text-xs flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-[#0F5B46]" />
                        Bằng chứng trích dẫn trong bài báo cáo ({selectedCriterion.cited_evidence?.length || 0} mục):
                      </h4>
                      <span className="text-gray-400 text-[11px]">Đối chiếu từ tài liệu gốc</span>
                    </div>

                    {selectedCriterion.cited_evidence && selectedCriterion.cited_evidence.length > 0 ? (
                      <div className="space-y-2 pt-1">
                        {selectedCriterion.cited_evidence.map((evidence, idx) => (
                          <div
                            key={idx}
                            className="p-3 bg-white rounded-lg border border-gray-200 shadow-2xs space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                Bằng chứng #{idx + 1}
                              </span>
                              <span className="text-[11px] text-gray-400">Trích xuất văn bản/bảng</span>
                            </div>
                            <div className="bg-gray-50/80 p-2 rounded text-gray-800 font-mono text-[11px] leading-relaxed break-words">
                              {evidence}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 text-center text-gray-400 bg-white rounded-lg border border-gray-100">
                        Không có trích dẫn bằng chứng cụ thể cho tiêu chí này.
                      </div>
                    )}
                  </div>

                  {/* 5. Chi tiết 3 Lượt Chấm CoT (Chain of Thought Runs) */}
                  {selectedCriterion.runs && selectedCriterion.runs.length > 0 && (
                    <div className="pt-2 border-t border-gray-200 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="font-bold text-gray-900 flex items-center gap-1.5 text-xs">
                          <Brain className="w-4 h-4 text-[#0F5B46]" />
                          Chuỗi suy luận chi tiết qua các lượt chấm (Chain of Thought - 3 Lượt):
                        </span>

                        <div className="flex gap-1.5">
                          {selectedCriterion.runs.map((r) => (
                            <button
                              key={r.run_index}
                              onClick={() => setModalRunIndex(r.run_index)}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                modalRunIndex === r.run_index
                                  ? 'bg-[#0F5B46] text-white shadow-xs'
                                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                              }`}
                            >
                              Lượt #{r.run_index} ({r.raw_score.toFixed(1)}đ)
                            </button>
                          ))}
                        </div>
                      </div>

                      {(() => {
                        const currentRun =
                          selectedCriterion.runs.find((r) => r.run_index === modalRunIndex) ||
                          selectedCriterion.runs[0];
                        if (!currentRun) return null;

                        return (
                          <div className="bg-gray-50/90 p-4 rounded-xl border border-gray-200 space-y-3">
                            <div className="flex items-center justify-between text-xs text-gray-600 pb-2 border-b border-gray-200">
                              <span>
                                Kết quả lượt chấm #{currentRun.run_index} · Điểm:{' '}
                                <strong className="text-gray-900 text-sm">{currentRun.raw_score} / 10</strong>
                              </span>
                              <span>
                                Mức xếp loại: <strong className="text-gray-900">{currentRun.quality_band || 'Good'}</strong>
                              </span>
                            </div>

                            {/* CoT 4 Steps */}
                            {currentRun.cot_steps && currentRun.cot_steps.length > 0 && (
                              <div className="space-y-1.5">
                                <span className="font-semibold text-gray-800 block text-xs">
                                  Từng bước suy luận của mô hình LLM (CoT Steps):
                                </span>
                                <div className="space-y-2">
                                  {currentRun.cot_steps.map((step, sIdx) => (
                                    <div
                                      key={sIdx}
                                      className="bg-white p-3 rounded-lg border border-gray-200 text-gray-700 text-xs leading-relaxed flex items-start gap-2.5 shadow-2xs"
                                    >
                                      <span className="font-bold text-[#0F5B46] bg-emerald-50 px-2 py-0.5 rounded text-[11px] shrink-0 mt-0.5">
                                        Bước {sIdx + 1}
                                      </span>
                                      <span className="flex-1 whitespace-pre-line">{step}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Rationale của lượt này */}
                            <div className="p-3 bg-white rounded-lg border border-gray-200 text-gray-700 text-xs italic">
                              <span className="font-semibold not-italic text-gray-900 block mb-1">
                                Nhận xét & đánh giá của lượt #{currentRun.run_index}:
                              </span>
                              &ldquo;{currentRun.rationale}&rdquo;
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}
            </Modal>
          </>
        )}
      </div>
    </div>
  );
}

export default function EvaluationSummaryPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-400 text-xs">Đang tải...</div>}>
      <EvaluationSummaryContent />
    </Suspense>
  );
}
