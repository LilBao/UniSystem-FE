'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  FileText,
  CheckCircle,
  AlertTriangle,
  Sparkles,
  Eye,
  MessageSquare,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  HelpCircle,
  BookOpen,
  MapPin,
  Copy,
  GripVertical,
  Download,
  Award,
  ArrowUpRight,
  BarChart3,
  Compass,
  X,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { EvaluationSubNav } from '@/components/layout/EvaluationSubNav';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  MOCK_SUBMISSION_REPORT,
  RubricCriterionMock,
  ReportEvidenceItem,
} from './mockEvaluationReportData';

// ============================================================================
// BIỂU ĐỒ RADAR 5 MẢNG NỘI DUNG CỦA RIÊNG NHÓM (SVG MƯỢT, KHÔNG SO SÁNH LỚP)
// ============================================================================
function GroupInternalRadarChart({
  pillars,
  onSelectPillarPage,
}: {
  pillars: typeof MOCK_SUBMISSION_REPORT.pillars;
  onSelectPillarPage: (page: number) => void;
}) {
  const size = 270;
  const center = size / 2;
  const radius = 92;
  const levels = [2, 4, 6, 8, 10];

  const getCoordinates = (index: number, value: number, max = 10) => {
    const angle = (Math.PI * 2 * index) / pillars.length - Math.PI / 2;
    const r = (value / max) * radius;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
    };
  };

  const polygonPoints = pillars
    .map((p, idx) => {
      const pt = getCoordinates(idx, p.score, p.maxScore);
      return `${pt.x},${pt.y}`;
    })
    .join(' ');

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0">
        <svg width={size} height={size} className="overflow-visible">
          {/* Lưới ngũ giác các mức điểm 2, 4, 6, 8, 10 */}
          {levels.map((lvl) => {
            const pts = pillars
              .map((_, idx) => {
                const pt = getCoordinates(idx, lvl, 10);
                return `${pt.x},${pt.y}`;
              })
              .join(' ');
            return (
              <polygon
                key={lvl}
                points={pts}
                fill="none"
                stroke={lvl === 8 ? '#A7F3D0' : '#E5E7EB'}
                strokeWidth={lvl === 8 ? 1.5 : 1}
                strokeDasharray={lvl === 8 ? '3 3' : undefined}
              />
            );
          })}

          {/* Trục từ tâm ra 5 đỉnh */}
          {pillars.map((_, idx) => {
            const end = getCoordinates(idx, 10, 10);
            return (
              <line
                key={idx}
                x1={center}
                y1={center}
                x2={end.x}
                y2={end.y}
                stroke="#E5E7EB"
                strokeWidth={1}
              />
            );
          })}

          {/* Đa giác điểm thực tế của nhóm */}
          <polygon
            points={polygonPoints}
            fill="rgba(15, 91, 70, 0.18)"
            stroke="#0F5B46"
            strokeWidth={2.5}
          />

          {/* Các điểm nút và nhãn từng mảng */}
          {pillars.map((p, idx) => {
            const pt = getCoordinates(idx, p.score, p.maxScore);
            const labelPt = getCoordinates(idx, 12.3, 10);
            const isLow = p.score < 7.0;

            return (
              <g key={p.id}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={5}
                  fill={isLow ? '#D97706' : '#0F5B46'}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
                <text
                  x={labelPt.x}
                  y={labelPt.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="text-[11px] font-bold fill-gray-700"
                >
                  {p.shortName} ({p.score}đ)
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Chú giải chi tiết 5 mảng ngay bên cạnh */}
      <div className="flex-1 space-y-2.5 w-full">
        {pillars.map((p) => {
          const firstPage = parseInt(p.pages.replace(/\D/g, ''), 10) || 4;
          const isLow = p.score < 7.0;
          return (
            <div
              key={p.id}
              onClick={() => onSelectPillarPage(firstPage)}
              className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                isLow
                  ? 'bg-amber-50/60 border-amber-200 hover:bg-amber-50'
                  : 'bg-gray-50/70 border-gray-200/80 hover:border-[#0F5B46]/50 hover:bg-emerald-50/30'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-gray-900 truncate">{p.name}</span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-gray-200 text-gray-600 shrink-0">
                    {p.chapters} · {p.pages}
                  </span>
                </div>
                <p className="text-[11px] text-gray-500 truncate mt-0.5">{p.summary}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <span
                    className={`text-sm font-extrabold ${
                      isLow ? 'text-amber-700' : 'text-[#0F5B46]'
                    }`}
                  >
                    {p.score.toFixed(1)}
                  </span>
                  <span className="text-[10px] text-gray-400">/10</span>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-gray-400" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// COMPONENT CHÍNH: TRANG TỔNG QUAN & LỚP PHỦ XEM BÁO CÁO FULL-SCREEN
// ============================================================================
function EvaluationDetailRedesigned() {
  const params = useParams();
  const evaluationId = (params?.id as string) || MOCK_SUBMISSION_REPORT.id;

  // State danh sách 10 tiêu chí (cho phép giảng viên chỉnh sửa điểm từng mục trực tiếp)
  const [criteriaList, setCriteriaList] = useState<RubricCriterionMock[]>(
    MOCK_SUBMISSION_REPORT.criteria
  );

  // Bộ lọc tiêu chí ở trang ngoài và trong Split View
  const [criterionFilter, setCriterionFilter] = useState<'all' | 'review' | 'good'>('all');

  // Chế độ hiển thị biểu đồ ở Phần 1: 'radar' (Ngũ giác năng lực của nhóm) | 'bars' (Thanh đóng góp trọng số)
  const [chartMode, setChartMode] = useState<'radar' | 'bars'>('radar');

  // State duyệt đề án & nhận xét của giảng viên
  const [isApproved, setIsApproved] = useState(false);
  const [isCommentModalOpen, setIsCommentModalOpen] = useState(false);
  const [teacherComment, setTeacherComment] = useState(
    'Báo cáo đồ án Hệ thống rạp phim CMS được đầu tư nghiêm túc, phân tích quy trình đặt vé, bảng quy tắc nghiệp vụ và thiết kế Class Diagram rất chi tiết. Nhóm cần bổ sung kết quả chạy kiểm thử tải thực tế (Mục 10.2.3) và làm rõ cơ chế giải phóng ghế tạm thời khi bảo vệ.'
  );
  const [copiedQuestionId, setCopiedQuestionId] = useState<string | null>(null);

  // ==========================================================================
  // STATE CHO PHẦN 2: FULL-SCREEN SPLIT VIEW (PDF BÊN TRÁI - CHẤM ĐIỂM BÊN PHẢI)
  // ==========================================================================
  const [isPdfOverlayOpen, setIsPdfOverlayOpen] = useState(false);
  const [currentPdfPage, setCurrentPdfPage] = useState<number>(1);
  const [activeCriterionId, setActiveCriterionId] = useState<string>('crit-01');
  const [activeEvidence, setActiveEvidence] = useState<ReportEvidenceItem | null>(
    MOCK_SUBMISSION_REPORT.criteria[0].evidences[0]
  );

  // State kéo thả chuột điều chỉnh độ rộng Trái / Phải (Resizable Split Pane)
  const [leftPanePercent, setLeftPanePercent] = useState<number>(56); // Mặc định 56% PDF - 44% Chấm điểm
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // Tính tổng điểm tự động theo trọng số của 10 tiêu chí
  const calculatedTotalScore = useMemo(() => {
    const sum = criteriaList.reduce(
      (acc, item) => acc + (item.proposedScore * item.weight) / 100,
      0
    );
    return Number(sum.toFixed(2));
  }, [criteriaList]);

  // Lọc danh sách tiêu chí
  const filteredCriteria = useMemo(() => {
    return criteriaList.filter((c) => {
      if (criterionFilter === 'review') return c.proposedScore < 7.5 || c.status !== 'good';
      if (criterionFilter === 'good') return c.proposedScore >= 7.5 && c.status === 'good';
      return true;
    });
  }, [criteriaList, criterionFilter]);

  const needReviewCount = useMemo(
    () => criteriaList.filter((c) => c.proposedScore < 7.5 || c.status !== 'good').length,
    [criteriaList]
  );

  // Cập nhật điểm của 1 tiêu chí
  const handleUpdateCriterionScore = (criterionId: string, newScore: number) => {
    const clamped = Math.max(0, Math.min(10, Number(newScore.toFixed(1))));
    setCriteriaList((prev) =>
      prev.map((c) =>
        c.id === criterionId
          ? {
              ...c,
              proposedScore: clamped,
              status: clamped >= 7.5 ? 'good' : clamped >= 6.5 ? 'review' : 'low',
            }
          : c
      )
    );
  };

  // Mở Full-screen PDF Overlay và nhảy tới đúng trang / bằng chứng
  const openPdfAtEvidence = useCallback(
    (criterion: RubricCriterionMock, evidence?: ReportEvidenceItem) => {
      const targetEv = evidence || criterion.evidences[0] || null;
      setActiveCriterionId(criterion.id);
      if (targetEv) {
        setActiveEvidence(targetEv);
        setCurrentPdfPage(targetEv.page);
      }
      setIsPdfOverlayOpen(true);
    },
    []
  );

  const openPdfAtPage = useCallback(
    (page: number, criterionCode?: string) => {
      setCurrentPdfPage(page);
      if (criterionCode) {
        const found = criteriaList.find((c) => c.code === criterionCode);
        if (found) {
          setActiveCriterionId(found.id);
          const matchedEv =
            found.evidences.find((e) => e.page === page) || found.evidences[0] || null;
          setActiveEvidence(matchedEv);
        }
      } else {
        // Tìm bằng chứng gần trang đó nhất nếu có
        for (const c of criteriaList) {
          const ev = c.evidences.find((e) => e.page === page);
          if (ev) {
            setActiveCriterionId(c.id);
            setActiveEvidence(ev);
            break;
          }
        }
      }
      setIsPdfOverlayOpen(true);
    },
    [criteriaList]
  );

  // Xử lý kéo chuột điều chỉnh tỷ lệ Trái / Phải trong Full-screen Split View
  useEffect(() => {
    if (!isDraggingSplit) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const rawPercent = ((e.clientX - rect.left) / rect.width) * 100;
      // Giới hạn tỷ lệ kéo từ 25% đến 75% để không bị che khuất hoàn toàn 1 bên
      const clamped = Math.max(25, Math.min(75, rawPercent));
      setLeftPanePercent(Number(clamped.toFixed(1)));
    };

    const handleMouseUp = () => {
      setIsDraggingSplit(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingSplit]);

  // Khóa cuộn trang nền khi đang mở Full-screen Overlay
  useEffect(() => {
    if (isPdfOverlayOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isPdfOverlayOpen]);

  const handleCopyQuestion = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedQuestionId(id);
    setTimeout(() => setCopiedQuestionId(null), 2000);
  };

  // Vòng tròn SVG hiển thị điểm tổng kết
  const scoreRingRadius = 46;
  const scoreRingCircumference = 2 * Math.PI * scoreRingRadius;
  const scoreRingOffset =
    scoreRingCircumference - (calculatedTotalScore / 10) * scoreRingCircumference;

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC] min-h-screen">
      <Topbar
        breadcrumbs={[
          { label: 'Danh sách bài đánh giá', href: '/overview' },
          { label: MOCK_SUBMISSION_REPORT.projectName },
        ]}
      />

      <div className="p-6 md:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* ================================================================ */}
        {/* 1. HEADER ĐỀ TÀI & NÚT MỞ XEM BÁO CÁO ĐỐI CHIẾU FULL-SCREEN       */}
        {/* ================================================================ */}
        <div className="bg-white rounded-2xl p-5 md:p-6 border border-gray-200/90 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success" size="sm">
                {MOCK_SUBMISSION_REPORT.courseName}
              </Badge>
              <Badge variant="neutral" size="sm">
                {MOCK_SUBMISSION_REPORT.submissionRound}
              </Badge>
              <span className="text-xs text-gray-400">
                Nộp lúc: {MOCK_SUBMISSION_REPORT.submittedAt}
              </span>
            </div>

            <h1 className="text-xl md:text-2xl font-extrabold text-gray-900 tracking-tight">
              {MOCK_SUBMISSION_REPORT.projectName}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
              <span className="font-semibold text-[#0F5B46]">
                {MOCK_SUBMISSION_REPORT.advisor}
              </span>
              <span>·</span>
              {MOCK_SUBMISSION_REPORT.members.map((m) => (
                <span key={m.studentId} className="inline-flex items-center gap-1">
                  <strong className="text-gray-800">{m.name}</strong>
                  <span className="text-gray-400">({m.studentId})</span>
                </span>
              ))}
            </div>
          </div>

          {/* Cụm nút hành động nổi bật */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => openPdfAtPage(1, 'CRIT-01')}
              className="px-4 py-2.5 rounded-xl bg-[#0F5B46] hover:bg-[#0B4635] text-white font-semibold text-xs md:text-sm shadow-sm hover:shadow transition-all flex items-center gap-2 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Xem Báo Cáo & Đối Chiếu Bằng Chứng</span>
              <span className="ml-1 px-2 py-0.5 text-[11px] bg-white/20 rounded-full font-bold">
                36 trang PDF
              </span>
            </button>

            <Button
              variant="outline"
              size="md"
              onClick={() => setIsCommentModalOpen(true)}
              icon={<MessageSquare className="w-4 h-4" />}
            >
              Nhận xét
            </Button>

            <Button
              variant={isApproved ? 'secondary' : 'primary'}
              size="md"
              onClick={() => setIsApproved(true)}
              icon={<CheckCircle className="w-4 h-4" />}
            >
              {isApproved ? `Đã duyệt (${calculatedTotalScore}đ)` : `Duyệt điểm (${calculatedTotalScore}đ)`}
            </Button>
          </div>
        </div>

        {/* Thanh điều hướng phụ sang các trang con */}
        <Suspense fallback={<div className="h-10 bg-gray-100 rounded-xl animate-pulse" />}>
          <EvaluationSubNav evaluationId={evaluationId} />
        </Suspense>

        {/* ================================================================ */}
        {/* 2. KHU VỰC BIỂU ĐỒ TRỰC QUAN (CHỈ CỦA RIÊNG NHÓM - KHÔNG SO LỚP) */}
        {/* ================================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Cột Trái (4/12): Vòng tròn Điểm Tổng Kết & Sức Khỏe Đồ Án */}
          <Card padding="md" className="lg:col-span-4 flex flex-col justify-between space-y-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Điểm Đánh Giá Tổng Hợp
                </span>
                <Badge variant={isApproved ? 'success' : 'info'} size="sm">
                  {isApproved ? 'Đã phê duyệt' : 'Đề xuất tự động'}
                </Badge>
              </div>

              {/* Vòng tròn điểm */}
              <div className="my-5 flex items-center gap-5">
                <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 110 110">
                    <circle
                      cx="55"
                      cy="55"
                      r={scoreRingRadius}
                      fill="none"
                      stroke="#E5E7EB"
                      strokeWidth="9"
                    />
                    <circle
                      cx="55"
                      cy="55"
                      r={scoreRingRadius}
                      fill="none"
                      stroke="#0F5B46"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={scoreRingCircumference}
                      strokeDashoffset={scoreRingOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-extrabold text-[#0F5B46]">
                      {calculatedTotalScore.toFixed(2)}
                    </span>
                    <span className="text-[10px] font-semibold text-gray-400">trên 10.0</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-[#0F5B46] text-xs font-bold border border-emerald-200">
                    <Award className="w-3.5 h-3.5" />
                    <span>Xếp loại: Khá – Tốt</span>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Tổng hợp theo trọng số của <strong>10 tiêu chí Rubric</strong> và{' '}
                    <strong>21 đoạn bằng chứng</strong> trích xuất trực tiếp từ báo cáo PDF.
                  </p>
                </div>
              </div>

              {/* 3 Chỉ số sức khỏe nhanh của bài nộp */}
              <div className="space-y-2.5 pt-3 border-t border-gray-100 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 border border-gray-200/70">
                  <span className="flex items-center gap-2 text-gray-700 font-medium">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    Tiêu chí đạt mức Tốt (≥ 7.5đ)
                  </span>
                  <strong className="text-emerald-700">
                    {10 - needReviewCount} / 10 mục
                  </strong>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/70">
                  <span className="flex items-center gap-2 text-amber-900 font-medium">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    Mục cần giảng viên lưu ý
                  </span>
                  <strong className="text-amber-800">{needReviewCount} mục (Kiểm thử, Kiến trúc)</strong>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-blue-50/50 border border-blue-200/60">
                  <span className="flex items-center gap-2 text-blue-900 font-medium">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    Trích dẫn & Khớp mã nguồn
                  </span>
                  <strong className="text-blue-800">9/11 nguồn · 88% khớp code</strong>
                </div>
              </div>
            </div>

            <button
              onClick={() => openPdfAtPage(4, 'CRIT-01')}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 text-[#0F5B46] font-bold text-xs border border-emerald-200 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Mở Chế Độ Đọc PDF & Chấm Điểm Song Song</span>
            </button>
          </Card>

          {/* Cột Phải (8/12): Biểu đồ Cân Đối 5 Mảng Nội Dung Của Nhóm */}
          <Card padding="md" className="lg:col-span-8 flex flex-col justify-between space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#0F5B46]" />
                  <span>Biểu Đồ Chất Lượng 5 Mảng Nội Dung Trong Báo Cáo Của Nhóm</span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Phân tích trực quan mức độ hoàn thiện từng phần trong 36 trang báo cáo (Bấm vào từng mảng để mở ngay trang PDF tương ứng).
                </p>
              </div>

              {/* Nút chuyển đổi kiểu biểu đồ */}
              <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg text-xs shrink-0">
                <button
                  onClick={() => setChartMode('radar')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    chartMode === 'radar'
                      ? 'bg-white text-[#0F5B46] shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Biểu đồ Ngũ giác
                </button>
                <button
                  onClick={() => setChartMode('bars')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                    chartMode === 'bars'
                      ? 'bg-white text-[#0F5B46] shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Biểu đồ Thanh & Trọng số
                </button>
              </div>
            </div>

            {chartMode === 'radar' ? (
              <GroupInternalRadarChart
                pillars={MOCK_SUBMISSION_REPORT.pillars}
                onSelectPillarPage={(page) => openPdfAtPage(page)}
              />
            ) : (
              <div className="space-y-3.5 py-1">
                {MOCK_SUBMISSION_REPORT.pillars.map((p) => {
                  const firstPage = parseInt(p.pages.replace(/\D/g, ''), 10) || 4;
                  const weightedPoint = ((p.score * p.weight) / 100).toFixed(2);
                  const maxWeightedPoint = ((10 * p.weight) / 100).toFixed(1);
                  const isLow = p.score < 7.0;

                  return (
                    <div
                      key={p.id}
                      onClick={() => openPdfAtPage(firstPage)}
                      className="p-3 rounded-xl border border-gray-200 hover:border-[#0F5B46] bg-gray-50/50 hover:bg-emerald-50/20 transition-all cursor-pointer space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-900">{p.name}</span>
                          <span className="text-[11px] text-gray-500 bg-white px-2 py-0.5 rounded border border-gray-200">
                            {p.chapters} ({p.pages})
                          </span>
                          <span className="text-[11px] font-semibold text-[#0F5B46]">
                            Trọng số: {p.weight}%
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] text-gray-500">
                            Đóng góp:{' '}
                            <strong className="text-gray-800">
                              {weightedPoint} / {maxWeightedPoint}đ
                            </strong>
                          </span>
                          <span
                            className={`text-sm font-extrabold ${
                              isLow ? 'text-amber-700' : 'text-[#0F5B46]'
                            }`}
                          >
                            {p.score.toFixed(1)} / 10
                          </span>
                        </div>
                      </div>

                      <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isLow ? 'bg-amber-500' : 'bg-[#0F5B46]'
                          }`}
                          style={{ width: `${(p.score / 10) * 100}%` }}
                        />
                      </div>

                      <p className="text-[11px] text-gray-600">{p.summary}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* ================================================================ */}
        {/* 3. TÓM TẮT NHANH & GỢI Ý CÂU HỎI VẤN ĐÁP CHO GIẢNG VIÊN          */}
        {/* ================================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Cột Trái (5/12): Điểm Mạnh & Điểm Cần Khắc Phục (Kèm nút nhảy PDF) */}
          <Card padding="md" className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-[#0F5B46] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Đánh Giá Tóm Tắt Dành Cho Giảng Viên
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Bấm vào số trang để nhảy trực tiếp tới vị trí trong PDF
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-gray-700 leading-relaxed bg-gray-50 p-3 rounded-xl border border-gray-200/80">
              {MOCK_SUBMISSION_REPORT.executiveOverview}
            </p>

            {/* Điểm làm tốt */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Điểm sáng nổi bật của bài nộp:</span>
              </div>
              <div className="space-y-2">
                {MOCK_SUBMISSION_REPORT.keyStrengths.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200/80 text-xs text-gray-800 flex items-start justify-between gap-2"
                  >
                    <span className="leading-relaxed">{item.text}</span>
                    <button
                      onClick={() => openPdfAtPage(item.page)}
                      className="shrink-0 px-2 py-1 rounded-lg bg-white hover:bg-[#0F5B46] text-[#0F5B46] hover:text-white border border-emerald-300 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      Tr.{item.page}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Điểm hạn chế */}
            <div className="space-y-2 pt-1">
              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Điểm nghẽn / Cần bổ sung:</span>
              </div>
              <div className="space-y-2">
                {MOCK_SUBMISSION_REPORT.keyWeaknesses.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-amber-50/50 border border-amber-200/80 text-xs text-gray-800 flex items-start justify-between gap-2"
                  >
                    <span className="leading-relaxed">{item.text}</span>
                    <button
                      onClick={() => openPdfAtPage(item.page)}
                      className="shrink-0 px-2 py-1 rounded-lg bg-white hover:bg-amber-600 text-amber-800 hover:text-white border border-amber-300 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      Tr.{item.page}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Cột Phải (7/12): Gợi Ý 3 Câu Hỏi Vấn Đáp Bảo Vệ (Tính năng tạo hứng thú cho GV) */}
          <Card padding="md" className="lg:col-span-7 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Gợi Ý Câu Hỏi Phản Biện & Vấn Đáp Bảo Vệ
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Hệ thống tự động trích 3 câu hỏi xoáy vào các điểm cần kiểm chứng trong báo cáo của nhóm
                  </p>
                </div>
              </div>
              <Badge variant="warning" size="sm">
                Hỗ trợ chấm vấn đáp
              </Badge>
            </div>

            <div className="space-y-3">
              {MOCK_SUBMISSION_REPORT.suggestedQuestions.map((q, index) => (
                <div
                  key={q.id}
                  className="p-3.5 rounded-xl border border-gray-200 bg-white hover:border-[#0F5B46]/60 transition-all space-y-2 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#0F5B46] text-white text-[11px] font-bold">
                        Câu hỏi #{index + 1}
                      </span>
                      <span className="text-xs font-bold text-gray-900">{q.topic}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => openPdfAtPage(q.page, q.relatedCriterionCode)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-[#0F5B46] text-[#0F5B46] hover:text-white text-[11px] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Xem Trang {q.page} PDF</span>
                      </button>

                      <button
                        onClick={() => handleCopyQuestion(q.id, q.question)}
                        className="px-2 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-medium transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedQuestionId === q.id ? 'Đã chép' : 'Chép'}</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-gray-800 font-medium leading-relaxed">
                    “{q.question}”
                  </p>

                  <div className="text-[11px] text-gray-500 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-100">
                    <strong className="text-gray-700">Ý kỳ vọng SV trả lời:</strong> {q.expectedPoint}
                  </div>
                </div>
              ))}
            </div>

            {/* Liên kết nhanh sang 3 trang thẩm định chuyên sâu khác */}
            <div className="pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <Link
                href={`/evaluations/${evaluationId}/citations`}
                className="p-2.5 rounded-xl border border-gray-200 hover:border-[#0F5B46] bg-gray-50/70 hover:bg-emerald-50/30 flex items-center justify-between transition-all"
              >
                <div>
                  <div className="font-bold text-gray-900">Kiểm định Trích dẫn</div>
                  <div className="text-[11px] text-gray-500">11 nguồn tại Trang 36</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#0F5B46]" />
              </Link>

              <Link
                href={`/evaluations/${evaluationId}/code-audit`}
                className="p-2.5 rounded-xl border border-gray-200 hover:border-[#0F5B46] bg-gray-50/70 hover:bg-emerald-50/30 flex items-center justify-between transition-all"
              >
                <div>
                  <div className="font-bold text-gray-900">Đối soát Code – Báo cáo</div>
                  <div className="text-[11px] text-gray-500">Khớp 88% kiến trúc</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#0F5B46]" />
              </Link>

              <Link
                href={`/evaluations/${evaluationId}/ai-signals`}
                className="p-2.5 rounded-xl border border-gray-200 hover:border-[#0F5B46] bg-gray-50/70 hover:bg-emerald-50/30 flex items-center justify-between transition-all"
              >
                <div>
                  <div className="font-bold text-gray-900">Tín hiệu AI & Minh bạch</div>
                  <div className="text-[11px] text-gray-500">Có khai báo AI (Trang 34)</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#0F5B46]" />
              </Link>
            </div>
          </Card>
        </div>

        {/* ================================================================ */}
        {/* 4. DANH SÁCH 10 TIÊU CHÍ CHẤM ĐIỂM NGẮN GỌN & BẰNG CHỨNG PDF      */}
        {/* ================================================================ */}
        <Card padding="md" className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                Bảng Chấm Điểm 10 Tiêu Chí Rubric & Bằng Chứng Trong Báo Cáo
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Giảng viên có thể chỉnh điểm trực tiếp hoặc nhấn vào{' '}
                <strong className="text-[#0F5B46]">📍 Trang X</strong> để mở chế độ đọc báo cáo PDF song song và nhảy tới đúng bằng chứng.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                onClick={() => setCriterionFilter('all')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  criterionFilter === 'all'
                    ? 'bg-[#0F5B46] text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                Tất cả ({criteriaList.length})
              </button>
              <button
                onClick={() => setCriterionFilter('review')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  criterionFilter === 'review'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                Cần xem xét ({needReviewCount})
              </button>
              <button
                onClick={() => setCriterionFilter('good')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  criterionFilter === 'good'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                Đạt tốt ({criteriaList.length - needReviewCount})
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {filteredCriteria.map((c) => {
              const isLowOrReview = c.proposedScore < 7.5;
              return (
                <div
                  key={c.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    isLowOrReview
                      ? 'bg-amber-50/25 border-amber-200/90 hover:border-amber-400'
                      : 'bg-white border-gray-200 hover:border-[#0F5B46]/60'
                  }`}
                >
                  {/* Thông tin tiêu chí & Tóm tắt 1 câu */}
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#0F5B46] text-white">
                        {c.code}
                      </span>
                      <h3 className="text-sm font-bold text-gray-900">{c.title}</h3>
                      <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                        Trọng số {c.weight}%
                      </span>
                      {isLowOrReview ? (
                        <Badge variant="warning" size="sm">
                          Cần xem thêm
                        </Badge>
                      ) : (
                        <Badge variant="success" size="sm">
                          Tốt
                        </Badge>
                      )}
                    </div>

                    <p className="text-xs text-gray-600 leading-relaxed">{c.shortSummary}</p>

                    {/* Các nút Bằng chứng nhảy thẳng tới trang PDF */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[11px] font-semibold text-gray-400">
                        Bằng chứng trên PDF:
                      </span>
                      {c.evidences.map((ev) => (
                        <button
                          key={ev.id}
                          onClick={() => openPdfAtEvidence(c, ev)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50/80 hover:bg-[#0F5B46] text-[#0F5B46] hover:text-white border border-emerald-200 transition-colors cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>Trang {ev.page}</span>
                          <span className="opacity-75 font-normal hidden sm:inline">
                            · {ev.label.split('·')[1]?.trim() || ev.section}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Cụm chỉnh điểm nhanh & Nút Mở trên PDF */}
                  <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-gray-100">
                    {/* Thanh điểm + nút +/- */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleUpdateCriterionScore(c.id, c.proposedScore - 0.5)}
                        className="w-7 h-7 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs flex items-center justify-center cursor-pointer"
                        title="Giảm 0.5 điểm"
                      >
                        -
                      </button>
                      <div className="w-16 text-center">
                        <span
                          className={`text-base font-extrabold ${
                            isLowOrReview ? 'text-amber-700' : 'text-[#0F5B46]'
                          }`}
                        >
                          {c.proposedScore.toFixed(1)}
                        </span>
                        <span className="text-[11px] text-gray-400">/10</span>
                      </div>
                      <button
                        onClick={() => handleUpdateCriterionScore(c.id, c.proposedScore + 0.5)}
                        className="w-7 h-7 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs flex items-center justify-center cursor-pointer"
                        title="Tăng 0.5 điểm"
                      >
                        +
                      </button>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openPdfAtEvidence(c, c.evidences[0])}
                      icon={<Eye className="w-3.5 h-3.5" />}
                    >
                      Đối chiếu PDF
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* ==================================================================== */}
      {/* PHẦN 2: LỚP PHỦ TOÀN MÀN HÌNH XEM BÁO CÁO PDF & ĐỐI CHIẾU BẰNG CHỨNG */}
      {/* Chia 2 nửa màn hình có thanh kéo chuột tùy chỉnh Trái / Phải         */}
      {/* ==================================================================== */}
      {isPdfOverlayOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/95 flex flex-col w-screen h-screen overflow-hidden animate-in fade-in duration-150">
          {/* Thanh Top Header của chế độ Full-screen Split View */}
          <div className="h-14 px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0 text-white">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setIsPdfOverlayOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-gray-200 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Thu nhỏ về Tổng quan</span>
              </button>

              <div className="h-4 w-px bg-slate-700 hidden sm:block" />

              <div className="truncate">
                <span className="text-xs font-bold text-white truncate block">
                  {MOCK_SUBMISSION_REPORT.projectName}
                </span>
                <span className="text-[11px] text-emerald-400">
                  File báo cáo: {MOCK_SUBMISSION_REPORT.pdfFileName} · Trang {currentPdfPage}/
                  {MOCK_SUBMISSION_REPORT.pdfTotalPages}
                </span>
              </div>
            </div>

            {/* Cụm nút chọn nhanh tỷ lệ chia màn hình */}
            <div className="hidden md:flex items-center gap-1.5 bg-slate-800 p-1 rounded-lg text-[11px]">
              <span className="text-slate-400 px-2">Tỷ lệ khung (hoặc kéo vạch giữa):</span>
              <button
                onClick={() => setLeftPanePercent(65)}
                className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer ${
                  leftPanePercent >= 62
                    ? 'bg-[#0F5B46] text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                Rộng PDF (65:35)
              </button>
              <button
                onClick={() => setLeftPanePercent(50)}
                className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer ${
                  leftPanePercent > 44 && leftPanePercent < 62
                    ? 'bg-[#0F5B46] text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                Cân bằng (50:50)
              </button>
              <button
                onClick={() => setLeftPanePercent(38)}
                className={`px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer ${
                  leftPanePercent <= 44
                    ? 'bg-[#0F5B46] text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                Rộng Chấm điểm (38:62)
              </button>
            </div>

            {/* Tổng điểm trực tiếp & Nút đóng */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="px-3 py-1 rounded-lg bg-emerald-950/90 border border-emerald-700/70 text-xs">
                <span className="text-emerald-300">Điểm tổng: </span>
                <strong className="text-white text-sm">{calculatedTotalScore.toFixed(2)}</strong>
                <span className="text-emerald-400">/10</span>
              </div>

              <button
                onClick={() => setIsPdfOverlayOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Đóng chế độ toàn màn hình"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ================================================================ */}
          {/* KHUNG CHÍNH CHIA 2 NỬA TRÁI / PHẢI CÓ THANH KÉO CHUỘT            */}
          {/* ================================================================ */}
          <div
            ref={splitContainerRef}
            className="flex-1 flex min-h-0 w-full relative select-none"
          >
            {/* ============================================================== */}
            {/* NỬA BÊN TRÁI: TRÌNH XEM BÁO CÁO PDF THẬT & HỘP ĐỐI CHIẾU       */}
            {/* ============================================================== */}
            <div
              style={{ width: `${leftPanePercent}%` }}
              className="h-full flex flex-col bg-slate-800 min-w-0"
            >
              {/* Thanh điều hướng Trang & Chương của PDF */}
              <div className="px-3 py-2 bg-slate-800 border-b border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                {/* Chuyển trang */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setCurrentPdfPage((p) => Math.max(1, p - 1))}
                    disabled={currentPdfPage <= 1}
                    className="p-1 rounded bg-slate-700 hover:bg-slate-600 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2.5 py-1 rounded bg-slate-900 font-mono font-bold text-emerald-400">
                    Trang {currentPdfPage} / {MOCK_SUBMISSION_REPORT.pdfTotalPages}
                  </span>
                  <button
                    onClick={() =>
                      setCurrentPdfPage((p) =>
                        Math.min(MOCK_SUBMISSION_REPORT.pdfTotalPages, p + 1)
                      )
                    }
                    disabled={currentPdfPage >= MOCK_SUBMISSION_REPORT.pdfTotalPages}
                    className="p-1 rounded bg-slate-700 hover:bg-slate-600 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Dropdown nhảy nhanh theo mục lục báo cáo */}
                <div className="flex items-center gap-2">
                  <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <select
                    value={currentPdfPage}
                    onChange={(e) => setCurrentPdfPage(Number(e.target.value))}
                    className="bg-slate-900 text-slate-100 border border-slate-700 rounded-lg px-2.5 py-1 text-xs outline-none focus:border-emerald-500"
                  >
                    {MOCK_SUBMISSION_REPORT.quickChapters.map((ch) => (
                      <option key={ch.page} value={ch.page}>
                        Trang {ch.page}: {ch.title}
                      </option>
                    ))}
                  </select>
                </div>

                <a
                  href={MOCK_SUBMISSION_REPORT.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-[11px] font-medium flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  <span>Tải PDF</span>
                </a>
              </div>

              {/* Hộp Spotlight trích đoạn bằng chứng đang chọn tại trang hiện tại */}
              {activeEvidence && (
                <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-xs flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#0F5B46] text-white font-bold text-[10px]">
                        ĐANG ĐỐI CHIẾU TẠI TRANG {activeEvidence.page}
                      </span>
                      <span className="font-bold text-gray-900">{activeEvidence.label}</span>
                    </div>
                    <p className="text-gray-800 italic font-serif leading-relaxed line-clamp-2">
                      {activeEvidence.quote}
                    </p>
                  </div>
                </div>
              )}

              {/* Khung hiển thị trực tiếp File PDF thật (nhảy đúng tới #page=currentPdfPage) */}
              <div className="flex-1 bg-slate-900 relative overflow-hidden">
                <iframe
                  key={`pdf-page-${currentPdfPage}`}
                  src={`${MOCK_SUBMISSION_REPORT.pdfUrl}#page=${currentPdfPage}&view=FitH`}
                  title="Báo cáo PDF của sinh viên"
                  className={`w-full h-full border-0 ${
                    isDraggingSplit ? 'pointer-events-none' : ''
                  }`}
                />
              </div>
            </div>

            {/* ============================================================== */}
            {/* THANH KÉO CHUỘT CHỈNH KÍCH THƯỚC TRÁI / PHẢI (RESIZER BAR)     */}
            {/* ============================================================== */}
            <div
              onMouseDown={() => setIsDraggingSplit(true)}
              title="Nhấn giữ chuột và kéo sang trái hoặc phải để điều chỉnh kích thước"
              className={`w-3 hover:w-3.5 h-full cursor-col-resize flex flex-col items-center justify-center transition-colors z-20 shrink-0 ${
                isDraggingSplit
                  ? 'bg-[#0F5B46] text-white'
                  : 'bg-slate-700 hover:bg-[#0F5B46] text-slate-300 hover:text-white'
              }`}
            >
              <GripVertical className="w-4 h-4" />
            </div>

            {/* ============================================================== */}
            {/* NỬA BÊN PHẢI: DANH SÁCH MỤC CHẤM ĐIỂM & BẰNG CHỨNG NGẮN GỌN    */}
            {/* ============================================================== */}
            <div
              style={{ width: `${100 - leftPanePercent}%` }}
              className="h-full flex flex-col bg-[#F8FAFC] min-w-0 select-text"
            >
              {/* Thanh lọc nhanh bên phải */}
              <div className="p-3.5 bg-white border-b border-gray-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Mục Chấm Điểm & Bằng Chứng Báo Cáo
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Nhấn vào bất kỳ thẻ <strong>📍 Trang X</strong> nào để PDF bên trái nhảy tới đúng vị trí
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  <button
                    onClick={() => setCriterionFilter('all')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      criterionFilter === 'all'
                        ? 'bg-[#0F5B46] text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    Tất cả (10)
                  </button>
                  <button
                    onClick={() => setCriterionFilter('review')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      criterionFilter === 'review'
                        ? 'bg-amber-600 text-white'
                        : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    Cần lưu ý ({needReviewCount})
                  </button>
                </div>
              </div>

              {/* Danh sách cuộn các mục chấm điểm & bằng chứng */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                {filteredCriteria.map((criterion) => {
                  const isSelectedCrit = activeCriterionId === criterion.id;
                  const isLowScore = criterion.proposedScore < 7.5;

                  return (
                    <div
                      key={criterion.id}
                      onClick={() => setActiveCriterionId(criterion.id)}
                      className={`rounded-xl border transition-all p-4 space-y-3 ${
                        isSelectedCrit
                          ? 'bg-white border-[#0F5B46] ring-2 ring-[#0F5B46]/15 shadow-sm'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {/* Dòng 1: Mã tiêu chí, Tên & Chỉnh điểm trực tiếp */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
                                isSelectedCrit
                                  ? 'bg-[#0F5B46] text-white'
                                  : 'bg-gray-100 text-gray-800'
                              }`}
                            >
                              {criterion.code}
                            </span>
                            <h4 className="text-sm font-bold text-gray-900">
                              {criterion.title}
                            </h4>
                            <span className="text-[11px] text-gray-400 font-medium">
                              ({criterion.weight}%)
                            </span>
                          </div>
                          <p className="text-xs text-gray-600 leading-relaxed">
                            {criterion.shortSummary}
                          </p>
                        </div>

                        {/* Ô chỉnh điểm trực tiếp ngay trong Split View */}
                        <div
                          className="flex items-center gap-1.5 bg-gray-50 px-2 py-1 rounded-lg border border-gray-200 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() =>
                              handleUpdateCriterionScore(
                                criterion.id,
                                criterion.proposedScore - 0.5
                              )
                            }
                            className="w-6 h-6 rounded bg-white border border-gray-200 hover:bg-gray-100 font-bold text-xs cursor-pointer"
                          >
                            -
                          </button>
                          <span
                            className={`w-10 text-center text-sm font-extrabold ${
                              isLowScore ? 'text-amber-700' : 'text-[#0F5B46]'
                            }`}
                          >
                            {criterion.proposedScore.toFixed(1)}
                          </span>
                          <button
                            onClick={() =>
                              handleUpdateCriterionScore(
                                criterion.id,
                                criterion.proposedScore + 0.5
                              )
                            }
                            className="w-6 h-6 rounded bg-white border border-gray-200 hover:bg-gray-100 font-bold text-xs cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {/* Dòng 2: Điểm mạnh & Điểm yếu ngắn gọn */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="p-2.5 rounded-lg bg-emerald-50/50 border border-emerald-200/70 space-y-1">
                          <div className="font-bold text-emerald-900 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Điểm đạt yêu cầu:</span>
                          </div>
                          <ul className="list-disc list-inside text-gray-700 space-y-0.5">
                            {criterion.strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-2.5 rounded-lg bg-amber-50/50 border border-amber-200/70 space-y-1">
                          <div className="font-bold text-amber-900 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            <span>Cần lưu ý / bổ sung:</span>
                          </div>
                          <ul className="list-disc list-inside text-gray-700 space-y-0.5">
                            {criterion.weaknesses.map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Dòng 3: Các thẻ Bằng chứng (Click vào -> Nhảy đúng trang trên PDF bên trái) */}
                      <div className="space-y-2 pt-1">
                        <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider flex items-center justify-between">
                          <span>
                            Bằng chứng trích xuất ({criterion.evidences.length} vị trí):
                          </span>
                          <span className="text-[#0F5B46] font-normal">
                            Bấm vào thẻ để nhảy tới trang PDF
                          </span>
                        </div>

                        <div className="space-y-2">
                          {criterion.evidences.map((ev) => {
                            const isActiveEv = activeEvidence?.id === ev.id;
                            return (
                              <div
                                key={ev.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveCriterionId(criterion.id);
                                  setActiveEvidence(ev);
                                  setCurrentPdfPage(ev.page);
                                }}
                                className={`p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                                  isActiveEv
                                    ? 'bg-emerald-50/90 border-[#0F5B46] shadow-xs'
                                    : 'bg-gray-50/80 hover:bg-emerald-50/40 border-gray-200'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-gray-900">
                                    {ev.label}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                                      isActiveEv
                                        ? 'bg-[#0F5B46] text-white'
                                        : 'bg-white text-[#0F5B46] border border-emerald-300'
                                    }`}
                                  >
                                    <MapPin className="w-3 h-3" />
                                    Trang {ev.page} PDF
                                  </span>
                                </div>

                                <p className="text-[11px] text-gray-700 italic font-serif bg-white p-2 rounded border border-gray-200/80 leading-relaxed">
                                  {ev.quote}
                                </p>

                                <div className="text-[11px] text-[#0F5B46] font-medium">
                                  → Nhận xét: {ev.comment}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Sticky Footer bên phải: Chốt điểm & Đóng */}
              <div className="p-3.5 bg-white border-t border-gray-200 flex items-center justify-between gap-3 shrink-0">
                <div className="text-xs">
                  <span className="text-gray-500">Điểm tổng kết sau điều chỉnh: </span>
                  <strong className="text-base text-[#0F5B46]">
                    {calculatedTotalScore.toFixed(2)} / 10
                  </strong>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsCommentModalOpen(true)}
                    icon={<MessageSquare className="w-3.5 h-3.5" />}
                  >
                    Ghi nhận xét
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setIsApproved(true);
                      setIsPdfOverlayOpen(false);
                    }}
                    icon={<CheckCircle className="w-3.5 h-3.5" />}
                  >
                    Lưu & Phê duyệt ({calculatedTotalScore}đ)
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Ghi nhận xét của giảng viên */}
      <Modal
        isOpen={isCommentModalOpen}
        onClose={() => setIsCommentModalOpen(false)}
        title="Nhận xét tổng kết của Giảng viên hướng dẫn"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsCommentModalOpen(false)}>
              Đóng
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setIsCommentModalOpen(false);
              }}
            >
              Lưu nhận xét
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <p className="text-gray-600">
            Nhận xét này sẽ được đính kèm cùng bảng điểm chi tiết gửi tới nhóm sinh viên:
          </p>
          <textarea
            rows={5}
            value={teacherComment}
            onChange={(e) => setTeacherComment(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-xl text-xs leading-relaxed focus:ring-2 focus:ring-[#0F5B46] outline-none"
          />
        </div>
      </Modal>
    </div>
  );
}

export default function EvaluationSummaryPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-gray-400 text-xs">
          Đang tải trang đánh giá bài nộp...
        </div>
      }
    >
      <EvaluationDetailRedesigned />
    </Suspense>
  );
}
