import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError } from '../api/client';
import { fetchAdminStudyGroups } from '../api/admin-study-groups';
import { fetchAdminYears } from '../api/admin-academic-periods';
import { fetchAdminGroupAcademicYears, createGroupAcademicYear, updateGroupAcademicYear, deleteGroupAcademicYear } from '../api/admin-group-academic-years';
import type { AdminGroupAcademicYear } from '../types/admin-group-academic-year';
import type { AdminStudyGroup } from '../types/admin-study-group';
import type { AdminAcademicYear } from '../types/admin-academic-period';
import { AppIcon } from './AppIcon';
import './AdminGroupAcademicYears.css';
import './AdminCatalog.icons.css';

type Editor = { id: number | null; studyGroupId: string; academicYearId: string; course: string };

function errorMessage(error: unknown, operation: 'load' | 'save' | 'delete'): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400: return 'Проверьте введённые данные.';
      case 401: return 'Сеанс авторизации завершён. Необходимо войти повторно.';
      case 403: return 'Сервер отклонил запрос.';
      case 404: return 'Запись или связанный справочник не найдены. Обновите данные.';
      case 409: return operation === 'delete' ? 'Нельзя удалить запись, поскольку с ней связаны другие данные.' : 'Конфликт данных. Проверьте уникальность группы и года, активность группы и наличие занятий.';
    }
  }
  return 'Не удалось выполнить операцию. Проверьте подключение к серверу.';
}

export function AdminGroupAcademicYears() {
  const [entries, setEntries] = useState<AdminGroupAcademicYear[]>([]);
  const [groups, setGroups] = useState<AdminStudyGroup[]>([]);
  const [years, setYears] = useState<AdminAcademicYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadVersion, setLoadVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [yearFilter, setYearFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<Editor | null>(null);
  const [target, setTarget] = useState<AdminGroupAcademicYear | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [loadedEntries, loadedGroups, loadedYears] = await Promise.all([
          fetchAdminGroupAcademicYears(controller.signal), fetchAdminStudyGroups(controller.signal), fetchAdminYears(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setEntries(loadedEntries); setGroups(loadedGroups); setYears(loadedYears); setLoadFailed(false); setError(null);
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof ApiError && cause.status === 401) setSessionExpired(true);
        setLoadFailed(true); setError(errorMessage(cause, 'load'));
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [loadVersion]);

  const blocked = loading || saving || sessionExpired || loadFailed;
  const editing = form !== null || target !== null;
  const groupName = (id: number) => groups.find((item) => item.id === id)?.name ?? `ID: ${id}`;
  const yearName = (id: number) => years.find((item) => item.id === id)?.name ?? `ID: ${id}`;
  const term = search.trim().toLocaleLowerCase('ru');
  const visible = entries.filter((row) => groupName(row.studyGroupId).toLocaleLowerCase('ru').includes(term)
    && (!yearFilter || String(row.academicYearId) === yearFilter) && (!courseFilter || String(row.course) === courseFilter))
    .sort((a, b) => yearName(a.academicYearId).localeCompare(yearName(b.academicYearId)) || groupName(a.studyGroupId).localeCompare(groupName(b.studyGroupId), 'ru') || a.id - b.id);
  const activeGroups = groups.filter((group) => group.isActive);
  const courses = [...new Set(entries.map((entry) => entry.course))].sort((a, b) => a - b);

  function clearMessages() { setError(null); setNotice(null); }
  function reload() { clearMessages(); setLoading(true); setLoadVersion((value) => value + 1); }
  function handleError(cause: unknown, operation: 'save' | 'delete') {
    if (cause instanceof ApiError && cause.status === 401) setSessionExpired(true);
    setError(errorMessage(cause, operation));
  }
  function changeForm(patch: Partial<Editor>) { setForm((previous) => previous ? { ...previous, ...patch } : null); }
  function openCreate() { clearMessages(); setForm({ id: null, studyGroupId: '', academicYearId: yearFilter, course: '1' }); }
  function openEdit(row: AdminGroupAcademicYear) {
    clearMessages(); setForm({ id: row.id, studyGroupId: String(row.studyGroupId), academicYearId: String(row.academicYearId), course: String(row.course) });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || blocked || busyRef.current) return;
    clearMessages();
    const studyGroupId = Number(form.studyGroupId); const academicYearId = Number(form.academicYearId); const course = Number(form.course);
    if (!(form.id === null ? activeGroups : groups).some((item) => item.id === studyGroupId) || !years.some((item) => item.id === academicYearId)) {
      setError('Выберите учебную группу и учебный год.'); return;
    }
    if (!/^[1-9]\d*$/.test(form.course) || !Number.isInteger(course) || course > 2147483647) {
      setError('Курс должен быть положительным целым числом.'); return;
    }
    busyRef.current = true; setSaving(true);
    try {
      const data = { studyGroupId, academicYearId, course };
      const result = form.id === null ? await createGroupAcademicYear(data) : await updateGroupAcademicYear(form.id, data);
      setEntries((previous) => [...previous.filter((item) => item.id !== result.id), result]);
      setNotice(form.id === null ? 'Запись успешно добавлена.' : 'Изменения успешно сохранены.'); setForm(null);
    } catch (cause) { handleError(cause, 'save'); }
    finally { busyRef.current = false; setSaving(false); }
  }
  async function confirmDelete() {
    if (!target || blocked || busyRef.current) return;
    clearMessages(); busyRef.current = true; setSaving(true);
    try { await deleteGroupAcademicYear(target.id); setEntries((previous) => previous.filter((item) => item.id !== target.id)); setTarget(null); setNotice('Запись успешно удалена.'); }
    catch (cause) { handleError(cause, 'delete'); }
    finally { busyRef.current = false; setSaving(false); }
  }

  return (
    <section className="classrooms-manager group-academic-years-manager" aria-label="Управление группами по учебным годам">
      <div className="classrooms-manager__header">
        <div><h2>Группы по учебным годам</h2><p>Назначение курса группы на каждый учебный год без изменения предыдущих записей.</p></div>
        <div className="classrooms-manager__actions">
          <button type="button" disabled={blocked || editing || activeGroups.length === 0 || years.length === 0} onClick={openCreate}><AppIcon name="add" />Добавить запись</button>
          <button type="button" className="classrooms-manager__secondary" disabled={loading || saving || sessionExpired || editing} onClick={reload}><AppIcon name="refresh" />Обновить</button>
        </div>
      </div>
      {error && <p role="alert" className="group-year-message">{error}</p>}
      {notice && <p role="status" className="group-year-message">{notice}</p>}
      {sessionExpired && <p>Выйдите из системы и войдите снова, чтобы продолжить работу.</p>}
      {!loading && !loadFailed && (activeGroups.length === 0 || years.length === 0) && <p>Для добавления записи требуется активная учебная группа и учебный год.</p>}
      {form && <form className="classrooms-manager__form" aria-label={form.id === null ? 'Добавление записи' : 'Редактирование записи'} noValidate onSubmit={(event) => void submit(event)}>
        <h3>{form.id === null ? 'Назначение курса' : 'Изменение курса'}</h3>
        <div className="classrooms-manager__fields">
          <label>Учебная группа<select required value={form.studyGroupId} disabled={blocked || form.id !== null} onChange={(event) => changeForm({ studyGroupId: event.target.value })}><option value="">Выберите группу</option>{(form.id === null ? activeGroups : groups).map((item) => <option key={item.id} value={item.id}>{item.name} (ID: {item.id}){!item.isActive ? ' — неактивна' : ''}</option>)}</select></label>
          <label>Учебный год<select required value={form.academicYearId} disabled={blocked || form.id !== null} onChange={(event) => changeForm({ academicYearId: event.target.value })}><option value="">Выберите год</option>{years.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Курс<input type="number" min={1} max={2147483647} step={1} required value={form.course} disabled={blocked} onChange={(event) => changeForm({ course: event.target.value })} /></label>
        </div>
        <p className="classrooms-manager__hint">Одна запись на группу и учебный год. Для нового года создаётся отдельная запись. Курс записи с занятиями изменить нельзя.</p>
        <div className="classrooms-manager__actions"><button type="submit" disabled={blocked}>{saving ? 'Сохранение...' : 'Сохранить'}</button><button type="button" className="classrooms-manager__secondary" disabled={saving} onClick={() => { setForm(null); setError(null); }}>Отмена</button></div>
      </form>}
      {target && <section className="classrooms-manager__confirmation" aria-label="Подтверждение удаления">
        <h3>Удаление записи</h3><p>Удалить запись «{groupName(target.studyGroupId)} — {yearName(target.academicYearId)}», курс {target.course}?</p>
        <div className="classrooms-manager__actions"><button type="button" className="classrooms-manager__danger" disabled={blocked} onClick={() => void confirmDelete()}>{saving ? 'Удаление...' : 'Подтвердить удаление'}</button><button type="button" className="classrooms-manager__secondary" disabled={saving} onClick={() => { setTarget(null); setError(null); }}>Отмена</button></div>
      </section>}
      <div className="classrooms-manager__filters">
        <label>Поиск по группе<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label>Фильтр по учебному году<select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)}><option value="">Все</option>{years.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Фильтр по курсу<select value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}><option value="">Все</option>{courses.map((course) => <option key={course} value={course}>{course}</option>)}</select></label>
      </div>
      {loading ? <p role="status">Загрузка групп по учебным годам...</p> : !loadFailed && <>
        <p className="classrooms-manager__hint">Всего: {entries.length}. Найдено: {visible.length}.</p>
        {visible.length === 0 ? <p className="classrooms-manager__empty">Записи не найдены.</p> : <div className="classrooms-manager__table-wrapper" role="region" aria-label="Таблица групп по учебным годам" tabIndex={0}>
          <table className="classrooms-manager__table"><thead><tr><th scope="col">ID</th><th scope="col">Учебная группа</th><th scope="col">Учебный год</th><th scope="col">Курс</th><th scope="col">Действия</th></tr></thead>
            <tbody>{visible.map((row) => <tr key={row.id}><td>{row.id}</td><th scope="row">{groupName(row.studyGroupId)}{groups.find((item) => item.id === row.studyGroupId)?.isActive === false ? ' — неактивна' : ''}</th><td>{yearName(row.academicYearId)}</td><td>{row.course}</td><td><div className="classrooms-manager__row-actions"><button type="button" className="classrooms-manager__secondary" aria-label={`Редактировать запись ${row.id}`} disabled={blocked || editing} onClick={() => openEdit(row)}><AppIcon name="edit" />Изменить</button><button type="button" className="classrooms-manager__danger" aria-label={`Удалить запись ${row.id}`} disabled={blocked || editing} onClick={() => { clearMessages(); setTarget(row); }}><AppIcon name="delete" />Удалить</button></div></td></tr>)}</tbody>
          </table></div>}
      </>}
    </section>
  );
}
