'use client';

import React, { useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Plus,
  Search,
  ArrowRight,
  Info,
  Filter,
  FileCheck,
  RefreshCw,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { MetricCard } from '@/components/ui/MetricCard';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useEvaluations } from '@/hooks/useEvaluations';

const PAGE_SIZE = 10;

function OverviewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCourseId = searchParams.get('courseId') || 'all';

  const {
    courses,
    evaluations,
    stats,
    loading,
    error,
    selectedCourseId,
    setSelectedCourseId,
    status,
    setStatus,
    search,
    setSearch,
    refetch,
  } = useEvaluations(initialCourseId);

  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(evaluations.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedEvaluations = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return evaluations.slice(start, start + PAGE_SIZE);
  }, [evaluations, safePage]);

  const getStatusBadge = (evalStatus: string) => {
    switch (evalStatus) {
      case 'requires_review':
        return <Badge variant="warning">Cần xem xét</Badge>;
      case 'processing':
      case 'validating':
        return <Badge variant="info">Đang phân tích</Badge>;
      case 'uploaded':
        return <Badge variant="neutral">Đã tải lên</Badge>;
      case 'completed':
        return <Badge variant="success">Đã hoàn tất</Badge>;
      case 'failed':
        return <Badge variant="danger">Lỗi xử lý</Badge>;
      case 'archived':
        return <Badge variant="neutral">Đã lưu trữ</Badge>;
      default:
        return <Badge variant="neutral">{evalStatus}</Badge>;
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar breadcrumbs={[{ label: 'Tổng quan đánh giá' }]} />

      <div className="p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Header section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
              Tổng quan đánh giá
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Theo dõi lớp học, bài nộp đồ án và tiến độ xử lý trực tiếp từ hệ thống.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="md"
              onClick={() => refetch()}
              disabled={loading}
              icon={<RefreshCw className="w-4 h-4" />}
            >
              Làm mới
            </Button>
            <Link href="/create-evaluation">
              <Button
                variant="primary"
                size="md"
                icon={<Plus className="w-4 h-4" />}
              >
                Tạo đánh giá
              </Button>
            </Link>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* 4 Metric Stats Cards (100% từ dữ liệu thật) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Tổng bài nộp"
            value={String(stats.total)}
            description={`${courses.length} lớp học đang theo dõi`}
          />
          <MetricCard
            label="Đã hoàn tất"
            value={String(stats.completed)}
            description="Đã hoàn thành đánh giá"
          />
          <MetricCard
            label="Cần xem xét"
            value={String(stats.requiresReview)}
            description="Có bằng chứng cần giảng viên đối chiếu"
          />
          <MetricCard
            label="Đang xử lý / Mới nộp"
            value={String(stats.inProgress)}
            description="Đang chờ hoặc đang chạy pipeline"
          />
        </div>

        {/* Trạng thái chưa có khóa học nào (VD: GV5 tự tạo để test) */}
        {!loading && courses.length === 0 && (
          <div className="bg-white rounded-xl border border-dashed border-gray-300 p-8 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#EBF8F2] text-[#0F5B46] flex items-center justify-center mx-auto">
              <BookOpen className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">
              Bạn chưa phụ trách hoặc tham gia lớp học / đồ án nào
            </h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Hãy tạo lớp học, khởi tạo đồ án, thêm sinh viên (tối đa 3 sinh viên/nhóm) và thiết lập bộ rubric cho lớp của bạn.
            </p>
            <div className="pt-2">
              <Link href="/members">
                <Button variant="primary" size="sm" icon={<Plus className="w-4 h-4" />}>
                  Tạo lớp học & Đồ án mới
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Recent Evaluations Card */}
        <div className="bg-white rounded-xl border border-gray-200/90 shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden">
          {/* Card Header & Controls */}
          <div className="p-5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-gray-900">
                Danh sách bài nộp đồ án
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Dữ liệu đồng bộ trực tiếp từ Backend · Nhấn vào bài nộp để mở trang chi tiết
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Course filter */}
              <select
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setPage(1);
                }}
                className="text-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#0F5B46] cursor-pointer"
              >
                <option value="all">Tất cả lớp học ({courses.length})</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.name} ({c.term})
                  </option>
                ))}
              </select>

              {/* Status Filter dropdown */}
              <div className="relative">
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                  className="text-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#0F5B46] pr-8 appearance-none cursor-pointer"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="requires_review">Cần xem xét</option>
                  <option value="analyzing">Đang xử lý / Mới nộp</option>
                  <option value="completed">Đã hoàn tất</option>
                  <option value="failed">Lỗi xử lý</option>
                  <option value="archived">Đã lưu trữ</option>
                </select>
                <Filter className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Search bar */}
          <div className="p-4 bg-gray-50/50 border-b border-gray-100">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm theo tên đồ án, mã lớp, tên nhóm, sinh viên hoặc rubric..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-10 pr-4 py-2 bg-white text-xs border border-gray-200 rounded-lg placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50/30">
                  <th className="py-3.5 px-6">Đồ án / Nhóm</th>
                  <th className="py-3.5 px-6">Trạng thái</th>
                  <th className="py-3.5 px-6">Rubric áp dụng</th>
                  <th className="py-3.5 px-6">Thành viên & Lần nộp</th>
                  <th className="py-3.5 px-6 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-400">
                      Đang tải danh sách bài nộp từ Backend...
                    </td>
                  </tr>
                ) : pagedEvaluations.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-400">
                      Chưa có bài nộp nào phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  pagedEvaluations.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => router.push(`/evaluations/${item.id}`)}
                      className="hover:bg-gray-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-6">
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0 group-hover:bg-[#EBF8F2] group-hover:text-[#0F5B46] transition-colors">
                            <FileCheck className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-gray-900 group-hover:text-[#0F5B46] transition-colors">
                              {item.projectTitle}
                            </div>
                            <div className="text-[11px] text-gray-500 mt-0.5">
                              {item.courseCode} ({item.term}) · {item.groupName} · Nộp {item.submittedAt}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">{getStatusBadge(item.status)}</td>
                      <td className="py-4 px-6 text-gray-700 font-medium">
                        {item.rubricLabel}
                      </td>
                      <td className="py-4 px-6 text-gray-600">
                        <div className="font-medium text-gray-800">
                          Lần nộp #{item.attemptNo}
                        </div>
                        <div className="text-[11px] text-gray-500 truncate max-w-xs">
                          {item.members.length > 0
                            ? `${item.members.length} SV: ${item.members.join(', ')}`
                            : 'Chưa có thành viên'}
                        </div>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-[#0F5B46] group-hover:translate-x-1 transition-all ml-auto" />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Table Pagination Footer */}
          <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500 bg-gray-50/20">
            <div>
              Hiển thị {pagedEvaluations.length} trong tổng số {evaluations.length} bài nộp
            </div>
            <div className="flex items-center gap-1 font-medium">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2 py-1 rounded hover:bg-gray-100 text-gray-600 disabled:text-gray-300 cursor-pointer"
              >
                ‹
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`px-2.5 py-1 rounded cursor-pointer ${
                    pNum === safePage
                      ? 'bg-[#0F5B46] text-white'
                      : 'hover:bg-gray-100 text-gray-700'
                  }`}
                >
                  {pNum}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2 py-1 rounded hover:bg-gray-100 text-gray-600 disabled:text-gray-300 cursor-pointer"
              >
                ›
              </button>
            </div>
          </div>
        </div>

        {/* System Notice Banner */}
        <div className="bg-[#EBF8F2] border border-[#BBF7D0] rounded-xl p-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-[#0F5B46] shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-semibold text-gray-900 block">
              Mọi điểm số đều đi kèm minh chứng rõ ràng.
            </span>
            <span className="text-gray-600 mt-0.5 block">
              Kết quả kiểm tra văn bản AI chỉ mang tính chất tham khảo và không tự động làm thay đổi điểm số của sinh viên.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-gray-400 text-xs">
          Đang tải tổng quan đánh giá...
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
