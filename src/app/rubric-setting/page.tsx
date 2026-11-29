'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Check,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Copy,
  Layers,
  BookOpen,
  ShieldCheck,
  Lock,
  Pencil,
  SlidersHorizontal,
  ListChecks,
  RotateCcw,
  GraduationCap,
  FilePlus2,
  X,
  Scale,
  AlertTriangle,
  Info,
  Minus,
  ChevronDown,
  ChevronUp,
  Wand2,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useRubrics } from '@/hooks/useRubrics';
import { useAuth } from '@/context/AuthContext';
import { RubricVersionResponse } from '@/types';

interface GradingRulesFields {
  excellent: string;
  good: string;
  average: string;
  poor: string;
}

interface EditableCriterion {
  localId: string;
  code: string;
  title: string;
  description: string;
  weightPercent: number;
  minScore: number;
  maxScore: number;
  gradingRules: Record<string, unknown>;
}

interface EditableRubricDraft {
  name: string;
  scoreScale: string;
  evaluationCountPerCriterion: number;
  showVariance: boolean;
  escalateOnDisagreement: boolean;
  enableCodeAudit: boolean;
  enableAiSignal: boolean;
  criteria: EditableCriterion[];
}

interface CriterionFormState {
  editingLocalId: string | null;
  code: string;
  title: string;
  description: string;
  weightPercent: number;
  maxScore: number;
  gradingRules: GradingRulesFields;
  extraGradingRules: Record<string, unknown>;
}

const GRADING_TIER_META: Array<{
  key: keyof GradingRulesFields;
  label: string;
  badgeClass: string;
  cardClass: string;
}> = [
  {
    key: 'excellent',
    label: 'Xuất sắc',
    badgeClass: 'bg-emerald-100 text-emerald-800',
    cardClass: 'bg-emerald-50/60 border-emerald-200/70',
  },
  {
    key: 'good',
    label: 'Tốt / Khá',
    badgeClass: 'bg-sky-100 text-sky-800',
    cardClass: 'bg-sky-50/60 border-sky-200/70',
  },
  {
    key: 'average',
    label: 'Trung bình',
    badgeClass: 'bg-amber-100 text-amber-800',
    cardClass: 'bg-amber-50/60 border-amber-200/70',
  },
  {
    key: 'poor',
    label: 'Chưa đạt',
    badgeClass: 'bg-rose-100 text-rose-800',
    cardClass: 'bg-rose-50/60 border-rose-200/70',
  },
];

function buildDefaultGradingRules(maxScore = 10, minScore = 0): GradingRulesFields {
  const span = Math.max(1, maxScore - minScore);
  const fmt = (val: number) => val.toFixed(1);
  const excLow = Math.round((minScore + span * 0.85) * 10) / 10;
  const goodLow = Math.round((minScore + span * 0.7) * 10) / 10;
  const goodHigh = Math.round((excLow - 0.1) * 10) / 10;
  const avgLow = Math.round((minScore + span * 0.5) * 10) / 10;
  const avgHigh = Math.round((goodLow - 0.1) * 10) / 10;
  const poorHigh = Math.round((avgLow - 0.1) * 10) / 10;
  return {
    excellent: `${fmt(excLow)} - ${fmt(maxScore)}: Đáp ứng xuất sắc, đầy đủ và có chiều sâu kỹ thuật cao.`,
    good: `${fmt(goodLow)} - ${fmt(goodHigh)}: Đáp ứng tốt các yêu cầu chính, trình bày rõ ràng.`,
    average: `${fmt(avgLow)} - ${fmt(avgHigh)}: Đáp ứng mức cơ bản nhưng còn sơ sài hoặc thiếu chi tiết.`,
    poor: `${fmt(minScore)} - ${fmt(poorHigh)}: Chưa đáp ứng yêu cầu hoặc thiếu nội dung trọng tâm.`,
  };
}

function extractGradingRulesFields(
  raw: Record<string, unknown> | undefined,
  maxScore = 10,
  minScore = 0
): { fields: GradingRulesFields; extras: Record<string, unknown> } {
  const defaults = buildDefaultGradingRules(maxScore, minScore);
  const source = raw && typeof raw === 'object' ? raw : {};
  const fields: GradingRulesFields = {
    excellent:
      typeof source.excellent === 'string' && source.excellent.trim()
        ? source.excellent
        : defaults.excellent,
    good:
      typeof source.good === 'string' && source.good.trim() ? source.good : defaults.good,
    average:
      typeof source.average === 'string' && source.average.trim()
        ? source.average
        : defaults.average,
    poor:
      typeof source.poor === 'string' && source.poor.trim() ? source.poor : defaults.poor,
  };
  const extras: Record<string, unknown> = {};
  Object.entries(source).forEach(([k, v]) => {
    if (!['excellent', 'good', 'average', 'poor'].includes(k)) {
      extras[k] = v;
    }
  });
  return { fields, extras };
}

function countConfiguredRules(rules: Record<string, unknown> | undefined): number {
  if (!rules || typeof rules !== 'object') return 0;
  return GRADING_TIER_META.filter(
    (t) => typeof rules[t.key] === 'string' && String(rules[t.key]).trim().length > 0
  ).length;
}

const WEIGHT_SEGMENT_COLORS = [
  'bg-emerald-600',
  'bg-teal-500',
  'bg-cyan-500',
  'bg-sky-500',
  'bg-indigo-500',
  'bg-violet-500',
  'bg-amber-500',
  'bg-rose-500',
];

function formatDateVi(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

interface ToggleSwitchProps {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

function ToggleSwitch({
  checked,
  disabled = false,
  onChange,
  label,
  description,
}: ToggleSwitchProps) {
  return (
    <div
      className={`flex items-start justify-between gap-4 py-3.5 ${
        disabled ? 'opacity-60' : ''
      }`}
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-slate-800">{label}</div>
        {description && (
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/30 focus:ring-offset-1 ${
          checked ? 'bg-[#0F5B46]' : 'bg-slate-200'
        } ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

function RubricSettingContent() {
  const searchParams = useSearchParams();
  const initialCourseId = searchParams.get('courseId') || '';
  const { user } = useAuth();

  const {
    courses,
    selectedCourseId,
    setSelectedCourseId,
    project,
    versions,
    activeRubric,
    selectedRubric,
    selectedRubricId,
    setSelectedRubricId,
    cseTemplate,
    loading,
    saving,
    error,
    setError,
    createVersion,
    updateVersion,
    activateVersion,
    applyCseDefault,
    deleteVersion,
  } = useRubrics(initialCourseId);

  const [draft, setDraft] = useState<EditableRubricDraft | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [activateOnCreate, setActivateOnCreate] = useState(true);
  const [workspaceTab, setWorkspaceTab] = useState<'criteria' | 'settings'>('criteria');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modals
  const [isCreateChooserOpen, setIsCreateChooserOpen] = useState(false);
  const [versionToDelete, setVersionToDelete] = useState<RubricVersionResponse | null>(null);
  const [isCriterionModalOpen, setIsCriterionModalOpen] = useState(false);
  const [expandedRuleIds, setExpandedRuleIds] = useState<Record<string, boolean>>({});
  const [criterionForm, setCriterionForm] = useState<CriterionFormState>({
    editingLocalId: null,
    code: '',
    title: '',
    description: '',
    weightPercent: 10,
    maxScore: 10,
    gradingRules: buildDefaultGradingRules(10),
    extraGradingRules: {},
  });

  // Sync draft when selectedRubric changes (unless creating new)
  useEffect(() => {
    if (isCreatingNew) return;
    if (selectedRubric) {
      setDraft({
        name: selectedRubric.name,
        scoreScale: selectedRubric.score_scale,
        evaluationCountPerCriterion: selectedRubric.evaluation_count_per_criterion,
        showVariance: selectedRubric.show_variance,
        escalateOnDisagreement: selectedRubric.escalate_on_disagreement,
        enableCodeAudit: selectedRubric.enable_code_audit,
        enableAiSignal: selectedRubric.enable_ai_signal,
        criteria: selectedRubric.criteria.map((c, idx) => ({
          localId: c.id || `crit-${idx}`,
          code: c.code,
          title: c.title,
          description: c.description,
          weightPercent: Math.round(Number(c.weight) * 10000) / 100,
          minScore: Number(c.min_score),
          maxScore: Number(c.max_score),
          gradingRules: c.grading_rules ? { ...c.grading_rules } : {},
        })),
      });
    } else if (cseTemplate && !project) {
      setDraft({
        name: cseTemplate.name,
        scoreScale: cseTemplate.score_scale,
        evaluationCountPerCriterion: cseTemplate.evaluation_count_per_criterion,
        showVariance: cseTemplate.show_variance,
        escalateOnDisagreement: cseTemplate.escalate_on_disagreement,
        enableCodeAudit: cseTemplate.enable_code_audit,
        enableAiSignal: cseTemplate.enable_ai_signal,
        criteria: cseTemplate.criteria.map((c, idx) => ({
          localId: `cse-${idx}`,
          code: c.code,
          title: c.title,
          description: c.description,
          weightPercent: Math.round(Number(c.weight) * 10000) / 100,
          minScore: Number(c.min_score),
          maxScore: Number(c.max_score),
          gradingRules: c.grading_rules ? { ...c.grading_rules } : {},
        })),
      });
    } else {
      setDraft(null);
    }
  }, [selectedRubric, cseTemplate, project, isCreatingNew]);

  const canManage =
    user?.global_role === 'admin' ||
    user?.global_role === 'instructor' ||
    user?.course_memberships.some(
      (cm) =>
        cm.course_id === selectedCourseId &&
        (cm.role === 'instructor' || cm.role === 'ta')
    );

  const totalWeight =
    Math.round(
      ((draft?.criteria.reduce((acc, c) => acc + Number(c.weightPercent || 0), 0) || 0) * 100)
    ) / 100;
  const isWeightValid = Math.abs(totalWeight - 100) <= 0.5;
  const weightDelta = Math.round((100 - totalWeight) * 100) / 100;

  const isEditingCseStandard = !isCreatingNew && Boolean(selectedRubric?.is_cse_default);

  const nextVersionNumber =
    versions.reduce((max, v) => Math.max(max, v.version_no), 0) + 1;

  const startCreateFromCse = () => {
    setIsCreateChooserOpen(false);
    setSuccessMsg(null);
    setError(null);
    const sourceCriteria = cseTemplate?.criteria || selectedRubric?.criteria || [];
    setIsCreatingNew(true);
    setActivateOnCreate(true);
    setWorkspaceTab('criteria');
    setDraft({
      name: `Rubric tùy chỉnh - ${project?.title || 'Đồ án'} (v${nextVersionNumber})`,
      scoreScale: 'Thang 10 (0 - 10)',
      evaluationCountPerCriterion: 3,
      showVariance: true,
      escalateOnDisagreement: true,
      enableCodeAudit: true,
      enableAiSignal: true,
      criteria: sourceCriteria.map((c, idx) => ({
        localId: `new-${Date.now()}-${idx}`,
        code: c.code,
        title: c.title,
        description: c.description,
        weightPercent: Math.round(Number(c.weight) * 10000) / 100,
        minScore: Number(c.min_score),
        maxScore: Number(c.max_score),
        gradingRules: {
          ...buildDefaultGradingRules(Number(c.max_score) || 10, Number(c.min_score) || 0),
          ...(c.grading_rules || {}),
        },
      })),
    });
  };

  const startCreateBlank = () => {
    setIsCreateChooserOpen(false);
    setSuccessMsg(null);
    setError(null);
    setIsCreatingNew(true);
    setActivateOnCreate(true);
    setWorkspaceTab('criteria');
    setDraft({
      name: `Rubric giảng viên (v${nextVersionNumber})`,
      scoreScale: 'Thang 10 (0 - 10)',
      evaluationCountPerCriterion: 3,
      showVariance: true,
      escalateOnDisagreement: true,
      enableCodeAudit: true,
      enableAiSignal: true,
      criteria: [
        {
          localId: `new-${Date.now()}-1`,
          code: 'C1',
          title: 'Phân tích yêu cầu & Kiến trúc hệ thống',
          description:
            'Mục tiêu rõ ràng, mô hình hóa bài toán chính xác và thiết kế kiến trúc/CSDL hợp lý.',
          weightPercent: 40,
          minScore: 0,
          maxScore: 10,
          gradingRules: {
            excellent:
              '8.5 - 10.0: Phân tích yêu cầu đầy đủ, kiến trúc và CSDL chuẩn hóa kèm phân tích đánh đổi kỹ thuật rõ ràng.',
            good: '7.0 - 8.4: Đầy đủ yêu cầu chính và thiết kế kiến trúc hợp lý, còn thiếu một vài trường hợp biên.',
            average:
              '5.0 - 6.9: Mô tả yêu cầu và kiến trúc ở mức tổng quan, thiếu đặc tả chi tiết.',
            poor: '0.0 - 4.9: Phân tích sơ sài, thiếu thiết kế kiến trúc hoặc mâu thuẫn nghiệp vụ.',
          },
        },
        {
          localId: `new-${Date.now()}-2`,
          code: 'C2',
          title: 'Hiện thực mã nguồn & Kiểm thử',
          description:
            'Mã nguồn sạch, khớp hoàn toàn với báo cáo và có kịch bản kiểm thử đầy đủ.',
          weightPercent: 40,
          minScore: 0,
          maxScore: 10,
          gradingRules: {
            excellent:
              '8.5 - 10.0: Mã nguồn sạch, khớp báo cáo 100%, kiểm thử nhiều mức kèm số liệu minh bạch.',
            good: '7.0 - 8.4: Hiện thực đầy đủ chức năng chính và có kiểm thử luồng cơ bản.',
            average:
              '5.0 - 6.9: Mã nguồn chỉ đáp ứng một phần mô tả, kiểm thử còn hình thức.',
            poor: '0.0 - 4.9: Hiện thực sơ sài, sai lệch so với báo cáo hoặc không kiểm thử.',
          },
        },
        {
          localId: `new-${Date.now()}-3`,
          code: 'C3',
          title: 'Trình bày báo cáo & Trích dẫn học thuật',
          description:
            'Bố cục mạch lạc, văn phong chuẩn mực và trích dẫn tài liệu đúng quy chuẩn.',
          weightPercent: 20,
          minScore: 0,
          maxScore: 10,
          gradingRules: {
            excellent:
              '8.5 - 10.0: Bố cục mạch lạc, hình bảng rõ nét và trích dẫn chuẩn IEEE/APA không lỗi.',
            good: '7.0 - 8.4: Trình bày rõ ràng, còn một vài lỗi nhỏ về chế bản hoặc định dạng trích dẫn.',
            average:
              '5.0 - 6.9: Bố cục thiếu nhất quán, tài liệu tham khảo còn sơ sài.',
            poor: '0.0 - 4.9: Trình bày cẩu thả, thiếu trích dẫn hoặc sai quy chuẩn học thuật.',
          },
        },
      ],
    });
  };

  const buildCriteriaPayload = (criteria: EditableCriterion[]) =>
    criteria.map((c, idx) => {
      const { fields, extras } = extractGradingRulesFields(
        c.gradingRules,
        Number(c.maxScore || 10),
        Number(c.minScore || 0)
      );
      return {
        code: c.code.trim() || `C${idx + 1}`,
        title: c.title.trim(),
        description: c.description.trim(),
        weight: Number((Number(c.weightPercent) / 100).toFixed(6)),
        min_score: Number(c.minScore || 0),
        max_score: Number(c.maxScore || 10),
        ordinal: idx + 1,
        grading_rules: {
          ...extras,
          excellent: fields.excellent.trim(),
          good: fields.good.trim(),
          average: fields.average.trim(),
          poor: fields.poor.trim(),
        },
      };
    });

  const handleSaveAsNewVersion = async (activateNow: boolean) => {
    if (!draft || !project) return;
    setSuccessMsg(null);
    setError(null);

    if (!draft.name.trim()) {
      setError('Vui lòng nhập tên bộ rubric.');
      return;
    }
    if (draft.criteria.length === 0) {
      setError('Bộ rubric cần ít nhất một tiêu chí đánh giá.');
      return;
    }
    if (!isWeightValid) {
      setError(`Tổng trọng số phải bằng 100% (hiện tại là ${totalWeight}%).`);
      return;
    }

    const created = await createVersion({
      name: draft.name.trim(),
      score_scale: draft.scoreScale.trim() || 'Thang 10 (0 - 10)',
      evaluation_count_per_criterion: draft.evaluationCountPerCriterion,
      show_variance: draft.showVariance,
      escalate_on_disagreement: draft.escalateOnDisagreement,
      enable_code_audit: draft.enableCodeAudit,
      enable_ai_signal: draft.enableAiSignal,
      activate: activateNow,
      criteria: buildCriteriaPayload(draft.criteria),
    });

    if (created) {
      setIsCreatingNew(false);
      setSuccessMsg(
        activateNow
          ? `Đã tạo và áp dụng bộ rubric "${created.name}" (v${created.version_no}) để chấm điểm.`
          : `Đã lưu bản nháp "${created.name}" (v${created.version_no}).`
      );
    }
  };

  const handleUpdateCurrentVersion = async () => {
    if (!draft || !selectedRubric) return;
    setSuccessMsg(null);
    setError(null);

    if (!draft.name.trim()) {
      setError('Vui lòng nhập tên bộ rubric.');
      return;
    }
    if (draft.criteria.length === 0) {
      setError('Bộ rubric cần ít nhất một tiêu chí đánh giá.');
      return;
    }
    if (!isWeightValid) {
      setError(`Tổng trọng số phải bằng 100% (hiện tại là ${totalWeight}%).`);
      return;
    }

    const updated = await updateVersion(selectedRubric.id, {
      name: draft.name.trim(),
      score_scale: draft.scoreScale.trim(),
      evaluation_count_per_criterion: draft.evaluationCountPerCriterion,
      show_variance: draft.showVariance,
      escalate_on_disagreement: draft.escalateOnDisagreement,
      enable_code_audit: draft.enableCodeAudit,
      enable_ai_signal: draft.enableAiSignal,
      criteria: buildCriteriaPayload(draft.criteria),
    });
    if (updated) {
      setSuccessMsg(`Đã cập nhật bộ rubric "${updated.name}" (v${updated.version_no}).`);
    }
  };

  const handleActivate = async (versionId: string) => {
    setSuccessMsg(null);
    const res = await activateVersion(versionId);
    if (res) {
      setIsCreatingNew(false);
      setSuccessMsg(
        `Đã chọn "${res.name}" (v${res.version_no}) làm bộ rubric đang áp dụng chấm điểm.`
      );
    }
  };

  const handleApplyCse = async () => {
    setSuccessMsg(null);
    const res = await applyCseDefault();
    if (res) {
      setIsCreatingNew(false);
      setSuccessMsg(
        `Đã chuyển sang sử dụng bộ Rubric CSE chuẩn (Khoa KH&KT Máy tính · v${res.version_no}).`
      );
    }
  };

  const handleConfirmDeleteVersion = async () => {
    if (!versionToDelete) return;
    const target = versionToDelete;
    setSuccessMsg(null);
    const deleted = await deleteVersion(target.id);
    setVersionToDelete(null);
    if (deleted) {
      setIsCreatingNew(false);
      setSuccessMsg(
        target.status === 'published'
          ? `Đã xóa phiên bản "${target.name}" (v${target.version_no}). Hệ thống đã tự động chuyển về Rubric CSE mặc định.`
          : `Đã xóa phiên bản "${target.name}" (v${target.version_no}).`
      );
    }
  };

  const openAddCriterionModal = () => {
    const nextOrdinal = (draft?.criteria.length || 0) + 1;
    const suggestedWeight =
      weightDelta > 0 && weightDelta <= 100 ? Math.round(weightDelta) : 10;
    setCriterionForm({
      editingLocalId: null,
      code: `C${nextOrdinal}`,
      title: '',
      description: '',
      weightPercent: suggestedWeight,
      maxScore: 10,
      gradingRules: buildDefaultGradingRules(10, 0),
      extraGradingRules: {},
    });
    setIsCriterionModalOpen(true);
  };

  const openEditCriterionModal = (crit: EditableCriterion) => {
    const { fields, extras } = extractGradingRulesFields(
      crit.gradingRules,
      crit.maxScore,
      crit.minScore
    );
    setCriterionForm({
      editingLocalId: crit.localId,
      code: crit.code,
      title: crit.title,
      description: crit.description,
      weightPercent: crit.weightPercent,
      maxScore: crit.maxScore,
      gradingRules: fields,
      extraGradingRules: extras,
    });
    setIsCriterionModalOpen(true);
  };

  const handleSaveCriterionModal = () => {
    if (!draft || !criterionForm.title.trim()) return;
    const normalizedWeight = Math.max(0, Math.min(100, Number(criterionForm.weightPercent) || 0));
    const normalizedMax = Math.max(1, Math.min(100, Number(criterionForm.maxScore) || 10));
    const defaults = buildDefaultGradingRules(normalizedMax, 0);
    const mergedRules: Record<string, unknown> = {
      ...criterionForm.extraGradingRules,
      excellent: criterionForm.gradingRules.excellent.trim() || defaults.excellent,
      good: criterionForm.gradingRules.good.trim() || defaults.good,
      average: criterionForm.gradingRules.average.trim() || defaults.average,
      poor: criterionForm.gradingRules.poor.trim() || defaults.poor,
    };

    if (criterionForm.editingLocalId) {
      setDraft({
        ...draft,
        criteria: draft.criteria.map((c) =>
          c.localId === criterionForm.editingLocalId
            ? {
                ...c,
                code: criterionForm.code.trim() || c.code,
                title: criterionForm.title.trim(),
                description: criterionForm.description.trim(),
                weightPercent: normalizedWeight,
                maxScore: normalizedMax,
                gradingRules: mergedRules,
              }
            : c
        ),
      });
    } else {
      const nextOrdinal = draft.criteria.length + 1;
      const added: EditableCriterion = {
        localId: `crit-${Date.now()}`,
        code: criterionForm.code.trim() || `C${nextOrdinal}`,
        title: criterionForm.title.trim(),
        description: criterionForm.description.trim(),
        weightPercent: normalizedWeight || 10,
        minScore: 0,
        maxScore: normalizedMax,
        gradingRules: mergedRules,
      };
      setDraft({
        ...draft,
        criteria: [...draft.criteria, added],
      });
    }
    setIsCriterionModalOpen(false);
  };

  const toggleCriterionRules = (localId: string) => {
    setExpandedRuleIds((prev) => ({ ...prev, [localId]: !prev[localId] }));
  };

  const allRulesExpanded =
    Boolean(draft?.criteria.length) &&
    draft!.criteria.every((c) => Boolean(expandedRuleIds[c.localId]));

  const handleToggleAllRules = () => {
    if (!draft) return;
    if (allRulesExpanded) {
      setExpandedRuleIds({});
    } else {
      const next: Record<string, boolean> = {};
      draft.criteria.forEach((c) => {
        next[c.localId] = true;
      });
      setExpandedRuleIds(next);
    }
  };

  const handleRemoveCriterion = (localId: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      criteria: draft.criteria.filter((c) => c.localId !== localId),
    });
  };

  const handleCriterionWeightChange = (localId: string, weightPercent: number) => {
    if (!draft) return;
    const clamped = Math.max(0, Math.min(100, Number.isNaN(weightPercent) ? 0 : weightPercent));
    setDraft({
      ...draft,
      criteria: draft.criteria.map((c) =>
        c.localId === localId ? { ...c, weightPercent: clamped } : c
      ),
    });
  };

  const handleNormalizeWeights = () => {
    if (!draft || draft.criteria.length === 0) return;
    const currentSum = draft.criteria.reduce((s, c) => s + Number(c.weightPercent || 0), 0);
    if (currentSum <= 0) {
      const equal = Math.floor(100 / draft.criteria.length);
      const remainder = 100 - equal * draft.criteria.length;
      setDraft({
        ...draft,
        criteria: draft.criteria.map((c, idx) => ({
          ...c,
          weightPercent: equal + (idx === 0 ? remainder : 0),
        })),
      });
      return;
    }

    const scaled = draft.criteria.map((c) =>
      Math.max(1, Math.round((Number(c.weightPercent || 0) / currentSum) * 100))
    );
    const diff = 100 - scaled.reduce((a, b) => a + b, 0);
    if (scaled.length > 0) {
      scaled[0] = Math.max(1, scaled[0] + diff);
    }
    setDraft({
      ...draft,
      criteria: draft.criteria.map((c, idx) => ({
        ...c,
        weightPercent: scaled[idx],
      })),
    });
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC]">
      <Topbar breadcrumbs={[{ label: 'Thiết lập rubric' }]} />

      <div className="px-6 py-7 lg:px-10 max-w-7xl mx-auto w-full space-y-7">
        {/* Page Header + Course Switcher */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Thiết lập &amp; Phiên bản Rubric
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Quản lý các phiên bản tiêu chí chấm điểm của đồ án hoặc áp dụng mẫu chuẩn Khoa KH&amp;KT Máy tính (CSE).
            </p>
          </div>

          {courses.length > 0 && (
            <div className="flex items-center gap-2.5 bg-white border border-slate-200/90 rounded-xl px-3.5 py-2 shadow-2xs">
              <GraduationCap className="w-4 h-4 text-[#0F5B46] shrink-0" />
              <select
                aria-label="Chọn lớp học phần"
                value={selectedCourseId}
                onChange={(e) => {
                  setIsCreatingNew(false);
                  setSuccessMsg(null);
                  setError(null);
                  setSelectedCourseId(e.target.value);
                }}
                className="text-xs sm:text-sm bg-transparent text-slate-800 font-semibold focus:outline-none pr-2 cursor-pointer"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.name} ({c.term})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Dismissible Notifications */}
        {successMsg && (
          <div className="px-4 py-3.5 rounded-xl bg-emerald-50 border border-emerald-200/90 flex items-center justify-between gap-3 text-xs sm:text-sm text-emerald-900 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-medium">{successMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              className="p-1 rounded-lg text-emerald-700/70 hover:text-emerald-900 hover:bg-emerald-100 transition-colors cursor-pointer"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {error && (
          <div className="px-4 py-3.5 rounded-xl bg-red-50 border border-red-200/90 flex items-center justify-between gap-3 text-xs sm:text-sm text-red-800 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span className="font-medium">{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="p-1 rounded-lg text-red-700/70 hover:text-red-900 hover:bg-red-100 transition-colors cursor-pointer"
              aria-label="Đóng thông báo lỗi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-44 rounded-2xl bg-slate-200/70" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="h-36 rounded-2xl bg-slate-200/60" />
              <div className="h-36 rounded-2xl bg-slate-200/60" />
              <div className="h-36 rounded-2xl bg-slate-200/60" />
            </div>
            <div className="h-80 rounded-2xl bg-slate-200/60" />
          </div>
        ) : (
          <>
            {/* Empty State for Instructors without courses/projects (e.g. GV5) */}
            {courses.length === 0 && (
              <Card padding="lg" className="border-dashed border-slate-300 bg-white">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#EBF8F2] text-[#0F5B46] flex items-center justify-center shrink-0">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-base font-bold text-slate-900">
                        Chưa có lớp học hoặc đồ án nào để gắn Rubric
                      </h2>
                      <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
                        Khi bạn tạo lớp học và đồ án mới, hệ thống sẽ tự động áp dụng{' '}
                        <span className="font-semibold text-slate-800">
                          Rubric CSE (Khoa KH&amp;KT Máy tính)
                        </span>{' '}
                        bên dưới. Bạn có thể tùy biến và tạo nhiều bộ rubric riêng bất kỳ lúc nào.
                      </p>
                    </div>
                  </div>
                  <Link href="/members" className="shrink-0">
                    <Button variant="primary" size="md" icon={<Plus className="w-4 h-4" />}>
                      Tạo lớp &amp; đồ án mới
                    </Button>
                  </Link>
                </div>
              </Card>
            )}

            {/* Section 1: Hero Active-Rubric Banner */}
            {project && activeRubric && (
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F5B46] via-[#0D4E3C] to-[#083528] text-white p-6 lg:p-7 shadow-md">
                {/* Subtle ambient glow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full bg-emerald-400/15 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-teal-300/10 blur-3xl"
                />

                <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  {/* Left: Active Rubric Identity */}
                  <div className="space-y-3 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-[11px] font-semibold text-emerald-100">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                        Đang áp dụng chấm điểm
                      </span>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold tracking-wide text-white">
                        Phiên bản v{activeRubric.version_no}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-emerald-50">
                        {activeRubric.is_cse_default ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-200" />
                            Chuẩn Khoa KH&amp;KT Máy tính (CSE)
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                            Bộ riêng do Giảng viên tạo
                          </>
                        )}
                      </span>
                    </div>

                    <div>
                      <h2 className="text-xl lg:text-2xl font-bold tracking-tight text-white truncate">
                        {activeRubric.name}
                      </h2>
                      <p className="text-xs sm:text-sm text-emerald-100/85 mt-1">
                        Đồ án: <span className="font-semibold text-white">{project.title}</span>
                        {activeRubric.created_by_name && !activeRubric.is_cse_default
                          ? ` · Tạo bởi ${activeRubric.created_by_name}`
                          : ''}
                        {activeRubric.published_at || activeRubric.created_at
                          ? ` · Cập nhật ${formatDateVi(
                              activeRubric.published_at || activeRubric.created_at
                            )}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  {/* Right: KPIs & Primary Actions */}
                  <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-4 shrink-0">
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-center backdrop-blur-xs">
                        <div className="text-lg font-bold leading-tight">
                          {activeRubric.criteria.length}
                        </div>
                        <div className="text-[11px] text-emerald-100/80 mt-0.5">Tiêu chí</div>
                      </div>
                      <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-center backdrop-blur-xs">
                        <div className="text-lg font-bold leading-tight">
                          {activeRubric.evaluation_count_per_criterion}×
                        </div>
                        <div className="text-[11px] text-emerald-100/80 mt-0.5">G-EVAL</div>
                      </div>
                      <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-center backdrop-blur-xs">
                        <div className="text-sm font-bold leading-6 truncate max-w-[96px]">
                          {activeRubric.score_scale.replace(/\s*\(.+\)/, '')}
                        </div>
                        <div className="text-[11px] text-emerald-100/80 mt-0.5">Thang điểm</div>
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex flex-wrap sm:flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => setIsCreateChooserOpen(true)}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0F5B46] hover:bg-emerald-50 text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          Tạo bộ rubric mới
                        </button>
                        {!activeRubric.is_cse_default && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={handleApplyCse}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-medium text-white transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Dùng Rubric CSE
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Section 2: Horizontal Version Deck */}
            {project && (
              <section className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#EBF8F2] text-[#0F5B46] flex items-center justify-center">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Các phiên bản Rubric ({versions.length})
                      </h2>
                      <p className="text-xs text-slate-500">
                        Chọn thẻ để xem chi tiết, chuyển đổi phiên bản chấm điểm hoặc xóa phiên bản tùy chỉnh.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {versions.map((ver) => {
                    const isSelected = !isCreatingNew && selectedRubricId === ver.id;
                    const isActive = ver.status === 'published';

                    return (
                      <div
                        key={ver.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setIsCreatingNew(false);
                          setSelectedRubricId(ver.id);
                          setSuccessMsg(null);
                          setError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setIsCreatingNew(false);
                            setSelectedRubricId(ver.id);
                            setSuccessMsg(null);
                            setError(null);
                          }
                        }}
                        className={`group relative rounded-2xl border bg-white transition-all duration-150 cursor-pointer flex flex-col justify-between overflow-hidden ${
                          isSelected
                            ? 'border-[#0F5B46] ring-2 ring-[#0F5B46]/15 shadow-sm'
                            : 'border-slate-200/90 hover:border-slate-300 hover:shadow-xs'
                        }`}
                      >
                        {/* Top status stripe */}
                        <div
                          className={`h-1 w-full ${
                            isActive
                              ? 'bg-[#0F5B46]'
                              : isSelected
                                ? 'bg-emerald-300'
                                : 'bg-transparent'
                          }`}
                        />

                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-2.5">
                            {/* Top meta row */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-bold font-mono">
                                  v{ver.version_no}
                                </span>
                                {ver.is_cse_default ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200/70 text-[11px] font-semibold">
                                    <ShieldCheck className="w-3 h-3" />
                                    Chuẩn CSE
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-[#0F5B46] border border-emerald-200/70 text-[11px] font-semibold">
                                    <Sparkles className="w-3 h-3" />
                                    Tùy chỉnh
                                  </span>
                                )}
                              </div>

                              <Badge
                                variant={
                                  isActive
                                    ? 'success'
                                    : ver.status === 'draft'
                                      ? 'warning'
                                      : 'neutral'
                                }
                                size="sm"
                              >
                                {isActive
                                  ? 'Đang áp dụng'
                                  : ver.status === 'draft'
                                    ? 'Bản nháp'
                                    : 'Đã lưu trữ'}
                              </Badge>
                            </div>

                            {/* Title & Summary */}
                            <div>
                              <h3 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                                {ver.name}
                              </h3>
                              <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span>{ver.criteria.length} tiêu chí</span>
                                <span className="text-slate-300">•</span>
                                <span>{ver.evaluation_count_per_criterion}× G-EVAL</span>
                                {ver.created_at && (
                                  <>
                                    <span className="text-slate-300">•</span>
                                    <span>{formatDateVi(ver.created_at)}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Card Footer */}
                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              {isActive ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5B46]">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  Đang dùng chấm điểm
                                </span>
                              ) : canManage ? (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleActivate(ver.id);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EBF8F2] text-[#0F5B46] hover:bg-[#0F5B46] hover:text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Chọn chấm điểm
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">Chưa áp dụng</span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isSelected && (
                                <span className="text-[11px] font-semibold text-[#0F5B46] bg-emerald-50 px-2 py-0.5 rounded-md">
                                  Đang xem
                                </span>
                              )}
                              {canManage &&
                                (ver.is_cse_default ? (
                                  <span
                                    title="Rubric CSE chuẩn mặc định được bảo vệ, không thể xóa"
                                    className="p-1.5 rounded-lg text-slate-300"
                                  >
                                    <Lock className="w-3.5 h-3.5" />
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    title="Xóa phiên bản rubric này"
                                    aria-label={`Xóa phiên bản ${ver.name}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setVersionToDelete(ver);
                                    }}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Draft-in-progress Card when creating new */}
                  {isCreatingNew && draft && (
                    <div className="rounded-2xl border-2 border-dashed border-[#0F5B46] bg-[#F4FBF8] p-4 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#0F5B46] text-white text-[11px] font-bold font-mono">
                            Mới · v{nextVersionNumber}
                          </span>
                          <Badge variant="warning" size="sm">
                            Chưa lưu
                          </Badge>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 line-clamp-2">
                          {draft.name || 'Bộ rubric mới'}
                        </h3>
                        <p className="text-xs text-slate-600">
                          {draft.criteria.length} tiêu chí · Tổng trọng số {totalWeight}%
                        </p>
                      </div>
                      <div className="pt-2 border-t border-emerald-200/70 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#0F5B46]">
                          Đang biên tập bên dưới
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsCreatingNew(false)}
                          className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          Hủy bản mới
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Section 3: Full-Width Rubric Workspace */}
            {draft ? (
              <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                {/* Workspace Header */}
                <div className="p-6 border-b border-slate-100 space-y-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-bold text-slate-900">
                        {isCreatingNew
                          ? `Biên tập bộ Rubric mới (v${nextVersionNumber})`
                          : selectedRubric
                            ? `Chi tiết phiên bản v${selectedRubric.version_no}`
                            : 'Xem trước Rubric CSE mặc định'}
                      </h2>
                      {isCreatingNew ? (
                        <Badge variant="warning" size="md">
                          Chưa lưu vào hệ thống
                        </Badge>
                      ) : selectedRubric?.status === 'published' ? (
                        <Badge variant="success" size="md">
                          Đang áp dụng chấm điểm
                        </Badge>
                      ) : selectedRubric?.is_cse_default ? (
                        <Badge variant="info" size="md">
                          Chuẩn Khoa Máy tính
                        </Badge>
                      ) : null}
                    </div>

                    {/* Segmented Sub-tabs */}
                    <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70 self-start lg:self-auto">
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab('criteria')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          workspaceTab === 'criteria'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <ListChecks className="w-3.5 h-3.5 text-[#0F5B46]" />
                        Tiêu chí &amp; Trọng số ({draft.criteria.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab('settings')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          workspaceTab === 'settings'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#0F5B46]" />
                        Cấu hình chấm điểm
                      </button>
                    </div>
                  </div>

                  {/* Read-only CSE Notice */}
                  {isEditingCseStandard && canManage && (
                    <div className="px-4 py-3 rounded-xl bg-sky-50/80 border border-sky-200/80 flex items-start gap-2.5 text-xs text-sky-900">
                      <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                      <span>
                        <b>Rubric CSE chuẩn</b> là bộ khung mặc định của Khoa KH&amp;KT Máy tính nên không ghi đè trực tiếp. Bạn có thể tùy chỉnh tiêu chí bên dưới rồi chọn{' '}
                        <b>&quot;Lưu thành phiên bản mới &amp; Áp dụng&quot;</b> để tạo bộ rubric riêng cho đồ án.
                      </span>
                    </div>
                  )}

                  {/* Name & Score Scale inputs */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Tên bộ rubric
                      </label>
                      <input
                        type="text"
                        value={draft.name}
                        disabled={!canManage}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        placeholder="Nhập tên phiên bản rubric..."
                        className="w-full px-3.5 py-2.5 bg-slate-50/60 focus:bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46] disabled:opacity-70 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Thang điểm đánh giá
                      </label>
                      <input
                        type="text"
                        value={draft.scoreScale}
                        disabled={!canManage}
                        onChange={(e) => setDraft({ ...draft, scoreScale: e.target.value })}
                        placeholder="VD: Thang 10 (0 - 10)"
                        className="w-full px-3.5 py-2.5 bg-slate-50/60 focus:bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46] disabled:opacity-70 transition-colors"
                      />
                    </div>
                  </div>
                </div>

                {/* Workspace Tab 1: Criteria & Weights */}
                {workspaceTab === 'criteria' ? (
                  <div>
                    {/* Visual Weight Distribution Bar */}
                    <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-100 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Scale className="w-4 h-4 text-slate-500" />
                          <span className="text-xs font-semibold text-slate-700">
                            Phân bổ tổng trọng số
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          {draft.criteria.length > 0 && (
                            <button
                              type="button"
                              onClick={handleToggleAllRules}
                              className="text-xs font-medium text-slate-600 hover:text-[#0F5B46] inline-flex items-center gap-1 cursor-pointer"
                            >
                              {allRulesExpanded ? (
                                <>
                                  <ChevronUp className="w-3.5 h-3.5" />
                                  Thu gọn mức chấm
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                  Xem tất cả mức chấm
                                </>
                              )}
                            </button>
                          )}
                          {canManage && !isWeightValid && draft.criteria.length > 0 && (
                            <button
                              type="button"
                              onClick={handleNormalizeWeights}
                              className="text-xs font-semibold text-[#0F5B46] hover:underline cursor-pointer"
                            >
                              Tự động cân bằng 100%
                            </button>
                          )}
                          <Badge
                            variant={
                              isWeightValid
                                ? 'success'
                                : totalWeight > 100
                                  ? 'danger'
                                  : 'warning'
                            }
                            size="md"
                          >
                            {totalWeight}%
                            {!isWeightValid &&
                              (weightDelta > 0
                                ? ` (còn thiếu ${weightDelta}%)`
                                : ` (vượt ${Math.abs(weightDelta)}%)`)}
                          </Badge>
                        </div>
                      </div>

                      <div className="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden flex gap-0.5">
                        {draft.criteria.map((crit, idx) => {
                          const safeWidth = Math.max(
                            0,
                            totalWeight > 100
                              ? (crit.weightPercent / totalWeight) * 100
                              : crit.weightPercent
                          );
                          const colorClass =
                            totalWeight > 100
                              ? 'bg-red-500'
                              : WEIGHT_SEGMENT_COLORS[idx % WEIGHT_SEGMENT_COLORS.length];
                          return (
                            <div
                              key={crit.localId}
                              style={{ width: `${safeWidth}%` }}
                              title={`${crit.code} - ${crit.title}: ${crit.weightPercent}%`}
                              className={`h-full transition-all duration-300 ${colorClass}`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Spacious Criteria Rows */}
                    {draft.criteria.length === 0 ? (
                      <div className="py-12 px-6 text-center space-y-3">
                        <p className="text-sm text-slate-500">
                          Chưa có tiêu chí nào trong phiên bản này.
                        </p>
                        {canManage && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={openAddCriterionModal}
                            icon={<Plus className="w-4 h-4" />}
                          >
                            Thêm tiêu chí đầu tiên
                          </Button>
                        )}
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {draft.criteria.map((crit, idx) => {
                          const dotColor =
                            WEIGHT_SEGMENT_COLORS[idx % WEIGHT_SEGMENT_COLORS.length];
                          const isRulesOpen = Boolean(expandedRuleIds[crit.localId]);
                          const configuredRulesCount = countConfiguredRules(crit.gradingRules);
                          const { fields: displayRules } = extractGradingRulesFields(
                            crit.gradingRules,
                            crit.maxScore,
                            crit.minScore
                          );
                          return (
                            <div
                              key={crit.localId}
                              className="px-6 py-4 hover:bg-slate-50/70 transition-colors space-y-3"
                            >
                              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                {/* Left: Ordinal + Code + Title + Description */}
                                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                                  <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-500 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                                    {String(idx + 1).padStart(2, '0')}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#EBF8F2] text-[#0F5B46] text-[11px] font-bold font-mono">
                                        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                                        {crit.code}
                                      </span>
                                      <h4 className="text-sm font-semibold text-slate-900">
                                        {crit.title}
                                      </h4>
                                    </div>
                                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                      {crit.description || 'Chưa có mô tả chi tiết cho tiêu chí này.'}
                                    </p>
                                    <div className="mt-2 flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => toggleCriterionRules(crit.localId)}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                                          isRulesOpen
                                            ? 'bg-[#0F5B46] text-white'
                                            : 'bg-slate-100 text-slate-600 hover:bg-[#EBF8F2] hover:text-[#0F5B46]'
                                        }`}
                                      >
                                        <span>
                                          Thang mức chấm ({configuredRulesCount || 4}/4 mức)
                                        </span>
                                        {isRulesOpen ? (
                                          <ChevronUp className="w-3.5 h-3.5" />
                                        ) : (
                                          <ChevronDown className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                {/* Right: Weight + Max Score + Edit/Delete */}
                                <div className="flex items-center justify-between lg:justify-end gap-3 pl-10 lg:pl-0 shrink-0">
                                  {/* Weight input */}
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                                      Trọng số
                                    </span>
                                    {canManage ? (
                                      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white focus-within:border-[#0F5B46] focus-within:ring-2 focus-within:ring-[#0F5B46]/15 overflow-hidden">
                                        <input
                                          type="number"
                                          min={0}
                                          max={100}
                                          step={1}
                                          aria-label={`Trọng số tiêu chí ${crit.title}`}
                                          value={crit.weightPercent}
                                          onChange={(e) =>
                                            handleCriterionWeightChange(
                                              crit.localId,
                                              Number(e.target.value)
                                            )
                                          }
                                          className="w-14 px-2 py-1.5 text-right text-xs font-bold text-slate-900 focus:outline-none"
                                        />
                                        <span className="px-2 py-1.5 bg-slate-50 text-slate-500 text-xs font-semibold border-l border-slate-200">
                                          %
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-800">
                                        {crit.weightPercent}%
                                      </span>
                                    )}
                                  </div>

                                  {/* Max score */}
                                  <span className="px-2.5 py-1 rounded-lg bg-slate-100/80 text-slate-600 text-xs font-medium whitespace-nowrap">
                                    Tối đa {crit.maxScore}đ
                                  </span>

                                  {/* Actions */}
                                  {canManage && (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => openEditCriterionModal(crit)}
                                        title="Chỉnh sửa tiêu chí & thang mức chấm"
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F5B46] hover:bg-emerald-50 transition-colors cursor-pointer"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveCriterion(crit.localId)}
                                        title="Xóa tiêu chí"
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Expandable Grading Rules Drawer */}
                              {isRulesOpen && (
                                <div className="pl-0 sm:pl-10">
                                  <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        Thang mức đánh giá (grading_rules · G-EVAL)
                                      </span>
                                      {canManage && (
                                        <button
                                          type="button"
                                          onClick={() => openEditCriterionModal(crit)}
                                          className="text-[11px] font-semibold text-[#0F5B46] hover:underline cursor-pointer"
                                        >
                                          Chỉnh sửa mức chấm →
                                        </button>
                                      )}
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                      {GRADING_TIER_META.map((tier) => (
                                        <div
                                          key={tier.key}
                                          className={`rounded-lg border px-3 py-2 space-y-1 ${tier.cardClass}`}
                                        >
                                          <div className="flex items-center gap-1.5">
                                            <span
                                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${tier.badgeClass}`}
                                            >
                                              {tier.label}
                                            </span>
                                            <span className="text-[10px] font-mono text-slate-400">
                                              {tier.key}
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-700 leading-relaxed">
                                            {displayRules[tier.key]}
                                          </p>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Add Criterion Footer Bar */}
                    {canManage && (
                      <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/40">
                        <button
                          type="button"
                          onClick={openAddCriterionModal}
                          className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 hover:border-[#0F5B46] hover:bg-[#EBF8F2]/50 text-xs font-semibold text-slate-600 hover:text-[#0F5B46] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          Thêm tiêu chí đánh giá mới
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Workspace Tab 2: Grading & Pipeline Settings */
                  <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* G-EVAL Panel */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-5 space-y-2">
                      <div className="pb-2 border-b border-slate-200/70">
                        <h3 className="text-sm font-bold text-slate-900">
                          Cấu hình chấm điểm G-EVAL
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Kiểm soát số lượt chấm lặp và ngưỡng cảnh báo bất đồng giữa các lần chấm.
                        </p>
                      </div>

                      {/* Stepper */}
                      <div className="flex items-center justify-between gap-4 py-3.5 border-b border-slate-200/60">
                        <div>
                          <div className="text-sm font-medium text-slate-800">
                            Số lần đánh giá mỗi tiêu chí
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Khuyến nghị 3 lần để tính điểm trung bình và độ lệch chuẩn ổn định.
                          </p>
                        </div>
                        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden shrink-0">
                          <button
                            type="button"
                            disabled={!canManage || draft.evaluationCountPerCriterion <= 1}
                            onClick={() =>
                              setDraft({
                                ...draft,
                                evaluationCountPerCriterion: Math.max(
                                  1,
                                  draft.evaluationCountPerCriterion - 1
                                ),
                              })
                            }
                            className="p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                            aria-label="Giảm số lần đánh giá"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-10 text-center text-sm font-bold text-slate-900">
                            {draft.evaluationCountPerCriterion}
                          </span>
                          <button
                            type="button"
                            disabled={!canManage || draft.evaluationCountPerCriterion >= 10}
                            onClick={() =>
                              setDraft({
                                ...draft,
                                evaluationCountPerCriterion: Math.min(
                                  10,
                                  draft.evaluationCountPerCriterion + 1
                                ),
                              })
                            }
                            className="p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                            aria-label="Tăng số lần đánh giá"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="divide-y divide-slate-200/60">
                        <ToggleSwitch
                          checked={draft.showVariance}
                          disabled={!canManage}
                          onChange={(checked) => setDraft({ ...draft, showVariance: checked })}
                          label="Hiển thị độ dao động giữa các lần chấm"
                          description="Cho phép giảng viên theo dõi mức độ ổn định của điểm đề xuất trên từng tiêu chí."
                        />
                        <ToggleSwitch
                          checked={draft.escalateOnDisagreement}
                          disabled={!canManage}
                          onChange={(checked) =>
                            setDraft({ ...draft, escalateOnDisagreement: checked })
                          }
                          label="Chuyển giảng viên xem xét khi bất đồng cao"
                          description="Tự động gắn cờ cần hậu kiểm khi các lần chấm chênh lệch vượt ngưỡng cho phép."
                        />
                      </div>
                    </div>

                    {/* Advanced Pipelines Panel */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="pb-2 border-b border-slate-200/70">
                          <h3 className="text-sm font-bold text-slate-900">
                            Phân tích nâng cao &amp; Đối soát
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Bật hoặc tắt các pipeline bổ trợ trong quá trình thẩm định đồ án.
                          </p>
                        </div>

                        <div className="divide-y divide-slate-200/60">
                          <ToggleSwitch
                            checked={draft.enableCodeAudit}
                            disabled={!canManage}
                            onChange={(checked) =>
                              setDraft({ ...draft, enableCodeAudit: checked })
                            }
                            label="Đối soát mã nguồn – báo cáo (Pipeline 3)"
                            description="Kiểm tra sự nhất quán giữa các khẳng định trong báo cáo PDF và mã nguồn thực tế."
                          />
                          <ToggleSwitch
                            checked={draft.enableAiSignal}
                            disabled={!canManage}
                            onChange={(checked) =>
                              setDraft({ ...draft, enableAiSignal: checked })
                            }
                            label="Tín hiệu văn bản AI (Tham khảo)"
                            description="Đánh dấu các đoạn văn có tín hiệu sinh tự động để giảng viên đối chiếu thêm."
                          />
                        </div>
                      </div>

                      <div className="px-3.5 py-3 rounded-xl bg-white border border-slate-200/80 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                        <Info className="w-4 h-4 text-[#0F5B46] shrink-0 mt-0.5" />
                        <span>
                          Tín hiệu văn bản AI chỉ mang tính chất tham khảo cho giảng viên,{' '}
                          <b className="text-slate-800">không tham gia trọng số</b> và không tự động trừ điểm học thuật.
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Workspace Action Footer */}
                {canManage && project && (
                  <div className="px-6 py-4 bg-slate-50 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="text-xs text-slate-600">
                      {isCreatingNew ? (
                        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={activateOnCreate}
                            onChange={(e) => setActivateOnCreate(e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-[#0F5B46] focus:ring-[#0F5B46]"
                          />
                          <span className="font-medium text-slate-800">
                            Chọn ngay phiên bản mới này làm bộ rubric đang áp dụng chấm điểm
                          </span>
                        </label>
                      ) : isWeightValid ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-4 h-4" />
                          Tổng trọng số hợp lệ (100%) · Sẵn sàng lưu
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                          <AlertTriangle className="w-4 h-4" />
                          Cần điều chỉnh tổng trọng số về đúng 100% trước khi lưu
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2.5">
                      {isCreatingNew ? (
                        <>
                          <Button
                            variant="outline"
                            size="md"
                            disabled={saving}
                            onClick={() => setIsCreatingNew(false)}
                          >
                            Hủy bỏ
                          </Button>
                          <Button
                            variant="primary"
                            size="md"
                            disabled={saving || !isWeightValid}
                            onClick={() => handleSaveAsNewVersion(activateOnCreate)}
                            icon={<Check className="w-4 h-4" />}
                          >
                            {saving
                              ? 'Đang lưu...'
                              : activateOnCreate
                                ? 'Lưu & Áp dụng chấm điểm'
                                : 'Lưu bản nháp'}
                          </Button>
                        </>
                      ) : (
                        <>
                          {!isEditingCseStandard && selectedRubric && (
                            <>
                              <Button
                                variant="ghost"
                                size="md"
                                disabled={saving}
                                onClick={() => setVersionToDelete(selectedRubric)}
                                icon={<Trash2 className="w-4 h-4" />}
                                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                              >
                                Xóa v{selectedRubric.version_no}
                              </Button>
                              <Button
                                variant="outline"
                                size="md"
                                disabled={saving || !isWeightValid}
                                onClick={handleUpdateCurrentVersion}
                              >
                                {saving ? 'Đang lưu...' : `Cập nhật v${selectedRubric.version_no}`}
                              </Button>
                            </>
                          )}
                          <Button
                            variant="primary"
                            size="md"
                            disabled={saving || !isWeightValid}
                            onClick={() => handleSaveAsNewVersion(true)}
                            icon={<Check className="w-4 h-4" />}
                          >
                            {saving ? 'Đang lưu...' : 'Lưu thành phiên bản mới & Áp dụng'}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </section>
            ) : (
              <Card padding="lg">
                <div className="py-8 text-center text-sm text-slate-400">
                  Chọn một phiên bản rubric phía trên hoặc bấm &quot;Tạo bộ rubric mới&quot;.
                </div>
              </Card>
            )}
          </>
        )}

        {/* Modal 1: Chọn cách tạo bộ Rubric mới */}
        <Modal
          isOpen={isCreateChooserOpen}
          onClose={() => setIsCreateChooserOpen(false)}
          title="Tạo bộ Rubric mới"
          maxWidth="xl"
        >
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-slate-600">
              Chọn điểm khởi đầu phù hợp cho bộ rubric mới của đồ án{' '}
              <b className="text-slate-900">{project?.title}</b>:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={startCreateFromCse}
                className="text-left p-5 rounded-2xl border border-slate-200 hover:border-[#0F5B46] hover:bg-[#F4FBF8] transition-all space-y-3 group cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-[#EBF8F2] text-[#0F5B46] flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Copy className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Nhân bản từ Rubric CSE chuẩn
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Sao chép toàn bộ tiêu chí chuẩn Khoa KH&amp;KT Máy tính để bạn nhanh chóng điều chỉnh trọng số hoặc thêm tiêu chí đặc thù.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={startCreateBlank}
                className="text-left p-5 rounded-2xl border border-slate-200 hover:border-[#0F5B46] hover:bg-[#F4FBF8] transition-all space-y-3 group cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 group-hover:bg-[#EBF8F2] group-hover:text-[#0F5B46] flex items-center justify-center transition-colors">
                  <FilePlus2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Tạo mới từ khung cơ bản
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Khởi tạo bộ rubric gọn nhẹ gồm 3 tiêu chí cốt lõi (40% / 40% / 20%) để tự xây dựng theo chuẩn riêng của bạn.
                  </p>
                </div>
              </button>
            </div>
          </div>
        </Modal>

        {/* Modal 2: Thêm / Sửa tiêu chí */}
        <Modal
          isOpen={isCriterionModalOpen}
          onClose={() => setIsCriterionModalOpen(false)}
          title={
            criterionForm.editingLocalId
              ? 'Chỉnh sửa tiêu chí đánh giá'
              : 'Thêm tiêu chí đánh giá mới'
          }
          maxWidth="2xl"
          footer={
            <>
              <Button variant="outline" onClick={() => setIsCriterionModalOpen(false)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                disabled={!criterionForm.title.trim()}
                onClick={handleSaveCriterionModal}
              >
                {criterionForm.editingLocalId ? 'Lưu thay đổi' : 'Thêm tiêu chí'}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mã tiêu chí
                </label>
                <input
                  type="text"
                  placeholder="VD: C11"
                  value={criterionForm.code}
                  onChange={(e) =>
                    setCriterionForm({ ...criterionForm, code: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tên tiêu chí <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="VD: Kiểm thử tự động & CI/CD"
                  value={criterionForm.title}
                  onChange={(e) =>
                    setCriterionForm({ ...criterionForm, title: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Mô tả mức đạt yêu cầu
              </label>
              <textarea
                placeholder="Mô tả rõ tiêu chuẩn đánh giá để G-EVAL và giảng viên có căn cứ chấm điểm..."
                rows={2}
                value={criterionForm.description}
                onChange={(e) =>
                  setCriterionForm({ ...criterionForm, description: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Trọng số (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={criterionForm.weightPercent}
                  onChange={(e) =>
                    setCriterionForm({
                      ...criterionForm,
                      weightPercent: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Điểm tối đa
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={criterionForm.maxScore}
                  onChange={(e) =>
                    setCriterionForm({
                      ...criterionForm,
                      maxScore: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
                />
              </div>
            </div>

            {/* Grading Rules (4 levels for G-EVAL) */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    Thang mức chấm điểm (grading_rules)
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    4 mốc xếp loại chuẩn dùng làm căn cứ cho hệ thống G-EVAL và giảng viên chấm điểm.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCriterionForm({
                      ...criterionForm,
                      gradingRules: buildDefaultGradingRules(
                        Math.max(1, Number(criterionForm.maxScore) || 10),
                        0
                      ),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EBF8F2] text-[#0F5B46] hover:bg-emerald-100 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Điền mẫu chuẩn
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {GRADING_TIER_META.map((tier) => (
                  <div
                    key={tier.key}
                    className={`rounded-xl border p-3 space-y-1.5 ${tier.cardClass}`}
                  >
                    <label className="flex items-center justify-between text-xs font-semibold text-slate-800">
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${tier.badgeClass}`}>
                        {tier.label}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">{tier.key}</span>
                    </label>
                    <textarea
                      rows={2}
                      value={criterionForm.gradingRules[tier.key]}
                      onChange={(e) =>
                        setCriterionForm({
                          ...criterionForm,
                          gradingRules: {
                            ...criterionForm.gradingRules,
                            [tier.key]: e.target.value,
                          },
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200/90 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Modal>

        {/* Modal 3: Xác nhận xóa phiên bản Rubric */}
        <Modal
          isOpen={Boolean(versionToDelete)}
          onClose={() => !saving && setVersionToDelete(null)}
          title="Xác nhận xóa phiên bản Rubric"
          maxWidth="md"
          footer={
            <>
              <Button
                variant="outline"
                disabled={saving}
                onClick={() => setVersionToDelete(null)}
              >
                Hủy
              </Button>
              <Button
                variant="danger"
                disabled={saving}
                onClick={handleConfirmDeleteVersion}
                icon={<Trash2 className="w-4 h-4" />}
              >
                {saving ? 'Đang xóa...' : 'Xóa phiên bản'}
              </Button>
            </>
          }
        >
          {versionToDelete && (
            <div className="space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                Bạn có chắc chắn muốn xóa vĩnh viễn phiên bản{' '}
                <b className="text-slate-900">
                  {versionToDelete.name} (v{versionToDelete.version_no})
                </b>{' '}
                gồm {versionToDelete.criteria.length} tiêu chí không?
              </p>

              {versionToDelete.status === 'published' && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Phiên bản này hiện đang được áp dụng chấm điểm. Sau khi xóa, đồ án sẽ tự động chuyển về sử dụng{' '}
                    <b>Rubric CSE mặc định (Khoa KH&amp;KT Máy tính)</b>.
                  </span>
                </div>
              )}

              <p className="text-xs text-slate-500">
                Lưu ý: Các phiên bản đã gắn với bài nộp hoặc kết quả đánh giá của sinh viên sẽ được hệ thống bảo vệ và không thể xóa.
              </p>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}

export default function RubricSettingPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-slate-400 text-xs">
          Đang tải trang thiết lập rubric...
        </div>
      }
    >
      <RubricSettingContent />
    </Suspense>
  );
}
