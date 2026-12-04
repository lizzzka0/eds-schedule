
import {
  apiAuthenticatedRequest,
} from './client';

import type {
  AdminClassroom,
  ClassroomInput,
} from '../types/admin-classroom';

const ENDPOINT =
  '/api/admin/classrooms';

// ==========================================
// Получение всех аудиторий
// ==========================================

export async function fetchAdminClassrooms(
  signal?: AbortSignal,
): Promise<AdminClassroom[]> {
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
  ) as AdminClassroom[];
}

// ==========================================
// Получение аудитории по идентификатору
// ==========================================

export async function fetchAdminClassroom(
  id: number,

  signal?: AbortSignal,
): Promise<AdminClassroom> {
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
  ) as AdminClassroom;
}

// ==========================================
// Создание аудитории
// ==========================================

export async function createClassroom(
  data: ClassroomInput,
): Promise<AdminClassroom> {
  const response =
    await apiAuthenticatedRequest(
      ENDPOINT,
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          number: data.number,
          name: data.name,
          capacity: data.capacity,
          isActive: data.isActive,
        }),
      },
    );

  return (
    await response.json()
  ) as AdminClassroom;
}

// ==========================================
// Редактирование аудитории
// ==========================================

export async function updateClassroom(
  id: number,

  data: ClassroomInput,
): Promise<AdminClassroom> {
  const response =
    await apiAuthenticatedRequest(
      `${ENDPOINT}/${id}`,
      {
        method: 'PUT',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          number: data.number,
          name: data.name,
          capacity: data.capacity,
          isActive: data.isActive,
        }),
      },
    );

  return (
    await response.json()
  ) as AdminClassroom;
}

// ==========================================
// Удаление аудитории
// ==========================================

export async function deleteClassroom(
  id: number,
): Promise<void> {
  await apiAuthenticatedRequest(
    `${ENDPOINT}/${id}`,
    {
      method: 'DELETE',
    },
  );
}
