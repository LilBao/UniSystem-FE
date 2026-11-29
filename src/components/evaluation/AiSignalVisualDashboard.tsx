'use client';

import React, { useMemo, useState } from 'react';
import {
  FileText,
  HelpCircle,
  Copy,
  Check,
  Sparkles,
  Filter,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import {
  AISignalLevel,
  Pipeline4DetailResult,
  SegmentSignalDetail,
} from '@/types';

interface AiSignalVisualDashboardProps {
  result: Pipeline4DetailResult;
  onOpenSegmentPdf: (seg: SegmentSignalDetail) => void;
  onInspectSegmentInList: (seg: SegmentSignalDetail) => void;
  onAddNoteForSegment: (seg: SegmentSignalDetail) => void;
}

const LEVEL_COLORS: Record<
  AISignalLevel,
  { fill: string; stroke: string; badge: string; label: string }
> = {
  low: {
    fill: '#10B981',
    stroke: '#059669',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    label: 'Tự nhiên',
  },
  moderate: {
    fill: '#F59E0B',
    stroke: '#D97706',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    label: 'Nghi hỗ trợ AI',
  },
  high: {
    fill: '#F43F5E',
    stroke: '#E11D48',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    label: 'Đậm văn phong AI',
  },
};

const RADAR_AXES = [
  { key: 'uniformity', label: 'Đều câu', refVal: 0.42 },
  { key: 'template_markers', label: 'Mẫu công thức', refVal: 0.25 },
  { key: 'repetition', label: 'Lặp cấu trúc', refVal: 0.30 },
  { key: 'low_specificity', label: 'Khái quát chung', refVal: 0.55 },
  { key: 'style_shift', label: 'Lệch văn phong', refVal: 0.32 },
];

const EXCLUSION_META: Array<{ key: string; label: string; color: string }> = [
  { key: 'non_prose_block', label: 'Bảng / Hình / Tiêu đề', color: '#64748B' },
  { key: 'reference_or_toc', label: 'Mục lục / TLTK', color: '#94A3B8' },
  { key: 'code_or_formula_like', label: 'Code / Công thức', color: '#0EA5E9' },
  { key: 'low_ocr_confidence', label: 'OCR nhiễu', color: '#F59E0B' },
  { key: 'empty_or_short', label: 'Đoạn ngắn rời rạc', color: '#CBD5E1' },
];

function polarPoint(cx: number, cy: number, radius: number, angleIndex: number, total: number) {
  const angle = -Math.PI / 2 + (angleIndex * 2 * Math.PI) / total;
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  };
}

function shortSection(title: string, max = 26): string {
  const t = title.trim();
  return t.length <= max ? t : `${t.slice(0, max - 1)}…`;
}

export const AiSignalVisualDashboard: React.FC<AiSignalVisualDashboardProps> = ({
  result,
  onOpenSegmentPdf,
  onInspectSegmentInList,
  onAddNoteForSegment,
}) => {
  const [selectedPage, setSelectedPage] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const segments = useMemo(() => result.segments || [], [result.segments]);
  const sectionProfiles = useMemo(
    () => result.section_profiles || [],
    [result.section_profiles]
  );

  // 1. Page-by-page heatmap timeline data (1 .. maxPage)
  const { pageSlots, maxPage } = useMemo(() => {
    const byPage = new Map<number, SegmentSignalDetail[]>();
    let highestPage = 12;
    for (const seg of segments) {
      const p = Math.max(1, seg.page_no);
      if (p > highestPage) highestPage = p;
      const arr = byPage.get(p) || [];
      arr.push(seg);
      byPage.set(p, arr);
    }
    for (const sec of sectionProfiles) {
      if (sec.page_start > highestPage) highestPage = sec.page_start;
    }
    const cappedMax = Math.min(Math.max(highestPage, 10), 60);

    const slots = Array.from({ length: cappedMax }, (_, i) => {
      const page = i + 1;
      const pageSegs = byPage.get(page) || [];
      if (pageSegs.length === 0) {
        return {
          page,
          count: 0,
          maxScore: 0,
          level: null as AISignalLevel | null,
          hasLlm: false,
          topSegment: null as SegmentSignalDetail | null,
        };
      }
      const sorted = [...pageSegs].sort((a, b) => b.combined_score - a.combined_score);
      const top = sorted[0];
      return {
        page,
        count: pageSegs.length,
        maxScore: top.combined_score,
        level: top.level,
        hasLlm: pageSegs.some(
          (s) => s.llm_audit_score !== null && s.llm_audit_score !== undefined
        ),
        topSegment: top,
      };
    });

    return { pageSlots: slots, maxPage: cappedMax };
  }, [segments, sectionProfiles]);

  // Segments matching selected page (or top notable segments by default)
  const focusedSegments = useMemo(() => {
    if (selectedPage !== null) {
      return segments.filter((s) => s.page_no === selectedPage);
    }
    // Default: show segments with LLM verification questions first, then highest signal
    const withQ = segments.filter((s) => Boolean(s.verification_question));
    if (withQ.length > 0) return withQ.slice(0, 4);
    return segments.slice(0, 4);
  }, [segments, selectedPage]);

  // 2. Radar SVG geometry
  const radarCx = 160;
  const radarCy = 132;
  const radarR = 86;
  const radarDataPoints = useMemo(() => {
    return RADAR_AXES.map((axis, idx) => {
      const val = Math.max(0.06, Math.min(1, result.aggregate_metrics[axis.key] ?? 0));
      return {
        ...axis,
        val,
        pt: polarPoint(radarCx, radarCy, radarR * val, idx, RADAR_AXES.length),
        refPt: polarPoint(radarCx, radarCy, radarR * axis.refVal, idx, RADAR_AXES.length),
        outerPt: polarPoint(radarCx, radarCy, radarR, idx, RADAR_AXES.length),
        labelPt: polarPoint(radarCx, radarCy, radarR + 24, idx, RADAR_AXES.length),
      };
    });
  }, [result.aggregate_metrics]);

  const dataPolygon = radarDataPoints.map((d) => `${d.pt.x.toFixed(1)},${d.pt.y.toFixed(1)}`).join(' ');
  const refPolygon = radarDataPoints
    .map((d) => `${d.refPt.x.toFixed(1)},${d.refPt.y.toFixed(1)}`)
    .join(' ');

  // 3. Section Lollipop Chart data (top 10 sections by page order, prioritizing notable ones if > 10)
  const visibleSections = useMemo(() => {
    if (sectionProfiles.length <= 10) return sectionProfiles;
    const topBySignal = new Set(
      [...sectionProfiles]
        .sort((a, b) => b.mean_signal_score - a.mean_signal_score)
        .slice(0, 6)
        .map((s) => `${s.page_start}:${s.section_title}`)
    );
    const picked = sectionProfiles.filter(
      (s, i) =>
        topBySignal.has(`${s.page_start}:${s.section_title}`) ||
        i === 0 ||
        i === sectionProfiles.length - 1
    );
    return picked.slice(0, 10);
  }, [sectionProfiles]);

  // 4. Eligibility stacked bar segments
  const eligibilityTotal = Math.max(1, result.eligibility.total_blocks);
  const eligiblePct = Math.round((result.eligibility.eligible_blocks / eligibilityTotal) * 100);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-4">
      {/* DIAGRAM 1: Interactive Report Page Signal Heatmap Timeline */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Bản đồ tín hiệu dọc báo cáo (Trang 1 → Trang {maxPage})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Nhìn lướt toàn bộ báo cáo trong 3 giây — bấm vào bất kỳ cột trang nào để soi đoạn văn
              &amp; câu hỏi vấn đáp tương ứng.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Tự nhiên (Người viết)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> Pha trộn / Hỗ trợ AI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" /> Đậm văn phong AI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-500" /> Có câu hỏi vấn đáp
            </span>
            {selectedPage !== null && (
              <button
                type="button"
                onClick={() => setSelectedPage(null)}
                className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
              >
                Bỏ lọc Tr.{selectedPage}
              </button>
            )}
          </div>
        </div>

        {/* Interactive SVG Page Heatmap Strip */}
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[640px]">
            <svg
              viewBox={`0 0 ${Math.max(720, maxPage * 22 + 32)} 128`}
              className="w-full h-32 select-none"
            >
              {/* Threshold horizontal reference guides */}
              <line
                x1={16}
                y1={102 - 0.66 * 78}
                x2={Math.max(704, maxPage * 22 + 16)}
                y2={102 - 0.66 * 78}
                stroke="#FDA4AF"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1={16}
                y1={102 - 0.42 * 78}
                x2={Math.max(704, maxPage * 22 + 16)}
                y2={102 - 0.42 * 78}
                stroke="#FCD34D"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1={16}
                y1={102}
                x2={Math.max(704, maxPage * 22 + 16)}
                y2={102}
                stroke="#E2E8F0"
                strokeWidth="1"
              />

              {pageSlots.map((slot, idx) => {
                const totalW = Math.max(688, maxPage * 22);
                const colW = totalW / maxPage;
                const x = 16 + idx * colW;
                const barW = Math.max(8, Math.min(18, colW - 4));
                const barX = x + (colW - barW) / 2;
                const isSelected = selectedPage === slot.page;
                const hasData = slot.count > 0 && slot.level !== null;
                const barH = hasData ? Math.max(12, Math.round(slot.maxScore * 78)) : 8;
                const barY = 102 - barH;
                const fill = hasData
                  ? LEVEL_COLORS[slot.level!].fill
                  : '#E2E8F0';

                return (
                  <g
                    key={slot.page}
                    onClick={() => {
                      if (!hasData) return;
                      setSelectedPage((prev) => (prev === slot.page ? null : slot.page));
                    }}
                    className={hasData ? 'cursor-pointer' : 'opacity-65'}
                  >
                    <title>
                      {hasData
                        ? `Trang ${slot.page}: ${slot.count} đoạn · Mức ${LEVEL_COLORS[slot.level!].label}`
                        : `Trang ${slot.page}: Không có đoạn văn xuôi hợp lệ (đã lọc bảng/hình/mục lục)`}
                    </title>

                    {/* Highlight backdrop on selected page */}
                    {isSelected && (
                      <rect
                        x={barX - 3}
                        y={12}
                        width={barW + 6}
                        height={108}
                        rx={6}
                        fill="#ECFDF5"
                        stroke="#0F5B46"
                        strokeWidth="1.2"
                      />
                    )}

                    {/* Bar */}
                    <rect
                      x={barX}
                      y={barY}
                      width={barW}
                      height={barH}
                      rx={4}
                      fill={fill}
                      opacity={selectedPage && !isSelected ? 0.35 : 0.92}
                      className="transition-all duration-150"
                    />

                    {/* Indigo LLM-audited dot */}
                    {slot.hasLlm && (
                      <circle
                        cx={barX + barW / 2}
                        cy={Math.max(16, barY - 7)}
                        r={3.2}
                        fill="#4F46E5"
                      />
                    )}

                    {/* Page number tick (show every page if <= 24, else every 2nd + selected) */}
                    {(maxPage <= 24 || slot.page === 1 || slot.page % 2 === 0 || isSelected) && (
                      <text
                        x={barX + barW / 2}
                        y={118}
                        textAnchor="middle"
                        className={`text-[9.5px] font-mono ${
                          isSelected ? 'fill-[#0F5B46] font-bold' : 'fill-slate-400'
                        }`}
                      >
                        {slot.page}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </section>

      {/* ROW 2: Radar Chart (Left 5 cols) + Section Style-Shift Lollipop Diagram (Right 7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* DIAGRAM 2: 5-Axis Stylometry Radar Chart */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Biểu đồ Radar 5 trục văn phong (Người viết ↔ AI)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Càng nằm gọn trong vùng nét đứt càng giống <b>người viết tự nhiên</b>; đỉnh càng vươn
              ra ngoài càng đậm <b>dấu hiệu văn phong AI</b>.
            </p>
          </div>

          <div className="flex justify-center">
            <svg viewBox="0 0 320 264" className="w-full max-w-[320px] h-auto select-none">
              {/* Concentric pentagonal grid rings */}
              {[0.25, 0.5, 0.75, 1.0].map((lvl) => {
                const pts = RADAR_AXES.map((_, idx) => {
                  const p = polarPoint(radarCx, radarCy, radarR * lvl, idx, RADAR_AXES.length);
                  return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                }).join(' ');
                return (
                  <polygon
                    key={lvl}
                    points={pts}
                    fill={lvl === 1.0 ? '#F8FAFC' : 'none'}
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Radial axes */}
              {radarDataPoints.map((d) => (
                <line
                  key={d.key}
                  x1={radarCx}
                  y1={radarCy}
                  x2={d.outerPt.x}
                  y2={d.outerPt.y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
              ))}

              {/* Reference CSE Baseline Polygon */}
              <polygon
                points={refPolygon}
                fill="rgba(16, 185, 129, 0.08)"
                stroke="#0F5B46"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />

              {/* Submission Polygon */}
              <polygon
                points={dataPolygon}
                fill={
                  result.level === 'high'
                    ? 'rgba(244, 63, 94, 0.22)'
                    : result.level === 'moderate'
                      ? 'rgba(245, 158, 11, 0.22)'
                      : 'rgba(15, 91, 70, 0.20)'
                }
                stroke={LEVEL_COLORS[result.level].stroke}
                strokeWidth="2.2"
              />

              {/* Data dots + Axis labels */}
              {radarDataPoints.map((d) => (
                <g key={`lbl-${d.key}`}>
                  <circle
                    cx={d.pt.x}
                    cy={d.pt.y}
                    r={4}
                    fill={LEVEL_COLORS[result.level].fill}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text
                    x={d.labelPt.x}
                    y={d.labelPt.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-slate-700 text-[10.5px] font-semibold"
                  >
                    {d.label}
                  </text>
                  <text
                    x={d.labelPt.x}
                    y={d.labelPt.y + 12}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-slate-400 text-[9.5px] font-mono"
                  >
                    {Math.round(d.val * 100)}%
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="flex items-center justify-center gap-4 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-2 rounded-xs"
                style={{ backgroundColor: LEVEL_COLORS[result.level].fill }}
              />
              Bài nộp hiện tại
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 border-t-2 border-dashed border-[#0F5B46]" />
              Chuẩn CSE tự nhiên
            </span>
          </div>
        </section>

        {/* DIAGRAM 3: Section Style-Shift Lollipop Chart */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Sơ đồ dao động tín hiệu theo từng Mục / Chương
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Phát hiện nhanh chương nào bật cao hơn mặt bằng chung — bấm vào mục để lọc trang.
              </p>
            </div>
            <span className="text-[11px] text-slate-400 shrink-0">
              {visibleSections.length}/{sectionProfiles.length} mục
            </span>
          </div>

          {visibleSections.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Chưa có dữ liệu phân bổ theo mục.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 540 ${Math.max(190, visibleSections.length * 30 + 34)}`}
                className="w-full min-w-[460px] h-auto select-none"
              >
                {/* Threshold vertical bands & lines */}
                {(() => {
                  const chartX = 195;
                  const chartW = 315;
                  const h = visibleSections.length * 30 + 6;
                  const modX = chartX + 0.42 * chartW;
                  const highX = chartX + 0.66 * chartW;
                  return (
                    <>
                      <rect
                        x={modX}
                        y={6}
                        width={highX - modX}
                        height={h}
                        fill="#FFFBEB"
                        opacity="0.7"
                      />
                      <rect
                        x={highX}
                        y={6}
                        width={chartX + chartW - highX}
                        height={h}
                        fill="#FFF1F2"
                        opacity="0.75"
                      />
                      <line
                        x1={chartX}
                        y1={6}
                        x2={chartX}
                        y2={h + 6}
                        stroke="#CBD5E1"
                        strokeWidth="1"
                      />
                      <line
                        x1={modX}
                        y1={6}
                        x2={modX}
                        y2={h + 6}
                        stroke="#F59E0B"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      <line
                        x1={highX}
                        y1={6}
                        x2={highX}
                        y2={h + 6}
                        stroke="#F43F5E"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={chartX + 4}
                        y={h + 22}
                        className="fill-emerald-600 text-[9.5px] font-semibold"
                      >
                        Người viết
                      </text>
                      <text
                        x={modX + 4}
                        y={h + 22}
                        className="fill-amber-600 text-[9.5px] font-semibold"
                      >
                        Pha trộn / AI nhẹ
                      </text>
                      <text
                        x={highX + 4}
                        y={h + 22}
                        className="fill-rose-600 text-[9.5px] font-semibold"
                      >
                        Đậm dấu hiệu AI
                      </text>
                    </>
                  );
                })()}

                {/* Lollipop rows */}
                {visibleSections.map((sec, idx) => {
                  const chartX = 195;
                  const chartW = 315;
                  const y = 20 + idx * 30;
                  const endX = chartX + Math.min(1, sec.mean_signal_score) * chartW;
                  const color = LEVEL_COLORS[sec.level].fill;
                  const isActive = selectedPage === sec.page_start;

                  return (
                    <g
                      key={`${sec.page_start}-${sec.section_title}`}
                      onClick={() =>
                        setSelectedPage((prev) =>
                          prev === sec.page_start ? null : sec.page_start
                        )
                      }
                      className="cursor-pointer"
                    >
                      <title>
                        {sec.section_title} (Tr.{sec.page_start}) · {sec.segment_count} đoạn · Lệch nội
                        bộ {Math.round(sec.style_shift_from_doc * 100)}%
                      </title>

                      {isActive && (
                        <rect
                          x={2}
                          y={y - 12}
                          width={534}
                          height={24}
                          rx={6}
                          fill="#ECFDF5"
                        />
                      )}

                      <text
                        x={8}
                        y={y + 3}
                        className="fill-slate-400 text-[9.5px] font-mono"
                      >
                        Tr.{sec.page_start}
                      </text>
                      <text
                        x={38}
                        y={y + 3}
                        className={`text-[10.5px] ${
                          isActive
                            ? 'fill-[#0F5B46] font-bold'
                            : 'fill-slate-700 font-medium'
                        }`}
                      >
                        {shortSection(sec.section_title, 25)}
                      </text>

                      {/* Lollipop stem */}
                      <line
                        x1={chartX}
                        y1={y}
                        x2={endX}
                        y2={y}
                        stroke={color}
                        strokeWidth={isActive ? 3.2 : 2.2}
                        strokeLinecap="round"
                      />

                      {/* Lollipop head */}
                      <circle
                        cx={endX}
                        cy={y}
                        r={isActive ? 6.5 : 5}
                        fill={color}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </section>
      </div>

      {/* ROW 3: Oral-Defense Quick Prompt Cards (Left 7 cols) + Eligibility Funnel Diagram (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Quick Oral Defense Prompts (Focused by selected page or top LLM-audited segments) */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0F5B46]" />
              <h3 className="text-sm font-bold text-slate-900">
                {selectedPage !== null
                  ? `Điểm cần hỏi vấn đáp tại Trang ${selectedPage}`
                  : 'Gợi ý hỏi nhanh khi vấn đáp (Top đoạn nổi bật)'}
              </h3>
            </div>
            {selectedPage !== null && (
              <button
                type="button"
                onClick={() => setSelectedPage(null)}
                className="text-xs font-semibold text-[#0F5B46] hover:underline cursor-pointer"
              >
                Xem toàn bài
              </button>
            )}
          </div>

          {focusedSegments.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Không có đoạn văn đáng chú ý tại trang này.
            </div>
          ) : (
            <div className="space-y-3">
              {focusedSegments.map((seg) => {
                const lc = LEVEL_COLORS[seg.level];
                return (
                  <div
                    key={seg.segment_id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${lc.badge}`}
                        >
                          {lc.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-800 truncate">
                          Tr.{seg.page_no} · {seg.section_title || 'Đoạn văn'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenSegmentPdf(seg)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#0F5B46] text-[11px] font-semibold cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          PDF Tr.{seg.page_no}
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddNoteForSegment(seg)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
                          title="Ghi chú đoạn này"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      “{seg.text_excerpt}”
                    </p>

                    {seg.verification_question ? (
                      <div className="rounded-lg bg-emerald-50/80 border border-emerald-200/80 px-3 py-2 flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <HelpCircle className="w-3.5 h-3.5 text-[#0F5B46] mt-0.5 shrink-0" />
                          <p className="text-xs font-medium text-slate-800 leading-relaxed">
                            {seg.verification_question}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(seg.segment_id, seg.verification_question || '')
                          }
                          className="p-1 rounded text-[#0F5B46] hover:bg-emerald-100 shrink-0 cursor-pointer"
                          title="Sao chép câu hỏi"
                        >
                          {copiedId === seg.segment_id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500">
                        {seg.reasons[0]}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => onInspectSegmentInList(seg)}
                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#0F5B46] hover:underline cursor-pointer"
                      >
                        Xem đầy đủ chỉ số đoạn này
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* DIAGRAM 4: Eligibility Filter Visual Proportion + Summary Guidance */}
        <section className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3.5">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#0F5B46]" />
              <h3 className="text-sm font-bold text-slate-900">
                Sơ đồ lọc chống báo oan (Tier 1)
              </h3>
            </div>

            {/* Stacked visual bar */}
            <div className="space-y-1.5">
              <div className="flex h-3.5 w-full rounded-full overflow-hidden bg-slate-100">
                <div
                  className="bg-[#0F5B46] h-full"
                  style={{ width: `${Math.max(6, eligiblePct)}%` }}
                  title={`Văn xuôi hợp lệ: ${result.eligibility.eligible_blocks} đoạn`}
                />
                {EXCLUSION_META.map((item) => {
                  const val = result.eligibility.exclusion_breakdown[item.key] || 0;
                  if (val <= 0) return null;
                  const pct = (val / eligibilityTotal) * 100;
                  return (
                    <div
                      key={item.key}
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                      className="h-full"
                      title={`${item.label}: ${val} khối`}
                    />
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  <b className="text-[#0F5B46]">{result.eligibility.eligible_blocks}</b> đoạn văn
                  xuôi ({result.eligibility.analyzed_word_count.toLocaleString()} từ)
                </span>
                <span>
                  Đã lọc <b>{result.eligibility.excluded_blocks}</b> /{' '}
                  {result.eligibility.total_blocks} khối
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {EXCLUSION_META.map((item) => {
                const val = result.eligibility.exclusion_breakdown[item.key] || 0;
                if (val <= 0) return null;
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/60"
                  >
                    <span className="inline-flex items-center gap-1.5 text-slate-600 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-800 ml-1">{val}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">Tóm tắt nhanh cho giảng viên</h3>
            <p className="text-xs text-slate-700 leading-relaxed bg-emerald-50/50 border border-emerald-200/60 rounded-xl p-3">
              {result.recommendation}
            </p>
            <ul className="space-y-1.5 text-xs text-slate-600">
              {result.warning_reasons.slice(0, 4).map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0F5B46] mt-1.5 shrink-0" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
};
