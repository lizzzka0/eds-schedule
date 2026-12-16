import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AdminAcademicPeriods } from './AdminAcademicPeriods';
import { ApiError } from '../api/client';
import * as api from '../api/admin-academic-periods';
import type { AdminAcademicYear, AdminSemester, AdminAcademicWeek } from '../types/admin-academic-period';
vi.mock('../api/admin-academic-periods', () => ({
  fetchAdminYears: vi.fn(), fetchAdminSemesters: vi.fn(), fetchAdminWeeks: vi.fn(),
  createYear: vi.fn(), updateYear: vi.fn(), deleteYear: vi.fn(),
  createSemester: vi.fn(), updateSemester: vi.fn(), deleteSemester: vi.fn(),
  createWeek: vi.fn(), updateWeek: vi.fn(), deleteWeek: vi.fn(),
}));
const mock = vi.mocked(api);
const year: AdminAcademicYear = { id: 1, name: '2027/2028', startDate: '2027-09-01', endDate: '2028-08-31' };
const otherYear: AdminAcademicYear = { id: 4, name: '2028/2029', startDate: '2028-09-01', endDate: '2029-08-31' };
const semester: AdminSemester = { id: 2, academicYearId: 1, number: 1, startDate: '2027-09-01', endDate: '2028-01-31' };
const week: AdminAcademicWeek = { id: 3, semesterId: 2, number: 1, startDate: '2027-09-01', endDate: '2027-09-07' };
const newYear: AdminAcademicYear = { id: 8, name: '2029/2030', startDate: '2029-09-01', endDate: '2030-08-31' };
function button(name: string) {
  return screen.getByRole('button', { name });
}
function click(name: string) { fireEvent.click(button(name)); }
function set(label: string, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }
async function ready() { render(<AdminAcademicPeriods />); await screen.findByRole('table'); }
function dates(start: string, end: string) { set('Дата начала', start); set('Дата окончания', end); }
function createYearForm() { click('Добавить учебный год'); set('Наименование учебного года', newYear.name); dates(newYear.startDate, newYear.endDate); }
function openKind(name: string) { fireEvent.click(within(screen.getByRole('navigation', { name: 'Виды учебных периодов' })).getByRole('button', { name })); }
function openDelete(name: string) { click(`Удалить ${name}`); }

describe('AdminAcademicPeriods', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.fetchAdminYears.mockResolvedValue([otherYear, year]); mock.fetchAdminSemesters.mockResolvedValue([semester]); mock.fetchAdminWeeks.mockResolvedValue([week]);
    mock.createYear.mockResolvedValue(newYear); mock.updateYear.mockResolvedValue(year); mock.deleteYear.mockResolvedValue(undefined);
    mock.createSemester.mockResolvedValue(semester); mock.updateSemester.mockResolvedValue(semester); mock.deleteSemester.mockResolvedValue(undefined);
    mock.createWeek.mockResolvedValue(week); mock.updateWeek.mockResolvedValue(week); mock.deleteWeek.mockResolvedValue(undefined);
  });
  it('FE-496: показывает загрузку', () => {
    mock.fetchAdminYears.mockImplementation(() => new Promise(() => {})); render(<AdminAcademicPeriods />); expect(screen.getByText('Загрузка учебных периодов...')).toBeInTheDocument();
  });

  it('FE-497: отображает годы в хронологическом порядке', async () => {
    await ready(); const rows = screen.getAllByRole('rowheader'); expect(rows.map((row) => row.textContent)).toEqual([year.name, otherYear.name]);
  });

  it('FE-498: переключает три вида периодов', async () => {
    await ready(); openKind('Семестры'); expect(screen.getByRole('rowheader', { name: 'Семестр 1 (2027/2028)' })).toBeInTheDocument(); openKind('Учебные недели'); expect(screen.getByRole('rowheader', { name: 'Неделя 1 — Семестр 1 (2027/2028)' })).toBeInTheDocument(); openKind('Учебные годы'); expect(screen.getByRole('rowheader', { name: year.name })).toBeInTheDocument();
  });

  it('FE-499: выполняет поиск по названию', async () => {
    await ready(); set('Поиск периода', '2028/2029'); expect(screen.queryByRole('rowheader', { name: year.name })).not.toBeInTheDocument(); expect(screen.getByRole('rowheader', { name: otherYear.name })).toBeInTheDocument();
  });

  it('FE-500: фильтрует семестры по году', async () => {
    await ready(); openKind('Семестры'); set('Фильтр по родителю', String(otherYear.id)); expect(screen.getByText('Учебные периоды не найдены.')).toBeInTheDocument(); set('Фильтр по родителю', String(year.id)); expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('FE-501: создаёт учебный год', async () => {
    await ready(); createYearForm(); click('Сохранить'); await screen.findByRole('rowheader', { name: newYear.name }); expect(mock.createYear).toHaveBeenCalledWith({ name: newYear.name, startDate: newYear.startDate, endDate: newYear.endDate });
  });

  it('FE-502: не отправляет неверное название года', async () => {
    await ready(); createYearForm(); set('Наименование учебного года', '2029/2031'); click('Сохранить'); expect(screen.getByRole('alert')).toHaveTextContent('двум последовательным годам'); expect(mock.createYear).not.toHaveBeenCalled();
  });

  it('FE-503: не отправляет обратный диапазон дат', async () => {
    await ready(); createYearForm(); dates('2029-10-01', '2029-09-01'); click('Сохранить'); expect(screen.getByRole('alert')).toHaveTextContent('корректный диапазон'); expect(mock.createYear).not.toHaveBeenCalled();
  });

  it('FE-504: создаёт семестр с выбранным родителем', async () => {
    await ready(); openKind('Семестры'); click('Добавить семестр'); set('Родительский период', '1'); set('Номер периода', '2'); dates('2028-02-01', '2028-08-31'); mock.createSemester.mockResolvedValue({ id: 9, academicYearId: 1, number: 2, startDate: '2028-02-01', endDate: '2028-08-31' }); click('Сохранить'); await screen.findByRole('rowheader', { name: 'Семестр 2 (2027/2028)' }); expect(mock.createSemester).toHaveBeenCalledWith({ academicYearId: 1, number: 2, startDate: '2028-02-01', endDate: '2028-08-31' });
  });

  it('FE-505: проверяет обязательность родителя', async () => {
    await ready(); openKind('Семестры'); click('Добавить семестр'); set('Номер периода', '2'); dates('2028-02-01', '2028-08-31'); click('Сохранить'); expect(screen.getByRole('alert')).toHaveTextContent('Выберите родительский период'); expect(mock.createSemester).not.toHaveBeenCalled();
  });

  it('FE-506: проверяет границы семестра', async () => {
    await ready(); openKind('Семестры'); click('Добавить семестр'); set('Родительский период', '1'); set('Номер периода', '2'); dates('2028-08-01', '2028-09-01'); click('Сохранить'); expect(screen.getByRole('alert')).toHaveTextContent('в пределах родительского'); expect(mock.createSemester).not.toHaveBeenCalled();
  });

  it('FE-507: создаёт учебную неделю', async () => {
    await ready(); openKind('Учебные недели'); click('Добавить учебную неделю'); set('Родительский период', '2'); set('Номер периода', '2'); dates('2027-09-08', '2027-09-14'); mock.createWeek.mockResolvedValue({ id: 9, semesterId: 2, number: 2, startDate: '2027-09-08', endDate: '2027-09-14' }); click('Сохранить'); await screen.findByRole('rowheader', { name: 'Неделя 2 — Семестр 1 (2027/2028)' }); expect(mock.createWeek).toHaveBeenCalledWith({ semesterId: 2, number: 2, startDate: '2027-09-08', endDate: '2027-09-14' });
  });

  it('FE-508: запрещает нулевой номер недели', async () => {
    await ready(); openKind('Учебные недели'); click('Добавить учебную неделю'); set('Родительский период', '2'); set('Номер периода', '0'); dates('2027-09-08', '2027-09-14'); click('Сохранить'); expect(screen.getByRole('alert')).toHaveTextContent('положительный целый номер'); expect(mock.createWeek).not.toHaveBeenCalled();
  });

  it('FE-509: блокирует изменение родителя существующего семестра', async () => {
    await ready(); openKind('Семестры'); click('Редактировать Семестр 1 (2027/2028)'); expect(screen.getByLabelText('Родительский период')).toBeDisabled(); expect(screen.getByLabelText('Номер периода')).toHaveValue(1);
  });

  it('FE-510: редактирует учебную неделю', async () => {
    await ready(); openKind('Учебные недели'); click('Редактировать Неделя 1 — Семестр 1 (2027/2028)'); set('Дата окончания', '2027-09-06'); mock.updateWeek.mockResolvedValue({ ...week, endDate: '2027-09-06' }); click('Сохранить'); await screen.findByText('2027-09-06'); expect(mock.updateWeek).toHaveBeenCalledWith(week.id, { semesterId: 2, number: 1, startDate: week.startDate, endDate: '2027-09-06' });
  });

  it('FE-511: отменяет редактирование', async () => {
    await ready(); click(`Редактировать ${year.name}`); click('Отмена'); expect(screen.queryByLabelText('Наименование учебного года')).not.toBeInTheDocument(); expect(mock.updateYear).not.toHaveBeenCalled();
  });

  it('FE-512: подтверждает удаление', async () => {
    await ready(); openDelete(year.name); expect(screen.getByRole('group', { name: 'Подтверждение удаления' })).toBeInTheDocument(); click('Подтвердить удаление'); await waitFor(() => expect(screen.queryByRole('rowheader', { name: year.name })).not.toBeInTheDocument()); expect(mock.deleteYear).toHaveBeenCalledWith(year.id);
  });

  it('FE-513: отменяет удаление', async () => {
    await ready(); openDelete(year.name); click('Отмена'); expect(mock.deleteYear).not.toHaveBeenCalled(); expect(screen.getByRole('rowheader', { name: year.name })).toBeInTheDocument();
  });

  it('FE-514: обрабатывает запрет удаления связанных периодов', async () => {
    await ready(); mock.deleteYear.mockRejectedValue(new ApiError(409, 'Conflict')); openDelete(year.name); click('Подтвердить удаление'); expect(await screen.findByRole('alert')).toHaveTextContent('Нельзя удалить период'); expect(screen.getByRole('rowheader', { name: year.name })).toBeInTheDocument();
  });

  it('FE-515: обрабатывает конфликт при сохранении', async () => {
    await ready(); mock.createYear.mockRejectedValue(new ApiError(409, 'Conflict')); createYearForm(); click('Сохранить'); expect(await screen.findByRole('alert')).toHaveTextContent('Конфликт данных'); expect(screen.getByLabelText('Наименование учебного года')).toHaveValue(newYear.name);
  });

  it('FE-516: обрабатывает истечение сеанса', async () => {
    await ready(); mock.createYear.mockRejectedValue(new ApiError(401, 'Expired')); createYearForm(); click('Сохранить'); expect(await screen.findByRole('alert')).toHaveTextContent('Сеанс авторизации завершён'); expect(button('Сохранить')).toBeDisabled();
  });

  it('FE-517: повторяет загрузку после ошибки', async () => {
    mock.fetchAdminYears.mockRejectedValueOnce(new Error('Network')); render(<AdminAcademicPeriods />); await screen.findByRole('alert'); click('Повторить загрузку'); await screen.findByRole('table'); expect(mock.fetchAdminYears).toHaveBeenCalledTimes(2);
  });

  it('FE-518: предотвращает повторную отправку', async () => {
    await ready(); mock.createYear.mockImplementation(() => new Promise(() => {})); createYearForm(); click('Сохранить'); expect(button('Сохранение...')).toBeDisabled(); fireEvent.click(button('Сохранение...')); expect(mock.createYear).toHaveBeenCalledTimes(1);
  });

  it('FE-519: отменяет запрос при размонтировании', () => {
    mock.fetchAdminYears.mockImplementation(() => new Promise(() => {})); const { unmount } = render(<AdminAcademicPeriods />); const signal = mock.fetchAdminYears.mock.calls[0][0]; expect(signal?.aborted).toBe(false); unmount(); expect(signal?.aborted).toBe(true);
  });

  it('FE-520: не позволяет создать семестр без учебных годов', async () => {
    mock.fetchAdminYears.mockResolvedValue([]); render(<AdminAcademicPeriods />); await screen.findByText('Учебные периоды не найдены.'); openKind('Семестры'); expect(button('Добавить семестр')).toBeDisabled(); expect(screen.getByText('Сначала создайте родительский период.')).toBeInTheDocument();
  });

  it('FE-679: различает действия редактирования, удаления и подтверждения', async () => {
    await ready(); openKind('Учебные недели');
    expect(button('Редактировать Неделя 1 — Семестр 1 (2027/2028)')).toHaveClass('classrooms-manager__secondary');
    const remove = button('Удалить Неделя 1 — Семестр 1 (2027/2028)');
    expect(remove).toHaveClass('classrooms-manager__danger');
    fireEvent.click(remove);
    expect(button('Подтвердить удаление')).toHaveClass('classrooms-manager__danger');
    expect(mock.deleteWeek).not.toHaveBeenCalled();
  });
});
