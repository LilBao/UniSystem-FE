'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  BookOpen,
  Shield,
  UserCheck,
  UserPlus,
  UserMinus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Plus,
  FolderKanban,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/context/AuthContext';
import {
  authService,
  courseService,
  groupService,
  projectService,
  userService,
} from '@/services';
import {
  BackendUser,
  CourseMemberItem,
  CourseResponse,
  CourseRole,
  GlobalRole,
  GroupResponse,
  GroupRole,
  ProjectResponse,
  UserResponse,
} from '@/types';

type ActiveSection = 'me' | 'course' | 'group' | 'system';

const MAX_GROUP_MEMBERS = 3;

const GLOBAL_ROLE_LABELS: Record<GlobalRole, string> = {
  admin: 'Quản trị viên',
  instructor: 'Giảng viên',
  student: 'Sinh viên',
  user: 'Người dùng',
};

const COURSE_ROLE_LABELS: Record<CourseRole, string> = {
  instructor: 'Giảng viên',
  ta: 'Trợ giảng',
  reviewer: 'Giảng viên chấm bài',
  student: 'Sinh viên',
};

const GROUP_ROLE_LABELS: Record<GroupRole, string> = {
  leader: 'Nhóm trưởng',
  member: 'Thành viên',
};

export default function MembersManagementPage() {
  const { user, refreshProfile } = useAuth();
  const [activeSection, setActiveSection] = useState<ActiveSection>('me');

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadingAction, setLoadingAction] = useState(false);

  // Real data lists from BE & Auth
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [allUsers, setAllUsers] = useState<BackendUser[]>([]);
  const [authUsers, setAuthUsers] = useState<UserResponse[]>([]);

  // Course tab state
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [courseProject, setCourseProject] = useState<ProjectResponse | null>(null);
  const [courseMembers, setCourseMembers] = useState<CourseMemberItem[]>([]);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseTerm, setNewCourseTerm] = useState('HK261');
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [courseTargetUserId, setCourseTargetUserId] = useState('');
  const [courseRole, setCourseRole] = useState<CourseRole>('student');

  // Group tab state
  const [groups, setGroups] = useState<GroupResponse[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupLeaderId, setNewGroupLeaderId] = useState('');
  const [groupTargetUserId, setGroupTargetUserId] = useState('');
  const [groupRole, setGroupRole] = useState<GroupRole>('member');

  // System Admin tab state
  const [systemTargetUserId, setSystemTargetUserId] = useState('');
  const [globalRole, setGlobalRole] = useState<GlobalRole>('student');
  const [isActiveAccount, setIsActiveAccount] = useState(true);

  const clearFeedback = () => {
    setSuccessMsg(null);
    setErrorMsg(null);
  };

  const loadBaseData = useCallback(async () => {
    if (!user) return;
    try {
      const [courseRes, userRes] = await Promise.all([
        courseService.listCourses({
          member_user_id: user.global_role === 'admin' ? undefined : user.id,
          limit: 100,
        }),
        userService.listUsers({ limit: 200 }),
      ]);
      setCourses(courseRes.items);
      setAllUsers(userRes.items);
      if (courseRes.items.length > 0) {
        setSelectedCourseId((prev) =>
          prev && courseRes.items.some((c) => c.id === prev)
            ? prev
            : courseRes.items[0].id
        );
      } else {
        setSelectedCourseId('');
      }

      if (user.global_role === 'admin') {
        authService
          .listUsers({ limit: 200 })
          .then((list) => setAuthUsers(list))
          .catch(() => setAuthUsers([]));
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải dữ liệu từ Backend.');
    }
  }, [user]);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  const loadCourseContext = useCallback(async (courseId: string) => {
    if (!courseId) {
      setCourseProject(null);
      setCourseMembers([]);
      setGroups([]);
      setSelectedGroupId('');
      return;
    }

    try {
      const [membersRes, proj] = await Promise.all([
        courseService.listMembers(courseId),
        projectService.getProjectByCourse(courseId).catch(() => null),
      ]);
      setCourseMembers(membersRes.items);
      setCourseProject(proj);

      if (proj) {
        const grpRes = await groupService.listGroups(proj.id);
        setGroups(grpRes.items);
        setSelectedGroupId((prev) =>
          prev && grpRes.items.some((g) => g.id === prev)
            ? prev
            : grpRes.items[0]?.id || ''
        );
      } else {
        setGroups([]);
        setSelectedGroupId('');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tải thông tin lớp học.');
    }
  }, []);

  useEffect(() => {
    if (selectedCourseId) {
      loadCourseContext(selectedCourseId);
    }
  }, [selectedCourseId, loadCourseContext]);

  const handleRefreshAll = async () => {
    clearFeedback();
    setLoadingAction(true);
    try {
      await refreshProfile();
      await loadBaseData();
      if (selectedCourseId) {
        await loadCourseContext(selectedCourseId);
      }
      setSuccessMsg('Đã làm mới dữ liệu tài khoản, lớp học và nhóm đồ án từ hệ thống.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể làm mới dữ liệu.');
    } finally {
      setLoadingAction(false);
    }
  };

  // --- COURSE & PROJECT ACTIONS ---
  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!newCourseCode.trim() || !newCourseName.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ mã lớp và tên lớp học.');
      return;
    }
    setLoadingAction(true);
    try {
      const created = await courseService.createCourse({
        code: newCourseCode.trim(),
        name: newCourseName.trim(),
        term: newCourseTerm.trim() || 'HK261',
        status: 'active',
      });
      setNewCourseCode('');
      setNewCourseName('');
      await refreshProfile();
      await loadBaseData();
      setSelectedCourseId(created.id);
      setSuccessMsg(`Đã tạo lớp học "${created.code} · ${created.name}" thành công!`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo lớp học.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!selectedCourseId || !newProjectTitle.trim()) {
      setErrorMsg('Vui lòng chọn lớp học và nhập tên đề tài đồ án.');
      return;
    }
    setLoadingAction(true);
    try {
      const created = await projectService.createProject(selectedCourseId, {
        title: newProjectTitle.trim(),
        description: newProjectDesc.trim() || undefined,
        max_score: 10,
        status: 'open',
      });
      setNewProjectTitle('');
      setNewProjectDesc('');
      await refreshProfile();
      await loadCourseContext(selectedCourseId);
      setSuccessMsg(
        `Đã khởi tạo đồ án "${created.title}" (trạng thái mở · mặc định dùng Rubric CSE).`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo đồ án cho lớp này.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleAddCourseMember = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!selectedCourseId || !courseTargetUserId) {
      setErrorMsg('Vui lòng chọn lớp học và người dùng cần thêm.');
      return;
    }
    setLoadingAction(true);
    try {
      const res = await courseService.addMember(selectedCourseId, {
        user_id: courseTargetUserId,
        role: courseRole,
      });
      setCourseTargetUserId('');
      await loadCourseContext(selectedCourseId);
      await refreshProfile();
      setSuccessMsg(
        `Đã thêm "${res.display_name}" vào lớp với vai trò ${COURSE_ROLE_LABELS[res.role]}.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể thêm thành viên vào lớp.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleUpdateCourseMemberRole = async (userId: string, role: CourseRole) => {
    clearFeedback();
    setLoadingAction(true);
    try {
      const res = await courseService.updateMemberRole(selectedCourseId, userId, role);
      await loadCourseContext(selectedCourseId);
      setSuccessMsg(
        `Đã đổi vai trò của "${res.display_name}" thành ${COURSE_ROLE_LABELS[res.role]}.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể đổi vai trò trong lớp.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleRemoveCourseMember = async (userId: string) => {
    clearFeedback();
    setLoadingAction(true);
    try {
      await courseService.removeMember(selectedCourseId, userId);
      await loadCourseContext(selectedCourseId);
      await refreshProfile();
      setSuccessMsg('Đã xóa thành viên khỏi lớp học.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xóa thành viên khỏi lớp.');
    } finally {
      setLoadingAction(false);
    }
  };

  // --- GROUP ACTIONS (tối đa 3 SV/nhóm) ---
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!courseProject || !newGroupName.trim()) {
      setErrorMsg('Vui lòng chọn lớp đã có đồ án và nhập tên nhóm.');
      return;
    }
    setLoadingAction(true);
    try {
      const created = await groupService.createGroup(courseProject.id, {
        name: newGroupName.trim(),
        leader_user_id: newGroupLeaderId || null,
      });
      setNewGroupName('');
      setNewGroupLeaderId('');
      await loadCourseContext(selectedCourseId);
      setSelectedGroupId(created.id);
      await refreshProfile();
      setSuccessMsg(`Đã tạo nhóm "${created.name}" thành công!`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo nhóm đồ án.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleAddGroupMember = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!selectedGroupId || !groupTargetUserId) {
      setErrorMsg('Vui lòng chọn nhóm và sinh viên cần thêm.');
      return;
    }
    setLoadingAction(true);
    try {
      const res = await groupService.addMember(selectedGroupId, {
        user_id: groupTargetUserId,
        role: groupRole,
      });
      setGroupTargetUserId('');
      await loadCourseContext(selectedCourseId);
      await refreshProfile();
      setSuccessMsg(
        `Đã thêm "${res.display_name}" vào nhóm với vai trò ${GROUP_ROLE_LABELS[res.role]}.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể thêm thành viên vào nhóm.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleUpdateGroupMemberRole = async (
    groupId: string,
    userId: string,
    role: GroupRole
  ) => {
    clearFeedback();
    setLoadingAction(true);
    try {
      const res = await groupService.updateMemberRole(groupId, userId, role);
      await loadCourseContext(selectedCourseId);
      setSuccessMsg(
        `Đã cập nhật vai trò của "${res.display_name}" thành ${GROUP_ROLE_LABELS[res.role]}.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể cập nhật vai trò nhóm.');
    } finally {
      setLoadingAction(false);
    }
  };

  const handleRemoveGroupMember = async (groupId: string, userId: string) => {
    clearFeedback();
    setLoadingAction(true);
    try {
      await groupService.removeMember(groupId, userId);
      await loadCourseContext(selectedCourseId);
      await refreshProfile();
      setSuccessMsg('Đã xóa thành viên khỏi nhóm đồ án.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xóa thành viên khỏi nhóm.');
    } finally {
      setLoadingAction(false);
    }
  };

  // --- SYSTEM ADMIN ACTIONS ---
  const handleUpdateGlobalRole = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!systemTargetUserId) {
      setErrorMsg('Vui lòng chọn tài khoản cần thay đổi phân quyền.');
      return;
    }
    setLoadingAction(true);
    try {
      const res = await authService.updateUserGlobalRole(systemTargetUserId, {
        global_role: globalRole,
        is_active: isActiveAccount,
      });
      // Đồng bộ sang BE DB để nhất quán
      await userService
        .updateUser(systemTargetUserId, {
          global_role: globalRole,
          is_active: isActiveAccount,
        })
        .catch(() => undefined);
      await loadBaseData();
      setSuccessMsg(
        `Đã cập nhật vai trò của "${res.display_name}" thành ${GLOBAL_ROLE_LABELS[res.global_role]}.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể cập nhật vai trò hệ thống.');
    } finally {
      setLoadingAction(false);
    }
  };

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || null;
  const enrolledStudentsNotInGroup = courseMembers.filter(
    (cm) =>
      cm.role === 'student' &&
      !groups.some((g) => g.members.some((gm) => gm.user_id === cm.user_id))
  );
  const usersNotInCourse = allUsers.filter(
    (u) => !courseMembers.some((cm) => cm.user_id === u.id)
  );
  const canCreateCourse =
    user?.global_role === 'admin' || user?.global_role === 'instructor';

  const tabs: Array<{ id: ActiveSection; label: string; icon: React.ElementType }> = [
    { id: 'me', label: 'Hồ sơ & Nhóm của tôi', icon: UserCheck },
    { id: 'course', label: 'Lớp học & Đồ án', icon: BookOpen },
    { id: 'group', label: 'Nhóm đồ án (tối đa 3 SV)', icon: Users },
    { id: 'system', label: 'Phân quyền hệ thống', icon: Shield },
  ];

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <Topbar breadcrumbs={[{ label: 'Quản lý thành viên & Nhóm' }]} />

      <div className="p-8 max-w-6xl mx-auto w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
              Quản lý Lớp học, Đồ án & Thành viên
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Tạo lớp học/đồ án mới, gán sinh viên vào nhóm (tối đa 3 sinh viên/nhóm) và phân quyền tài khoản thật.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshAll}
            disabled={loadingAction}
            icon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Làm mới dữ liệu
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-xl border border-gray-200/90 shadow-2xs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  clearFeedback();
                  setActiveSection(tab.id);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0F5B46] text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Feedback */}
        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* TAB 1: HỒ SƠ CÁ NHÂN */}
        {activeSection === 'me' && user && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card padding="md" className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">Thông tin tài khoản</h3>
                <Badge variant="success">
                  {GLOBAL_ROLE_LABELS[user.global_role] || 'Thành viên'}
                </Badge>
              </div>
              <div className="space-y-3 text-xs pt-1">
                <div>
                  <span className="text-gray-400 block text-[11px]">Họ và tên</span>
                  <span className="font-semibold text-gray-900 text-sm">{user.display_name}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">Email</span>
                  <span className="font-medium text-gray-800">{user.email}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">Mã người dùng</span>
                  <div className="mt-1 flex items-center justify-between gap-2 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5">
                    <span className="font-mono text-[11px] text-gray-700 truncate">{user.id}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(user.id);
                        setSuccessMsg('Đã sao chép mã người dùng.');
                      }}
                      className="text-[11px] font-semibold text-[#0F5B46] hover:underline shrink-0 cursor-pointer"
                    >
                      Sao chép
                    </button>
                  </div>
                </div>
              </div>
            </Card>

            <div className="lg:col-span-2 space-y-6">
              <Card padding="md" className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">Lớp học đang tham gia</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Đồng bộ trực tiếp từ cơ sở dữ liệu Backend
                    </p>
                  </div>
                  <Badge variant="info">{user.course_memberships.length} lớp</Badge>
                </div>

                {user.course_memberships.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-gray-50 border border-dashed border-gray-200 text-xs text-gray-500 space-y-2">
                    <div>Tài khoản của bạn hiện chưa có lớp học hoặc đồ án nào.</div>
                    {canCreateCourse && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setActiveSection('course')}
                        icon={<Plus className="w-3.5 h-3.5" />}
                      >
                        Tạo lớp học & đồ án ngay
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {user.course_memberships.map((cm) => (
                      <div
                        key={cm.course_id}
                        className="p-3.5 rounded-xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/50"
                      >
                        <div>
                          <div className="text-xs font-bold text-gray-900">
                            {cm.course_code} · {cm.course_name}
                          </div>
                          <div className="text-[11px] text-gray-500 mt-0.5">
                            Học kỳ {cm.term} · Vai trò:{' '}
                            <b>{COURSE_ROLE_LABELS[cm.role] || cm.role}</b>
                            {cm.project_title ? ` · Đồ án: ${cm.project_title}` : ''}
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedCourseId(cm.course_id);
                            setActiveSection('course');
                          }}
                        >
                          Quản lý lớp
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card padding="md" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-gray-900">Nhóm đồ án đang tham gia</h3>
                  <Badge variant="success">{user.group_memberships.length} nhóm</Badge>
                </div>
                {user.group_memberships.length === 0 ? (
                  <div className="p-6 text-center rounded-xl bg-gray-50 border border-dashed border-gray-200 text-xs text-gray-400">
                    Bạn chưa tham gia nhóm đồ án nào.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {user.group_memberships.map((gm) => (
                      <div
                        key={gm.group_id}
                        className="p-3.5 rounded-xl border border-gray-200 flex items-center justify-between bg-gray-50/50"
                      >
                        <div>
                          <div className="text-xs font-bold text-gray-900">{gm.group_name}</div>
                          <div className="text-[11px] text-gray-500">
                            Vai trò: <b>{GROUP_ROLE_LABELS[gm.role] || gm.role}</b>
                          </div>
                        </div>
                        <Badge variant={gm.role === 'leader' ? 'success' : 'neutral'}>
                          {GROUP_ROLE_LABELS[gm.role] || gm.role}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        )}

        {/* TAB 2: LỚP HỌC & ĐỒ ÁN */}
        {activeSection === 'course' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Tạo lớp mới (cho GV / Admin) */}
            {canCreateCourse && (
              <Card padding="md" className="lg:col-span-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Tạo lớp học mới</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Giảng viên tự tạo lớp đồ án của mình (VD: GV5 tự tạo lớp & đồ án để kiểm thử).
                  </p>
                </div>
                <form onSubmit={handleCreateCourse} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Mã lớp *
                      </label>
                      <input
                        type="text"
                        required
                        value={newCourseCode}
                        onChange={(e) => setNewCourseCode(e.target.value)}
                        placeholder="VD: CO3013-L05"
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Học kỳ *
                      </label>
                      <input
                        type="text"
                        required
                        value={newCourseTerm}
                        onChange={(e) => setNewCourseTerm(e.target.value)}
                        placeholder="HK261"
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Tên lớp học *
                    </label>
                    <input
                      type="text"
                      required
                      value={newCourseName}
                      onChange={(e) => setNewCourseName(e.target.value)}
                      placeholder="VD: Đồ án Chuyên ngành AI - Lớp 05"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={loadingAction}
                    icon={<Plus className="w-4 h-4" />}
                  >
                    Tạo lớp học
                  </Button>
                </form>
              </Card>
            )}

            {/* Quản lý lớp đang chọn, Đồ án & Thành viên lớp */}
            <div className={canCreateCourse ? 'lg:col-span-7 space-y-5' : 'lg:col-span-12 space-y-5'}>
              <Card padding="md" className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-gray-900">Chọn lớp học quản lý</h3>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => setSelectedCourseId(e.target.value)}
                    className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800"
                  >
                    {courses.length === 0 ? (
                      <option value="">Chưa có lớp học nào</option>
                    ) : (
                      courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} · {c.name} ({c.term})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {selectedCourseId && (
                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/80 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
                      <FolderKanban className="w-4 h-4 text-[#0F5B46]" />
                      <span>Đồ án của lớp</span>
                    </div>
                    {courseProject ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-semibold text-gray-900">{courseProject.title}</div>
                          {courseProject.description && (
                            <div className="text-[11px] text-gray-500 mt-0.5">
                              {courseProject.description}
                            </div>
                          )}
                        </div>
                        <Badge variant={courseProject.status === 'open' ? 'success' : 'warning'}>
                          {courseProject.status}
                        </Badge>
                      </div>
                    ) : (
                      <form onSubmit={handleCreateProject} className="space-y-2.5">
                        <p className="text-[11px] text-gray-500">
                          Lớp này chưa có đồ án. Khởi tạo đồ án để thêm nhóm (tối đa 3 SV/nhóm) và thiết lập rubric:
                        </p>
                        <input
                          type="text"
                          required
                          value={newProjectTitle}
                          onChange={(e) => setNewProjectTitle(e.target.value)}
                          placeholder="Tên đề tài đồ án..."
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs"
                        />
                        <input
                          type="text"
                          value={newProjectDesc}
                          onChange={(e) => setNewProjectDesc(e.target.value)}
                          placeholder="Mô tả ngắn về đề tài (không bắt buộc)..."
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs"
                        />
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          disabled={loadingAction}
                          icon={<Plus className="w-3.5 h-3.5" />}
                        >
                          Khởi tạo đồ án (Mở nộp bài)
                        </Button>
                      </form>
                    )}
                  </div>
                )}
              </Card>

              {selectedCourseId && (
                <Card padding="md" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-gray-900">
                      Thành viên trong lớp ({courseMembers.length})
                    </h3>
                  </div>

                  {/* Form thêm thành viên vào lớp */}
                  <form
                    onSubmit={handleAddCourseMember}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-gray-50 p-3 rounded-xl border border-gray-200/80"
                  >
                    <div className="sm:col-span-6">
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                        Chọn người dùng thêm vào lớp
                      </label>
                      <select
                        value={courseTargetUserId}
                        onChange={(e) => setCourseTargetUserId(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs"
                      >
                        <option value="">-- Chọn sinh viên / giảng viên --</option>
                        {usersNotInCourse.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.display_name} ({u.email}) · {GLOBAL_ROLE_LABELS[u.global_role]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                        Vai trò
                      </label>
                      <select
                        value={courseRole}
                        onChange={(e) => setCourseRole(e.target.value as CourseRole)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs"
                      >
                        <option value="student">Sinh viên</option>
                        <option value="ta">Trợ giảng</option>
                        <option value="reviewer">Chấm bài</option>
                        <option value="instructor">Giảng viên</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        className="w-full"
                        disabled={loadingAction || !courseTargetUserId}
                        icon={<UserPlus className="w-3.5 h-3.5" />}
                      >
                        Thêm vào lớp
                      </Button>
                    </div>
                  </form>

                  {/* Bảng thành viên lớp */}
                  <div className="overflow-x-auto border border-gray-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-gray-50 text-[11px] text-gray-500 border-b border-gray-200">
                        <tr>
                          <th className="py-2.5 px-4">Họ tên / Email</th>
                          <th className="py-2.5 px-4">Vai trò</th>
                          <th className="py-2.5 px-4 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {courseMembers.map((m) => (
                          <tr key={m.user_id} className="hover:bg-gray-50/50">
                            <td className="py-2.5 px-4">
                              <div className="font-semibold text-gray-900">{m.display_name}</div>
                              <div className="text-[11px] text-gray-500">{m.email}</div>
                            </td>
                            <td className="py-2.5 px-4">
                              <select
                                value={m.role}
                                disabled={loadingAction}
                                onChange={(e) =>
                                  handleUpdateCourseMemberRole(
                                    m.user_id,
                                    e.target.value as CourseRole
                                  )
                                }
                                className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs"
                              >
                                <option value="student">Sinh viên</option>
                                <option value="ta">Trợ giảng</option>
                                <option value="reviewer">Chấm bài</option>
                                <option value="instructor">Giảng viên</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                disabled={loadingAction}
                                onClick={() => handleRemoveCourseMember(m.user_id)}
                                className="text-red-600 hover:text-red-800 text-xs font-semibold cursor-pointer"
                              >
                                Xóa
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: NHÓM ĐỒ ÁN (TỐI ĐA 3 SV/NHÓM) */}
        {activeSection === 'group' && (
          <div className="space-y-6">
            <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Quản lý Nhóm đồ án (Quy định tối đa {MAX_GROUP_MEMBERS} sinh viên / nhóm)
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {courseProject
                    ? `Đồ án đang chọn: ${courseProject.title}`
                    : 'Chọn một lớp đã khởi tạo đồ án để quản lý nhóm.'}
                </p>
              </div>
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800"
              >
                {courses.length === 0 ? (
                  <option value="">Chưa có lớp học nào</option>
                ) : (
                  courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name}
                    </option>
                  ))
                )}
              </select>
            </Card>

            {courseProject && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Tạo nhóm mới */}
                <Card padding="md" className="lg:col-span-5 space-y-4">
                  <h3 className="text-sm font-bold text-gray-900">Tạo nhóm đồ án mới</h3>
                  <form onSubmit={handleCreateGroup} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Tên nhóm *
                      </label>
                      <input
                        type="text"
                        required
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        placeholder="VD: Nhóm 05 - AI"
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Chọn nhóm trưởng (từ SV đã trong lớp)
                      </label>
                      <select
                        value={newGroupLeaderId}
                        onChange={(e) => setNewGroupLeaderId(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs"
                      >
                        <option value="">-- Chọn sau --</option>
                        {enrolledStudentsNotInGroup.map((m) => (
                          <option key={m.user_id} value={m.user_id}>
                            {m.display_name} ({m.email})
                          </option>
                        ))}
                      </select>
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={loadingAction}
                      icon={<Plus className="w-4 h-4" />}
                    >
                      Tạo nhóm
                    </Button>
                  </form>
                </Card>

                {/* Danh sách nhóm & Thêm thành viên (chặn khi đủ 3/3) */}
                <div className="lg:col-span-7 space-y-4">
                  {groups.length === 0 ? (
                    <Card padding="md">
                      <div className="py-6 text-center text-xs text-gray-400">
                        Đồ án này chưa có nhóm sinh viên nào. Hãy tạo nhóm ở khung bên trái.
                      </div>
                    </Card>
                  ) : (
                    groups.map((grp) => {
                      const isFull = grp.members.length >= MAX_GROUP_MEMBERS;
                      const isFocused = selectedGroupId === grp.id;
                      return (
                        <Card
                          key={grp.id}
                          padding="md"
                          className={`space-y-4 ${isFocused ? 'border-[#0F5B46]/60' : ''}`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-sm font-bold text-gray-900">{grp.name}</h4>
                              <p className="text-[11px] text-gray-500">
                                Sĩ số: {grp.members.length} / {MAX_GROUP_MEMBERS} sinh viên
                              </p>
                            </div>
                            <Badge variant={isFull ? 'warning' : 'success'}>
                              {isFull ? 'Đã đủ 3/3 SV' : `Còn ${MAX_GROUP_MEMBERS - grp.members.length} chỗ`}
                            </Badge>
                          </div>

                          {/* Thành viên hiện tại */}
                          <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden text-xs">
                            {grp.members.length === 0 ? (
                              <div className="p-3 text-center text-gray-400">
                                Nhóm chưa có thành viên
                              </div>
                            ) : (
                              grp.members.map((gm) => (
                                <div
                                  key={gm.user_id}
                                  className="p-3 flex items-center justify-between gap-2 bg-white"
                                >
                                  <div>
                                    <div className="font-semibold text-gray-900">
                                      {gm.display_name}
                                    </div>
                                    <div className="text-[11px] text-gray-500">{gm.email}</div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <select
                                      value={gm.role}
                                      disabled={loadingAction}
                                      onChange={(e) =>
                                        handleUpdateGroupMemberRole(
                                          grp.id,
                                          gm.user_id,
                                          e.target.value as GroupRole
                                        )
                                      }
                                      className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs"
                                    >
                                      <option value="leader">Nhóm trưởng</option>
                                      <option value="member">Thành viên</option>
                                    </select>
                                    <button
                                      type="button"
                                      disabled={loadingAction}
                                      onClick={() => handleRemoveGroupMember(grp.id, gm.user_id)}
                                      className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                                      title="Xóa khỏi nhóm"
                                    >
                                      <UserMinus className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>

                          {/* Thêm thành viên vào nhóm này */}
                          {!isFull ? (
                            <form
                              onSubmit={(e) => {
                                setSelectedGroupId(grp.id);
                                handleAddGroupMember(e);
                              }}
                              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                            >
                              <select
                                value={selectedGroup?.id === grp.id ? groupTargetUserId : ''}
                                onFocus={() => setSelectedGroupId(grp.id)}
                                onChange={(e) => {
                                  setSelectedGroupId(grp.id);
                                  setGroupTargetUserId(e.target.value);
                                }}
                                className="sm:col-span-6 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs"
                              >
                                <option value="">-- Chọn SV trong lớp chưa có nhóm --</option>
                                {enrolledStudentsNotInGroup.map((m) => (
                                  <option key={m.user_id} value={m.user_id}>
                                    {m.display_name} ({m.email})
                                  </option>
                                ))}
                              </select>
                              <select
                                value={groupRole}
                                onChange={(e) => setGroupRole(e.target.value as GroupRole)}
                                className="sm:col-span-3 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs"
                              >
                                <option value="member">Thành viên</option>
                                <option value="leader">Nhóm trưởng</option>
                              </select>
                              <Button
                                type="submit"
                                variant="primary"
                                size="sm"
                                className="sm:col-span-3"
                                disabled={
                                  loadingAction ||
                                  selectedGroupId !== grp.id ||
                                  !groupTargetUserId
                                }
                                icon={<UserPlus className="w-3.5 h-3.5" />}
                              >
                                Thêm SV
                              </Button>
                            </form>
                          ) : (
                            <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                              Nhóm đã đạt giới hạn tối đa {MAX_GROUP_MEMBERS} sinh viên. Muốn thêm người khác, vui lòng xóa bớt thành viên trước.
                            </div>
                          )}
                        </Card>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PHÂN QUYỀN TOÀN HỆ THỐNG (ADMIN) */}
        {activeSection === 'system' && (
          <Card padding="md" className="space-y-5">
            <div>
              <h3 className="text-base font-bold text-gray-900">
                Quản lý & Phân quyền tài khoản hệ thống (UniSystem-Auth)
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Chỉ dành cho Quản trị viên (Admin) để thay đổi vai trò toàn cục (Admin / Giảng viên / Sinh viên) hoặc khóa/mở tài khoản.
              </p>
            </div>

            {user?.global_role !== 'admin' ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Tài khoản hiện tại không có quyền Quản trị viên (`admin`).
              </div>
            ) : (
              <>
                <form
                  onSubmit={handleUpdateGlobalRole}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-gray-50 p-4 rounded-xl border border-gray-200/80"
                >
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Chọn tài khoản *
                    </label>
                    <select
                      value={systemTargetUserId}
                      onChange={(e) => {
                        const uid = e.target.value;
                        setSystemTargetUserId(uid);
                        const found = authUsers.find((u) => u.id === uid);
                        if (found) {
                          setGlobalRole(found.global_role);
                          setIsActiveAccount(found.is_active);
                        }
                      }}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs"
                    >
                      <option value="">-- Chọn tài khoản ({authUsers.length}) --</option>
                      {authUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.display_name} ({u.email}) · {GLOBAL_ROLE_LABELS[u.global_role]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Vai trò hệ thống
                    </label>
                    <select
                      value={globalRole}
                      onChange={(e) => setGlobalRole(e.target.value as GlobalRole)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs"
                    >
                      <option value="student">Sinh viên</option>
                      <option value="instructor">Giảng viên</option>
                      <option value="admin">Quản trị viên</option>
                      <option value="user">Người dùng</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Trạng thái
                    </label>
                    <select
                      value={isActiveAccount ? 'active' : 'inactive'}
                      onChange={(e) => setIsActiveAccount(e.target.value === 'active')}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs"
                    >
                      <option value="active">Hoạt động</option>
                      <option value="inactive">Tạm khóa</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      className="w-full"
                      disabled={loadingAction || !systemTargetUserId}
                      icon={<Shield className="w-3.5 h-3.5" />}
                    >
                      Cập nhật
                    </Button>
                  </div>
                </form>

                {/* Bảng danh sách toàn bộ tài khoản từ Auth Service */}
                <div className="overflow-x-auto border border-gray-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-gray-50 text-[11px] text-gray-500 border-b border-gray-200">
                      <tr>
                        <th className="py-2.5 px-4">Họ và tên</th>
                        <th className="py-2.5 px-4">Email</th>
                        <th className="py-2.5 px-4">Vai trò</th>
                        <th className="py-2.5 px-4">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {authUsers.map((u) => (
                        <tr
                          key={u.id}
                          onClick={() => {
                            setSystemTargetUserId(u.id);
                            setGlobalRole(u.global_role);
                            setIsActiveAccount(u.is_active);
                          }}
                          className="hover:bg-gray-50/70 cursor-pointer"
                        >
                          <td className="py-2.5 px-4 font-semibold text-gray-900">
                            {u.display_name}
                          </td>
                          <td className="py-2.5 px-4 text-gray-600">{u.email}</td>
                          <td className="py-2.5 px-4">
                            <Badge
                              variant={
                                u.global_role === 'admin'
                                  ? 'danger'
                                  : u.global_role === 'instructor'
                                    ? 'info'
                                    : 'neutral'
                              }
                              size="sm"
                            >
                              {GLOBAL_ROLE_LABELS[u.global_role]}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-4">
                            <Badge variant={u.is_active ? 'success' : 'warning'} size="sm">
                              {u.is_active ? 'Hoạt động' : 'Tạm khóa'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
