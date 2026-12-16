import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError } from '../api/client';
import { fetchAdminYears, fetchAdminSemesters, fetchAdminWeeks, createYear, updateYear, deleteYear, createSemester, updateSemester, deleteSemester, createWeek, updateWeek, deleteWeek } from '../api/admin-academic-periods';
import type { AdminAcademicYear, AdminSemester, AdminAcademicWeek } from '../types/admin-academic-period';
import { AppIcon } from './AppIcon';
import './AdminAcademicPeriods.css';
import './AdminCatalog.icons.css';

type Kind = 'years' | 'semesters' | 'weeks';
type Row = AdminAcademicYear | AdminSemester | AdminAcademicWeek;
type Form = { kind: Kind; id: number | null; name: string; number: string; parentId: string; startDate: string; endDate: string };
const labels: Record<Kind, string> = { years: 'Учебные годы', semesters: 'Семестры', weeks: 'Учебные недели' };
const singular: Record<Kind, string> = { years: 'учебный год', semesters: 'семестр', weeks: 'учебную неделю' };
function parentOf(row: Row): number | null { return 'academicYearId' in row ? row.academicYearId : 'semesterId' in row ? row.semesterId : null; }
function errorMessage(error: unknown, deleting = false): string {
  if (error instanceof ApiError) {
    if (error.status === 400) return 'Проверьте название, номер и даты периода.';
    if (error.status === 401) return 'Сеанс авторизации завершён. Необходимо войти повторно.';
    if (error.status === 403) return 'Сервер отклонил запрос.';
    if (error.status === 404) return 'Учебный период или родитель не найден. Обновите данные.';
    if (error.status === 409) return deleting ? 'Нельзя удалить период, поскольку с ним связаны другие записи.' : 'Конфликт данных: проверьте пересечения, уникальность номера, границы и связанные периоды.';
  }
  return 'Не удалось выполнить операцию. Проверьте подключение к серверу.';
}

export function AdminAcademicPeriods() {
  const [kind, setKind] = useState<Kind>('years');
  const [years, setYears] = useState<AdminAcademicYear[]>([]);
  const [semesters, setSemesters] = useState<AdminSemester[]>([]);
  const [weeks, setWeeks] = useState<AdminAcademicWeek[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [target, setTarget] = useState<{ kind: Kind; row: Row } | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [y, s, w] = await Promise.all([fetchAdminYears(controller.signal), fetchAdminSemesters(controller.signal), fetchAdminWeeks(controller.signal)]);
        if (controller.signal.aborted) return;
        setYears(y); setSemesters(s); setWeeks(w); setFailed(false); setError(null);
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof ApiError && cause.status === 401) setExpired(true);
        setFailed(true); setError(errorMessage(cause));
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [version]);

  const blocked = loading || saving || expired;
  const editing = form !== null || target !== null;
  const rows: Row[] = kind === 'years' ? years : kind === 'semesters' ? semesters : weeks;
  const parents = kind === 'semesters' ? years : kind === 'weeks' ? semesters : [];
  function yearLabel(id: number): string { return years.find((year) => year.id === id)?.name ?? `#${id}`; }
  function rowLabel(row: Row): string {
    if ('name' in row) return row.name;
    if ('academicYearId' in row) return `Семестр ${row.number} (${yearLabel(row.academicYearId)})`;
    const semester = semesters.find((item) => item.id === row.semesterId);
    return `Неделя ${row.number}${semester ? ` — ${rowLabel(semester)}` : ''}`;
  }
  const visible = rows.filter((row) => (!filter || String(parentOf(row)) === filter) && `${rowLabel(row)} ${row.startDate} ${row.endDate}`.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru'))).sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id - b.id);
  const selectedParent = parents.find((row) => String(row.id) === form?.parentId);
  function clear() { setError(null); setNotice(null); }
  function reload() { clear(); setLoading(true); setVersion((v) => v + 1); }
  function changeKind(next: Kind) { if (blocked || editing) return; setKind(next); setSearch(''); setFilter(''); clear(); }
  function createForm() { clear(); setForm({ kind, id: null, name: '', number: '', parentId: filter, startDate: '', endDate: '' }); }
  function editForm(row: Row) {
    clear(); setForm({ kind, id: row.id, name: 'name' in row ? row.name : '', number: 'number' in row ? String(row.number) : '', parentId: String(parentOf(row) ?? ''), startDate: row.startDate, endDate: row.endDate });
  }
  function changeForm(value: Partial<Form>) { setForm((previous) => previous ? { ...previous, ...value } : null); }
  function fail(cause: unknown, deleting = false) {
    if (cause instanceof ApiError && cause.status === 401) setExpired(true);
    setError(errorMessage(cause, deleting));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || blocked || failed || busy.current) return;
    clear();
    const { startDate, endDate } = form;
    if (!startDate || !endDate || startDate > endDate) { setError('Укажите корректный диапазон дат.'); return; }
    const name = form.name.trim();
    const number = Number(form.number);
    if (form.kind === 'years') {
      if (!/^[1-9]\d{3}\/[1-9]\d{3}$/.test(name) || Number(name.slice(5)) !== Number(name.slice(0, 4)) + 1 || !startDate.startsWith(name.slice(0, 4) + '-') || !endDate.startsWith(name.slice(5) + '-')) {
        setError('Наименование и даты должны соответствовать двум последовательным годам (ГГГГ/ГГГГ).'); return;
      }
    } else {
      if (!Number.isInteger(number) || number < 1 || number > 2147483647) { setError('Укажите положительный целый номер периода.'); return; }
      if (!selectedParent) { setError('Выберите родительский период.'); return; }
      if (startDate < selectedParent.startDate || endDate > selectedParent.endDate) { setError('Даты должны находиться в пределах родительского периода.'); return; }
    }
    busy.current = true; setSaving(true);
    try {
      if (form.kind === 'years') {
        const data = { name, startDate, endDate };
        const result = form.id === null ? await createYear(data) : await updateYear(form.id, data);
        setYears((previous) => [...previous.filter((row) => row.id !== result.id), result]);
      } else if (form.kind === 'semesters') {
        const data = { academicYearId: Number(form.parentId), number, startDate, endDate };
        const result = form.id === null ? await createSemester(data) : await updateSemester(form.id, data);
        setSemesters((previous) => [...previous.filter((row) => row.id !== result.id), result]);
      } else {
        const data = { semesterId: Number(form.parentId), number, startDate, endDate };
        const result = form.id === null ? await createWeek(data) : await updateWeek(form.id, data);
        setWeeks((previous) => [...previous.filter((row) => row.id !== result.id), result]);
      }
      setNotice(form.id === null ? 'Период успешно добавлен.' : 'Изменения успешно сохранены.'); setForm(null);
    } catch (cause) { fail(cause); }
    finally { busy.current = false; setSaving(false); }
  }
  async function confirmDelete() {
    if (!target || blocked || failed || busy.current) return;
    clear(); busy.current = true; setSaving(true);
    try {
      const id = target.row.id;
      if (target.kind === 'years') { await deleteYear(id); setYears((previous) => previous.filter((row) => row.id !== id)); }
      else if (target.kind === 'semesters') { await deleteSemester(id); setSemesters((previous) => previous.filter((row) => row.id !== id)); }
      else { await deleteWeek(id); setWeeks((previous) => previous.filter((row) => row.id !== id)); }
      setTarget(null); setNotice('Период успешно удалён.');
    } catch (cause) { fail(cause, true); }
    finally { busy.current = false; setSaving(false); }
  }

  return (
    <section className="classrooms-manager academic-periods-manager" aria-label="Управление учебными периодами">
      <nav className="admin-catalog-navigation" aria-label="Виды учебных периодов">
        {(['years', 'semesters', 'weeks'] as const).map((key) => <button key={key} type="button" className={`admin-catalog-navigation__item${kind === key ? ' admin-catalog-navigation__item--active' : ''}`} aria-pressed={kind === key} disabled={blocked || editing} onClick={() => changeKind(key)}><AppIcon name="academicPeriods" />{labels[key]}</button>)}
      </nav>
      <h2>{labels[kind]}</h2>
      <p>Периоды создаются последовательно: учебный год, семестр, учебная неделя.</p>
      {error && <p role="alert" className="academic-periods-message"><AppIcon name="warning" /> {error}</p>}
      {notice && <p role="status">{notice}</p>}
      {loading && <p role="status">Загрузка учебных периодов...</p>}
      {failed && !expired && <button type="button" onClick={reload} disabled={blocked}>Повторить загрузку</button>}
      {!loading && !failed && <>
        <div className="academic-periods-actions">
          <button type="button" onClick={createForm} disabled={blocked || editing || (kind !== 'years' && parents.length === 0)}><AppIcon name="add" /> Добавить {singular[kind]}</button>
          <button type="button" className="classrooms-manager__secondary" onClick={reload} disabled={blocked || editing}><AppIcon name="refresh" /> Обновить</button>
        </div>
        {kind !== 'years' && parents.length === 0 && <p>Сначала создайте родительский период.</p>}
        <div className="classrooms-manager__filters">
          <label>Поиск периода<input value={search} onChange={(event) => setSearch(event.target.value)} disabled={blocked || editing} /></label>
          {kind !== 'years' && <label>Фильтр по родителю<select value={filter} onChange={(event) => setFilter(event.target.value)} disabled={blocked || editing}><option value="">Все периоды</option>{parents.map((row) => <option key={row.id} value={row.id}>{rowLabel(row)}</option>)}</select></label>}
        </div>
        <p>Всего: {rows.length}. Найдено: {visible.length}.</p>
        {form && <form className="classrooms-manager__form academic-periods-form" onSubmit={(event) => { void submit(event); }} noValidate>
          <h3>{form.id === null ? 'Добавление периода' : 'Редактирование периода'}</h3>
          <div className="classrooms-manager__fields">
            {form.kind === 'years' ? <label>Наименование учебного года<input value={form.name} placeholder="2027/2028" onChange={(event) => changeForm({ name: event.target.value })} disabled={blocked} required /></label> : <>
              <label>Родительский период<select value={form.parentId} onChange={(event) => changeForm({ parentId: event.target.value })} disabled={blocked || form.id !== null} required><option value="">Выберите период</option>{parents.map((row) => <option key={row.id} value={row.id}>{rowLabel(row)}</option>)}</select></label>
              <label>Номер периода<input type="number" min="1" step="1" value={form.number} onChange={(event) => changeForm({ number: event.target.value })} disabled={blocked} required /></label>
            </>}
            <label>Дата начала<input type="date" value={form.startDate} min={selectedParent?.startDate} max={selectedParent?.endDate} onChange={(event) => changeForm({ startDate: event.target.value })} disabled={blocked} required /></label>
            <label>Дата окончания<input type="date" value={form.endDate} min={selectedParent?.startDate} max={selectedParent?.endDate} onChange={(event) => changeForm({ endDate: event.target.value })} disabled={blocked} required /></label>
          </div>
          <div className="academic-periods-actions"><button type="submit" disabled={blocked}><AppIcon name="save" /> {saving ? 'Сохранение...' : 'Сохранить'}</button><button type="button" className="classrooms-manager__secondary" disabled={saving} onClick={() => { setForm(null); clear(); }}>Отмена</button></div>
        </form>}
        {target && <section className="academic-periods-confirm" role="group" aria-label="Подтверждение удаления"><p>Удалить период «{rowLabel(target.row)}»?</p><div className="academic-periods-actions"><button type="button" className="classrooms-manager__danger" disabled={blocked} onClick={() => { void confirmDelete(); }}>Подтвердить удаление</button><button type="button" className="classrooms-manager__secondary" disabled={saving} onClick={() => { setTarget(null); clear(); }}>Отмена</button></div></section>}
        {visible.length === 0 ? <p>Учебные периоды не найдены.</p> : <div className="classrooms-manager__table-wrapper academic-periods-table"><table className="classrooms-manager__table"><caption>{labels[kind]}</caption><thead><tr><th scope="col">ID</th><th scope="col">Период</th><th scope="col">Начало</th><th scope="col">Окончание</th><th scope="col">Действия</th></tr></thead><tbody>{visible.map((row) => <tr key={row.id}><td>{row.id}</td><th scope="row">{rowLabel(row)}</th><td>{row.startDate}</td><td>{row.endDate}</td><td><div className="academic-periods-actions"><button type="button" className="classrooms-manager__secondary" aria-label={`Редактировать ${rowLabel(row)}`} disabled={blocked || editing} onClick={() => editForm(row)}><AppIcon name="edit" /> Редактировать</button><button type="button" className="classrooms-manager__danger" aria-label={`Удалить ${rowLabel(row)}`} disabled={blocked || editing} onClick={() => { clear(); setTarget({ kind, row }); }}><AppIcon name="delete" /> Удалить</button></div></td></tr>)}</tbody></table></div>}
      </>}
    </section>
  );
}
