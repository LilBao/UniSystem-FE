'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Code2,
  CheckCircle2,
  ArrowRight,
  ListOrdered,
  Link2,
  ShieldCheck,
  UploadCloud,
  Play,
  AlertCircle,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import {
  courseService,
  groupService,
  projectService,
  rubricService,
  submissionService,
  uploadService,
} from '@/services';
import { useAuth } from '@/context/AuthContext';
import {
  CourseResponse,
  GroupResponse,
  PipelineRunResponse,
  ProjectResponse,
  RubricVersionResponse,
} from '@/types';

export default function CreateEvaluationPage() {
  const router = useRouter();
  const { user } = useAuth();
  const reportInputRef = useRef<HTMLInputElement | null>(null);
  const sourceInputRef = useRef<HTMLInputElement | null>(null);

  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [project, setProject] = useState<ProjectResponse | null>(null);
  const [groups, setGroups] = useState<GroupResponse[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [activeRubric, setActiveRubric] = useState<RubricVersionResponse | null>(null);
  const [nextAttemptNo, setNextAttemptNo] = useState<number>(1);
  const [loadingContext, setLoadingContext] = useState<boolean>(true);

  const [submissionId, setSubmissionId] = useState<string>('');
  const [reportVersion, setReportVersion] = useState<number>(0);
  const [sourceVersion, setSourceVersion] = useState<number>(0);

  const [reportFile, setReportFile] = useState<{
    name: string;
    details: string;
    sha256?: string;
    objectUri?: string;
  } | null>(null);

  const [sourceFile, setSourceFile] = useState<{
    name: string;
    details: string;
    sha256?: string;
    objectUri?: string;
  } | null>(null);

  const [uploadingKind, setUploadingKind] = useState<'report_pdf' | 'source_archive' | null>(null);
  const [layer1Run, setLayer1Run] = useState<PipelineRunResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // 1. Load real courses
  useEffect(() => {
    if (!user) return;
    let mounted = true;
    setLoadingContext(true);
    courseService
      .listCourses({
        member_user_id: user.global_role === 'admin' ? undefined : user.id,
        limit: 100,
      })
      .then((res) => {
        if (!mounted) return;
        setCourses(res.items);
        if (res.items.length > 0) {
          setSelectedCourseId(res.items[0].id);
        } else {
          setLoadingContext(false);
        }
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setApiError(err instanceof Error ? err.message : 'Không thể tải danh sách lớp học.');
        setLoadingContext(false);
      });
    return () => {
      mounted = false;
    };
  }, [user]);

  // 2. Load real project, groups, active rubric when course changes
  const loadCourseDetails = useCallback(async (courseId: string) => {
    if (!courseId) return;
    setLoadingContext(true);
    setApiError(null);
    setSubmissionId('');
    setReportFile(null);
    setSourceFile(null);
    setReportVersion(0);
    setSourceVersion(0);
    setLayer1Run(null);

    try {
      const proj = await projectService.getProjectByCourse(courseId);
      setProject(proj);

      const [grpRes, rubRes] = await Promise.all([
        groupService.listGroups(proj.id),
        rubricService.getActiveProjectRubric(proj.id),
      ]);
      setGroups(grpRes.items);
      setActiveRubric(rubRes);

      const userGroup = grpRes.items.find((g) =>
        g.members.some((m) => m.user_id === user?.id)
      );
      const defaultGroup = userGroup || grpRes.items[0] || null;
      setSelectedGroupId(defaultGroup ? defaultGroup.id : '');
    } catch (err: unknown) {
      setProject(null);
      setGroups([]);
      setSelectedGroupId('');
      setActiveRubric(null);
      setApiError(
        err instanceof Error
          ? err.message
          : 'Lớp học này chưa có đồ án hoặc chưa mở nộp bài.'
      );
    } finally {
      setLoadingContext(false);
    }
  }, [user]);

  useEffect(() => {
    if (selectedCourseId) {
      loadCourseDetails(selectedCourseId);
    }
  }, [selectedCourseId, loadCourseDetails]);

  // 3. Compute next attempt_no for the selected group
  useEffect(() => {
    if (!selectedGroupId) {
      setNextAttemptNo(1);
      return;
    }
    let mounted = true;
    submissionService
      .listGroupSubmissions(selectedGroupId, { limit: 100 })
      .then((res) => {
        if (!mounted) return;
        const maxAttempt = res.items.reduce(
          (acc, s) => Math.max(acc, s.attempt_no ?? 1),
          0
        );
        setNextAttemptNo(maxAttempt + 1);
      })
      .catch(() => {
        if (mounted) setNextAttemptNo(1);
      });
    return () => {
      mounted = false;
    };
  }, [selectedGroupId]);

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || null;

  const resolveSubmitterUserId = (): string => {
    if (!user) {
      throw new Error('Vui lòng đăng nhập trước khi nộp bài.');
    }
    if (!selectedGroup) {
      throw new Error('Vui lòng chọn nhóm đồ án.');
    }
    const isSelfInGroup = selectedGroup.members.some((m) => m.user_id === user.id);
    if (isSelfInGroup) {
      return user.id;
    }
    if (user.global_role === 'admin' && selectedGroup.members.length > 0) {
      const leader = selectedGroup.members.find((m) => m.role === 'leader');
      return leader ? leader.user_id : selectedGroup.members[0].user_id;
    }
    throw new Error(
      'Tài khoản của bạn không phải là thành viên của nhóm đồ án này nên không thể nộp thay.'
    );
  };

  const ensureSubmissionCreated = async (): Promise<string> => {
    if (submissionId) return submissionId;
    if (!project) throw new Error('Lớp học này chưa có đồ án đang mở.');
    if (!selectedGroupId) throw new Error('Chưa chọn nhóm đồ án.');
    if (!activeRubric) throw new Error('Đồ án chưa có bộ rubric áp dụng.');

    const submitterId = resolveSubmitterUserId();
    const created = await submissionService.createSubmission({
      project_id: project.id,
      group_id: selectedGroupId,
      submitted_by_user_id: submitterId,
      rubric_version_id: activeRubric.id,
      attempt_no: nextAttemptNo,
    });
    setSubmissionId(created.id);
    return created.id;
  };

  const handleFileChange = async (
    kind: 'report_pdf' | 'source_archive',
    file?: File
  ) => {
    if (!file) return;
    setApiError(null);
    setUploadingKind(kind);
    try {
      const activeSubId = await ensureSubmissionCreated();
      const uploaded = await uploadService.uploadSubmissionFile(activeSubId, kind, file);

      const nextVer = (kind === 'report_pdf' ? reportVersion : sourceVersion) + 1;
      await submissionService.registerArtifact(activeSubId, {
        kind,
        version_no: nextVer,
        object_uri: uploaded.object_uri,
        media_type: uploaded.media_type,
        byte_size: uploaded.byte_size,
        sha256: uploaded.sha256,
        metadata: { original_filename: uploaded.original_filename },
      });

      const sizeMb = (uploaded.byte_size / (1024 * 1024)).toFixed(2);
      if (kind === 'report_pdf') {
        setReportVersion(nextVer);
        setReportFile({
          name: uploaded.original_filename,
          details: `PDF · ${sizeMb} MB · v${nextVer}`,
          sha256: uploaded.sha256,
          objectUri: uploaded.object_uri,
        });
      } else {
        setSourceVersion(nextVer);
        setSourceFile({
          name: uploaded.original_filename,
          details: `Archive · ${sizeMb} MB · v${nextVer}`,
          sha256: uploaded.sha256,
          objectUri: uploaded.object_uri,
        });
      }
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Lỗi khi tải tệp lên Backend');
    } finally {
      setUploadingKind(null);
    }
  };

  const handleTriggerLayer1 = async () => {
    setApiError(null);
    if (!reportFile || !sourceFile) {
      setApiError('Vui lòng tải lên đầy đủ tệp báo cáo PDF và tệp mã nguồn ZIP trước khi xử lý.');
      return null;
    }
    setIsSubmitting(true);
    try {
      const activeSubId = await ensureSubmissionCreated();
      const run = await submissionService.submitSubmission(activeSubId);
      setLayer1Run(run);
      return activeSubId;
    } catch (err: unknown) {
      setApiError(
        err instanceof Error ? err.message : 'Lỗi khi kích hoạt Layer 1 Preprocessing'
      );
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNextStep = async () => {
    const subId = await handleTriggerLayer1();
    if (subId) {
      router.push(`/evaluations/${subId}`);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar breadcrumbs={[{ label: 'Tạo phiên đánh giá' }]} />

      <div className="p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Page Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
              Tạo phiên đánh giá
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Chọn lớp học, nhóm đồ án thật từ hệ thống và tải lên báo cáo PDF cùng mã nguồn ZIP.
            </p>
          </div>
        </div>

        {apiError && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block">Không thể thực hiện thao tác:</span>
              <span>{apiError}</span>
            </div>
          </div>
        )}

        {/* Stepper Wizard */}
        <div className="flex items-center gap-6 py-2">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-[#0F5B46] text-white text-xs font-bold flex items-center justify-center">
              01
            </span>
            <span className="text-xs font-semibold text-gray-900">
              Chọn đồ án & tải tài liệu
            </span>
          </div>
          <div className="w-8 h-[1px] bg-gray-200" />
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-gray-100 text-gray-500 text-xs font-medium flex items-center justify-center">
              02
            </span>
            <span className="text-xs font-medium text-gray-500">
              Áp dụng Rubric đang chọn
            </span>
          </div>
          <div className="w-8 h-[1px] bg-gray-200" />
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-gray-100 text-gray-500 text-xs font-medium flex items-center justify-center">
              03
            </span>
            <span className="text-xs font-medium text-gray-500">
              Phân tích & xem kết quả
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            <Card padding="md" className="space-y-6">
              {/* Thông tin bài nộp từ dữ liệu thật */}
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-4">
                  Thông tin lớp học, nhóm & rubric áp dụng
                </h3>

                {loadingContext ? (
                  <div className="py-6 text-center text-xs text-gray-400">
                    Đang tải danh sách lớp học và nhóm đồ án...
                  </div>
                ) : courses.length === 0 ? (
                  <div className="p-4 rounded-xl bg-gray-50 border border-dashed border-gray-200 text-xs text-gray-500 space-y-2">
                    <div>Bạn chưa tham gia lớp học nào để nộp bài.</div>
                    <Link
                      href="/members"
                      className="inline-block text-[#0F5B46] font-semibold hover:underline"
                    >
                      Đi tới Quản lý Lớp & Nhóm →
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1.5">
                          Lớp học
                        </label>
                        <select
                          value={selectedCourseId}
                          disabled={Boolean(submissionId)}
                          onChange={(e) => setSelectedCourseId(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46] disabled:bg-gray-50"
                        >
                          {courses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.code} · {c.name} ({c.term})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1.5">
                          Nhóm đồ án (Lần nộp tiếp theo: #{nextAttemptNo})
                        </label>
                        <select
                          value={selectedGroupId}
                          disabled={Boolean(submissionId) || groups.length === 0}
                          onChange={(e) => setSelectedGroupId(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#0F5B46]/20 focus:border-[#0F5B46] disabled:bg-gray-50"
                        >
                          {groups.length === 0 ? (
                            <option value="">Chưa có nhóm nào</option>
                          ) : (
                            groups.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name} ({g.members.length}/3 SV)
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                    </div>

                    {project && (
                      <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-[11px] text-gray-400 block">Đề tài đồ án</span>
                          <span className="font-semibold text-gray-900">{project.title}</span>
                          <div className="mt-1">
                            <Badge variant={project.status === 'open' ? 'success' : 'warning'} size="sm">
                              {project.status === 'open' ? 'Đang mở nộp bài' : project.status}
                            </Badge>
                          </div>
                        </div>

                        <div>
                          <span className="text-[11px] text-gray-400 block">
                            Bộ Rubric đang áp dụng chấm điểm
                          </span>
                          {activeRubric ? (
                            <div className="space-y-1">
                              <div className="font-semibold text-[#0F5B46]">
                                {activeRubric.name} · v{activeRubric.version_no}
                              </div>
                              <div className="flex items-center gap-2 text-[11px] text-gray-500">
                                <Badge
                                  variant={activeRubric.is_cse_default ? 'info' : 'success'}
                                  size="sm"
                                >
                                  {activeRubric.is_cse_default ? 'Mặc định CSE' : 'Giảng viên tạo'}
                                </Badge>
                                <span>{activeRubric.criteria.length} tiêu chí</span>
                                <Link
                                  href={`/rubric-setting?courseId=${selectedCourseId}`}
                                  className="text-[#0F5B46] font-medium hover:underline"
                                >
                                  Đổi rubric
                                </Link>
                              </div>
                            </div>
                          ) : (
                            <span className="text-gray-400">Chưa có rubric</span>
                          )}
                        </div>
                      </div>
                    )}

                    {selectedGroup && selectedGroup.members.length > 0 && (
                      <div className="text-[11px] text-gray-600">
                        <span className="font-semibold text-gray-700">Thành viên nhóm: </span>
                        {selectedGroup.members
                          .map(
                            (m) =>
                              `${m.display_name}${m.role === 'leader' ? ' (Nhóm trưởng)' : ''}`
                          )
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Tài liệu đánh giá */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-gray-900">
                    Tài liệu đính kèm
                  </h3>
                </div>

                <input
                  ref={reportInputRef}
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => handleFileChange('report_pdf', e.target.files?.[0])}
                />
                <input
                  ref={sourceInputRef}
                  type="file"
                  accept=".zip"
                  className="hidden"
                  onChange={(e) => handleFileChange('source_archive', e.target.files?.[0])}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/50 flex flex-col justify-between space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#0F5B46] flex items-center justify-center mb-2">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="text-xs font-semibold text-gray-900">
                          Báo cáo đề án (PDF)
                        </div>
                        <div className="text-[11px] text-gray-500">
                          Tải lên báo cáo định dạng PDF
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => reportInputRef.current?.click()}
                        disabled={uploadingKind !== null || !project || !selectedGroupId}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-medium text-[#0F5B46] hover:bg-emerald-50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>{uploadingKind === 'report_pdf' ? 'Đang tải...' : 'Chọn PDF'}</span>
                      </button>
                    </div>

                    {reportFile ? (
                      <div className="bg-white border border-gray-200 rounded-lg p-2.5">
                        <div className="flex items-center justify-between">
                          <div className="min-w-0 pr-2">
                            <div className="text-xs font-semibold text-gray-900 truncate">
                              {reportFile.name}
                            </div>
                            <div className="text-[10px] text-gray-500">{reportFile.details}</div>
                          </div>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white border border-dashed border-gray-200 rounded-lg p-3 text-center text-[11px] text-gray-400">
                        Chưa chọn tệp PDF
                      </div>
                    )}
                  </div>

                  <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/50 flex flex-col justify-between space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#0F5B46] flex items-center justify-center mb-2">
                          <Code2 className="w-4 h-4" />
                        </div>
                        <div className="text-xs font-semibold text-gray-900">
                          Mã nguồn (ZIP)
                        </div>
                        <div className="text-[11px] text-gray-500">
                          Tải lên gói mã nguồn nén .zip
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => sourceInputRef.current?.click()}
                        disabled={uploadingKind !== null || !project || !selectedGroupId}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-medium text-[#0F5B46] hover:bg-emerald-50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>
                          {uploadingKind === 'source_archive' ? 'Đang tải...' : 'Chọn ZIP'}
                        </span>
                      </button>
                    </div>

                    {sourceFile ? (
                      <div className="bg-white border border-gray-200 rounded-lg p-2.5">
                        <div className="flex items-center justify-between">
                          <div className="min-w-0 pr-2">
                            <div className="text-xs font-semibold text-gray-900 truncate">
                              {sourceFile.name}
                            </div>
                            <div className="text-[10px] text-gray-500">{sourceFile.details}</div>
                          </div>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white border border-dashed border-gray-200 rounded-lg p-3 text-center text-[11px] text-gray-400">
                        Chưa chọn tệp ZIP
                      </div>
                    )}
                  </div>
                </div>

                {/* Submission Status Box */}
                <div className="mt-4 bg-[#F0FDF4] border border-[#DCFCE7] rounded-xl p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <span className="font-semibold text-gray-900">
                        {layer1Run
                          ? 'Đã gửi yêu cầu xử lý Layer 1 thành công'
                          : submissionId
                            ? `Đã khởi tạo hồ sơ bài nộp (${submissionId.slice(0, 8)}...)`
                            : 'Sẵn sàng khởi tạo bài nộp'}
                      </span>
                      <span className="text-gray-600 block mt-0.5">
                        {layer1Run
                          ? `Trạng thái chạy: ${layer1Run.status} (lần thử #${layer1Run.attempt_no}).`
                          : 'Tải lên đủ báo cáo PDF và mã nguồn ZIP sau đó kích hoạt xử lý.'}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTriggerLayer1}
                    disabled={isSubmitting || !reportFile || !sourceFile}
                    icon={<Play className="w-3.5 h-3.5" />}
                  >
                    {isSubmitting ? 'Đang xử lý...' : 'Kiểm tra tệp nộp'}
                  </Button>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                <Button variant="outline" onClick={() => router.push('/overview')}>
                  Quay lại
                </Button>
                <Button
                  variant="primary"
                  onClick={handleNextStep}
                  disabled={isSubmitting || !reportFile || !sourceFile}
                  icon={<ArrowRight className="w-4 h-4" />}
                  iconPosition="right"
                >
                  Nộp & Mở phiên đánh giá
                </Button>
              </div>
            </Card>
          </div>

          {/* Right Col: Guidelines & Progress Overview */}
          <div className="space-y-6">
            <Card padding="md">
              <h3 className="text-sm font-semibold text-gray-900">
                Bài nộp sẽ được kiểm tra
              </h3>
              <p className="text-xs text-gray-500 mt-0.5 mb-4">
                Mỗi kết quả đi kèm bằng chứng nguồn
              </p>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                    <ListOrdered className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-gray-900">
                      Đánh giá theo rubric
                    </div>
                    <div className="text-[11px] text-gray-500">
                      {activeRubric
                        ? `${activeRubric.name} (v${activeRubric.version_no})`
                        : 'Điểm thành phần và giải trình'}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-gray-900">
                      Kiểm định trích dẫn
                    </div>
                    <div className="text-[11px] text-gray-500">
                      Đối chiếu nội dung trích dẫn và nguồn tài liệu
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                    <Code2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-gray-900">
                      Đối soát code – báo cáo
                    </div>
                    <div className="text-[11px] text-gray-500">
                      So sánh mô tả trong báo cáo với mã nguồn thực tế
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-gray-900">
                      Tín hiệu văn bản AI
                    </div>
                    <div className="text-[11px] text-gray-500">
                      Tùy chọn · báo cáo độc lập
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            <Card padding="md">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">
                Theo dõi tiến trình
              </h3>
              <ol className="space-y-2.5 text-xs text-gray-600 list-decimal list-inside pl-1">
                <li>Đọc cấu trúc PDF và mã nguồn (Layer 1)</li>
                <li>Phân tích các chiều đánh giá (P1, P2, P3)</li>
                <li>Tổng hợp để giảng viên duyệt</li>
              </ol>
              <p className="text-[11px] text-gray-500 mt-4 pt-3 border-t border-gray-100 leading-relaxed">
                Khi xử lý thất bại, bài nộp được giữ lại để thử lại hoặc bổ sung tệp.
              </p>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
