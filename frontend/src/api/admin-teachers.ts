import {
  apiAuthenticatedRequest,
} from './client';

import type {
  AdminTeacher,
  TeacherInput,
} from '../types/admin-teacher';

const ENDPOINT =
  '/api/admin/teachers';

// ==========================================
// Получение всех преподавателей
// ==========================================

export async function fetchAdminTeachers(
  signal?: AbortSignal,
): Promise<AdminTeacher[]> {
  const response =
    await apiAuthenticatedRequest(
      ENDPOINT,
      {
        method: 'GET',
        signal,
      },
    );

  return (
    await response.json()
  ) as AdminTeacher[];
}

// ==========================================
// Получение преподавателя по идентификатору
// ==========================================

export async function fetchAdminTeacher(
  id: number,

  signal?: AbortSignal,
): Promise<AdminTeacher> {
  const response =
    await apiAuthenticatedRequest(
      `${ENDPOINT}/${id}`,
      {
        method: 'GET',
        signal,
      },
    );

  return (
    await response.json()
  ) as AdminTeacher;
}

// ==========================================
// Создание преподавателя
// ==========================================

export async function createTeacher(
  data: TeacherInput,
): Promise<AdminTeacher> {
  const response =
    await apiAuthenticatedRequest(
      ENDPOINT,
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          lastName: data.lastName,
          firstName: data.firstName,
          middleName: data.middleName,
          title: data.title,
          isActive: data.isActive,
        }),
      },
    );

  return (
    await response.json()
  ) as AdminTeacher;
}

// ==========================================
// Редактирование преподавателя
// ==========================================

export async function updateTeacher(
  id: number,

  data: TeacherInput,
): Promise<AdminTeacher> {
  const response =
    await apiAuthenticatedRequest(
      `${ENDPOINT}/${id}`,
      {
        method: 'PUT',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          lastName: data.lastName,
          firstName: data.firstName,
          middleName: data.middleName,
          title: data.title,
          isActive: data.isActive,
        }),
      },
    );

  return (
    await response.json()
  ) as AdminTeacher;
}

// ==========================================
// Удаление преподавателя
// ==========================================

export async function deleteTeacher(
  id: number,
): Promise<void> {
  await apiAuthenticatedRequest(
    `${ENDPOINT}/${id}`,
    {
      method: 'DELETE',
    },
  );
}