import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError } from '../api/client';
import { fetchAdminEducationalPrograms } from '../api/admin-educational-programs';
import {
  fetchAdminStudyGroups, fetchAdminSubgroups, createStudyGroup, updateStudyGroup, deleteStudyGroup,
  createSubgroup, updateSubgroup, deleteSubgroup,
} from '../api/admin-study-groups';
import type { AdminEducationalProgram } from '../types/admin-educational-program';
import type { AdminStudyForm, AdminStudyGroup, AdminSubgroup } from '../types/admin-study-group';
import { AppIcon } from './AppIcon';
import './AdminStudyGroups.css';
import './AdminCatalog.icons.css';

type Catalog = 'groups' | 'subgroups';
type FormState = {
  kind: Catalog;
  id: number | null;
  name: string;
  parentId: string;
  studyForm: AdminStudyForm;
  isActive: boolean;
};
type DeleteTarget = { kind: Catalog; id: number; name: string };
type Operation = 'load' | 'save' | 'delete';

function getErrorMessage(error: unknown, operation: Operation, kind: Catalog): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400: return 'Проверьте введённые данные.';
      case 401: return 'Сеанс авторизации завершён. Необходимо войти повторно.';
      case 403: return 'Сервер отклонил запрос.';
      case 404: return 'Запись или связанный справочник не найдены. Обновите данные.';
      case 409:
        if (operation === 'delete') return 'Нельзя удалить запись, поскольку с ней связаны другие данные.';
        if (kind === 'subgroups' && operation === 'save') return 'Конфликт данных подгруппы. Проверьте уникальность наименования в группе.';
        return 'Операция запрещена из-за конфликта данных.';
    }
  }
  return 'Не удалось выполнить операцию. Проверьте подключение к серверу.';
}

const studyFormNames: Record<AdminStudyForm, string> = {
  FULL_TIME: 'Очная',
  PART_TIME: 'Заочная',
};

function compareNames(first: { name: string; id: number }, second: { name: string; id: number }) {
  return first.name.localeCompare(second.name, 'ru') || first.id - second.id;
}

export function AdminStudyGroups() {
  const [catalog, setCatalog] = useState<Catalog>('groups');
  const [groups, setGroups] = useState<AdminStudyGroup[]>([]);
  const [subgroups, setSubgroups] = useState<AdminSubgroup[]>([]);
  const [programs, setPrograms] = useState<AdminEducationalProgram[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadVersion, setLoadVersion] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [parentFilter, setParentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [form, setForm] = useState<FormState | null>(null);
  const [target, setTarget] = useState<DeleteTarget | null>(null);
  const busyRef = useRef(false);

  // Справочники загружаются вместе, чтобы формы использовали реальные внешние ключи.
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [loadedGroups, loadedSubgroups, loadedPrograms] = await Promise.all([
          fetchAdminStudyGroups(controller.signal),
          fetchAdminSubgroups(controller.signal),
          fetchAdminEducationalPrograms(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setGroups(loadedGroups);
        setSubgroups(loadedSubgroups);
        setPrograms(loadedPrograms);
        setLoadFailed(false);
        setError(null);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        if (loadError instanceof ApiError && loadError.status === 401) setSessionExpired(true);
        setLoadFailed(true);
        setError(getErrorMessage(loadError, 'load', 'groups'));
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [loadVersion]);

  const blocked = isLoading || isSaving || sessionExpired;
  const catalogBlocked = blocked || form !== null || target !== null;
  const parents = catalog === 'groups' ? programs : groups;
  const rows = catalog === 'groups' ? groups : subgroups;
  const term = search.trim().toLocaleLowerCase('ru');
  const visibleRows = rows.filter((row) => {
    const parentId = 'programId' in row ? row.programId : row.studyGroupId;
    return row.name.toLocaleLowerCase('ru').includes(term)
      && (!parentFilter || String(parentId) === parentFilter)
      && (statusFilter === 'all' || row.isActive === (statusFilter === 'active'));
  }).sort(compareNames);
  const catalogLabel = catalog === 'groups' ? 'Учебные группы' : 'Подгруппы';

  function clearMessages() { setError(null); setNotice(null); }
  function reload() {
    clearMessages();
    setIsLoading(true);
    setLoadVersion((previous) => previous + 1);
  }
  function switchCatalog(next: Catalog) {
    if (catalogBlocked) return;
    setCatalog(next); setSearch(''); setParentFilter(''); setStatusFilter('all'); clearMessages();
  }
  function openCreate() {
    clearMessages();
    setForm({ kind: catalog, id: null, name: '', parentId: '', studyForm: 'FULL_TIME', isActive: true });
  }
  function openEdit(row: AdminStudyGroup | AdminSubgroup) {
    clearMessages();
    setForm('programId' in row
      ? { kind: 'groups', id: row.id, name: row.name, parentId: String(row.programId), studyForm: row.studyForm, isActive: row.isActive }
      : { kind: 'subgroups', id: row.id, name: row.name, parentId: String(row.studyGroupId), studyForm: 'FULL_TIME', isActive: row.isActive });
  }
  function changeForm(data: Partial<FormState>) {
    setForm((previous) => previous ? { ...previous, ...data } : null);
  }
  function handleError(operation: Operation, kind: Catalog, cause: unknown) {
    if (cause instanceof ApiError && cause.status === 401) setSessionExpired(true);
    setError(getErrorMessage(cause, operation, kind));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || busyRef.current || blocked || loadFailed) return;
    clearMessages();
    const name = form.name.trim();
    if (!name || name.length > 100) {
      setError('Укажите наименование длиной от 1 до 100 символов.'); return;
    }
    const parentId = Number(form.parentId);
    const validParents = form.kind === 'groups' ? programs : groups;
    if (!validParents.some((parent) => parent.id === parentId)) {
      setError('Выберите связанную запись.'); return;
    }
    busyRef.current = true;
    setIsSaving(true);
    try {
      if (form.kind === 'groups') {
        const data = { programId: parentId, name, studyForm: form.studyForm, isActive: form.isActive };
        const result = form.id === null ? await createStudyGroup(data) : await updateStudyGroup(form.id, data);
        setGroups((previous) => [...previous.filter((row) => row.id !== result.id), result]);
      } else {
        const data = { studyGroupId: parentId, name, isActive: form.isActive };
        const result = form.id === null ? await createSubgroup(data) : await updateSubgroup(form.id, data);
        setSubgroups((previous) => [...previous.filter((row) => row.id !== result.id), result]);
      }
      setNotice(form.id === null ? 'Запись успешно добавлена.' : 'Изменения успешно сохранены.');
      setForm(null);
    } catch (cause) { handleError('save', form.kind, cause); }
    finally { busyRef.current = false; setIsSaving(false); }
  }

  async function confirmDelete() {
    if (!target || busyRef.current || blocked || loadFailed) return;
    busyRef.current = true;
    setIsSaving(true); clearMessages();
    try {
      if (target.kind === 'groups') {
        await deleteStudyGroup(target.id);
        setGroups((previous) => previous.filter((row) => row.id !== target.id));
      } else {
        await deleteSubgroup(target.id);
        setSubgroups((previous) => previous.filter((row) => row.id !== target.id));
      }
      setTarget(null); setNotice('Запись успешно удалена.');
    } catch (cause) { handleError('delete', target.kind, cause); }
    finally { busyRef.current = false; setIsSaving(false); }
  }

  return (
    <section className="classrooms-manager study-groups-manager" aria-label="Управление учебными группами и подгруппами">
      <div className="classrooms-manager__header">
        <div>
          <h2 className="catalog-heading"><AppIcon name="groups" size={25} />Учебные группы и подгруппы</h2>
          <p>Управление составом учебных групп и их принадлежностью к образовательным программам.</p>
        </div>
        <div className="classrooms-manager__actions">
          <button type="button" className="classrooms-manager__secondary" disabled={catalogBlocked} onClick={reload}><AppIcon name="refresh" />Обновить</button>
          <button type="button" disabled={catalogBlocked || loadFailed || parents.length === 0} onClick={openCreate}><AppIcon name="add" />{catalog === 'groups' ? 'Добавить группу' : 'Добавить подгруппу'}</button>
        </div>
      </div>
      <nav className="admin-catalog-navigation" aria-label="Справочники учебных групп">
        <button type="button" className="admin-catalog-navigation__item" aria-pressed={catalog === 'groups'} disabled={catalogBlocked} onClick={() => switchCatalog('groups')}>Учебные группы</button>
        <button type="button" className="admin-catalog-navigation__item" aria-pressed={catalog === 'subgroups'} disabled={catalogBlocked} onClick={() => switchCatalog('subgroups')}>Подгруппы</button>
      </nav>
      <div className="classrooms-manager__statistics">
        <div className="classrooms-manager__stat catalog-stat--total"><span>Всего записей</span><strong>{rows.length}</strong></div>
        <div className="classrooms-manager__stat"><span>Активные записи</span><strong>{rows.filter((row) => row.isActive).length}</strong></div>
        <div className="classrooms-manager__stat"><span>Неактивные записи</span><strong>{rows.filter((row) => !row.isActive).length}</strong></div>
      </div>
      {error && <div className="classrooms-manager__error" role="alert"><AppIcon name="warning" /><span>{error}</span></div>}
      {notice && <div className="classrooms-manager__notice" role="status"><AppIcon name="active" /><span>{notice}</span></div>}
      {sessionExpired && <div className="classrooms-manager__session"><p>Несохранённые данные могут быть потеряны.</p><a href="/admin">Вернуться к авторизации</a></div>}
      {!isLoading && !loadFailed && parents.length === 0 && <p className="classrooms-manager__hint">{catalog === 'groups' ? 'Сначала создайте образовательную программу.' : 'Сначала создайте учебную группу.'}</p>}
      {form && (
        <form className="classrooms-manager__form" onSubmit={(event) => void submit(event)} aria-label={form.id === null ? 'Добавление записи' : 'Редактирование записи'}>
          <h3 className="catalog-heading">{form.id === null ? 'Добавление' : 'Редактирование'} {form.kind === 'groups' ? 'учебной группы' : 'подгруппы'}</h3>
          <div className="classrooms-manager__fields">
            <label>Наименование *<input type="text" value={form.name} maxLength={100} required disabled={blocked} onChange={(event) => changeForm({ name: event.target.value })} /></label>
            <label>{form.kind === 'groups' ? 'Образовательная программа *' : 'Учебная группа *'}
              <select value={form.parentId} required disabled={blocked || (form.kind === 'subgroups' && form.id !== null)} onChange={(event) => changeForm({ parentId: event.target.value })}>
                <option value="">Выберите запись</option>
                {[...(form.kind === 'groups' ? programs : groups)].sort(compareNames).map((parent) => <option key={parent.id} value={parent.id}>{parent.name} (ID: {parent.id}){'isActive' in parent && !parent.isActive ? ' — неактивна' : ''}</option>)}
              </select>
            </label>
            {form.kind === 'groups' && <label>Форма обучения<select value={form.studyForm} disabled={blocked} onChange={(event) => changeForm({ studyForm: event.target.value === 'PART_TIME' ? 'PART_TIME' : 'FULL_TIME' })}><option value="FULL_TIME">Очная</option><option value="PART_TIME">Заочная</option></select></label>}
            <label>Статус<select value={form.isActive ? 'active' : 'inactive'} disabled={blocked} onChange={(event) => changeForm({ isActive: event.target.value === 'active' })}><option value="active">Активна</option><option value="inactive">Неактивна</option></select></label>
          </div>
          <p className="classrooms-manager__hint">* Обязательные поля. Наименование — от 1 до 100 символов.{form.kind === 'subgroups' && ' Наименования подгрупп уникальны в пределах группы; перенос существующей подгруппы запрещён.'}</p>
          <div className="classrooms-manager__actions">
            <button type="submit" disabled={blocked || loadFailed}><AppIcon name={isSaving ? 'loading' : 'save'} />{isSaving ? 'Сохранение...' : 'Сохранить'}</button>
            <button type="button" className="classrooms-manager__secondary" disabled={isSaving} onClick={() => { setForm(null); setError(null); }}>Отмена</button>
          </div>
        </form>
      )}
      {target && (
        <section className="classrooms-manager__confirmation" aria-label="Подтверждение удаления">
          <h3>Удаление записи</h3><p>Вы действительно хотите удалить «{target.name}» (ID: {target.id})?</p>
          <p>Связанные записи защищены от удаления. Вместо удаления можно деактивировать запись.</p>
          <div className="classrooms-manager__actions">
            <button type="button" className="classrooms-manager__danger" disabled={blocked || loadFailed} onClick={() => void confirmDelete()}>{isSaving ? 'Удаление...' : 'Подтвердить удаление'}</button>
            <button type="button" className="classrooms-manager__secondary" disabled={isSaving} onClick={() => { setTarget(null); setError(null); }}>Отмена</button>
          </div>
        </section>
      )}
      <div className="classrooms-manager__filters">
        <label>Поиск по наименованию<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label>{catalog === 'groups' ? 'Фильтр по программе' : 'Фильтр по группе'}<select value={parentFilter} onChange={(event) => setParentFilter(event.target.value)}><option value="">Все</option>{[...parents].sort(compareNames).map((parent) => <option key={parent.id} value={parent.id}>{parent.name} (ID: {parent.id})</option>)}</select></label>
        <label>Фильтр по статусу<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">Все</option><option value="active">Активные</option><option value="inactive">Неактивные</option></select></label>
      </div>
      {isLoading ? <p role="status" className="catalog-loading"><AppIcon name="loading" />Загрузка учебных групп и подгрупп...</p> : !loadFailed && (
        <>
          <p className="classrooms-manager__hint">Найдено: {visibleRows.length}</p>
          {visibleRows.length === 0 ? <p className="classrooms-manager__empty">Записи не найдены.</p> : (
            <div className="classrooms-manager__table-wrapper" role="region" aria-label={`Таблица: ${catalogLabel}`} tabIndex={0}>
              <table className="classrooms-manager__table">
                <thead><tr><th scope="col">ID</th><th scope="col">Наименование</th><th scope="col">{catalog === 'groups' ? 'Образовательная программа' : 'Учебная группа'}</th>{catalog === 'groups' && <th scope="col">Форма обучения</th>}<th scope="col">Статус</th><th scope="col">Действия</th></tr></thead>
                <tbody>{visibleRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.id}</td><th scope="row">{row.name}</th>
                    <td>{'programId' in row ? (programs.find((program) => program.id === row.programId)?.name ?? `ID: ${row.programId}`) : (() => { const group = groups.find((item) => item.id === row.studyGroupId); return group ? `${group.name} (ID: ${group.id})${group.isActive ? '' : ' — неактивна'}` : `ID: ${row.studyGroupId}`; })()}</td>
                    {'studyForm' in row && <td>{studyFormNames[row.studyForm]}</td>}
                    <td>{row.isActive ? 'Активна' : 'Неактивна'}</td>
                    <td><div className="classrooms-manager__row-actions">
                      <button type="button" className="classrooms-manager__secondary" aria-label={`Редактировать ${row.name} (ID: ${row.id})`} disabled={catalogBlocked} onClick={() => openEdit(row)}><AppIcon name="edit" />Изменить</button>
                      <button type="button" className="classrooms-manager__danger" aria-label={`Удалить ${row.name} (ID: ${row.id})`} disabled={catalogBlocked} onClick={() => { clearMessages(); setTarget({ kind: catalog, id: row.id, name: row.name }); }}><AppIcon name="delete" />Удалить</button>
                    </div></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
