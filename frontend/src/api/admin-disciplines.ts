import {
  apiAuthenticatedRequest,
} from './client';

import type {
  AdminDiscipline,
  DisciplineInput,
} from '../types/admin-discipline';

const ENDPOINT =
  '/api/admin/disciplines';

// ==========================================
// Получение всех дисциплин
// ==========================================

export async function fetchAdminDisciplines(
  signal?: AbortSignal,
): Promise<AdminDiscipline[]> {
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
  ) as AdminDiscipline[];
}

// ==========================================
// Получение дисциплины по идентификатору
// ==========================================

export async function fetchAdminDiscipline(
  id: number,

  signal?: AbortSignal,
): Promise<AdminDiscipline> {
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
  ) as AdminDiscipline;
}

// ==========================================
// Создание дисциплины
// ==========================================

export async function createDiscipline(
  data: DisciplineInput,
): Promise<AdminDiscipline> {
  const response =
    await apiAuthenticatedRequest(
      ENDPOINT,
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          name: data.name,
          shortName: data.shortName,
          isActive: data.isActive,
        }),
      },
    );

  return (
    await response.json()
  ) as AdminDiscipline;
}

// ==========================================
// Редактирование дисциплины
// ==========================================

export async function updateDiscipline(
  id: number,

  data: DisciplineInput,
): Promise<AdminDiscipline> {
  const response =
    await apiAuthenticatedRequest(
      `${ENDPOINT}/${id}`,
      {
        method: 'PUT',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          name: data.name,
          shortName: data.shortName,
          isActive: data.isActive,
        }),
      },
    );

  return (
    await response.json()
  ) as AdminDiscipline;
}

// ==========================================
// Удаление дисциплины
// ==========================================

export async function deleteDiscipline(
  id: number,
): Promise<void> {
  await apiAuthenticatedRequest(
    `${ENDPOINT}/${id}`,
    {
      method: 'DELETE',
    },
  );
}