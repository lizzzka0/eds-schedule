import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError } from '../api/client';
import { fetchAdminLessonContext, createAdminLesson, updateAdminLesson, deleteAdminLesson } from '../api/admin-lessons';
import type { AdminEditableLesson, AdminLessonContext, AdminLessonInput } from '../types/admin-lesson';
import type { AdminLessonType } from '../types/admin-schedule';
import { AdminLessonWeekGrid } from './AdminLessonWeekGrid';
import { AdminLessonLoad } from './AdminLessonLoad';
import { AdminLessonConflicts } from './AdminLessonConflicts';
import { lessonConflictTitle } from './lesson-conflict-title';
import { conflictLabels, findLessonConflicts, proposedConflicts } from './lesson-conflicts';
import { ACADEMIC_MINUTES, GRID_KEY, LIMIT_KEY, durationMinutes, formatAcademicHours, limitKey, projectedMinutes, readGridSlots, readWeeklyLimits, writeEditorSetting } from './lesson-editor-settings';
import { filterLessons } from './lesson-week-grid';
import type { LessonSlot, ScheduleView } from './lesson-week-grid';
import './AdminLessonEditor.css';

const types: Record<AdminLessonType, string> = { LECTURE: 'Лекция', SEMINAR: 'Семинар', PRACTICAL: 'Практическое занятие', CONSULTATION: 'Консультация', EXAM: 'Экзамен', CREDIT: 'Зачёт' };
const time = (value: string) => value.slice(11, 16);
const date = (value: string) => value.slice(0, 10);
const teacherName = (row: AdminLessonContext['teachers'][number]) => [row.lastName, row.firstName, row.middleName].filter(Boolean).join(' ');
interface Props { scheduleId: number; onChanged: () => void; onBusyChange: (busy: boolean) => void; onExpired: () => void; onEditingChange?: (editing: boolean) => void }
interface Form { id: number | null; group: string; subgroup: string; teacher: string; discipline: string; classroom: string; day: string; start: string; end: string; type: AdminLessonType }
function errorMessage(cause: unknown) {
  if (cause instanceof ApiError) {
    if (cause.status === 401) return 'Сеанс авторизации завершён. Войдите повторно.';
    if (cause.status === 403) return 'Операция запрещена сервером.';
    if (cause.status === 404) return 'Занятие или связанная запись не найдены. Обновите данные.';
    if (cause.status === 409) return 'Операция отклонена: проверьте статус версии, даты и активность справочников. Обновите данные.';
    if (cause.status === 400) return 'Проверьте введённые данные занятия.';
  }
  return 'Не удалось выполнить операцию. Проверьте подключение.';
}
export function AdminLessonEditor({ scheduleId, onChanged, onBusyChange, onExpired, onEditingChange }: Props) {
  const [context, setContext] = useState<AdminLessonContext | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [target, setTarget] = useState<AdminEditableLesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [view, setView] = useState<ScheduleView>('group');
  const [resource, setResource] = useState('');
  const [gridPage, setGridPage] = useState('');
  const [shortcuts, setShortcuts] = useState(readGridSlots);
  const [limits, setLimits] = useState(readWeeklyLimits);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [teacherSearch, setTeacherSearch] = useState('');
  const [disciplineSearch, setDisciplineSearch] = useState('');
  const [roomSearch, setRoomSearch] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const formOpen = form !== null;
  const editing = Boolean(form || target);
  useEffect(() => {
    onEditingChange?.(editing);
    return () => onEditingChange?.(false);
  }, [editing, onEditingChange]);
  useEffect(() => { if (formOpen) formRef.current?.querySelector<HTMLInputElement>('input[type="date"]')?.focus(); }, [formOpen]);
  const busy = useRef(false);
  const mounted = useRef(false);
  const expiredCallback = useRef(onExpired);
  useEffect(() => { expiredCallback.current = onExpired; }, [onExpired]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try { const data = await fetchAdminLessonContext(scheduleId, controller.signal); if (!controller.signal.aborted) setContext(data); }
      catch (cause) { if (controller.signal.aborted) return; setError(errorMessage(cause)); if (cause instanceof ApiError && cause.status === 401) { setExpired(true); expiredCallback.current(); } }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [scheduleId, revision]);
  const blocked = loading || saving || expired;
  const group = context?.groups.find((item) => String(item.id) === form?.group);
  const subgroups = context?.subgroups.filter((item) => item.studyGroupId === group?.studyGroupId) ?? [];
  function reload() { setContext(null); setLoading(true); setError(null); setRevision((value) => value + 1); }
  const defaultGroup = context?.groups.find((item) => item.studyGroup.isActive);
  const selectedResource = resource || (view === 'group' && defaultGroup ? String(defaultGroup.id) : 'all');
  const visibleLessons = filterLessons(context?.lessons ?? [], view, selectedResource);
  const page = context && gridPage >= context.startDate && gridPage <= context.endDate ? gridPage : context?.startDate ?? '';
  const controlsBlocked = blocked || Boolean(form || target);
  const formMinutes = form ? durationMinutes(form.start, form.end) : 0;
  const conflicts = context?.conflicts ?? findLessonConflicts(context?.lessons ?? []);
  const conflictIds = new Set(conflicts.flatMap((item) => [item.lessonId, item.otherLessonId]));
  const prospective = context && form && formMinutes > 0 && form.day >= context.startDate && form.day <= context.endDate
    ? proposedConflicts(context.lessons, { scheduleId, lessonDate: form.day, startTime: form.start, endTime: form.end,
      groupAcademicYearId: Number(form.group), subgroupId: form.subgroup ? Number(form.subgroup) : null,
      teacherId: Number(form.teacher), classroomId: form.classroom ? Number(form.classroom) : null }, form.id)
    : [];
  const formLimit = form ? limits[limitKey(form.group, form.discipline)] : undefined;
  const projected = context && form && form.group && form.discipline && formMinutes > 0 && form.day >= context.startDate && form.day <= context.endDate
    ? projectedMinutes(context.lessons, form.group, form.discipline, form.id, form.start, form.end) : null;
  function changeShortcuts(value: LessonSlot[]) {
    setShortcuts(value);
    setSettingsNotice(writeEditorSetting(GRID_KEY, value) ? 'Время сетки сохранено в этом браузере.' : 'Время сетки изменено, но браузер не сохранил настройки.');
  }
  function changeLimit(key: string, value: number | undefined) {
    const next = { ...limits };
    if (value === undefined) delete next[key]; else next[key] = value;
    setLimits(next);
    if (!writeEditorSetting(LIMIT_KEY, next)) setSettingsNotice('Лимиты изменены, но браузер не сохранил настройки.');
    else setSettingsNotice(null);
  }
  const match = (label: string, query: string) => label.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'));
  function resetSearch() { setTeacherSearch(''); setDisciplineSearch(''); setRoomSearch(''); }
  function openCreate(day?: string, slot?: LessonSlot) {
    if (!context) return;
    setError(null); setNotice(null); resetSearch();
    const id = selectedResource === 'all' ? '' : selectedResource;
    setForm({ id: null, group: view === 'group' && context.groups.some((item) => String(item.id) === id && item.studyGroup.isActive) ? id : '', subgroup: '',
      teacher: view === 'teacher' && context.teachers.some((item) => String(item.id) === id && item.isActive) ? id : '', discipline: '',
      classroom: view === 'classroom' && context.classrooms.some((item) => String(item.id) === id && item.isActive) ? id : '',
      day: day ?? page, start: slot?.start ?? shortcuts[0]?.start ?? '09:00', end: slot?.end ?? shortcuts[0]?.end ?? '10:30', type: 'LECTURE' });
  }
  function openEdit(row: AdminEditableLesson) { setError(null); setNotice(null); resetSearch(); setForm({ id: row.id, group: String(row.groupAcademicYearId), subgroup: row.subgroupId === null ? '' : String(row.subgroupId), teacher: String(row.teacherId), discipline: String(row.disciplineId), classroom: row.classroomId === null ? '' : String(row.classroomId), day: date(row.lessonDate), start: time(row.startTime), end: time(row.endTime), type: row.lessonType }); }
  function change(update: Partial<Form>) { setForm((previous) => previous ? { ...previous, ...update } : null); }
  async function runWrite(operation: () => Promise<unknown>, success: string) {
    if (blocked || busy.current) return;
    busy.current = true; setSaving(true); onBusyChange(true); setError(null); setNotice(null);
    try { await operation(); if (!mounted.current) return; setForm(null); setTarget(null); setNotice(success); reload(); onChanged(); }
    catch (cause) { if (!mounted.current) return; setError(errorMessage(cause)); if (cause instanceof ApiError && cause.status === 401) { setExpired(true); onExpired(); } }
    finally { busy.current = false; if (mounted.current) setSaving(false); onBusyChange(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!context || !form || blocked) return;
    if (!group?.studyGroup.isActive || !context.teachers.some((item) => String(item.id) === form.teacher && item.isActive) || !context.disciplines.some((item) => String(item.id) === form.discipline && item.isActive) || (form.subgroup && !subgroups.some((item) => String(item.id) === form.subgroup && item.isActive)) || (form.classroom && !context.classrooms.some((item) => String(item.id) === form.classroom && item.isActive))) { setError('Выберите действующие справочные записи.'); return; }
    if (!form.day || form.day < context.startDate || form.day > context.endDate || !form.start || !form.end || form.start >= form.end) { setError('Проверьте дату недели и время начала и окончания.'); return; }
    const data: AdminLessonInput = { groupAcademicYearId: Number(form.group), subgroupId: form.subgroup ? Number(form.subgroup) : null, teacherId: Number(form.teacher), disciplineId: Number(form.discipline), classroomId: form.classroom ? Number(form.classroom) : null, lessonDate: form.day, startTime: form.start, endTime: form.end, lessonType: form.type };
    const id = form.id;
    await runWrite(() => id === null ? createAdminLesson(scheduleId, data) : updateAdminLesson(scheduleId, id, data), 'Занятие сохранено.');
  }
  return <section className="lesson-editor" aria-label="Управление занятиями">
    <h4>Конструктор расписания</h4><p>Выберите группу, преподавателя или аудиторию. Пересечения проверяются автоматически по всему черновику.</p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <div className="classrooms-manager__actions"><button type="button" disabled={blocked || !context || Boolean(form || target)} onClick={() => openCreate()}>Добавить занятие</button><button type="button" className="classrooms-manager__secondary" disabled={blocked || Boolean(form || target)} onClick={reload}>Обновить занятия</button></div>
    {context && <div className="lesson-week__toolbar">
      <div className="classrooms-manager__actions" role="group" aria-label="Вид редактора">
        <button type="button" aria-pressed={layout === 'grid'} disabled={controlsBlocked} onClick={() => setLayout('grid')}>Сетка недели</button>
        <button type="button" aria-pressed={layout === 'list'} disabled={controlsBlocked} onClick={() => setLayout('list')}>Список занятий</button>
      </div>
      <label>Режим просмотра<select value={view} disabled={controlsBlocked} onChange={(event) => { setView(event.target.value as ScheduleView); setResource(''); }}><option value="group">По группе</option><option value="teacher">По преподавателю</option><option value="classroom">По аудитории</option></select></label>
      <label>{view === 'group' ? 'Группа в расписании' : view === 'teacher' ? 'Преподаватель в расписании' : 'Аудитория в расписании'}<select value={selectedResource} disabled={controlsBlocked} onChange={(event) => setResource(event.target.value)}><option value="all">Все</option>
        {view === 'group' ? context.groups.map((item) => <option key={item.id} value={item.id}>{item.studyGroup.name} ({item.course} курс){item.studyGroup.isActive ? '' : ' — неактивна'}</option>) : view === 'teacher' ? context.teachers.map((item) => <option key={item.id} value={item.id}>{teacherName(item)}{item.isActive ? '' : ' — неактивен'}</option>) : context.classrooms.map((item) => <option key={item.id} value={item.id}>{item.number}{item.isActive ? '' : ' — неактивна'}</option>)}
      </select></label>
      <span role="status">Занятий в выбранном представлении: {visibleLessons.length}</span>
    </div>}
    {settingsNotice && <p role="status">{settingsNotice}</p>}
    {context && <AdminLessonConflicts context={context} conflicts={conflicts} blocked={controlsBlocked} onEdit={openEdit} />}
    {context && <AdminLessonLoad context={context} rows={visibleLessons} groupId={view === 'group' && selectedResource !== 'all' ? selectedResource : null} limits={limits} blocked={controlsBlocked} onLimitChange={changeLimit} />}
    {loading && <p role="status">Загрузка занятий и справочников...</p>}
    {context && form && <form ref={formRef} className="classrooms-manager__form lesson-week__form" aria-label="Форма занятия" noValidate onSubmit={(event) => void submit(event)}><h4>{form.id === null ? 'Добавление занятия' : 'Редактирование занятия'}</h4><div className="classrooms-manager__fields">
      <label>Дата занятия<input type="date" min={context.startDate} max={context.endDate} required disabled={blocked} value={form.day} onChange={(event) => change({ day: event.target.value })} /></label>
      <label>Начало<input type="time" required disabled={blocked} value={form.start} onChange={(event) => change({ start: event.target.value })} /></label>
      <label>Окончание<input type="time" required disabled={blocked} value={form.end} onChange={(event) => change({ end: event.target.value })} /></label>
      <label>Группа и курс<select required disabled={blocked} value={form.group} onChange={(event) => change({ group: event.target.value, subgroup: '' })}><option value="">Выберите группу</option>{context.groups.map((item) => <option key={item.id} value={item.id} disabled={!item.studyGroup.isActive}>{item.studyGroup.name} ({item.course} курс){item.studyGroup.isActive ? '' : ' — неактивна'}</option>)}</select></label>
      <label>Подгруппа<select disabled={blocked || !group} value={form.subgroup} onChange={(event) => change({ subgroup: event.target.value })}><option value="">Вся группа</option>{subgroups.map((item) => <option key={item.id} value={item.id} disabled={!item.isActive}>{item.name}{item.isActive ? '' : ' — неактивна'}</option>)}</select></label>
      <label>Поиск преподавателя<input type="search" value={teacherSearch} disabled={blocked} onChange={(event) => setTeacherSearch(event.target.value)} /></label>
      <label>Преподаватель<select required disabled={blocked} value={form.teacher} onChange={(event) => change({ teacher: event.target.value })}><option value="">Выберите преподавателя</option>{context.teachers.filter((item) => String(item.id) === form.teacher || match(teacherName(item), teacherSearch)).map((item) => <option key={item.id} value={item.id} disabled={!item.isActive}>{teacherName(item)}{item.isActive ? '' : ' — неактивен'}</option>)}</select></label>
      <label>Поиск дисциплины<input type="search" value={disciplineSearch} disabled={blocked} onChange={(event) => setDisciplineSearch(event.target.value)} /></label>
      <label>Дисциплина<select required disabled={blocked} value={form.discipline} onChange={(event) => change({ discipline: event.target.value })}><option value="">Выберите дисциплину</option>{context.disciplines.filter((item) => String(item.id) === form.discipline || match(item.name, disciplineSearch)).map((item) => <option key={item.id} value={item.id} disabled={!item.isActive}>{item.name}{item.isActive ? '' : ' — неактивна'}</option>)}</select></label>
      <label>Поиск аудитории<input type="search" value={roomSearch} disabled={blocked} onChange={(event) => setRoomSearch(event.target.value)} /></label>
      <label>Аудитория<select disabled={blocked} value={form.classroom} onChange={(event) => change({ classroom: event.target.value })}><option value="">Не назначена</option>{context.classrooms.filter((item) => String(item.id) === form.classroom || match(item.number, roomSearch)).map((item) => <option key={item.id} value={item.id} disabled={!item.isActive}>{item.number}{item.isActive ? '' : ' — неактивна'}</option>)}</select></label>
      <label>Вид занятия<select disabled={blocked} value={form.type} onChange={(event) => change({ type: event.target.value as AdminLessonType })}>{Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    </div>
    {prospective.length > 0 && <section className="lesson-conflicts lesson-conflicts--warning" aria-label="Предупреждение о пересечениях">
      <p role="status">После сохранения возникнут или сохранятся конфликты: {prospective.length}. Сохранение черновика разрешено.</p>
      <ul>{prospective.map((item) => { const row = context.lessons.find((value) => value.id === item.lessonId); return row && <li key={item.lessonId}>{item.reasons.map((reason) => conflictLabels[reason]).join('; ')} — {lessonConflictTitle(context, row)}</li>; })}</ul>
    </section>}
    {formMinutes > 0 && <p aria-live="polite">Продолжительность занятия: {formatAcademicHours(formMinutes)} ак. ч. ({formMinutes} мин)</p>}
    {projected !== null && formLimit !== undefined && projected > formLimit * ACADEMIC_MINUTES && <p className="lesson-load__warning" role="status">После сохранения будет превышен недельный лимит дисциплины: {formatAcademicHours(projected)} из {formLimit} ак. ч. (превышение {formatAcademicHours(projected - formLimit * ACADEMIC_MINUTES)} ак. ч.). Сохранение разрешено.</p>}
    <div className="classrooms-manager__actions"><button type="submit" disabled={blocked}>{saving ? 'Сохранение...' : 'Сохранить занятие'}</button>{form.id !== null && <><button type="button" className="classrooms-manager__secondary" disabled={blocked} onClick={() => { change({ id: null }); setNotice('Копия занятия: выберите нужную дату или время и сохраните.'); }}>Дублировать занятие</button><button type="button" className="classrooms-manager__danger" disabled={blocked} onClick={() => { const row = context.lessons.find((item) => item.id === form.id); if (row) { setTarget(row); setForm(null); setError(null); setNotice(null); } }}>Удалить открытое занятие</button></>}<button type="button" className="classrooms-manager__secondary" disabled={saving} onClick={() => { setForm(null); setError(null); }}>Отмена</button></div></form>}
    {target && <section className="classrooms-manager__confirmation" aria-label="Подтверждение удаления занятия"><p>Удалить занятие «{context?.disciplines.find((item) => item.id === target.disciplineId)?.name ?? 'Дисциплина'}», {date(target.lessonDate)} {time(target.startTime)} из черновика?</p><div className="classrooms-manager__actions"><button type="button" className="classrooms-manager__danger" disabled={blocked} onClick={() => void runWrite(() => deleteAdminLesson(scheduleId, target.id), 'Занятие удалено.')}>Подтвердить удаление</button><button type="button" disabled={saving} onClick={() => { setTarget(null); setError(null); }}>Отмена</button></div></section>}
    {context && layout === 'grid' && <AdminLessonWeekGrid context={context} rows={visibleLessons} conflictIds={conflictIds} page={page} blocked={controlsBlocked} shortcuts={shortcuts} onShortcutsChange={changeShortcuts} onPage={setGridPage} onAdd={openCreate} onEdit={openEdit} />}
    {context && layout === 'list' && (visibleLessons.length === 0 ? <p>{context.lessons.length === 0 ? 'В черновике нет занятий.' : 'Для выбранного представления занятий нет.'}</p> : <div className="classrooms-manager__table-wrapper" role="region" aria-label="Редактируемые занятия" tabIndex={0}><table className="classrooms-manager__table"><thead><tr><th scope="col">Дата и время</th><th scope="col">Группа и курс</th><th scope="col">Дисциплина</th><th scope="col">Вид</th><th scope="col">Преподаватель</th><th scope="col">Аудитория</th><th scope="col">Действия</th></tr></thead><tbody>{visibleLessons.map((row) => { const g = context.groups.find((item) => item.id === row.groupAcademicYearId); const t = context.teachers.find((item) => item.id === row.teacherId); return <tr key={row.id} className={conflictIds.has(row.id) ? 'lesson-conflict-row' : undefined}><td>{conflictIds.has(row.id) && <strong className="lesson-conflict-badge">Есть конфликт</strong>}{date(row.lessonDate)} {time(row.startTime)}–{time(row.endTime)}</td><td>{g ? `${g.studyGroup.name} (${g.course} курс)` : `ID: ${row.groupAcademicYearId}`}{row.subgroupId !== null ? ` — ${context.subgroups.find((item) => item.id === row.subgroupId)?.name ?? row.subgroupId}` : ''}</td><th scope="row">{context.disciplines.find((item) => item.id === row.disciplineId)?.name ?? row.disciplineId}</th><td>{types[row.lessonType]}</td><td>{t ? teacherName(t) : row.teacherId}</td><td>{row.classroomId === null ? 'Не назначена' : context.classrooms.find((item) => item.id === row.classroomId)?.number ?? row.classroomId}</td><td><div className="classrooms-manager__row-actions"><button type="button" className="classrooms-manager__secondary" aria-label={`Изменить занятие ${row.id}`} disabled={blocked || Boolean(form || target)} onClick={() => openEdit(row)}>Изменить</button><button type="button" className="classrooms-manager__danger" aria-label={`Удалить занятие ${row.id}`} disabled={blocked || Boolean(form || target)} onClick={() => { setTarget(row); setError(null); setNotice(null); }}>Удалить</button></div></td></tr>; })}</tbody></table></div>)}
  </section>;
}
