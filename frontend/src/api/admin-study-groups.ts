import { apiAuthenticatedRequest } from './client';
import type { AdminStudyGroup, AdminSubgroup, StudyGroupInput, SubgroupInput } from '../types/admin-study-group';

const studyGroupsEndpoint = '/api/admin/study-groups';

export async function fetchAdminStudyGroups(signal?: AbortSignal): Promise<AdminStudyGroup[]> {
  const response = await apiAuthenticatedRequest(studyGroupsEndpoint, { method: 'GET', signal });
  return (await response.json()) as AdminStudyGroup[];
}

export async function fetchAdminStudyGroup(id: number, signal?: AbortSignal): Promise<AdminStudyGroup> {
  const response = await apiAuthenticatedRequest(`${studyGroupsEndpoint}/${id}`, { method: 'GET', signal });
  return (await response.json()) as AdminStudyGroup;
}

export async function createStudyGroup(data: StudyGroupInput): Promise<AdminStudyGroup> {
  const response = await apiAuthenticatedRequest(studyGroupsEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  return (await response.json()) as AdminStudyGroup;
}

export async function updateStudyGroup(id: number, data: StudyGroupInput): Promise<AdminStudyGroup> {
  const response = await apiAuthenticatedRequest(`${studyGroupsEndpoint}/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  return (await response.json()) as AdminStudyGroup;
}

export async function deleteStudyGroup(id: number): Promise<void> {
  await apiAuthenticatedRequest(`${studyGroupsEndpoint}/${id}`, { method: 'DELETE' });
}

const subgroupsEndpoint = '/api/admin/subgroups';

export async function fetchAdminSubgroups(signal?: AbortSignal): Promise<AdminSubgroup[]> {
  const response = await apiAuthenticatedRequest(subgroupsEndpoint, { method: 'GET', signal });
  return (await response.json()) as AdminSubgroup[];
}

export async function fetchAdminSubgroup(id: number, signal?: AbortSignal): Promise<AdminSubgroup> {
  const response = await apiAuthenticatedRequest(`${subgroupsEndpoint}/${id}`, { method: 'GET', signal });
  return (await response.json()) as AdminSubgroup;
}

export async function createSubgroup(data: SubgroupInput): Promise<AdminSubgroup> {
  const response = await apiAuthenticatedRequest(subgroupsEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  return (await response.json()) as AdminSubgroup;
}

export async function updateSubgroup(id: number, data: SubgroupInput): Promise<AdminSubgroup> {
  const response = await apiAuthenticatedRequest(`${subgroupsEndpoint}/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  return (await response.json()) as AdminSubgroup;
}

export async function deleteSubgroup(id: number): Promise<void> {
  await apiAuthenticatedRequest(`${subgroupsEndpoint}/${id}`, { method: 'DELETE' });
}
