import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AdminGroupAcademicYears } from './AdminGroupAcademicYears';
import * as api from '../api/admin-group-academic-years';
import { fetchAdminStudyGroups } from '../api/admin-study-groups';
import { fetchAdminYears } from '../api/admin-academic-periods';
import { ApiError } from '../api/client';
import type { AdminStudyGroup } from '../types/admin-study-group';
vi.mock('../api/admin-group-academic-years', () => ({ fetchAdminGroupAcademicYears: vi.fn(), createGroupAcademicYear: vi.fn(), updateGroupAcademicYear: vi.fn(), deleteGroupAcademicYear: vi.fn() }));
vi.mock('../api/admin-study-groups', () => ({ fetchAdminStudyGroups: vi.fn() }));
vi.mock('../api/admin-academic-periods', () => ({ fetchAdminYears: vi.fn() }));
const mock = vi.mocked(api);
const groups: AdminStudyGroup[] = [
  { id: 1, name: 'Т-1', programId: 1, studyForm: 'FULL_TIME', isActive: true },
  { id: 2, name: 'З-2', programId: 1, studyForm: 'PART_TIME', isActive: false },
];
const years = [{ id: 1, name: '2026/2027', startDate: '2026-09-01', endDate: '2027-08-31' }, { id: 2, name: '2027/2028', startDate: '2027-09-01', endDate: '2028-08-31' }];
const first = { id: 10, studyGroupId: 1, academicYearId: 1, course: 1 };
const second = { id: 11, studyGroupId: 2, academicYearId: 2, course: 3 };
const created = { id: 12, studyGroupId: 1, academicYearId: 2, course: 2 };
const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => fireEvent.click(button(name));
const change = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
async function ready() { render(<AdminGroupAcademicYears />); await screen.findByRole('table'); }
function createForm() { click('Добавить запись'); change('Учебная группа', '1'); change('Учебный год', '2'); change('Курс', '2'); }
describe('AdminGroupAcademicYears', () => {
  beforeEach(() => {
    vi.resetAllMocks(); vi.mocked(fetchAdminStudyGroups).mockResolvedValue(groups); vi.mocked(fetchAdminYears).mockResolvedValue(years);
    mock.fetchAdminGroupAcademicYears.mockResolvedValue([second, first]); mock.createGroupAcademicYear.mockResolvedValue(created);
    mock.updateGroupAcademicYear.mockResolvedValue({ ...first, course: 2 }); mock.deleteGroupAcademicYear.mockResolvedValue(undefined);
  });
  it('FE-534: показывает состояние загрузки', () => {
    mock.fetchAdminGroupAcademicYears.mockImplementation(() => new Promise(() => {})); render(<AdminGroupAcademicYears />); expect(screen.getByText('Загрузка групп по учебным годам...')).toBeInTheDocument();
  });

  it('FE-535: отображает названия, курсы и исторические неактивные группы', async () => {
    await ready(); expect(screen.getAllByRole('rowheader').map((row) => row.textContent)).toEqual(['Т-1', 'З-2 — неактивна']); expect(screen.getByText('Всего: 2. Найдено: 2.')).toBeInTheDocument();
  });

  it('FE-536: показывает пустой список', async () => {
    mock.fetchAdminGroupAcademicYears.mockResolvedValue([]); render(<AdminGroupAcademicYears />); expect(await screen.findByText('Записи не найдены.')).toBeInTheDocument();
  });

  it('FE-537: фильтрует записи по учебному году', async () => {
    await ready(); change('Фильтр по учебному году', '2'); expect(screen.queryByRole('rowheader', { name: 'Т-1' })).not.toBeInTheDocument(); expect(screen.getByRole('rowheader', { name: 'З-2 — неактивна' })).toBeInTheDocument();
  });

  it('FE-538: фильтрует по курсу', async () => {
    await ready(); change('Фильтр по курсу', '1'); expect(screen.getAllByRole('rowheader')).toHaveLength(1); expect(screen.getByRole('rowheader', { name: 'Т-1' })).toBeInTheDocument();
  });

  it('FE-539: выполняет поиск без учёта регистра', async () => {
    await ready(); change('Поиск по группе', ' т-1 '); expect(screen.getAllByRole('rowheader')).toHaveLength(1); expect(screen.getByRole('rowheader', { name: 'Т-1' })).toBeInTheDocument();
  });

  it('FE-540: предлагает для создания только активные группы', async () => {
    await ready(); click('Добавить запись'); const select = screen.getByLabelText('Учебная группа'); expect(within(select).getByRole('option', { name: 'Т-1 (ID: 1)' })).toBeInTheDocument(); expect(within(select).queryByRole('option', { name: /З-2/ })).not.toBeInTheDocument();
  });

  it('FE-541: создаёт запись и обновляет список', async () => {
    await ready(); createForm(); click('Сохранить'); expect(await screen.findByText('Запись успешно добавлена.')).toBeInTheDocument(); expect(mock.createGroupAcademicYear).toHaveBeenCalledWith({ studyGroupId: 1, academicYearId: 2, course: 2 }); expect(screen.getAllByRole('rowheader')).toHaveLength(3);
  });

  it('FE-542: проверяет обязательность группы и года', async () => {
    await ready(); click('Добавить запись'); click('Сохранить'); expect(screen.getByRole('alert')).toHaveTextContent('Выберите учебную группу и учебный год.'); expect(mock.createGroupAcademicYear).not.toHaveBeenCalled();
  });

  it('FE-543: отклоняет неположительный курс', async () => {
    await ready(); createForm(); change('Курс', '0'); click('Сохранить'); expect(screen.getByRole('alert')).toHaveTextContent('Курс должен быть положительным целым числом.'); expect(mock.createGroupAcademicYear).not.toHaveBeenCalled();
  });

  it('FE-544: редактирует курс при неизменных родителях', async () => {
    await ready(); click('Редактировать запись 10'); expect(screen.getByLabelText('Учебная группа')).toBeDisabled(); expect(screen.getByLabelText('Учебный год')).toBeDisabled(); change('Курс', '2'); click('Сохранить'); expect(await screen.findByText('Изменения успешно сохранены.')).toBeInTheDocument(); expect(mock.updateGroupAcademicYear).toHaveBeenCalledWith(10, { studyGroupId: 1, academicYearId: 1, course: 2 });
  });

  it('FE-545: позволяет отменить удаление', async () => {
    await ready(); click('Удалить запись 10'); click('Отмена'); expect(mock.deleteGroupAcademicYear).not.toHaveBeenCalled(); expect(screen.getAllByRole('rowheader')).toHaveLength(2);
  });

  it('FE-546: удаляет запись после подтверждения', async () => {
    await ready(); click('Удалить запись 10'); click('Подтвердить удаление'); expect(await screen.findByText('Запись успешно удалена.')).toBeInTheDocument(); expect(mock.deleteGroupAcademicYear).toHaveBeenCalledWith(10); expect(screen.getAllByRole('rowheader')).toHaveLength(1);
  });

  it('FE-547: отображает конфликт сохранения и сохраняет форму', async () => {
    await ready(); mock.createGroupAcademicYear.mockRejectedValue(new ApiError(409, 'Conflict')); createForm(); click('Сохранить'); expect(await screen.findByRole('alert')).toHaveTextContent('Конфликт данных'); expect(screen.getByRole('form', { name: 'Добавление записи' })).toBeInTheDocument();
  });

  it('FE-548: блокирует повторную отправку формы', async () => {
    await ready(); mock.createGroupAcademicYear.mockImplementation(() => new Promise(() => {})); createForm(); click('Сохранить'); expect(button('Сохранение...')).toBeDisabled(); fireEvent.submit(screen.getByRole('form', { name: 'Добавление записи' })); expect(mock.createGroupAcademicYear).toHaveBeenCalledTimes(1);
  });

  it('FE-549: обрабатывает истечение сеанса и повторную загрузку после сетевой ошибки', async () => {
    mock.fetchAdminGroupAcademicYears.mockRejectedValueOnce(new Error('network')); render(<AdminGroupAcademicYears />); expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось выполнить операцию'); mock.fetchAdminGroupAcademicYears.mockRejectedValueOnce(new ApiError(401, 'Unauthorized')); click('Обновить'); await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Сеанс авторизации завершён')); expect(button('Обновить')).toBeDisabled(); expect(button('Добавить запись')).toBeDisabled();
  });
});
