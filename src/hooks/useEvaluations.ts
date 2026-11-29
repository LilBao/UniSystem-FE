'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BackendSubmissionStatus,
  CourseResponse,
  GroupResponse,
  ProjectResponse,
  RubricVersionResponse,
  SubmissionResponse,
} from '@/types';
import {
  courseService,
  groupService,
  projectService,
  rubricService,
  submissionService,
} from '@/services';
import { useAuth } from '@/context/AuthContext';

export interface OverviewSubmissionRow {
  id: string;
  submissionId: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  term: string;
  projectId: string;
  projectTitle: string;
  groupId: string;
  groupName: string;
  members: string[];
  attemptNo: number;
  status: BackendSubmissionStatus | string;
  submittedAt: string;
  rubricLabel: string;
}

export interface OverviewStats {
  total: number;
  completed: number;
  requiresReview: number;
  inProgress: number;
}

export function useEvaluations(initialCourseId = 'all', initialStatus = 'all', initialSearch = '') {
  const { user, isAuthenticated } = useAuth();
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [allRows, setAllRows] = useState<OverviewSubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState(initialCourseId);
  const [status, setStatus] = useState(initialStatus);
  const [search, setSearch] = useState(initialSearch);

  useEffect(() => {
    setSelectedCourseId(initialCourseId);
  }, [initialCourseId]);

  const fetchData = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const courseRes = await courseService.listCourses({
        member_user_id: user.global_role === 'admin' ? undefined : user.id,
        limit: 100,
      });
      setCourses(courseRes.items);

      const rows: OverviewSubmissionRow[] = [];

      await Promise.all(
        courseRes.items.map(async (course) => {
          let project: ProjectResponse | null = null;
          try {
            project = await projectService.getProjectByCourse(course.id);
          } catch {
            return;
          }

          const [subRes, groupRes, rubricRes] = await Promise.all([
            submissionService.listProjectSubmissions(project.id, { limit: 200 }),
            groupService.listGroups(project.id).catch(() => ({ items: [] as GroupResponse[], total: 0 })),
            rubricService.listProjectRubrics(project.id).catch(() => ({
              project_id: project!.id,
              active_rubric_id: null,
              items: [] as RubricVersionResponse[],
              total: 0,
            })),
          ]);

          const groupMap = new Map<string, GroupResponse>();
          groupRes.items.forEach((g) => groupMap.set(g.id, g));

          const rubricMap = new Map<string, RubricVersionResponse>();
          rubricRes.items.forEach((r) => rubricMap.set(r.id, r));

          subRes.items.forEach((sub: SubmissionResponse) => {
            const grp = groupMap.get(sub.group_id);
            const rub = rubricMap.get(sub.rubric_version_id);
            const submittedDate = sub.submitted_at
              ? new Date(sub.submitted_at).toLocaleString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '—';

            rows.push({
              id: sub.id,
              submissionId: sub.id,
              courseId: course.id,
              courseCode: course.code,
              courseName: course.name,
              term: course.term,
              projectId: project!.id,
              projectTitle: project!.title,
              groupId: sub.group_id,
              groupName: grp?.name || `Nhóm ${sub.group_id.slice(0, 6)}`,
              members: grp?.members.map((m) => m.display_name) || [],
              attemptNo: sub.attempt_no ?? 1,
              status: sub.status,
              submittedAt: submittedDate,
              rubricLabel: rub
                ? `${rub.name} (v${rub.version_no})`
                : 'Rubric CSE',
            });
          });
        })
      );

      rows.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
      setAllRows(rows);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Không thể tải danh sách bài nộp từ Backend.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const courseScopedRows = useMemo(() => {
    if (selectedCourseId === 'all') return allRows;
    return allRows.filter((r) => r.courseId === selectedCourseId);
  }, [allRows, selectedCourseId]);

  const stats: OverviewStats = useMemo(() => {
    const total = courseScopedRows.length;
    const completed = courseScopedRows.filter((r) => r.status === 'completed').length;
    const requiresReview = courseScopedRows.filter((r) => r.status === 'requires_review').length;
    const inProgress = courseScopedRows.filter((r) =>
      ['uploaded', 'validating', 'processing'].includes(r.status)
    ).length;
    return { total, completed, requiresReview, inProgress };
  }, [courseScopedRows]);

  const filteredRows = useMemo(() => {
    return courseScopedRows.filter((row) => {
      if (status !== 'all') {
        if (status === 'analyzing') {
          if (!['uploaded', 'validating', 'processing'].includes(row.status)) return false;
        } else if (row.status !== status) {
          return false;
        }
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          row.projectTitle,
          row.courseCode,
          row.courseName,
          row.groupName,
          row.rubricLabel,
          row.id,
          ...row.members,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courseScopedRows, status, search]);

  return {
    courses,
    evaluations: filteredRows,
    stats,
    loading,
    error,
    selectedCourseId,
    setSelectedCourseId,
    status,
    setStatus,
    search,
    setSearch,
    refetch: fetchData,
  };
}
