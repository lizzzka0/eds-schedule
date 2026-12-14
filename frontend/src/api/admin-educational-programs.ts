import { apiAuthenticatedRequest } from './client';

import type {
  AdminEducationalProgram,
  EducationalProgramInput,
} from '../types/admin-educational-program';

const endpoint = '/api/admin/educational-programs';

export async function fetchAdminEducationalPrograms(
  signal?: AbortSignal,
): Promise<AdminEducationalProgram[]> {
  const response = await apiAuthenticatedRequest(endpoint, {
    method: 'GET',
    signal,
  });

  return response.json();
}

export async function fetchAdminEducationalProgram(
  id: number,
  signal?: AbortSignal,
): Promise<AdminEducationalProgram> {
  const response = await apiAuthenticatedRequest(
    `${endpoint}/${id}`,
    {
      method: 'GET',
      signal,
    },
  );

  return response.json();
}

export async function createEducationalProgram(
  data: EducationalProgramInput,
): Promise<AdminEducationalProgram> {
  const response = await apiAuthenticatedRequest(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: data.name,
    }),
  });

  return response.json();
}

export async function updateEducationalProgram(
  id: number,
  data: EducationalProgramInput,
): Promise<AdminEducationalProgram> {
  const response = await apiAuthenticatedRequest(
    `${endpoint}/${id}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: data.name,
      }),
    },
  );

  return response.json();
}

export async function deleteEducationalProgram(
  id: number,
): Promise<void> {
  await apiAuthenticatedRequest(`${endpoint}/${id}`, {
    method: 'DELETE',
  });
}
