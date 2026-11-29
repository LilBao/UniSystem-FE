'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Layers,
  Code2,
  FileCode2,
  Network,
  Search,
  RefreshCw,
  Loader2,
  ArrowRight,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  ClaimCodeConsistencyDetail,
  CodeHighlightItem,
  GraphFilterMode,
  VisualGraphNode,
  VisualGraphResponse,
} from '@/types';

interface CodeReportGraphViewProps {
  claims: ClaimCodeConsistencyDetail[];
  highlights: CodeHighlightItem[];
  visualGraph: VisualGraphResponse | null;
  loadingGraph: boolean;
  graphFilter: GraphFilterMode;
  minImportance: number;
  onChangeFilter: (filter: GraphFilterMode) => void;
  onChangeMinImportance: (val: number) => void;
  onReloadGraph: () => void;
  onOpenClaimPdf?: (claim: ClaimCodeConsistencyDetail) => void;
}

interface BipartiteEdge {
  id: string;
  claimId: string;
  featureId: string;
  isMismatch: boolean;
  matchedFiles: string[];
}

const LAYER_STYLES: Record<string, string> = {
  controller: 'bg-sky-50 text-sky-700 border-sky-200',
  service: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  repository: 'bg-violet-50 text-violet-700 border-violet-200',
  entity: 'bg-amber-50 text-amber-700 border-amber-200',
  infrastructure: 'bg-slate-100 text-slate-700 border-slate-200',
  component: 'bg-teal-50 text-teal-700 border-teal-200',
};

function shortPath(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] || path;
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

export const CodeReportGraphView: React.FC<CodeReportGraphViewProps> = ({
  claims,
  highlights,
  visualGraph,
  loadingGraph,
  graphFilter,
  minImportance,
  onChangeFilter,
  onChangeMinImportance,
  onReloadGraph,
  onOpenClaimPdf,
}) => {
  const [viewMode, setViewMode] = useState<'bipartite' | 'ast'>('bipartite');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedKind, setSelectedKind] = useState<'claim' | 'feature' | null>(null);

  // AST Explorer controls
  const [astSearch, setAstSearch] = useState('');
  const [astRole, setAstRole] = useState<string>('all');
  const [selectedAstNodeId, setSelectedAstNodeId] = useState<string | null>(null);

  // Map each Claim -> Feature Highlights based on overlapping file paths
  const { featureNodes, bipartiteEdges, featureDepCount } = useMemo(() => {
    const fileToFeatures = new Map<string, string[]>();
    const featList = highlights.slice(0, 15);

    for (const hl of featList) {
      const paths = new Set<string>([hl.location.path, ...(hl.member_paths || [])]);
      for (const p of paths) {
        if (!p) continue;
        const arr = fileToFeatures.get(p) || [];
        if (!arr.includes(hl.id)) arr.push(hl.id);
        fileToFeatures.set(p, arr);
      }
    }

    const edges: BipartiteEdge[] = [];
    const extraFileBuckets = new Map<
      string,
      { id: string; title: string; path: string; layers: string[]; components: string[] }
    >();

    for (const c of claims) {
      const featureHits = new Map<string, Set<string>>();
      const unmatchedPaths = new Set<string>();

      for (const ev of c.evidence_locations || []) {
        if (!ev.path) continue;
        const matchedFeats = fileToFeatures.get(ev.path);
        if (matchedFeats && matchedFeats.length > 0) {
          for (const fid of matchedFeats) {
            if (!featureHits.has(fid)) featureHits.set(fid, new Set());
            featureHits.get(fid)!.add(ev.path);
          }
        } else {
          unmatchedPaths.add(ev.path);
        }
      }

      for (const mw of c.mismatch_witnesses || []) {
        const mp = mw.code_location?.path;
        if (!mp) continue;
        const matchedFeats = fileToFeatures.get(mp);
        if (matchedFeats && matchedFeats.length > 0) {
          for (const fid of matchedFeats) {
            if (!featureHits.has(fid)) featureHits.set(fid, new Set());
            featureHits.get(fid)!.add(mp);
          }
        } else {
          unmatchedPaths.add(mp);
        }
      }

      if (featureHits.size === 0 && unmatchedPaths.size > 0) {
        // Attach to an "Infrastructure & Config" synthetic bucket if evidence files live outside core features
        const bucketId = 'feat_other_infra';
        if (!extraFileBuckets.has(bucketId)) {
          extraFileBuckets.set(bucketId, {
            id: bucketId,
            title: 'Cấu hình & Hạ tầng chung',
            path: Array.from(unmatchedPaths)[0],
            layers: ['infrastructure'],
            components: [],
          });
        }
        const bucket = extraFileBuckets.get(bucketId)!;
        for (const p of unmatchedPaths) {
          const fname = shortPath(p);
          if (!bucket.components.includes(fname)) bucket.components.push(fname);
        }
        featureHits.set(bucketId, unmatchedPaths);
      }

      const isMismatch =
        c.verdict === 'INCONSISTENT' || (c.mismatch_witnesses && c.mismatch_witnesses.length > 0);
      for (const [fid, pathSet] of featureHits.entries()) {
        edges.push({
          id: `${c.claim_id}__${fid}`,
          claimId: c.claim_id,
          featureId: fid,
          isMismatch,
          matchedFiles: Array.from(pathSet),
        });
      }
    }

    const combinedFeatures: CodeHighlightItem[] = [
      ...featList,
      ...Array.from(extraFileBuckets.values()).map((b) => ({
        id: b.id,
        kind: 'CORE_FEATURE' as const,
        severity: 'INFO' as const,
        title: b.title,
        description: `Nhóm các file cấu hình/bảo mật/hạ tầng được đối chiếu trực tiếp bởi các khẳng định trong báo cáo (${b.components.length} file).`,
        location: { path: b.path, start_line: 1, end_line: 1 },
        importance_score: 0.12,
        feature_key: 'infrastructure',
        layers: b.layers,
        components: b.components.slice(0, 8),
        member_node_ids: [],
        member_paths: Array.from(
          new Set(
            edges
              .filter((e) => e.featureId === b.id)
              .flatMap((e) => e.matchedFiles)
          )
        ),
      })),
    ];

    const depCount =
      visualGraph?.edges.filter((e) => e.is_aggregated || e.relation === 'depends_on').length || 0;

    return {
      featureNodes: combinedFeatures,
      bipartiteEdges: edges,
      featureDepCount: depCount,
    };
  }, [claims, highlights, visualGraph]);

  // SVG Layout Coordinates for Bipartite View
  const rowHeight = 52;
  const topPad = 48;
  const maxRows = Math.max(claims.length, featureNodes.length, 1);
  const svgHeight = Math.max(420, topPad + maxRows * rowHeight + 28);
  const svgWidth = 860;
  const leftX = 20;
  const leftW = 310;
  const rightX = 530;
  const rightW = 310;

  const claimPos = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    claims.forEach((c, idx) => {
      map.set(c.claim_id, {
        x: leftX + leftW,
        y: topPad + idx * rowHeight + 20,
      });
    });
    return map;
  }, [claims]);

  const featurePos = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    featureNodes.forEach((f, idx) => {
      map.set(f.id, {
        x: rightX,
        y: topPad + idx * rowHeight + 20,
      });
    });
    return map;
  }, [featureNodes]);

  const connectedClaims = useMemo(() => {
    if (!selectedId || !selectedKind) return new Set<string>();
    if (selectedKind === 'claim') return new Set([selectedId]);
    return new Set(
      bipartiteEdges.filter((e) => e.featureId === selectedId).map((e) => e.claimId)
    );
  }, [selectedId, selectedKind, bipartiteEdges]);

  const connectedFeatures = useMemo(() => {
    if (!selectedId || !selectedKind) return new Set<string>();
    if (selectedKind === 'feature') return new Set([selectedId]);
    return new Set(
      bipartiteEdges.filter((e) => e.claimId === selectedId).map((e) => e.featureId)
    );
  }, [selectedId, selectedKind, bipartiteEdges]);

  const selectedClaim =
    selectedKind === 'claim' ? claims.find((c) => c.claim_id === selectedId) || null : null;
  const selectedFeature =
    selectedKind === 'feature' ? featureNodes.find((f) => f.id === selectedId) || null : null;

  // AST Explorer filtered nodes
  const astCodeNodes = useMemo(() => {
    if (!visualGraph) return [];
    const q = astSearch.trim().toLowerCase();
    return visualGraph.nodes
      .filter((n) => {
        if (astRole !== 'all') {
          const r = (n.data.role || n.type || '').toLowerCase();
          if (r !== astRole) return false;
        }
        if (q) {
          const path = String(n.data.location?.path || '').toLowerCase();
          const label = (n.data.label || '').toLowerCase();
          const cluster = (n.data.cluster_name || '').toLowerCase();
          return label.includes(q) || path.includes(q) || cluster.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.data.has_mismatch !== b.data.has_mismatch) return a.data.has_mismatch ? -1 : 1;
        if (a.type === 'claim_node' && b.type !== 'claim_node') return -1;
        if (b.type === 'claim_node' && a.type !== 'claim_node') return 1;
        return (b.data.importance_score || 0) - (a.data.importance_score || 0);
      });
  }, [visualGraph, astSearch, astRole]);

  const selectedAstNode: VisualGraphNode | null = useMemo(() => {
    if (!visualGraph || !selectedAstNodeId) return null;
    return visualGraph.nodes.find((n) => n.id === selectedAstNodeId) || null;
  }, [visualGraph, selectedAstNodeId]);

  const selectedAstEdges = useMemo(() => {
    if (!visualGraph || !selectedAstNodeId) return [];
    return visualGraph.edges
      .filter((e) => e.source === selectedAstNodeId || e.target === selectedAstNodeId)
      .slice(0, 30);
  }, [visualGraph, selectedAstNodeId]);

  const nodeLabelMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const n of visualGraph?.nodes || []) {
      m.set(n.id, n.data.label);
    }
    return m;
  }, [visualGraph]);

  return (
    <div className="space-y-4">
      {/* Mode switcher + summary bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70">
            <button
              type="button"
              onClick={() => setViewMode('bipartite')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                viewMode === 'bipartite'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Network className="w-3.5 h-3.5 text-[#0F5B46]" />
              Báo cáo ↔ Tính năng
            </button>
            <button
              type="button"
              onClick={() => setViewMode('ast')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                viewMode === 'ast'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Code2 className="w-3.5 h-3.5 text-[#0F5B46]" />
              Tra cứu Code Graph (AST)
            </button>
          </div>

          {visualGraph && (
            <span className="text-[11px] text-slate-500 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/70">
              <b className="text-slate-800">{visualGraph.metrics.total_nodes.toLocaleString()}</b>{' '}
              nút ·{' '}
              <b className="text-slate-800">{visualGraph.metrics.total_edges.toLocaleString()}</b>{' '}
              liên kết
              {featureDepCount > 0 ? ` · ${featureDepCount} phụ thuộc cụm` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {selectedId && viewMode === 'bipartite' && (
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setSelectedKind(null);
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              Bỏ chọn
            </button>
          )}
          <button
            type="button"
            onClick={onReloadGraph}
            disabled={loadingGraph}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer disabled:opacity-50"
          >
            {loadingGraph ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            Tải lại đồ thị
          </button>
        </div>
      </div>

      {viewMode === 'bipartite' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Interactive SVG Bipartite Diagram */}
          <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Bản đồ liên kết Khẳng định Báo cáo ↔ Cụm Tính năng Mã nguồn
              </span>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Khớp
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Chưa đủ chứng cứ
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Mâu thuẫn
                </span>
              </div>
            </div>

            {claims.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Chưa có khẳng định nào để vẽ sơ đồ liên kết.
              </div>
            ) : (
              <div className="overflow-x-auto p-3">
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  className="w-full min-w-[720px] h-auto select-none"
                >
                  {/* Column headers */}
                  <text
                    x={leftX + 4}
                    y={24}
                    className="fill-slate-400 text-[11px] font-bold uppercase tracking-wider"
                  >
                    Khẳng định trong báo cáo ({claims.length})
                  </text>
                  <text
                    x={rightX + 4}
                    y={24}
                    className="fill-slate-400 text-[11px] font-bold uppercase tracking-wider"
                  >
                    Cụm tính năng &amp; module mã nguồn ({featureNodes.length})
                  </text>

                  {/* Curved Bézier edges */}
                  {bipartiteEdges.map((edge) => {
                    const p1 = claimPos.get(edge.claimId);
                    const p2 = featurePos.get(edge.featureId);
                    if (!p1 || !p2) return null;

                    const isHighlighted =
                      !selectedId ||
                      (selectedKind === 'claim' && edge.claimId === selectedId) ||
                      (selectedKind === 'feature' && edge.featureId === selectedId);

                    const cx1 = p1.x + 85;
                    const cx2 = p2.x - 85;
                    const d = `M ${p1.x} ${p1.y} C ${cx1} ${p1.y}, ${cx2} ${p2.y}, ${p2.x} ${p2.y}`;

                    return (
                      <path
                        key={edge.id}
                        d={d}
                        fill="none"
                        stroke={edge.isMismatch ? '#E11D48' : isHighlighted ? '#0F5B46' : '#CBD5E1'}
                        strokeWidth={isHighlighted ? (selectedId ? 2.4 : 1.5) : 1}
                        strokeDasharray={edge.isMismatch ? '5 4' : undefined}
                        opacity={isHighlighted ? (selectedId ? 0.9 : 0.45) : 0.12}
                        className="transition-all duration-200"
                      />
                    );
                  })}

                  {/* Left nodes: Report Claims */}
                  {claims.map((c, idx) => {
                    const y = topPad + idx * rowHeight;
                    const isSelected = selectedKind === 'claim' && selectedId === c.claim_id;
                    const isDimmed = Boolean(selectedId && !connectedClaims.has(c.claim_id));
                    const dotColor =
                      c.verdict === 'CONSISTENT'
                        ? '#10B981'
                        : c.verdict === 'INCONSISTENT'
                          ? '#F43F5E'
                          : '#F59E0B';
                    const borderColor = isSelected
                      ? '#0F5B46'
                      : c.verdict === 'INCONSISTENT'
                        ? '#FDA4AF'
                        : c.verdict === 'CONSISTENT'
                          ? '#D1FAE5'
                          : '#FDE68A';
                    const fillColor = isSelected
                      ? '#ECFDF5'
                      : c.verdict === 'INCONSISTENT'
                        ? '#FFF1F2'
                        : '#FFFFFF';

                    return (
                      <g
                        key={c.claim_id}
                        transform={`translate(${leftX}, ${y})`}
                        opacity={isDimmed ? 0.25 : 1}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedId(null);
                            setSelectedKind(null);
                          } else {
                            setSelectedId(c.claim_id);
                            setSelectedKind('claim');
                          }
                        }}
                        className="cursor-pointer transition-opacity duration-200"
                      >
                        <rect
                          x={0}
                          y={0}
                          width={leftW}
                          height={40}
                          rx={10}
                          fill={fillColor}
                          stroke={borderColor}
                          strokeWidth={isSelected ? 2 : 1.2}
                        />
                        <circle cx={14} cy={20} r={4.5} fill={dotColor} />
                        <text
                          x={26}
                          y={17}
                          className="fill-slate-800 text-[11.5px] font-semibold"
                        >
                          {truncateText(c.claim_text, 38)}
                        </text>
                        <text x={26} y={32} className="fill-slate-400 text-[10px]">
                          {c.verdict === 'CONSISTENT'
                            ? 'Khớp'
                            : c.verdict === 'INCONSISTENT'
                              ? 'Mâu thuẫn'
                              : c.verdict === 'PARTIAL'
                                ? 'Một phần'
                                : 'Chưa đủ chứng cứ'}{' '}
                          · {Math.round(c.confidence * 100)}%
                          {c.page_no ? ` · Tr.${c.page_no}` : ''}
                        </text>
                      </g>
                    );
                  })}

                  {/* Right nodes: Feature Highlights */}
                  {featureNodes.map((f, idx) => {
                    const y = topPad + idx * rowHeight;
                    const isSelected = selectedKind === 'feature' && selectedId === f.id;
                    const isDimmed = Boolean(selectedId && !connectedFeatures.has(f.id));
                    const linkedCount = bipartiteEdges.filter((e) => e.featureId === f.id).length;

                    return (
                      <g
                        key={f.id}
                        transform={`translate(${rightX}, ${y})`}
                        opacity={isDimmed ? 0.25 : 1}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedId(null);
                            setSelectedKind(null);
                          } else {
                            setSelectedId(f.id);
                            setSelectedKind('feature');
                          }
                        }}
                        className="cursor-pointer transition-opacity duration-200"
                      >
                        <rect
                          x={0}
                          y={0}
                          width={rightW}
                          height={40}
                          rx={10}
                          fill={isSelected ? '#ECFDF5' : '#F8FAFC'}
                          stroke={isSelected ? '#0F5B46' : linkedCount > 0 ? '#A7F3D0' : '#E2E8F0'}
                          strokeWidth={isSelected ? 2 : 1.2}
                        />
                        <rect
                          x={10}
                          y={10}
                          width={20}
                          height={20}
                          rx={6}
                          fill={linkedCount > 0 ? '#0F5B46' : '#94A3B8'}
                        />
                        <text
                          x={20}
                          y={24}
                          textAnchor="middle"
                          className="fill-white text-[10px] font-bold"
                        >
                          {linkedCount}
                        </text>
                        <text
                          x={38}
                          y={17}
                          className="fill-slate-800 text-[11.5px] font-semibold"
                        >
                          {truncateText(f.title.replace(/^Feature:\s*/i, ''), 30)}
                        </text>
                        <text x={38} y={32} className="fill-slate-400 text-[10px]">
                          {(f.layers || []).slice(0, 3).join(' · ') || 'module'} ·{' '}
                          {f.member_paths?.length || 1} file
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          {/* Right Inspector Panel */}
          <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3">
            {selectedClaim ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F5B46]">
                    Chi tiết khẳng định
                  </span>
                  {selectedClaim.page_no && onOpenClaimPdf && (
                    <button
                      type="button"
                      onClick={() => onOpenClaimPdf(selectedClaim)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#0F5B46] text-[11px] font-semibold cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      Xem PDF Tr.{selectedClaim.page_no}
                    </button>
                  )}
                </div>

                <p className="text-sm font-semibold text-slate-900 leading-snug">
                  “{selectedClaim.claim_text}”
                </p>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded-md font-semibold ${
                      selectedClaim.verdict === 'CONSISTENT'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : selectedClaim.verdict === 'INCONSISTENT'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {selectedClaim.verdict}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                    Tin cậy {Math.round(selectedClaim.confidence * 100)}%
                  </span>
                </div>

                {selectedClaim.rationale && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-700 leading-relaxed">
                    {selectedClaim.rationale}
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    File mã nguồn liên kết ({new Set(selectedClaim.evidence_locations.map((e) => e.path)).size})
                  </p>
                  {selectedClaim.evidence_locations.length === 0 ? (
                    <p className="text-xs text-amber-700 bg-amber-50/70 border border-amber-200/70 rounded-xl p-2.5">
                      Không tìm thấy file mã nguồn tương ứng trong repository nộp kèm.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {Array.from(
                        new Set(selectedClaim.evidence_locations.map((e) => e.path))
                      ).map((p) => (
                        <div
                          key={p}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/70 text-[11px] font-mono text-slate-700"
                        >
                          <FileCode2 className="w-3.5 h-3.5 text-[#0F5B46] shrink-0" />
                          <span className="truncate" title={p}>
                            {shortPath(p)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : selectedFeature ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F5B46]">
                    Cụm tính năng mã nguồn
                  </span>
                  {typeof selectedFeature.importance_score === 'number' && (
                    <span className="text-[11px] font-semibold text-slate-500">
                      PageRank: {(selectedFeature.importance_score * 100).toFixed(1)}%
                    </span>
                  )}
                </div>

                <h4 className="text-base font-bold text-slate-900">
                  {selectedFeature.title.replace(/^Feature:\s*/i, '')}
                </h4>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {selectedFeature.description}
                </p>

                {selectedFeature.layers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedFeature.layers.map((layer) => (
                      <span
                        key={layer}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                          LAYER_STYLES[layer] || 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {layer}
                      </span>
                    ))}
                  </div>
                )}

                {selectedFeature.components.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Thành phần chính
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedFeature.components.map((comp) => (
                        <span
                          key={comp}
                          className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px]"
                        >
                          {comp}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    File trong cụm ({selectedFeature.member_paths.length})
                  </p>
                  <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                    {selectedFeature.member_paths.map((p) => (
                      <div
                        key={p}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/60 text-[11px] font-mono text-slate-600 truncate"
                        title={p}
                      >
                        {p}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="py-10 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0F5B46] flex items-center justify-center mx-auto">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  Chọn một nút trên sơ đồ để soi chi tiết
                </p>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                  Bấm vào bất kỳ <b>Khẳng định</b> (bên trái) hoặc <b>Cụm tính năng</b> (bên phải)
                  để làm nổi bật các đường liên kết đối chiếu và xem danh sách file mã nguồn.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* AST Explorer Mode */
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: 'Tất cả nút' },
                  { id: 'important_only', label: 'Chỉ điểm nhấn' },
                  { id: 'mismatches_only', label: 'Chỉ mâu thuẫn' },
                ] as { id: GraphFilterMode; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeFilter(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    graphFilter === item.id
                      ? 'bg-[#0F5B46] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {item.label}
                </button>
              ))}

              <select
                value={astRole}
                onChange={(e) => setAstRole(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-50 border border-slate-200 text-slate-700"
              >
                <option value="all">Mọi tầng kiến trúc</option>
                <option value="claim">Claim (Báo cáo)</option>
                <option value="feature_group">Feature Cluster</option>
                <option value="controller">Controller</option>
                <option value="service">Service</option>
                <option value="repository">Repository</option>
                <option value="entity">Entity</option>
                <option value="infrastructure">Infrastructure</option>
              </select>

              <select
                value={String(minImportance)}
                onChange={(e) => onChangeMinImportance(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-50 border border-slate-200 text-slate-700"
              >
                <option value="0">Độ quan trọng ≥ 0.0</option>
                <option value="0.15">Độ quan trọng ≥ 0.15</option>
                <option value="0.3">Độ quan trọng ≥ 0.30</option>
                <option value="0.5">Độ quan trọng ≥ 0.50</option>
              </select>
            </div>

            <div className="relative min-w-[220px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={astSearch}
                onChange={(e) => setAstSearch(e.target.value)}
                placeholder="Tìm class, method, file..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#0F5B46]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>
                  Hiển thị <b className="text-slate-800">{Math.min(60, astCodeNodes.length)}</b> /{' '}
                  {astCodeNodes.length.toLocaleString()} nút khớp bộ lọc
                </span>
                <span className="text-[11px] text-slate-400">
                  Sắp xếp theo mức độ quan trọng
                </span>
              </div>

              {loadingGraph && !visualGraph ? (
                <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0F5B46]" />
                  Đang tải đồ thị mã nguồn...
                </div>
              ) : astCodeNodes.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Không có nút nào thỏa điều kiện lọc hiện tại.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
                  {astCodeNodes.slice(0, 60).map((node) => {
                    const isSelected = selectedAstNodeId === node.id;
                    const path = String(node.data.location?.path || '');
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedAstNodeId(node.id)}
                        className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {node.data.has_mismatch ? (
                              <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            ) : node.type === 'claim_node' ? (
                              node.data.status === 'consistent' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              )
                            ) : (
                              <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            )}
                            <span className="text-xs font-semibold text-slate-800 truncate">
                              {node.data.label}
                            </span>
                          </div>
                          {path && (
                            <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5 pl-5">
                              {path}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {node.data.role && (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                LAYER_STYLES[node.data.role] ||
                                'bg-slate-50 text-slate-600 border-slate-200'
                              }`}
                            >
                              {node.data.role}
                            </span>
                          )}
                          <span className="text-[11px] font-mono text-slate-500 w-10 text-right">
                            {(node.data.importance_score * 100).toFixed(0)}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3">
              {selectedAstNode ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F5B46]">
                      {selectedAstNode.data.kind}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      Score: {selectedAstNode.data.importance_score.toFixed(3)}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 break-words">
                    {selectedAstNode.data.label}
                  </h4>
                  {selectedAstNode.data.cluster_name && (
                    <p className="text-xs text-slate-500">
                      Cụm: <b className="text-slate-700">{selectedAstNode.data.cluster_name}</b>
                    </p>
                  )}
                  {Boolean(selectedAstNode.data.location?.path) && (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-[11px] font-mono text-slate-700 break-all">
                      {String(selectedAstNode.data.location.path)}
                      {selectedAstNode.data.location.start_line
                        ? `:${String(selectedAstNode.data.location.start_line)}`
                        : ''}
                    </div>
                  )}
                  {selectedAstNode.data.snippet && (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600 leading-relaxed">
                      {selectedAstNode.data.snippet}
                    </div>
                  )}

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Các liên kết trực tiếp ({selectedAstEdges.length})
                    </p>
                    {selectedAstEdges.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Không có cạnh liên kết trực tiếp trong bộ lọc hiện tại.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                        {selectedAstEdges.map((edge) => {
                          const isOutgoing = edge.source === selectedAstNode.id;
                          const peerId = isOutgoing ? edge.target : edge.source;
                          const peerLabel = nodeLabelMap.get(peerId) || peerId;
                          return (
                            <button
                              key={edge.id}
                              type="button"
                              onClick={() => setSelectedAstNodeId(peerId)}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-emerald-50/70 border border-slate-200/70 text-[11px] flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                                    edge.is_mismatch
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-emerald-100/70 text-[#0F5B46]'
                                  }`}
                                >
                                  {edge.label || edge.relation}
                                </span>
                                <ArrowRight
                                  className={`w-3 h-3 text-slate-400 shrink-0 ${
                                    isOutgoing ? '' : 'rotate-180'
                                  }`}
                                />
                                <span className="truncate text-slate-700 font-medium">
                                  {peerLabel}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-10 text-center text-xs text-slate-500">
                  Chọn một nút bên trái để xem vị trí file và danh sách liên kết AST.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
