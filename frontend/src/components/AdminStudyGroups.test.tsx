import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AdminStudyGroups } from './AdminStudyGroups';
import { ApiError } from '../api/client';
import { fetchAdminEducationalPrograms } from '../api/admin-educational-programs';
import { fetchAdminStudyGroups, fetchAdminSubgroups, createStudyGroup, updateStudyGroup, deleteStudyGroup, createSubgroup, updateSubgroup, deleteSubgroup } from '../api/admin-study-groups';
import type { AdminStudyGroup, AdminSubgroup } from '../types/admin-study-group';

vi.mock('../api/admin-educational-programs', () => ({ fetchAdminEducationalPrograms: vi.fn() }));
vi.mock('../api/admin-study-groups', () => ({ fetchAdminStudyGroups: vi.fn(), fetchAdminSubgroups: vi.fn(), createStudyGroup: vi.fn(), updateStudyGroup: vi.fn(), deleteStudyGroup: vi.fn(), createSubgroup: vi.fn(), updateSubgroup: vi.fn(), deleteSubgroup: vi.fn() }));
const group: AdminStudyGroup = { id: 10, programId: 1, name: 'Теология-1', studyForm: 'FULL_TIME', isActive: true };
const secondGroup: AdminStudyGroup = { id: 20, programId: 2, name: 'Пастырская-2', studyForm: 'PART_TIME', isActive: false };
const subgroup: AdminSubgroup = { id: 30, studyGroupId: 10, name: 'Подгруппа А', isActive: true };
const groupsMock = vi.mocked(fetchAdminStudyGroups);
const subgroupsMock = vi.mocked(fetchAdminSubgroups);
const programsMock = vi.mocked(fetchAdminEducationalPrograms);
const createGroupMock = vi.mocked(createStudyGroup);
const updateGroupMock = vi.mocked(updateStudyGroup);
const deleteGroupMock = vi.mocked(deleteStudyGroup);
const createSubgroupMock = vi.mocked(createSubgroup);
const updateSubgroupMock = vi.mocked(updateSubgroup);
const deleteSubgroupMock = vi.mocked(deleteSubgroup);

async function renderManager() {
  render(<AdminStudyGroups />);
  await screen.findByRole('rowheader', { name: group.name });
}
function click(name: string) { fireEvent.click(screen.getByRole('button', { name })); }
function form() { return screen.getByRole('form'); }
function fillName(name: string) { fireEvent.change(within(form()).getByLabelText(/Наименование/), { target: { value: name } }); }
function select(label: RegExp, value: string) { fireEvent.change(within(form()).getByLabelText(label), { target: { value } }); }
function openSubgroups() { click('Подгруппы'); }
function openGroupForm() { click('Добавить группу'); }
function openSubgroupForm() { openSubgroups(); click('Добавить подгруппу'); }
function edit(row: { name: string; id: number }) { click(`Редактировать ${row.name} (ID: ${row.id})`); }
function remove(row: { name: string; id: number }) { click(`Удалить ${row.name} (ID: ${row.id})`); }
function submit() { fireEvent.submit(form()); }

describe('AdminStudyGroups', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    groupsMock.mockResolvedValue([group, secondGroup]);
    subgroupsMock.mockResolvedValue([subgroup]);
    programsMock.mockResolvedValue([{ id: 1, name: 'Теология' }, { id: 2, name: 'Пастырская подготовка' }]);
  });
  it('FE-445: показывает загрузку и блокирует добавление', () => {
    groupsMock.mockImplementation(() => new Promise(() => {}));
    render(<AdminStudyGroups />);
    expect(screen.getByRole('status')).toHaveTextContent('Загрузка учебных групп');
    expect(screen.getByRole('button', { name: 'Добавить группу' })).toBeDisabled();
  });

  it('FE-446: отображает группы и образовательные программы', async () => {
    await renderManager();
    const row = screen.getByRole('rowheader', { name: group.name }).closest('tr')!;
    expect(within(row).getByText('Теология')).toBeInTheDocument();
    expect(within(row).getByText('Очная')).toBeInTheDocument();
    expect(within(row).getByText('Активна')).toBeInTheDocument();
  });

  it('FE-447: отображает пустой список', async () => {
    groupsMock.mockResolvedValue([]);
    render(<AdminStudyGroups />);
    expect(await screen.findByText('Записи не найдены.')).toBeInTheDocument();
  });

  it('FE-448: сортирует учебные группы', async () => {
    await renderManager();
    expect(screen.getAllByRole('rowheader').map((row) => row.textContent)).toEqual([secondGroup.name, group.name]);
  });

  it('FE-449: ищет без учёта регистра и пробелов', async () => {
    await renderManager();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '  ТЕОЛОГИЯ ' } });
    expect(screen.getByRole('rowheader', { name: group.name })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: secondGroup.name })).not.toBeInTheDocument();
  });

  it('FE-450: фильтрует группы по программе', async () => {
    await renderManager();
    fireEvent.change(screen.getByLabelText('Фильтр по программе'), { target: { value: '2' } });
    expect(screen.getByRole('rowheader', { name: secondGroup.name })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: group.name })).not.toBeInTheDocument();
  });

  it('FE-451: фильтрует группы по активности', async () => {
    await renderManager();
    fireEvent.change(screen.getByLabelText('Фильтр по статусу'), { target: { value: 'inactive' } });
    expect(screen.getByRole('rowheader', { name: secondGroup.name })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: group.name })).not.toBeInTheDocument();
  });

  it('FE-452: переключает группы и подгруппы', async () => {
    await renderManager();
    openSubgroups();
    expect(screen.getByRole('rowheader', { name: subgroup.name })).toBeInTheDocument();
    expect(screen.getByText(`${group.name} (ID: ${group.id})`, { selector: 'td' })).toBeInTheDocument();
    click('Учебные группы');
    expect(screen.getByRole('rowheader', { name: group.name })).toBeInTheDocument();
  });

  it('FE-453: создаёт группу и показывает сохранённую запись', async () => {
    const created: AdminStudyGroup = { ...group, id: 11, name: 'Новая группа' };
    createGroupMock.mockResolvedValue(created);
    await renderManager(); openGroupForm(); fillName(' Новая группа '); select(/Образовательная программа/, '1'); submit();
    expect(await screen.findByRole('rowheader', { name: created.name })).toBeInTheDocument();
    expect(createGroupMock).toHaveBeenCalledWith({ programId: 1, name: created.name, studyForm: 'FULL_TIME', isActive: true });
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('FE-454: отклоняет пустое имя и длинное наименование', async () => {
    await renderManager(); openGroupForm(); select(/Образовательная программа/, '1');
    for (const value of [' ', 'А'.repeat(101)]) { fillName(value); submit(); expect(screen.getByRole('alert')).toHaveTextContent('от 1 до 100 символов'); }
    expect(createGroupMock).not.toHaveBeenCalled();
  });

  it('FE-455: требует выбора образовательной программы', async () => {
    await renderManager(); openGroupForm(); fillName('Новая'); submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Выберите связанную запись');
    expect(createGroupMock).not.toHaveBeenCalled();
  });

  it('FE-456: отменяет форму без запроса', async () => {
    await renderManager(); openGroupForm(); fillName('Новая'); click('Отмена');
    expect(screen.queryByRole('form')).not.toBeInTheDocument(); expect(createGroupMock).not.toHaveBeenCalled();
  });

  it('FE-457: редактирует и деактивирует группу', async () => {
    const updated: AdminStudyGroup = { ...group, name: 'Изменена', studyForm: 'PART_TIME', isActive: false };
    updateGroupMock.mockResolvedValue(updated);
    await renderManager(); edit(group); expect(within(form()).getByLabelText(/Наименование/)).toHaveValue(group.name);
    fillName(updated.name); select(/Форма обучения/, 'PART_TIME'); select(/Статус/, 'inactive'); submit();
    expect(await screen.findByRole('rowheader', { name: updated.name })).toBeInTheDocument();
    expect(updateGroupMock).toHaveBeenCalledWith(group.id, { programId: 1, name: updated.name, studyForm: 'PART_TIME', isActive: false });
  });

  it('FE-458: создаёт подгруппу в выбранной группе', async () => {
    const created: AdminSubgroup = { id: 31, name: 'Подгруппа Б', studyGroupId: 10, isActive: true };
    createSubgroupMock.mockResolvedValue(created);
    await renderManager(); openSubgroupForm(); fillName(created.name); select(/Учебная группа/, '10'); submit();
    expect(await screen.findByRole('rowheader', { name: created.name })).toBeInTheDocument();
    expect(createSubgroupMock).toHaveBeenCalledWith({ studyGroupId: 10, name: created.name, isActive: true });
  });

  it('FE-459: запрещает менять родительскую группу при редактировании', async () => {
    await renderManager(); openSubgroups(); edit(subgroup);
    expect(within(form()).getByLabelText(/Учебная группа/)).toBeDisabled();
    expect(within(form()).getByLabelText(/Учебная группа/)).toHaveValue('10');
  });

  it('FE-460: редактирует и деактивирует подгруппу', async () => {
    const updated: AdminSubgroup = { ...subgroup, name: 'Подгруппа В', isActive: false };
    updateSubgroupMock.mockResolvedValue(updated);
    await renderManager(); openSubgroups(); edit(subgroup); fillName(updated.name); select(/Статус/, 'inactive'); submit();
    expect(await screen.findByRole('rowheader', { name: updated.name })).toBeInTheDocument();
    expect(updateSubgroupMock).toHaveBeenCalledWith(subgroup.id, { studyGroupId: 10, name: updated.name, isActive: false });
  });

  it('FE-461: обрабатывает конфликт при создании подгруппы', async () => {
    createSubgroupMock.mockRejectedValue(new ApiError(409, 'Conflict'));
    await renderManager(); openSubgroupForm(); fillName(subgroup.name); select(/Учебная группа/, '10'); submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Конфликт данных подгруппы');
    expect(screen.getByRole('form')).toBeInTheDocument();
  });

  it('FE-462: показывает подтверждение и отменяет удаление', async () => {
    await renderManager(); remove(group);
    expect(screen.getByRole('region', { name: 'Подтверждение удаления' })).toHaveTextContent(group.name);
    click('Отмена'); expect(deleteGroupMock).not.toHaveBeenCalled();
    expect(screen.getByRole('rowheader', { name: group.name })).toBeInTheDocument();
  });

  it('FE-463: удаляет свободную группу', async () => {
    deleteGroupMock.mockResolvedValue(undefined);
    await renderManager(); remove(secondGroup); click('Подтвердить удаление');
    await waitFor(() => expect(screen.queryByRole('rowheader', { name: secondGroup.name })).not.toBeInTheDocument());
    expect(deleteGroupMock).toHaveBeenCalledWith(secondGroup.id);
  });

  it('FE-464: не удаляет связанную группу при конфликте', async () => {
    deleteGroupMock.mockRejectedValue(new ApiError(409, 'Conflict'));
    await renderManager(); remove(group); click('Подтвердить удаление');
    expect(await screen.findByRole('alert')).toHaveTextContent('Нельзя удалить запись');
    expect(screen.getByRole('rowheader', { name: group.name })).toBeInTheDocument();
  });

  it('FE-465: удаляет подгруппу', async () => {
    deleteSubgroupMock.mockResolvedValue(undefined);
    await renderManager(); openSubgroups(); remove(subgroup); click('Подтвердить удаление');
    expect(await screen.findByText('Записи не найдены.')).toBeInTheDocument();
    expect(deleteSubgroupMock).toHaveBeenCalledWith(subgroup.id);
  });

  it('FE-466: блокирует добавление без родительского справочника', async () => {
    programsMock.mockResolvedValue([]); groupsMock.mockResolvedValue([]);
    render(<AdminStudyGroups />); await screen.findByText('Сначала создайте образовательную программу.');
    expect(screen.getByRole('button', { name: 'Добавить группу' })).toBeDisabled();
    openSubgroups(); expect(screen.getByRole('button', { name: 'Добавить подгруппу' })).toBeDisabled();
  });

  it('FE-467: восстанавливает справочник после ошибки загрузки', async () => {
    groupsMock.mockRejectedValueOnce(new Error('network'));
    render(<AdminStudyGroups />); expect(await screen.findByRole('alert')).toHaveTextContent('Проверьте подключение');
    click('Обновить'); expect(await screen.findByRole('rowheader', { name: group.name })).toBeInTheDocument();
  });

  it('FE-468: обрабатывает истечение сеанса', async () => {
    groupsMock.mockRejectedValue(new ApiError(401, 'Unauthorized'));
    render(<AdminStudyGroups />); expect(await screen.findByRole('alert')).toHaveTextContent('Сеанс авторизации завершён');
    expect(screen.getByRole('link', { name: 'Вернуться к авторизации' })).toHaveAttribute('href', '/admin');
    expect(screen.getByRole('button', { name: 'Добавить группу' })).toBeDisabled();
  });

  it('FE-469: не отправляет повторно запрос сохранения', async () => {
    createGroupMock.mockImplementation(() => new Promise(() => {}));
    await renderManager(); openGroupForm(); fillName('Новая'); select(/Образовательная программа/, '1'); submit(); submit();
    expect(createGroupMock).toHaveBeenCalledTimes(1); expect(screen.getByRole('button', { name: 'Сохранение...' })).toBeDisabled();
  });

  it('FE-470: отменяет загрузку при размонтировании', () => {
    groupsMock.mockImplementation(() => new Promise(() => {}));
    const { unmount } = render(<AdminStudyGroups />);
    const signal = groupsMock.mock.calls[0][0]; expect(signal?.aborted).toBe(false);
    unmount(); expect(signal?.aborted).toBe(true);
  });

  it('FE-471: фильтрует подгруппы по учебной группе', async () => {
    await renderManager(); openSubgroups();
    fireEvent.change(screen.getByLabelText('Фильтр по группе'), { target: { value: '20' } });
    expect(screen.getByText('Записи не найдены.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Фильтр по группе'), { target: { value: '10' } });
    expect(screen.getByRole('rowheader', { name: subgroup.name })).toBeInTheDocument();
  });

  it('FE-472: блокирует запись после истечения сеанса при сохранении', async () => {
    createGroupMock.mockRejectedValue(new ApiError(401, 'Unauthorized'));
    await renderManager(); openGroupForm(); fillName('Новая'); select(/Образовательная программа/, '1'); submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Сеанс авторизации завершён');
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled();
  });

});
