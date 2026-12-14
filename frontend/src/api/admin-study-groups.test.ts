import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAdminStudyGroups, fetchAdminStudyGroup, createStudyGroup, updateStudyGroup, deleteStudyGroup, fetchAdminSubgroups, fetchAdminSubgroup, createSubgroup, updateSubgroup, deleteSubgroup } from './admin-study-groups';
import type { StudyGroupInput, SubgroupInput } from '../types/admin-study-group';

const base = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const groups = `${base}/api/admin/study-groups`;
const subgroups = `${base}/api/admin/subgroups`;
const groupData: StudyGroupInput = { programId: 1, name: 'Т-1', studyForm: 'FULL_TIME', isActive: true };
const subgroupData: SubgroupInput = { studyGroupId: 2, name: 'А', isActive: true };
const fetchMock = vi.fn<typeof fetch>();
function response(value: unknown, status = 200) { return new Response(JSON.stringify(value), { status }); }

describe('Административный API учебных групп и подгрупп', () => {
  beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });
  afterEach(() => { vi.unstubAllGlobals(); });
  it('FE-431: получает список групп с cookie и сигналом', async () => {
    const signal = new AbortController().signal;
    fetchMock.mockResolvedValue(response([{ id: 2, ...groupData }]));
    await expect(fetchAdminStudyGroups(signal)).resolves.toEqual([{ id: 2, ...groupData }]);
    expect(fetchMock).toHaveBeenCalledWith(groups, { method: 'GET', signal, credentials: 'include' });
  });

  it('FE-432: получает запись групп по ID', async () => {
    fetchMock.mockResolvedValue(response({ id: 2, ...groupData }));
    await expect(fetchAdminStudyGroup(2)).resolves.toEqual({ id: 2, ...groupData });
    expect(fetchMock).toHaveBeenCalledWith(`${groups}/2`, expect.objectContaining({ method: 'GET', credentials: 'include' }));
  });

  it('FE-433: создаёт запись групп', async () => {
    fetchMock.mockResolvedValue(response({ id: 2, ...groupData }, 201));
    await expect(createStudyGroup(groupData)).resolves.toEqual({ id: 2, ...groupData });
    expect(fetchMock).toHaveBeenCalledWith(groups, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(groupData) });
  });

  it('FE-434: изменяет запись групп', async () => {
    const input = { ...groupData, isActive: false };
    fetchMock.mockResolvedValue(response({ id: 2, ...input }));
    await expect(updateStudyGroup(2, input)).resolves.toEqual({ id: 2, ...input });
    expect(fetchMock).toHaveBeenCalledWith(`${groups}/2`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
  });

  it('FE-435: удаляет запись групп без тела ответа', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(deleteStudyGroup(2)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(`${groups}/2`, { method: 'DELETE', credentials: 'include' });
  });

  it('FE-436: передаёт HTTP-ошибки при работе с групп', async () => {
    for (const status of [400, 401, 403, 404, 409, 500]) {
      fetchMock.mockResolvedValueOnce(new Response(null, { status }));
      await expect(createStudyGroup(groupData)).rejects.toMatchObject({ name: 'ApiError', status });
    }
  });

  it('FE-437: получает список подгрупп с cookie и сигналом', async () => {
    const signal = new AbortController().signal;
    fetchMock.mockResolvedValue(response([{ id: 2, ...subgroupData }]));
    await expect(fetchAdminSubgroups(signal)).resolves.toEqual([{ id: 2, ...subgroupData }]);
    expect(fetchMock).toHaveBeenCalledWith(subgroups, { method: 'GET', signal, credentials: 'include' });
  });

  it('FE-438: получает запись подгрупп по ID', async () => {
    fetchMock.mockResolvedValue(response({ id: 2, ...subgroupData }));
    await expect(fetchAdminSubgroup(2)).resolves.toEqual({ id: 2, ...subgroupData });
    expect(fetchMock).toHaveBeenCalledWith(`${subgroups}/2`, expect.objectContaining({ method: 'GET', credentials: 'include' }));
  });

  it('FE-439: создаёт запись подгрупп', async () => {
    fetchMock.mockResolvedValue(response({ id: 2, ...subgroupData }, 201));
    await expect(createSubgroup(subgroupData)).resolves.toEqual({ id: 2, ...subgroupData });
    expect(fetchMock).toHaveBeenCalledWith(subgroups, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(subgroupData) });
  });

  it('FE-440: изменяет запись подгрупп', async () => {
    const input = { ...subgroupData, isActive: false };
    fetchMock.mockResolvedValue(response({ id: 2, ...input }));
    await expect(updateSubgroup(2, input)).resolves.toEqual({ id: 2, ...input });
    expect(fetchMock).toHaveBeenCalledWith(`${subgroups}/2`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
  });

  it('FE-441: удаляет запись подгрупп без тела ответа', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(deleteSubgroup(2)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(`${subgroups}/2`, { method: 'DELETE', credentials: 'include' });
  });

  it('FE-442: передаёт HTTP-ошибки при работе с подгрупп', async () => {
    for (const status of [400, 401, 403, 404, 409, 500]) {
      fetchMock.mockResolvedValueOnce(new Response(null, { status }));
      await expect(createSubgroup(subgroupData)).rejects.toMatchObject({ name: 'ApiError', status });
    }
  });

  it('FE-443: передаёт сетевую ошибку', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(fetchAdminStudyGroups()).rejects.toThrow('Failed to fetch');
  });

  it('FE-444: передаёт ошибку отмены запроса', async () => {
    fetchMock.mockRejectedValue(new DOMException('aborted', 'AbortError'));
    await expect(fetchAdminSubgroups()).rejects.toMatchObject({ name: 'AbortError' });
  });

});
