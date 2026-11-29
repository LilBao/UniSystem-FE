'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo, memo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Download,
  Compass,
  Highlighter,
  Loader2,
  MapPin,
} from 'lucide-react';
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
  TextItem,
} from 'pdfjs-dist/types/src/display/api';

export interface PdfHighlightTarget {
  id: string;
  page: number;
  label: string;
  section?: string;
  quote: string;
  type?: 'positive' | 'warning' | 'issue';
}

export interface PdfQuickChapter {
  title: string;
  page: number;
}

export interface PdfJumpRequest {
  page: number;
  evidenceId?: string;
  nonce: number;
}

interface HighlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PositionedItem {
  text: string;
  norm: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PdfEvidenceViewerProps {
  pdfUrl: string;
  totalPages: number;
  currentPage: number;
  onPageChange: (page: number) => void;
  jumpRequest?: PdfJumpRequest | null;
  chapters?: PdfQuickChapter[];
  activeEvidence?: PdfHighlightTarget | null;
  highlightEnabled?: boolean;
  onToggleHighlight?: () => void;
}

const VIETNAMESE_STOPWORDS = new Set([
  'của',
  'và',
  'các',
  'cho',
  'tại',
  'với',
  'trong',
  'được',
  'những',
  'một',
  'khi',
  'như',
  'theo',
  'trên',
  'này',
  'bởi',
  'đến',
  'từ',
  'hay',
  'hoặc',
  'nhưng',
  'còn',
  'nhiều',
  'làm',
  'gồm',
  'qua',
  'về',
  'trang',
  'mục',
  'hình',
]);

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[“”"'`•–—·→←()[\]{}:;!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(input: string): string[] {
  return normalizeText(input)
    .split(' ')
    .filter((w) => w.length >= 2 && !VIETNAMESE_STOPWORDS.has(w));
}

function mergeLineRects(items: PositionedItem[]): HighlightRect[] {
  if (items.length === 0) return [];
  const sorted = [...items].sort((a, b) =>
    Math.abs(a.y - b.y) > Math.max(a.height, b.height) * 0.55 ? a.y - b.y : a.x - b.x
  );

  const merged: HighlightRect[] = [];
  for (const item of sorted) {
    const padX = 2;
    const padY = 1.5;
    const rect: HighlightRect = {
      x: Math.max(0, item.x - padX),
      y: Math.max(0, item.y - padY),
      width: Math.max(8, item.width + padX * 2),
      height: Math.max(10, item.height + padY * 2),
    };

    const last = merged[merged.length - 1];
    if (
      last &&
      Math.abs(last.y - rect.y) <= Math.max(last.height, rect.height) * 0.55 &&
      rect.x <= last.x + last.width + 18
    ) {
      const right = Math.max(last.x + last.width, rect.x + rect.width);
      const bottom = Math.max(last.y + last.height, rect.y + rect.height);
      last.x = Math.min(last.x, rect.x);
      last.y = Math.min(last.y, rect.y);
      last.width = right - last.x;
      last.height = bottom - last.y;
    } else {
      merged.push(rect);
    }
  }
  return merged;
}

function computeHighlightRects(
  items: PositionedItem[],
  evidence: PdfHighlightTarget
): HighlightRect[] {
  if (items.length === 0) return [];

  const sortedByY = [...items].sort((a, b) => a.y - b.y);
  const minY = sortedByY[0]?.y ?? 0;
  const maxY = sortedByY[sortedByY.length - 1]?.y ?? 1000;
  const bodyItems = items.filter((it) => {
    const isHeaderFooter =
      (it.y < minY + 34 && it.norm.includes('đại học bách khoa')) ||
      (it.y < minY + 34 && it.norm.includes('khoa học và kỹ thuật')) ||
      (it.y > maxY - 26 && (it.norm.includes('trang ') || it.norm.includes('hk252')));
    return !isHeaderFooter;
  });
  const pool = bodyItems.length > 0 ? bodyItems : items;

  let fullText = '';
  const spans: Array<{ start: number; end: number; item: PositionedItem }> = [];
  for (const item of pool) {
    if (!item.norm) continue;
    if (fullText.length > 0) fullText += ' ';
    const start = fullText.length;
    fullText += item.norm;
    spans.push({ start, end: fullText.length, item });
  }

  const matchedItems = new Set<PositionedItem>();

  // Tier 1: Direct phrase matches from quote clauses and label
  const rawClauses = [
    ...evidence.quote.split(/[.!?;…\n]+|\.\.\.|->/),
    ...(evidence.label ? evidence.label.split(/[·:|]+/) : []),
  ]
    .map((s) => normalizeText(s))
    .filter((s) => s.length >= 12);

  for (const clause of rawClauses) {
    const idx = fullText.indexOf(clause);
    if (idx !== -1) {
      const end = idx + clause.length;
      for (const sp of spans) {
        if (sp.end > idx && sp.start < end) {
          matchedItems.add(sp.item);
        }
      }
    } else if (clause.length > 26) {
      const words = clause.split(' ');
      for (let startW = 0; startW + 4 <= words.length; startW += 2) {
        const sub = words.slice(startW, startW + 4).join(' ');
        if (sub.length < 14) continue;
        const subIdx = fullText.indexOf(sub);
        if (subIdx !== -1) {
          const subEnd = subIdx + sub.length;
          for (const sp of spans) {
            if (sp.end > subIdx && sp.start < subEnd) {
              matchedItems.add(sp.item);
            }
          }
        }
      }
    }
  }

  if (matchedItems.size > 0) {
    return mergeLineRects(Array.from(matchedItems));
  }

  // Group into reading lines for Tier 2 & 3
  const lines: Array<{ y: number; text: string; tokens: Set<string>; items: PositionedItem[] }> =
    [];
  for (const item of pool) {
    const existing = lines.find((l) => Math.abs(l.y - item.y) <= Math.max(10, item.height * 0.65));
    if (existing) {
      existing.items.push(item);
      existing.text += ' ' + item.norm;
    } else {
      lines.push({ y: item.y, text: item.norm, tokens: new Set(), items: [item] });
    }
  }
  lines.sort((a, b) => a.y - b.y);
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x);
    l.tokens = new Set(tokenize(l.text));
  }

  // Tier 2: Best contiguous token-overlap window
  const targetTokens = new Set(tokenize(`${evidence.label} ${evidence.quote}`));
  let bestScore = 0;
  let bestRange: [number, number] | null = null;

  for (let i = 0; i < lines.length; i++) {
    const windowTokens = new Set<string>();
    for (let len = 1; len <= 5 && i + len <= lines.length; len++) {
      lines[i + len - 1].tokens.forEach((t) => windowTokens.add(t));
      let hits = 0;
      targetTokens.forEach((t) => {
        if (windowTokens.has(t)) hits += 1;
      });
      const score = hits - (len - 1) * 0.35;
      if (hits >= 3 && score > bestScore) {
        bestScore = score;
        bestRange = [i, i + len - 1];
      }
    }
  }

  if (bestRange) {
    const chosen: PositionedItem[] = [];
    for (let i = bestRange[0]; i <= bestRange[1]; i++) {
      chosen.push(...lines[i].items);
    }
    return mergeLineRects(chosen);
  }

  // Tier 3: Section number anchor fallback
  const sectionMatch = `${evidence.section || ''} ${evidence.label}`.match(/\b\d+(?:\.\d+)*\b/);
  if (sectionMatch) {
    const secCode = sectionMatch[0];
    const lineIdx = lines.findIndex(
      (l) => l.text.startsWith(secCode) || l.text.includes(` ${secCode} `)
    );
    if (lineIdx !== -1) {
      const chosen: PositionedItem[] = [];
      for (let i = lineIdx; i < Math.min(lines.length, lineIdx + 4); i++) {
        chosen.push(...lines[i].items);
      }
      return mergeLineRects(chosen);
    }
  }

  return [];
}

function getHighlightPalette(type?: 'positive' | 'warning' | 'issue') {
  if (type === 'issue') {
    return {
      rectClass: 'bg-rose-400/30 border-b-2 border-rose-500 ring-1 ring-rose-400/50',
      pinClass: 'bg-rose-600 text-white',
      bannerClass: 'bg-rose-50/95 border-rose-200/90 text-rose-900',
      countClass: 'text-rose-700',
    };
  }
  if (type === 'warning') {
    return {
      rectClass: 'bg-amber-400/35 border-b-2 border-amber-500 ring-1 ring-amber-400/60',
      pinClass: 'bg-amber-600 text-white',
      bannerClass: 'bg-amber-50/95 border-amber-200/90 text-amber-900',
      countClass: 'text-amber-800',
    };
  }
  // Positive / good -> crisp emerald green highlight
  return {
    rectClass: 'bg-emerald-400/30 border-b-2 border-emerald-600 ring-1 ring-emerald-500/50',
    pinClass: 'bg-[#0F5B46] text-white',
    bannerClass: 'bg-emerald-50/95 border-emerald-200/90 text-emerald-950',
    countClass: 'text-[#0F5B46]',
  };
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  defaultWidth: number;
  defaultHeight: number;
  scrollRoot: HTMLDivElement | null;
  evidenceForPage: PdfHighlightTarget | null;
  highlightEnabled: boolean;
  onHighlightPosition?: (
    pageNumber: number,
    evidenceId: string,
    firstY: number,
    count: number
  ) => void;
  registerPageElement: (pageNumber: number, el: HTMLDivElement | null) => void;
}

const PdfPageCanvas = memo(function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  scale,
  defaultWidth,
  defaultHeight,
  scrollRoot,
  evidenceForPage,
  highlightEnabled,
  onHighlightPosition,
  registerPageElement,
}: PdfPageCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);

  const [isNearViewport, setIsNearViewport] = useState(pageNumber <= 3);
  const [rendered, setRendered] = useState(false);
  const [pageSize, setPageSize] = useState({ width: defaultWidth, height: defaultHeight });
  const [highlightRects, setHighlightRects] = useState<HighlightRect[]>([]);

  // Update placeholder size whenever scale changes before actual page render
  useEffect(() => {
    setPageSize({ width: defaultWidth, height: defaultHeight });
  }, [defaultWidth, defaultHeight]);

  // Register DOM node with parent for scroll tracking & smooth jumps
  const setRefs = useCallback(
    (el: HTMLDivElement | null) => {
      wrapperRef.current = el;
      registerPageElement(pageNumber, el);
    },
    [pageNumber, registerPageElement]
  );

  // Lazy-activate pages close to the scroll viewport
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setIsNearViewport(true);
        }
      },
      {
        root: scrollRoot,
        rootMargin: '500px 0px',
      }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollRoot]);

  // Always force-render if this page holds the currently selected evidence
  const shouldRender = isNearViewport || Boolean(evidenceForPage);

  // Render PDF canvas
  useEffect(() => {
    if (!shouldRender) return;
    let cancelled = false;

    (async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // ignore
          }
          renderTaskRef.current = null;
        }

        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const dpr =
          typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        setPageSize((prev) =>
          Math.abs(prev.width - viewport.width) < 1 && Math.abs(prev.height - viewport.height) < 1
            ? prev
            : { width: viewport.width, height: viewport.height }
        );

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, viewport.width, viewport.height);
        const task = page.render({ canvasContext: ctx, viewport, canvas });
        renderTaskRef.current = task;
        await task.promise;
        renderTaskRef.current = null;

        if (!cancelled) {
          setRendered(true);
        }
      } catch (err: unknown) {
        const name = err instanceof Error ? err.name : '';
        if (name !== 'RenderingCancelledException') {
          // keep silent on canceled re-renders
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNumber, scale, shouldRender]);

  // Compute highlight rects whenever this page has an active evidence
  useEffect(() => {
    if (!evidenceForPage) {
      setHighlightRects([]);
      return;
    }
    let cancelled = false;

    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const textContent = await page.getTextContent();
        if (cancelled) return;

        const positioned: PositionedItem[] = [];
        for (const rawItem of textContent.items) {
          const item = rawItem as TextItem;
          if (!item.str || !item.str.trim()) continue;
          const tx = pdfjs.Util.transform(viewport.transform, item.transform);
          const fontHeight = Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || 12;
          positioned.push({
            text: item.str,
            norm: normalizeText(item.str),
            x: tx[4],
            y: tx[5] - fontHeight * 0.88,
            width: Math.max(4, (item.width || 0) * viewport.scale),
            height: fontHeight * 1.15,
          });
        }

        const rects = computeHighlightRects(positioned, evidenceForPage);
        if (!cancelled) {
          setHighlightRects(rects);
          if (rects.length > 0 && onHighlightPosition) {
            onHighlightPosition(pageNumber, evidenceForPage.id, rects[0].y, rects.length);
          }
        }
      } catch {
        if (!cancelled) setHighlightRects([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, scale, evidenceForPage, onHighlightPosition]);

  const palette = getHighlightPalette(evidenceForPage?.type);
  const showHighlights = Boolean(evidenceForPage) && highlightEnabled && highlightRects.length > 0;

  return (
    <div
      ref={setRefs}
      data-page={pageNumber}
      style={{
        width: pageSize.width,
        height: pageSize.height,
        contain: 'layout paint style',
      }}
      className="relative bg-white rounded-md shadow-xl overflow-hidden shrink-0"
    >
      <canvas ref={canvasRef} className="block" />

      {/* Page corner number watermark */}
      <div className="pointer-events-none absolute bottom-2 right-2.5 px-2 py-0.5 rounded bg-slate-900/60 text-white text-[10px] font-mono">
        Trang {pageNumber}
      </div>

      {/* Live Highlight Overlay */}
      {showHighlights && (
        <div
          aria-label={`Vùng bằng chứng trên trang ${pageNumber}`}
          className="pointer-events-none absolute inset-0"
        >
          {highlightRects[0] && (
            <div
              style={{
                left: Math.min(pageSize.width - 175, Math.max(8, highlightRects[0].x)),
                top: Math.max(6, highlightRects[0].y - 24),
              }}
              className={`absolute px-2 py-0.5 rounded-md text-[10px] font-bold shadow-md flex items-center gap-1 animate-in fade-in duration-200 ${palette.pinClass}`}
            >
              <Highlighter className="w-3 h-3" />
              <span>Bằng chứng đang chọn</span>
            </div>
          )}

          {highlightRects.map((rect, idx) => (
            <div
              key={`${evidenceForPage?.id}-${idx}`}
              style={{
                left: rect.x,
                top: rect.y,
                width: rect.width,
                height: rect.height,
              }}
              className={`absolute rounded-[3px] transition-all duration-200 animate-in fade-in ${palette.rectClass}`}
            />
          ))}
        </div>
      )}

      {!rendered && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-50/90 text-slate-400 text-xs">
          <Loader2 className="w-4 h-4 animate-spin mr-2 text-emerald-600" />
          <span>Trang {pageNumber}</span>
        </div>
      )}
    </div>
  );
});

export const PdfEvidenceViewer: React.FC<PdfEvidenceViewerProps> = ({
  pdfUrl,
  totalPages,
  currentPage,
  onPageChange,
  jumpRequest,
  chapters = [],
  activeEvidence,
  highlightEnabled = true,
  onToggleHighlight,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const loadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null);
  const pageElementsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const highlightPosCacheRef = useRef<Map<string, { firstY: number; count: number }>>(new Map());
  const pendingHighlightScrollRef = useRef<{ page: number; evidenceId?: string } | null>(null);
  const lastHandledJumpNonceRef = useRef<number | null>(null);
  const suppressScrollSyncUntilRef = useRef<number>(0);
  const visiblePageRef = useRef<number>(currentPage);
  const onPageChangeRef = useRef(onPageChange);
  onPageChangeRef.current = onPageChange;

  const [scrollRootEl, setScrollRootEl] = useState<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [docPages, setDocPages] = useState(totalPages);
  const [basePageSize, setBasePageSize] = useState<{ width: number; height: number }>({
    width: 595,
    height: 842,
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zoomMultiplier, setZoomMultiplier] = useState<number>(1);
  const [containerWidth, setContainerWidth] = useState<number>(720);
  const [highlightCount, setHighlightCount] = useState<number>(0);

  const setScrollContainerNode = useCallback((el: HTMLDivElement | null) => {
    scrollContainerRef.current = el;
    setScrollRootEl(el);
  }, []);

  // Track container width cleanly (debounced so resizing split bar stays smooth)
  useEffect(() => {
    const el = scrollRootEl;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (!w || w <= 240) return;
      const nextWidth = Math.floor(w - 40);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setContainerWidth((prev) => (Math.abs(prev - nextWidth) >= 16 ? nextWidth : prev));
      }, 120);
    });
    ro.observe(el);
    return () => {
      if (timer) clearTimeout(timer);
      ro.disconnect();
    };
  }, [scrollRootEl]);

  // Load PDF document once per pdfUrl
  useEffect(() => {
    let cancelled = false;
    setPdfDoc(null);
    setLoadError(null);

    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        const loadingTask = pdfjs.getDocument({ url: pdfUrl });
        loadingTaskRef.current = loadingTask;
        const doc = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        const firstPage = await doc.getPage(1);
        const vp = firstPage.getViewport({ scale: 1 });
        if (!cancelled) {
          setBasePageSize({ width: vp.width, height: vp.height });
          setDocPages(doc.numPages);
          setPdfDoc(doc);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Không thể tải tài liệu PDF báo cáo.'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      setPdfDoc(null);
      if (loadingTaskRef.current) {
        void loadingTaskRef.current.destroy();
        loadingTaskRef.current = null;
      }
    };
  }, [pdfUrl]);

  const fitScale = Math.max(0.6, Math.min(1.65, containerWidth / basePageSize.width));
  const finalScale = Number((fitScale * zoomMultiplier).toFixed(3));
  const defaultWidth = Math.floor(basePageSize.width * finalScale);
  const defaultHeight = Math.floor(basePageSize.height * finalScale);
  const pageNumbers = useMemo(
    () => Array.from({ length: docPages }, (_, i) => i + 1),
    [docPages]
  );

  // Clear highlight position cache whenever scale changes
  useEffect(() => {
    highlightPosCacheRef.current.clear();
  }, [finalScale]);

  const registerPageElement = useCallback((pageNumber: number, el: HTMLDivElement | null) => {
    if (el) {
      pageElementsRef.current.set(pageNumber, el);
    } else {
      pageElementsRef.current.delete(pageNumber);
    }
  }, []);

  // Smoothly scroll to a specific page (and optional Y offset inside that page)
  const scrollToPage = useCallback((pageNumber: number, offsetY = 0, instant = false) => {
    const container = scrollContainerRef.current;
    const pageEl = pageElementsRef.current.get(pageNumber);
    if (!container || !pageEl) return;

    suppressScrollSyncUntilRef.current = Date.now() + 550;
    const targetTop = Math.max(0, pageEl.offsetTop + offsetY - 24);
    container.scrollTo({
      top: targetTop,
      behavior: instant ? 'auto' : 'smooth',
    });
  }, []);

  // Respond to explicit jump requests ONCE per unique nonce (never fight manual wheel scrolling!)
  useEffect(() => {
    if (!pdfDoc || !jumpRequest) return;
    if (lastHandledJumpNonceRef.current === jumpRequest.nonce) return;
    lastHandledJumpNonceRef.current = jumpRequest.nonce;

    const targetPage = Math.max(1, Math.min(docPages, jumpRequest.page));
    const cacheKey = jumpRequest.evidenceId ? `${targetPage}:${jumpRequest.evidenceId}` : '';
    const cachedPos = cacheKey ? highlightPosCacheRef.current.get(cacheKey) : undefined;

    visiblePageRef.current = targetPage;
    onPageChangeRef.current(targetPage);

    if (cachedPos) {
      pendingHighlightScrollRef.current = null;
      setHighlightCount(cachedPos.count);
      requestAnimationFrame(() => {
        scrollToPage(targetPage, Math.max(0, cachedPos.firstY - 72));
      });
    } else {
      pendingHighlightScrollRef.current = {
        page: targetPage,
        evidenceId: jumpRequest.evidenceId,
      };
      setHighlightCount(0);
      requestAnimationFrame(() => {
        scrollToPage(targetPage, 0);
      });
    }
  }, [pdfDoc, docPages, jumpRequest, scrollToPage]);

  // Once the target page finishes computing highlight rects, refine scroll right onto the highlighted line
  const handleHighlightPosition = useCallback(
    (pageNumber: number, evidenceId: string, firstY: number, count: number) => {
      highlightPosCacheRef.current.set(`${pageNumber}:${evidenceId}`, { firstY, count });
      if (activeEvidence?.id === evidenceId) {
        setHighlightCount(count);
      }
      const pending = pendingHighlightScrollRef.current;
      if (
        pending &&
        pending.page === pageNumber &&
        (!pending.evidenceId || pending.evidenceId === evidenceId)
      ) {
        pendingHighlightScrollRef.current = null;
        scrollToPage(pageNumber, Math.max(0, firstY - 72));
      }
    },
    [activeEvidence?.id, scrollToPage]
  );

  // Update currentPage indicator naturally while the user scrolls through pages 1..N
  useEffect(() => {
    const container = scrollRootEl;
    if (!container || !pdfDoc) return;

    let rafId = 0;
    const handleScroll = () => {
      if (Date.now() < suppressScrollSyncUntilRef.current) return;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const probeY = container.scrollTop + container.clientHeight * 0.25;
        let visiblePage = visiblePageRef.current;
        let smallestDist = Number.POSITIVE_INFINITY;

        pageElementsRef.current.forEach((el, pageNum) => {
          const top = el.offsetTop;
          const bottom = top + el.offsetHeight;
          if (probeY >= top && probeY <= bottom) {
            visiblePage = pageNum;
            smallestDist = -1;
          } else if (smallestDist >= 0) {
            const dist = Math.min(Math.abs(probeY - top), Math.abs(probeY - bottom));
            if (dist < smallestDist) {
              smallestDist = dist;
              visiblePage = pageNum;
            }
          }
        });

        if (visiblePage !== visiblePageRef.current) {
          visiblePageRef.current = visiblePage;
          onPageChangeRef.current(visiblePage);
        }
      });
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', handleScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [pdfDoc, scrollRootEl]);

  const handleToolbarJump = (targetPage: number) => {
    const safe = Math.max(1, Math.min(docPages, targetPage));
    pendingHighlightScrollRef.current = null;
    visiblePageRef.current = safe;
    onPageChangeRef.current(safe);
    scrollToPage(safe, 0);
  };

  const palette = getHighlightPalette(activeEvidence?.type);

  return (
    <div className="h-full flex flex-col bg-slate-900 min-w-0">
      {/* Compact PDF Toolbar */}
      <div className="px-3.5 py-2 bg-slate-800/95 border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200 shrink-0">
        {/* Page controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleToolbarJump(currentPage - 1)}
            disabled={currentPage <= 1}
            className="p-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 disabled:opacity-35 transition-colors cursor-pointer"
            aria-label="Trang trước"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2.5 py-1 rounded-lg bg-slate-900 font-mono text-[11px] font-bold text-emerald-400">
            {currentPage} / {docPages}
          </span>
          <button
            type="button"
            onClick={() => handleToolbarJump(currentPage + 1)}
            disabled={currentPage >= docPages}
            className="p-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 disabled:opacity-35 transition-colors cursor-pointer"
            aria-label="Trang sau"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Chapter Quick Jump */}
        {chapters.length > 0 && (
          <div className="flex items-center gap-1.5 min-w-0">
            <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0 hidden sm:block" />
            <select
              aria-label="Mục lục báo cáo"
              value={chapters.reduce(
                (best, ch) => (ch.page <= currentPage ? ch.page : best),
                chapters[0].page
              )}
              onChange={(e) => handleToolbarJump(Number(e.target.value))}
              className="bg-slate-900 text-slate-100 border border-slate-700 rounded-lg px-2.5 py-1 text-[11px] max-w-[220px] truncate outline-none focus:border-emerald-500 cursor-pointer"
            >
              {chapters.map((ch) => (
                <option key={ch.page} value={ch.page}>
                  Tr.{ch.page} · {ch.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Zoom + Highlight toggle + Download */}
        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg bg-slate-900 border border-slate-700 overflow-hidden">
            <button
              type="button"
              onClick={() =>
                setZoomMultiplier((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))
              }
              className="p-1.5 text-slate-300 hover:bg-slate-700 cursor-pointer"
              title="Thu nhỏ"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomMultiplier(1)}
              className="px-2 text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer"
              title="Đặt lại vừa khung"
            >
              {Math.round(zoomMultiplier * 100)}%
            </button>
            <button
              type="button"
              onClick={() =>
                setZoomMultiplier((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))
              }
              className="p-1.5 text-slate-300 hover:bg-slate-700 cursor-pointer"
              title="Phóng to"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {onToggleHighlight && (
            <button
              type="button"
              onClick={onToggleHighlight}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                highlightEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  : 'bg-slate-700/70 text-slate-400 border border-slate-600'
              }`}
              title="Bật / tắt tô sáng bằng chứng trên PDF"
            >
              <Highlighter className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Highlight</span>
            </button>
          )}

          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-200 transition-colors"
            title="Mở / Tải file PDF gốc"
          >
            <Download className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Slim Active Evidence Banner */}
      {activeEvidence && (
        <div
          className={`px-4 py-2 border-b flex items-center justify-between gap-3 text-xs shrink-0 ${palette.bannerClass}`}
        >
          <button
            type="button"
            onClick={() => {
              pendingHighlightScrollRef.current = {
                page: activeEvidence.page,
                evidenceId: activeEvidence.id,
              };
              scrollToPage(activeEvidence.page, 0);
            }}
            className="flex items-center gap-2 min-w-0 text-left cursor-pointer hover:opacity-85 transition-opacity"
            title="Cuộn lại tới vị trí bằng chứng"
          >
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 inline-flex items-center gap-1 ${palette.pinClass}`}
            >
              <MapPin className="w-3 h-3" />
              Tr.{activeEvidence.page}
            </span>
            <span className="font-semibold truncate">{activeEvidence.label}</span>
          </button>
          {highlightEnabled && highlightCount > 0 && (
            <span className={`text-[11px] font-medium shrink-0 hidden sm:inline ${palette.countClass}`}>
              Đã tô sáng {highlightCount} dòng
            </span>
          )}
        </div>
      )}

      {/* Continuous Scrollable PDF Pages Container (Page 1 -> Last Page) */}
      <div
        ref={setScrollContainerNode}
        className="flex-1 overflow-auto px-5 py-5 bg-slate-900/95 relative"
      >
        {loadError ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-2 text-slate-300 text-xs max-w-sm mx-auto">
            <p>{loadError}</p>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-emerald-400 underline"
            >
              Mở file PDF trong tab mới
            </a>
          </div>
        ) : !pdfDoc ? (
          <div className="h-full flex items-center justify-center text-slate-300 text-xs gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            <span>Đang tải báo cáo PDF...</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 pb-8">
            {pageNumbers.map((pageNum) => (
              <PdfPageCanvas
                key={pageNum}
                pdfDoc={pdfDoc}
                pageNumber={pageNum}
                scale={finalScale}
                defaultWidth={defaultWidth}
                defaultHeight={defaultHeight}
                scrollRoot={scrollRootEl}
                evidenceForPage={
                  activeEvidence && activeEvidence.page === pageNum ? activeEvidence : null
                }
                highlightEnabled={highlightEnabled}
                onHighlightPosition={handleHighlightPosition}
                registerPageElement={registerPageElement}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
