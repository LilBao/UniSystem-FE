'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  CourseResponse,
  CseDefaultRubricResponse,
  ProjectResponse,
  RubricVersionCreate,
  RubricVersionResponse,
  RubricVersionUpdate,
} from '@/types';
import { courseService, projectService, rubricService } from '@/services';
import { useAuth } from '@/context/AuthContext';

export function useRubrics(initialCourseId = '') {
  const { user, isAuthenticated } = useAuth();
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(initialCourseId);
  const [project, setProject] = useState<ProjectResponse | null>(null);
  const [versions, setVersions] = useState<RubricVersionResponse[]>([]);
  const [activeRubricId, setActiveRubricId] = useState<string | null>(null);
  const [selectedRubricId, setSelectedRubricId] = useState<string | null>(null);
  const [cseTemplate, setCseTemplate] = useState<CseDefaultRubricResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCourseId) {
      setSelectedCourseId(initialCourseId);
    }
  }, [initialCourseId]);

  // Load CSE template + user courses once
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    let mounted = true;
    setLoading(true);
    setError(null);

    Promise.all([
      rubricService.getCseDefault().catch(() => null),
      courseService.listCourses({
        member_user_id: user.global_role === 'admin' ? undefined : user.id,
        limit: 100,
      }),
    ])
      .then(([template, courseRes]) => {
        if (!mounted) return;
        setCseTemplate(template);
        setCourses(courseRes.items);
        if (courseRes.items.length > 0) {
          setSelectedCourseId((prev) =>
            prev && courseRes.items.some((c) => c.id === prev)
              ? prev
              : courseRes.items[0].id
          );
        } else {
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Không thể tải danh sách lớp học.');
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, user]);

  const loadRubricsForCourse = useCallback(async (courseId: string, preferredId?: string) => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const proj = await projectService.getProjectByCourse(courseId);
      setProject(proj);

      const listRes = await rubricService.listProjectRubrics(proj.id);
      setVersions(listRes.items);
      setActiveRubricId(listRes.active_rubric_id ?? null);

      const targetId =
        preferredId && listRes.items.some((v) => v.id === preferredId)
          ? preferredId
          : listRes.active_rubric_id || listRes.items[0]?.id || null;
      setSelectedRubricId(targetId);
    } catch (err: unknown) {
      setProject(null);
      setVersions([]);
      setActiveRubricId(null);
      setSelectedRubricId(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Lớp học này chưa có đồ án để thiết lập rubric.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedCourseId) {
      loadRubricsForCourse(selectedCourseId);
    }
  }, [selectedCourseId, loadRubricsForCourse]);

  const createVersion = async (body: RubricVersionCreate) => {
    if (!project) return null;
    setSaving(true);
    setError(null);
    try {
      const created = await rubricService.createProjectRubric(project.id, body);
      await loadRubricsForCourse(selectedCourseId, created.id);
      return created;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể tạo bộ rubric mới.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const updateVersion = async (rubricVersionId: string, body: RubricVersionUpdate) => {
    setSaving(true);
    setError(null);
    try {
      const updated = await rubricService.updateRubricVersion(rubricVersionId, body);
      await loadRubricsForCourse(selectedCourseId, updated.id);
      return updated;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật phiên bản rubric.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const activateVersion = async (rubricVersionId: string) => {
    setSaving(true);
    setError(null);
    try {
      const activated = await rubricService.activateRubricVersion(rubricVersionId);
      await loadRubricsForCourse(selectedCourseId, activated.id);
      return activated;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể chọn bộ rubric này.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const applyCseDefault = async () => {
    if (!project) return null;
    setSaving(true);
    setError(null);
    try {
      const cse = await rubricService.applyCseDefault(project.id);
      await loadRubricsForCourse(selectedCourseId, cse.id);
      return cse;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể áp dụng Rubric CSE mặc định.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const deleteVersion = async (rubricVersionId: string): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      await rubricService.deleteRubricVersion(rubricVersionId);
      await loadRubricsForCourse(selectedCourseId);
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể xóa phiên bản rubric này.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const activeRubric = versions.find((v) => v.id === activeRubricId) || null;
  const selectedRubric = versions.find((v) => v.id === selectedRubricId) || activeRubric;

  return {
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
    refetch: () => loadRubricsForCourse(selectedCourseId, selectedRubricId || undefined),
  };
}
