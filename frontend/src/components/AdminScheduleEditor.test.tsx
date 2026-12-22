import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AdminScheduleEditor } from './AdminScheduleEditor';
import { ApiError } from '../api/client';
import * as api from '../api/admin-schedules';
import * as periodApi from '../api/admin-academic-periods';
import type { AdminScheduleSummary, AdminScheduleLesson } from '../types/admin-schedule';
vi.mock('./AdminLessonEditor', () => ({ AdminLessonEditor: ({ onEditingChange }: { onEditingChange?: (editing: boolean) => void }) => <section aria-label="Управление занятиями"><button type="button" onClick={() => onEditingChange?.(true)}>Тест: открыть форму</button><button type="button" onClick={() => onEditingChange?.(false)}>Тест: закрыть форму</button></section> }));
vi.mock('../api/admin-schedules', () => ({ fetchAdminSchedules: vi.fn(), fetchAdminSchedule: vi.fn(), createAdminSchedule: vi.fn(), publishAdminSchedule: vi.fn(), copyAdminSchedule: vi.fn(), removeAdminDraft: vi.fn(), clearAdminPastWeek: vi.fn() }));
vi.mock('../api/admin-academic-periods', () => ({ fetchAdminYears: vi.fn(), fetchAdminSemesters: vi.fn(), fetchAdminWeeks: vi.fn() }));
const mock = vi.mocked(api); const periods = vi.mocked(periodApi);
const year = { id: 1, name: '2027/2028', startDate: '2027-09-01', endDate: '2028-08-31' };
const otherYear = { id: 5, name: '2028/2029', startDate: '2028-09-01', endDate: '2029-08-31' };
const semester = { id: 2, academicYearId: 1, number: 1, startDate: '2027-09-01', endDate: '2028-01-31' };
const otherSemester = { id: 6, academicYearId: 5, number: 2, startDate: '2029-02-01', endDate: '2029-08-31' };
const week = { id: 3, semesterId: 2, number: 1, startDate: '2027-09-01', endDate: '2027-09-07' };
const secondWeek = { id: 4, semesterId: 2, number: 2, startDate: '2027-09-08', endDate: '2027-09-14' };
const draft: AdminScheduleSummary = { id: 13, academicWeekId: 3, version: 3, status: 'DRAFT', createdAt: '2027-09-01T00:00:00Z', publishedAt: null, createdById: 1, publishedById: null, _count: { lessons: 0 } };
const published: AdminScheduleSummary = { ...draft, id: 12, version: 2, status: 'PUBLISHED', publishedAt: '2027-09-01T00:00:00Z', publishedById: 1, _count: { lessons: 1 } };
const archived: AdminScheduleSummary = { ...published, id: 11, version: 1, status: 'ARCHIVED' };
const lesson: AdminScheduleLesson = { id: 1, lessonDate: '2027-09-01T00:00:00Z', startTime: '1970-01-01T09:00:00Z', endTime: '1970-01-01T10:30:00Z', lessonType: 'LECTURE', discipline: { name: 'Богословие' }, teacher: { lastName: 'Иванов', firstName: 'Иван', middleName: null }, classroom: null, subgroup: { name: 'А' }, groupAcademicYear: { course: 1, studyGroup: { name: 'Т-1' } } };
function button(name: string) { return screen.getByRole('button', { name }); }
function click(name: string) { fireEvent.click(button(name)); }
function set(label: string, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }
async function ready(archiveOnly = false) { render(<AdminScheduleEditor archiveOnly={archiveOnly} />); await waitFor(() => expect(screen.getByLabelText('Учебный год')).toBeEnabled()); }
async function selectWeek(archiveOnly = false) {
  await ready(archiveOnly);
  set('Учебный год', '1');
  set('Семестр', '2');
  await act(async () => { set('Учебная неделя', '3'); });
}

describe('AdminScheduleEditor', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    periods.fetchAdminYears.mockResolvedValue([year, otherYear]); periods.fetchAdminSemesters.mockResolvedValue([semester, otherSemester]); periods.fetchAdminWeeks.mockResolvedValue([week, secondWeek]);
    mock.fetchAdminSchedules.mockResolvedValue([]); mock.fetchAdminSchedule.mockResolvedValue({ ...draft, lessons: [] }); mock.createAdminSchedule.mockResolvedValue(draft);
  });
  it('FE-560: показывает загрузку периодов и блокирует выбор', () => { periods.fetchAdminYears.mockImplementation(() => new Promise(() => {})); render(<AdminScheduleEditor />); expect(screen.getByText('Загрузка учебных периодов...')).toBeInTheDocument(); expect(screen.getByLabelText('Учебный год')).toBeDisabled(); });

  it('FE-561: загружает периоды и требует последовательный выбор', async () => { await ready(); expect(screen.getByLabelText('Семестр')).toBeDisabled(); expect(screen.getByLabelText('Учебная неделя')).toBeDisabled(); set('Учебный год', '1'); expect(screen.getByLabelText('Семестр')).toBeEnabled(); expect(screen.queryByRole('option', { name: 'Семестр 2' })).not.toBeInTheDocument(); set('Семестр', '2'); expect(screen.getByLabelText('Учебная неделя')).toBeEnabled(); expect(screen.getAllByRole('option', { name: /Неделя/ })).toHaveLength(2); expect(mock.fetchAdminSchedules).not.toHaveBeenCalled(); });

  it('FE-562: сбрасывает дочерние параметры при смене года', async () => { await selectWeek(); await screen.findByText('Версии расписания отсутствуют.'); set('Учебный год', '5'); expect(screen.getByLabelText('Семестр')).toHaveValue(''); expect(screen.getByLabelText('Учебная неделя')).toHaveValue(''); expect(screen.getByLabelText('Учебная неделя')).toBeDisabled(); expect(screen.queryByRole('region', { name: 'Версии расписания' })).not.toBeInTheDocument(); });

  it('FE-563: показывает отсутствие версий и разрешает создание', async () => { await selectWeek(); expect(await screen.findByText('Версии расписания отсутствуют.')).toBeInTheDocument(); expect(button('Создать черновик')).toBeEnabled(); expect(mock.fetchAdminSchedules).toHaveBeenCalledWith(3, expect.any(AbortSignal)); });

  it('FE-564: сортирует опубликованные и архивные версии', async () => { mock.fetchAdminSchedules.mockResolvedValue([archived, published]); await selectWeek(); await screen.findByRole('button', { name: 'Показать историю версий (1)' }); click('Показать историю версий (1)'); const table = await screen.findByRole('table'); expect(within(table).getAllByRole('rowheader').map((row) => row.textContent)).toEqual(['Версия 2', 'Версия 1']); expect(within(table).getByText('Опубликовано')).toBeInTheDocument(); expect(within(table).getByText('Архив')).toBeInTheDocument(); });

  it('FE-565: предотвращает создание второго черновика', async () => { mock.fetchAdminSchedules.mockResolvedValue([draft]); await selectWeek(); expect(await screen.findByText('Черновик уже существует. Можно открыть его в списке.')).toBeInTheDocument(); expect(button('Создать черновик')).toBeDisabled(); click('Создать черновик'); expect(mock.createAdminSchedule).not.toHaveBeenCalled(); });

  it('FE-566: создаёт черновик и открывает его', async () => { await selectWeek(); await screen.findByText('Версии расписания отсутствуют.'); click('Создать черновик'); expect(await screen.findByText('Черновик создан.')).toBeInTheDocument(); expect(await screen.findByRole('region', { name: 'Управление занятиями' })).toBeInTheDocument(); expect(mock.createAdminSchedule).toHaveBeenCalledWith(3); expect(mock.fetchAdminSchedule).toHaveBeenCalledWith(draft.id, expect.any(AbortSignal)); });

  it('FE-567: не отправляет повторное создание во время запроса', async () => { mock.createAdminSchedule.mockImplementation(() => new Promise(() => {})); await selectWeek(); await screen.findByText('Версии расписания отсутствуют.'); click('Создать черновик'); expect(button('Создание...')).toBeDisabled(); fireEvent.click(button('Создание...')); expect(mock.createAdminSchedule).toHaveBeenCalledTimes(1); expect(screen.getByLabelText('Учебный год')).toBeDisabled(); });

  it('FE-568: просматривает занятия опубликованной версии', async () => { mock.fetchAdminSchedules.mockResolvedValue([published]); mock.fetchAdminSchedule.mockResolvedValue({ ...published, lessons: [lesson] }); await selectWeek(); await screen.findByRole('button', { name: 'Открыть версию 2' }); click('Открыть версию 2'); const table = await screen.findByRole('region', { name: 'Таблица занятий' }); expect(within(table).getByText('Богословие')).toBeInTheDocument(); expect(within(table).getByText('09:00–10:30')).toBeInTheDocument(); expect(within(table).getByText('Т-1 — А (1 курс)')).toBeInTheDocument(); expect(within(table).getByText('Не назначена')).toBeInTheDocument(); expect(screen.getByText('Историческая или опубликованная версия доступна только для просмотра.')).toBeInTheDocument(); });

  it('FE-569: обрабатывает конфликт и требует обновления списка', async () => { mock.createAdminSchedule.mockRejectedValue(new ApiError(409, 'Conflict')); await selectWeek(); await screen.findByText('Версии расписания отсутствуют.'); click('Создать черновик'); expect(await screen.findByRole('alert')).toHaveTextContent('Конфликт версий'); expect(button('Создать черновик')).toBeDisabled(); mock.fetchAdminSchedules.mockResolvedValue([draft]); click('Обновить версии'); expect(await screen.findByText('Черновик уже существует. Можно открыть его в списке.')).toBeInTheDocument(); });

  it('FE-570: обрабатывает ошибку списка и повторный запрос', async () => { mock.fetchAdminSchedules.mockRejectedValueOnce(new Error('offline')); await selectWeek(); expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось выполнить операцию'); expect(button('Создать черновик')).toBeDisabled(); click('Обновить версии'); expect(await screen.findByText('Версии расписания отсутствуют.')).toBeInTheDocument(); });

  it('FE-571: обрабатывает истечение сеанса', async () => { mock.fetchAdminSchedules.mockRejectedValue(new ApiError(401, 'Unauthorized')); await selectWeek(); expect(await screen.findByRole('alert')).toHaveTextContent('Сеанс авторизации завершён'); expect(button('Создать черновик')).toBeDisabled(); expect(button('Обновить периоды')).toBeDisabled(); });

  it('FE-572: отменяет устаревшую загрузку при смене недели', async () => { let finish: (rows: AdminScheduleSummary[]) => void = () => {}; mock.fetchAdminSchedules.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; })); await selectWeek(); await waitFor(() => expect(mock.fetchAdminSchedules).toHaveBeenCalledTimes(1)); const signal = mock.fetchAdminSchedules.mock.calls[0][1]; set('Учебная неделя', '4'); await screen.findByText('Версии расписания отсутствуют.'); expect(signal?.aborted).toBe(true); await act(async () => { finish([draft]); }); await waitFor(() => expect(screen.queryByRole('button', { name: 'Открыть версию 3' })).not.toBeInTheDocument()); });

  it('FE-573: показывает ошибку загрузки детализации', async () => { mock.fetchAdminSchedules.mockResolvedValue([published]); mock.fetchAdminSchedule.mockRejectedValue(new ApiError(404, 'Missing')); await selectWeek(); await screen.findByRole('button', { name: 'Открыть версию 2' }); click('Открыть версию 2'); expect(await screen.findByRole('alert')).toHaveTextContent('Учебная неделя или версия не найдена'); expect(screen.queryByRole('region', { name: 'Таблица занятий' })).not.toBeInTheDocument(); });

  it('FE-574: позволяет повторно загрузить справочники периодов', async () => { periods.fetchAdminYears.mockRejectedValueOnce(new Error('offline')); render(<AdminScheduleEditor />); expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось выполнить операцию'); click('Обновить периоды'); await waitFor(() => expect(screen.getByLabelText('Учебный год')).toBeEnabled()); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); });

  it('FE-596: автоматически открывает управление занятиями существующего черновика', async () => { mock.fetchAdminSchedules.mockResolvedValue([draft]); await selectWeek(); expect(await screen.findByRole('region', { name: 'Управление занятиями' })).toBeInTheDocument(); expect(mock.fetchAdminSchedule).toHaveBeenCalledWith(draft.id, expect.any(AbortSignal)); expect(screen.queryByRole('button', { name: 'Управлять занятиями' })).not.toBeInTheDocument(); });
  it('FE-597: не позволяет редактировать опубликованную версию', async () => { mock.fetchAdminSchedules.mockResolvedValue([published]); mock.fetchAdminSchedule.mockResolvedValue({ ...published, lessons: [lesson] }); await selectWeek(); await screen.findByRole('button', { name: 'Открыть версию 2' }); click('Открыть версию 2'); await screen.findByRole('region', { name: 'Таблица занятий' }); expect(screen.queryByRole('button', { name: 'Управлять занятиями' })).not.toBeInTheDocument(); });

it('FE-616: переключает соседние недели в рамках семестра', async () => { await selectWeek(); await screen.findByText('Версии расписания отсутствуют.'); expect(button('Предыдущая неделя')).toBeDisabled(); await act(async () => { click('Следующая неделя'); }); await waitFor(() => expect(mock.fetchAdminSchedules).toHaveBeenCalledWith(4, expect.any(AbortSignal))); expect(screen.getByLabelText('Учебная неделя')).toHaveValue('4'); expect(button('Следующая неделя')).toBeDisabled(); });
  it('FE-657: показывает предварительный просмотр черновика и возвращает редактор', async () => {
    mock.fetchAdminSchedules.mockResolvedValue([draft]); mock.fetchAdminSchedule.mockResolvedValue({ ...draft, lessons: [lesson] });
    await selectWeek(); await screen.findByRole('region', { name: 'Управление занятиями' });
    click('Предпросмотр'); expect(screen.getByRole('region', { name: 'Таблица занятий' })).toHaveTextContent('Богословие');
    expect(screen.queryByRole('region', { name: 'Управление занятиями' })).not.toBeInTheDocument();
    click('Вернуться к редактированию'); expect(screen.getByRole('region', { name: 'Управление занятиями' })).toBeInTheDocument();
  });
  it('FE-658: отменяет публикацию при отказе от подтверждения', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
      mock.fetchAdminSchedules.mockResolvedValue([draft]); mock.fetchAdminSchedule.mockResolvedValue({ ...draft, lessons: [lesson] });
      await selectWeek(); await screen.findByRole('region', { name: 'Управление занятиями' });
      click('Опубликовать'); expect(confirm).toHaveBeenCalledTimes(1); expect(mock.publishAdminSchedule).not.toHaveBeenCalled();
    } finally { confirm.mockRestore(); }
  });
  it('FE-659: публикует черновик и обновляет состояние версии', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const next: AdminScheduleSummary = { ...draft, status: 'PUBLISHED', publishedAt: '2027-09-01T00:00:00Z', publishedById: 1, _count: { lessons: 1 } };
    try {
      mock.fetchAdminSchedules.mockResolvedValueOnce([draft]).mockResolvedValue([next]);
      mock.fetchAdminSchedule.mockResolvedValueOnce({ ...draft, lessons: [lesson] }).mockResolvedValue({ ...next, lessons: [lesson] });
      mock.publishAdminSchedule.mockResolvedValue(next);
      await selectWeek(); await screen.findByRole('region', { name: 'Управление занятиями' });
      click('Опубликовать'); expect(await screen.findByText('Расписание опубликовано.')).toBeInTheDocument();
      expect(await screen.findByRole('heading', { name: 'Версия 3 — Опубликовано' })).toBeInTheDocument();
      expect(mock.publishAdminSchedule).toHaveBeenCalledWith(draft.id);
      expect(screen.queryByRole('region', { name: 'Управление занятиями' })).not.toBeInTheDocument();
      expect(button('Внести изменения')).toBeEnabled();
    } finally { confirm.mockRestore(); }
  });
  it('FE-660: показывает отказ сервера и сохраняет доступ к черновику', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      mock.fetchAdminSchedules.mockResolvedValue([draft]); mock.fetchAdminSchedule.mockResolvedValue({ ...draft, lessons: [lesson] });
      mock.publishAdminSchedule.mockRejectedValue(new ApiError(409, 'Conflict'));
      await selectWeek(); await screen.findByRole('region', { name: 'Управление занятиями' });
      click('Опубликовать'); expect(await screen.findByRole('alert')).toHaveTextContent('Публикация отклонена');
      click('Вернуться к редактированию'); expect(screen.getByRole('region', { name: 'Управление занятиями' })).toBeInTheDocument();
    } finally { confirm.mockRestore(); }
  });
  it('FE-617: сохраняет просмотр опубликованной версии при наличии черновика', async () => { mock.fetchAdminSchedules.mockResolvedValue([draft, published]); mock.fetchAdminSchedule.mockImplementation(async (id) => id === draft.id ? { ...draft, lessons: [] } : { ...published, lessons: [lesson] }); await selectWeek(); await screen.findByRole('region', { name: 'Управление занятиями' }); click('Открыть версию 2'); await screen.findByRole('region', { name: 'Таблица занятий' }); expect(screen.queryByRole('region', { name: 'Управление занятиями' })).not.toBeInTheDocument(); });
  it('FE-663: показывает копирование из публикации на следующую неделю', async () => {
    mock.fetchAdminSchedules.mockResolvedValue([published]); await selectWeek();
    expect(await screen.findByRole('button', { name: 'Копировать на следующую неделю' })).toBeEnabled();
    expect(screen.getByText(/Следующая неделя: №2/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Копировать из недели')).not.toBeInTheDocument();
  });
  it('FE-664: копирует из текущей недели на следующую и открывает новый черновик', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const nextDraft = { ...draft, id: 20, academicWeekId: 4, version: 1, _count: { lessons: 1 } };
    try {
      mock.fetchAdminSchedules.mockImplementation(async (id) => id === 3 ? [published] : [nextDraft]);
      mock.fetchAdminSchedule.mockResolvedValue({ ...nextDraft, lessons: [lesson] });
      mock.copyAdminSchedule.mockResolvedValue(nextDraft);
      await selectWeek(); await screen.findByRole('button', { name: 'Копировать на следующую неделю' });
      click('Копировать на следующую неделю');
      expect(await screen.findByText('Расписание скопировано в черновик следующей недели.')).toBeInTheDocument();
      expect(await screen.findByRole('region', { name: 'Управление занятиями' })).toBeInTheDocument();
      expect(screen.getByLabelText('Учебная неделя')).toHaveValue('4');
      expect(mock.copyAdminSchedule).toHaveBeenCalledWith(3, 4);
      expect(mock.fetchAdminSchedule).toHaveBeenCalledWith(nextDraft.id, expect.any(AbortSignal));
      expect(mock.createAdminSchedule).not.toHaveBeenCalled(); expect(mock.publishAdminSchedule).not.toHaveBeenCalled();
    } finally { confirm.mockRestore(); }
  });
  it('FE-665: не предлагает копирование без опубликованного расписания', async () => {
    await selectWeek(); await screen.findByText('Версии расписания отсутствуют.');
    expect(screen.queryByRole('button', { name: 'Копировать на следующую неделю' })).not.toBeInTheDocument();
    expect(screen.getByText(/Для копирования на следующую неделю сначала опубликуйте/)).toBeInTheDocument();
    mock.fetchAdminSchedules.mockResolvedValue([draft]); click('Обновить версии'); await screen.findByRole('region', { name: 'Управление занятиями' });
    expect(screen.queryByRole('button', { name: 'Копировать на следующую неделю' })).not.toBeInTheDocument();
  });
  it('FE-666: блокирует повторный запрос и сохраняет исходную неделю при отказе сервера', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      let rejectCopy: (cause: Error) => void = () => {};
      mock.copyAdminSchedule.mockImplementation(() => new Promise((_resolve, reject) => { rejectCopy = reject; }));
      mock.fetchAdminSchedules.mockResolvedValue([published]); await selectWeek(); await screen.findByRole('button', { name: 'Копировать на следующую неделю' });
      click('Копировать на следующую неделю'); expect(button('Копировать на следующую неделю')).toBeDisabled();
      click('Копировать на следующую неделю'); expect(mock.copyAdminSchedule).toHaveBeenCalledTimes(1);
      await act(async () => { rejectCopy(new ApiError(409, 'Conflict')); });
      expect(await screen.findByRole('alert')).toHaveTextContent('Копирование отклонено');
      expect(screen.getByLabelText('Учебная неделя')).toHaveValue('3');
      expect(button('Копировать на следующую неделю')).toBeEnabled();
    } finally { confirm.mockRestore(); }
  });

  it('FE-689: показывает точную причину отказа копирования и сохраняет исходную неделю', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      const reason = 'В исходном расписании есть неактивные или некорректные справочные данные';
      mock.fetchAdminSchedules.mockResolvedValue([published]);
      mock.copyAdminSchedule.mockRejectedValue(new ApiError(409, 'Conflict', reason));
      await selectWeek(); await screen.findByRole('button', { name: 'Копировать на следующую неделю' });
      click('Копировать на следующую неделю');
      expect(await screen.findByRole('alert')).toHaveTextContent(`Копирование отклонено: ${reason}.`);
      expect(screen.getByLabelText('Учебная неделя')).toHaveValue('3');
      expect(button('Копировать на следующую неделю')).toBeEnabled();
    } finally { confirm.mockRestore(); }
  });
  it('FE-690: показывает точную причину отказа публикации и сохраняет черновик', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      const reason = 'В черновике есть неактивные или некорректные справочные данные';
      mock.fetchAdminSchedules.mockResolvedValue([draft]);
      mock.fetchAdminSchedule.mockResolvedValue({ ...draft, lessons: [lesson] });
      mock.publishAdminSchedule.mockRejectedValue(new ApiError(409, 'Conflict', reason));
      await selectWeek(); await screen.findByRole('region', { name: 'Управление занятиями' });
      click('Опубликовать');
      expect(await screen.findByRole('alert')).toHaveTextContent(`Публикация отклонена: ${reason}.`);
      click('Вернуться к редактированию');
      expect(screen.getByRole('region', { name: 'Управление занятиями' })).toBeInTheDocument();
    } finally { confirm.mockRestore(); }
  });
  it('FE-691: не выводит неизвестные детали ответа сервера в интерфейсе', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      mock.fetchAdminSchedules.mockResolvedValue([published]);
      mock.copyAdminSchedule.mockRejectedValue(new ApiError(409, 'Conflict', 'unknown internal detail'));
      await selectWeek(); await screen.findByRole('button', { name: 'Копировать на следующую неделю' });
      click('Копировать на следующую неделю');
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Копирование отклонено');
      expect(alert).not.toHaveTextContent('unknown internal detail');
    } finally { confirm.mockRestore(); }
  });

  it('FE-669: скрывает архив по умолчанию и раскрывает историю с датой публикации', async () => {
    mock.fetchAdminSchedules.mockResolvedValue([archived, published]); await selectWeek();
    await screen.findByRole('button', { name: 'Показать историю версий (1)' });
    expect(screen.queryByRole('button', { name: 'Открыть версию 1' })).not.toBeInTheDocument();
    click('Показать историю версий (1)'); expect(button('Открыть версию 1')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Дата публикации' })).toBeInTheDocument();
    click('Скрыть историю версий (1)'); expect(screen.queryByRole('button', { name: 'Открыть версию 1' })).not.toBeInTheDocument();
  });
  it('FE-670: не удаляет черновик при отказе от подтверждения', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
      mock.fetchAdminSchedules.mockResolvedValue([draft]); await selectWeek(); await screen.findByRole('region', { name: 'Управление занятиями' });
      click('Отменить черновик'); expect(confirm).toHaveBeenCalledTimes(1); expect(mock.removeAdminDraft).not.toHaveBeenCalled();
    } finally { confirm.mockRestore(); }
  });
  it('FE-671: удаляет черновик и сохраняет действующую публикацию в списке', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      mock.fetchAdminSchedules.mockResolvedValueOnce([draft, published]).mockResolvedValue([published]);
      mock.removeAdminDraft.mockResolvedValue(undefined);
      await selectWeek(); await screen.findByRole('region', { name: 'Управление занятиями' });
      click('Отменить черновик'); expect(await screen.findByText('Черновик удалён.')).toBeInTheDocument();
      await screen.findByRole('button', { name: 'Открыть версию 2' });
      expect(mock.removeAdminDraft).toHaveBeenCalledWith(draft.id);
      expect(screen.queryByRole('button', { name: 'Открыть версию 3' })).not.toBeInTheDocument();
    } finally { confirm.mockRestore(); }
  });
  it('FE-672: очищает только выбранную завершившуюся неделю после подтверждения', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      periods.fetchAdminWeeks.mockResolvedValue([{ ...week, startDate: '2000-09-01', endDate: '2000-09-07' }, secondWeek]);
      mock.fetchAdminSchedules.mockResolvedValueOnce([archived, published]).mockResolvedValue([]); mock.clearAdminPastWeek.mockResolvedValue(undefined);
      await selectWeek(); await screen.findByRole('button', { name: 'Удалить расписание недели' }); click('Удалить расписание недели');
      expect(await screen.findByText('Расписание недели удалено.')).toBeInTheDocument();
      expect(await screen.findByText('Версии расписания отсутствуют.')).toBeInTheDocument();
      expect(mock.clearAdminPastWeek).toHaveBeenCalledWith(3);
    } finally { confirm.mockRestore(); }
  });
  it('FE-673: защищает будущую неделю и показывает отказ сервера при очистке прошлой', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      periods.fetchAdminWeeks.mockResolvedValue([{ ...week, startDate: '9998-09-01', endDate: '9998-09-07' }, { ...secondWeek, startDate: '2000-09-01', endDate: '2000-09-07' }]);
      mock.fetchAdminSchedules.mockResolvedValue([published]); mock.clearAdminPastWeek.mockRejectedValue(new ApiError(409, 'Conflict'));
      await selectWeek(); await screen.findByRole('button', { name: 'Открыть версию 2' });
      expect(screen.queryByRole('button', { name: 'Удалить расписание недели' })).not.toBeInTheDocument();
      await act(async () => { set('Учебная неделя', '4'); });
      click('Удалить расписание недели'); expect(await screen.findByRole('alert')).toHaveTextContent('Удаление отклонено');
      expect(mock.clearAdminPastWeek).toHaveBeenCalledWith(4);
    } finally { confirm.mockRestore(); }
  });
  it('FE-675: показывает недоступную историю и объясняет необходимость публикации', async () => {
    await selectWeek(); await screen.findByText('Версии расписания отсутствуют.');
    expect(button('Показать историю версий (0)')).toBeDisabled();
    expect(screen.getByText(/История появится после повторной публикации/)).toBeInTheDocument();
    expect(screen.getByText(/Для копирования на следующую неделю сначала опубликуйте/)).toBeInTheDocument();
  });
  it('FE-676: архив текущей или будущей недели показывает только предыдущие версии', async () => {
    periods.fetchAdminWeeks.mockResolvedValue([{ ...week, startDate: '9998-09-01', endDate: '9998-09-07' }, secondWeek]);
    mock.fetchAdminSchedules.mockResolvedValue([draft, published, archived]);
    mock.fetchAdminSchedule.mockResolvedValue({ ...archived, lessons: [lesson] });
    await selectWeek(true); await screen.findByRole('button', { name: 'Открыть версию 1' });
    expect(screen.queryByRole('button', { name: 'Открыть версию 2' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Открыть версию 3' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Копировать на следующую неделю' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Удалить расписание недели' })).not.toBeInTheDocument();
    expect(mock.fetchAdminSchedule).not.toHaveBeenCalled();
    click('Открыть версию 1'); expect(await screen.findByRole('region', { name: 'Таблица занятий' })).toHaveTextContent('Богословие');
    expect(screen.queryByRole('region', { name: 'Управление занятиями' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Опубликовать' })).not.toBeInTheDocument();
  });
  it('FE-677: архив прошлой недели показывает публикацию и предыдущие версии без черновика', async () => {
    periods.fetchAdminWeeks.mockResolvedValue([{ ...week, startDate: '2000-09-01', endDate: '2000-09-07' }, secondWeek]);
    mock.fetchAdminSchedules.mockResolvedValue([draft, published, archived]);
    await selectWeek(true); await screen.findByRole('button', { name: 'Открыть версию 2' });
    expect(button('Открыть версию 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Открыть версию 3' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Отменить черновик' })).not.toBeInTheDocument();
    expect(button('Удалить расписание недели')).toBeEnabled();
  });
  it('FE-678: очищает завершившуюся неделю из архива и показывает пустое состояние', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      periods.fetchAdminWeeks.mockResolvedValue([{ ...week, startDate: '2000-09-01', endDate: '2000-09-07' }, secondWeek]);
      mock.fetchAdminSchedules.mockResolvedValueOnce([published, archived]).mockResolvedValue([]);
      mock.clearAdminPastWeek.mockResolvedValue(undefined);
      await selectWeek(true); await screen.findByRole('button', { name: 'Удалить расписание недели' });
      click('Удалить расписание недели'); expect(await screen.findByText('Архивные расписания отсутствуют.')).toBeInTheDocument();
      expect(mock.clearAdminPastWeek).toHaveBeenCalledWith(3);
    } finally { confirm.mockRestore(); }
  });
  it('FE-681: сохраняет форму от потери при смене недели, просмотре и публикации', async () => {
    mock.fetchAdminSchedules.mockResolvedValue([draft]);
    mock.fetchAdminSchedule.mockResolvedValue({ ...draft, lessons: [lesson] });
    await selectWeek(); await screen.findByRole('region', { name: 'Управление занятиями' });
    click('Тест: открыть форму');
    expect(screen.getByLabelText('Учебная неделя')).toBeDisabled();
    expect(button('Следующая неделя')).toBeDisabled();
    expect(button('Предпросмотр')).toBeDisabled();
    expect(button('Опубликовать')).toBeDisabled();
    expect(button('Отменить черновик')).toBeDisabled();
    expect(button('Обновить периоды')).toBeDisabled();
    click('Тест: закрыть форму');
    expect(screen.getByLabelText('Учебная неделя')).toBeEnabled();
    expect(button('Опубликовать')).toBeEnabled();
  });
  it('FE-683: не копирует при отказе от подтверждения', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
      mock.fetchAdminSchedules.mockResolvedValue([published]); await selectWeek(); await screen.findByRole('button', { name: 'Копировать на следующую неделю' });
      click('Копировать на следующую неделю'); expect(confirm).toHaveBeenCalledTimes(1); expect(mock.copyAdminSchedule).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Учебная неделя')).toHaveValue('3');
    } finally { confirm.mockRestore(); }
  });
  it('FE-684: не копирует с последней недели семестра', async () => {
    periods.fetchAdminWeeks.mockResolvedValue([week, { ...secondWeek, semesterId: otherSemester.id }]);
    mock.fetchAdminSchedules.mockResolvedValue([published]); await selectWeek();
    expect(await screen.findByRole('button', { name: 'Копировать на следующую неделю' })).toBeDisabled();
    expect(screen.getByText(/Следующей учебной недели в этом семестре нет/)).toBeInTheDocument();
    expect(mock.copyAdminSchedule).not.toHaveBeenCalled();
  });
  it('FE-685: блокирует копирование при незавершённой форме занятия', async () => {
    mock.fetchAdminSchedules.mockResolvedValue([draft, published]);
    mock.fetchAdminSchedule.mockResolvedValue({ ...draft, lessons: [lesson] });
    await selectWeek(); await screen.findByRole('region', { name: 'Управление занятиями' });
    expect(button('Копировать на следующую неделю')).toBeEnabled();
    click('Тест: открыть форму'); expect(button('Копировать на следующую неделю')).toBeDisabled();
    click('Тест: закрыть форму'); expect(button('Копировать на следующую неделю')).toBeEnabled();
    expect(mock.copyAdminSchedule).not.toHaveBeenCalled();
  });
});
