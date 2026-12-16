import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { fetchAdminYears, fetchAdminSemesters, fetchAdminWeeks } from '../api/admin-academic-periods';
import { fetchAdminSchedules, fetchAdminSchedule, createAdminSchedule, publishAdminSchedule, copyAdminSchedule, removeAdminDraft, clearAdminPastWeek } from '../api/admin-schedules';
import { getTodayDate } from '../utils/date';
import type { AdminAcademicYear, AdminSemester, AdminAcademicWeek } from '../types/admin-academic-period';
import type { AdminScheduleSummary, AdminScheduleDetail, AdminScheduleStatus, AdminLessonType } from '../types/admin-schedule';
import { AppIcon } from './AppIcon';
import { AdminLessonEditor } from './AdminLessonEditor';
import './AdminScheduleEditor.css';

const statuses: Record<AdminScheduleStatus, string> = { DRAFT: 'Черновик', PUBLISHED: 'Опубликовано', ARCHIVED: 'Архив' };
const lessonTypes: Record<AdminLessonType, string> = { LECTURE: 'Лекция', SEMINAR: 'Семинар', PRACTICAL: 'Практическое занятие', CONSULTATION: 'Консультация', EXAM: 'Экзамен', CREDIT: 'Зачёт' };
function message(cause: unknown): string {
  if (cause instanceof ApiError) {
    if (cause.status === 401) return 'Сеанс авторизации завершён. Необходимо войти повторно.';
    if (cause.status === 403) return 'Сервер отклонил запрос.';
    if (cause.status === 404) return 'Учебная неделя или версия не найдена. Обновите данные.';
    if (cause.status === 409) return 'Конфликт версий. Обновите список и выберите существующий черновик.';
    if (cause.status === 400) return 'Проверьте выбранную учебную неделю.';
  }
  return 'Не удалось выполнить операцию. Проверьте подключение к серверу.';
}
function dateLabel(date: string): string { return date.slice(0, 10).split('-').reverse().join('.'); }

export function AdminScheduleEditor() {
  const [years, setYears] = useState<AdminAcademicYear[]>([]);
  const [semesters, setSemesters] = useState<AdminSemester[]>([]);
  const [weeks, setWeeks] = useState<AdminAcademicWeek[]>([]);
  const [yearId, setYearId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [weekId, setWeekId] = useState('');
  const [sourceWeekId, setSourceWeekId] = useState('');
  const [versions, setVersions] = useState<AdminScheduleSummary[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AdminScheduleDetail | null>(null);
  const [periodLoading, setPeriodLoading] = useState(true);
  const [periodFailed, setPeriodFailed] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [listFailed, setListFailed] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [lessonBusy, setLessonBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [periodError, setPeriodError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [periodRevision, setPeriodRevision] = useState(0);
  const [listRevision, setListRevision] = useState(0);
  const [detailRevision, setDetailRevision] = useState(0);
  const busy = useRef(false);
  const autoOpenDraft = useRef(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [y, s, w] = await Promise.all([fetchAdminYears(controller.signal), fetchAdminSemesters(controller.signal), fetchAdminWeeks(controller.signal)]);
        if (controller.signal.aborted) return;
        setYears(y); setSemesters(s); setWeeks(w); setPeriodFailed(false);
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof ApiError && cause.status === 401) setExpired(true);
        setPeriodError(message(cause)); setPeriodFailed(true);
      } finally { if (!controller.signal.aborted) setPeriodLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [periodRevision]);

  useEffect(() => {
    if (!weekId) return;
    const controller = new AbortController();
    async function load() {
      try {
        const rows = await fetchAdminSchedules(Number(weekId), controller.signal);
        if (controller.signal.aborted) return;
        setVersions(rows); setListFailed(false);
        if (autoOpenDraft.current) {
          autoOpenDraft.current = false;
          const draft = rows.find((item) => item.status === 'DRAFT');
          if (draft) { setSelectedId(draft.id); setDetail(null); setDetailLoading(true); setDetailError(null); setDetailRevision((value) => value + 1); }
        }
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof ApiError && cause.status === 401) setExpired(true);
        setListError(message(cause)); setListFailed(true);
      } finally { if (!controller.signal.aborted) setListLoading(false); }
    }
    void load(); return () => controller.abort();
  }, [weekId, listRevision]);

  useEffect(() => {
    if (selectedId === null) return;
    const controller = new AbortController();
    async function load(id: number) {
      try {
        const row = await fetchAdminSchedule(id, controller.signal);
        if (!controller.signal.aborted) setDetail(row);
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof ApiError && cause.status === 401) setExpired(true);
        setDetailError(message(cause));
      } finally { if (!controller.signal.aborted) setDetailLoading(false); }
    }
    void load(selectedId); return () => controller.abort();
  }, [selectedId, detailRevision]);

  const availableSemesters = semesters.filter((item) => String(item.academicYearId) === yearId).sort((a, b) => a.number - b.number);
  const availableWeeks = weeks.filter((item) => String(item.semesterId) === semesterId).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const weekIndex = availableWeeks.findIndex((item) => String(item.id) === weekId);
  const hasDraft = versions.some((item) => item.status === 'DRAFT');
  const draftVersion = versions.find((item) => item.status === 'DRAFT');
  const archiveCount = versions.filter((item) => item.status === 'ARCHIVED').length;
  const visibleVersions = versions.filter((item) => showHistory || item.status !== 'ARCHIVED');
  const selectedWeek = availableWeeks[weekIndex];
  const pastWeek = Boolean(selectedWeek && selectedWeek.endDate.slice(0, 10) < getTodayDate());
  const canCopy = !hasDraft && !versions.some((item) => item.status === 'PUBLISHED');
  const sourceWeeks = availableWeeks.filter((item) => String(item.id) !== weekId);
  const periodBlocked = periodLoading || periodFailed || saving || lessonBusy || expired;
  const listBlocked = periodBlocked || listLoading || listFailed || !weekId;

  function clearDetail() { setPreview(false); setSelectedId(null); setDetail(null); setDetailError(null); setDetailLoading(false); }
  function changeWeek(value: string) {
    autoOpenDraft.current = Boolean(value);
    setShowHistory(false); setSourceWeekId(''); setWeekId(value); setVersions([]); setListError(null); setListFailed(false); setListLoading(Boolean(value)); setNotice(null); clearDetail();
  }
  function openVersion(id: number) {
    setPreview(false);
    autoOpenDraft.current = false; setDetail(null); setDetailError(null); setDetailLoading(true); setSelectedId(id); setDetailRevision((value) => value + 1);
  }
  function reloadPeriods() {
    setYearId(''); setSemesterId(''); changeWeek(''); setPeriodError(null); setPeriodLoading(true); setPeriodRevision((value) => value + 1);
  }
  function reloadVersions() {
    autoOpenDraft.current = true; setVersions([]); setListError(null); setListLoading(true); setNotice(null); clearDetail(); setListRevision((value) => value + 1);
  }
  async function createDraft() {
    if (listBlocked || hasDraft || busy.current) return;
    busy.current = true; setSaving(true); setListError(null); setNotice(null);
    try {
      const row = await createAdminSchedule(Number(weekId));
      if (!mounted.current) return;
      setVersions((previous) => [row, ...previous.filter((item) => item.id !== row.id)]);
      setNotice('Черновик создан.'); openVersion(row.id);
    } catch (cause) {
      if (!mounted.current) return;
      if (cause instanceof ApiError && cause.status === 401) setExpired(true);
      if (cause instanceof ApiError && cause.status === 409) setListFailed(true);
      setListError(message(cause));
    } finally { busy.current = false; if (mounted.current) setSaving(false); }
  }

  async function copyWeek() {
    if (listBlocked || !canCopy || !sourceWeeks.some((item) => String(item.id) === sourceWeekId) || busy.current) return;
    busy.current = true; setSaving(true); setListError(null); setNotice(null);
    try {
      const row = await copyAdminSchedule(Number(sourceWeekId), Number(weekId));
      if (!mounted.current) return;
      setVersions((previous) => [row, ...previous.filter((item) => item.id !== row.id)]);
      setSourceWeekId(''); setNotice('Расписание скопировано в черновик.'); openVersion(row.id);
    } catch (cause) {
      if (!mounted.current) return;
      if (cause instanceof ApiError && cause.status === 401) setExpired(true);
      setListError(cause instanceof ApiError && cause.status === 409 ? 'Копирование отклонено: проверьте опубликованные занятия исходной недели, границы дат и справочники. Обновите версии целевой недели.' : message(cause));
    } finally { busy.current = false; if (mounted.current) setSaving(false); }
  }

  async function removeSchedule(kind: 'draft' | 'week') {
    if (listBlocked || detailLoading || busy.current || (kind === 'draft' ? !draftVersion : !pastWeek || !versions.length)) return;
    if (kind === 'week' && !selectedWeek) return;
    const text = kind === 'draft'
      ? 'Отменить черновик и удалить все его занятия? Действующая публикация сохранится.'
      : `Безвозвратно удалить ВСЕ версии и занятия за неделю ${dateLabel(selectedWeek?.startDate ?? '')} – ${dateLabel(selectedWeek?.endDate ?? '')}? Справочники и учебная неделя сохранятся.`;
    if (!window.confirm(text)) return;
    busy.current = true; setSaving(true); setListError(null); setNotice(null);
    try {
      if (kind === 'draft' && draftVersion) await removeAdminDraft(draftVersion.id);
      else if (kind === 'week') await clearAdminPastWeek(Number(weekId));
      if (!mounted.current) return;
      reloadVersions(); setShowHistory(false);
      setNotice(kind === 'draft' ? 'Черновик удалён.' : 'Расписание недели удалено.');
    } catch (cause) {
      if (!mounted.current) return;
      if (cause instanceof ApiError && cause.status === 401) setExpired(true);
      setListError(cause instanceof ApiError && cause.status === 409 ? 'Удаление отклонено: проверьте статус версии, завершение недели и обновите список.' : message(cause));
    } finally { busy.current = false; if (mounted.current) setSaving(false); }
  }

  async function publish() {
    if (!detail || detail.status !== 'DRAFT' || saving || lessonBusy || busy.current) return;
    if (!window.confirm('Опубликовать расписание всей недели? Оно станет доступно студентам и преподавателям.')) return;
    busy.current = true; setSaving(true); setPublishing(true); setPreview(true); setDetailError(null);
    try {
      // Публикация использует обычный импорт API.
      const row = await publishAdminSchedule(detail.id);
      if (!mounted.current) return;
      setNotice('Расписание опубликовано.'); setListRevision((value) => value + 1); openVersion(row.id);
    } catch (cause) {
      if (!mounted.current) return;
      if (cause instanceof ApiError && cause.status === 401) setExpired(true);
      setDetailError(cause instanceof ApiError && cause.status === 409 ? 'Публикация отклонена: проверьте конфликты, наличие занятий и статус версии.' : message(cause));
    } finally { busy.current = false; if (mounted.current) { setSaving(false); setPublishing(false); } }
  }

  return (
    <section className="classrooms-manager schedule-editor" aria-label="Редактор расписания">
      <header className="classrooms-manager__header"><div><h2>Редактор расписания</h2><p>Выберите учебную неделю, составьте расписание и опубликуйте его.</p></div>
        <button type="button" className="classrooms-manager__secondary" disabled={periodLoading || saving || lessonBusy || expired} onClick={reloadPeriods}><AppIcon name="refresh" />Обновить периоды</button>
      </header>
      {periodError && <p role="alert">{periodError}</p>}
      {periodLoading && <p role="status">Загрузка учебных периодов...</p>}
      <div className="classrooms-manager__filters">
        <label>Учебный год<select value={yearId} disabled={periodBlocked} onChange={(event) => { setYearId(event.target.value); setSemesterId(''); changeWeek(''); }}><option value="">Выберите год</option>{[...years].sort((a, b) => b.startDate.localeCompare(a.startDate)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Семестр<select value={semesterId} disabled={periodBlocked || !yearId} onChange={(event) => { setSemesterId(event.target.value); changeWeek(''); }}><option value="">Выберите семестр</option>{availableSemesters.map((item) => <option key={item.id} value={item.id}>Семестр {item.number}</option>)}</select></label>
        <label>Учебная неделя<select value={weekId} disabled={periodBlocked || !semesterId} onChange={(event) => changeWeek(event.target.value)}><option value="">Выберите неделю</option>{availableWeeks.map((item) => <option key={item.id} value={item.id}>Неделя {item.number}: {dateLabel(item.startDate)} – {dateLabel(item.endDate)}</option>)}</select></label>
      </div>
      {yearId && availableSemesters.length === 0 && <p>В учебном году нет семестров.</p>}
      {semesterId && availableWeeks.length === 0 && <p>В семестре нет учебных недель.</p>}
      {!weekId && <p className="classrooms-manager__hint">Выберите учебную неделю для просмотра версий.</p>}
      {weekId && <div className="classrooms-manager__actions" aria-label="Навигация по неделям">
        <button type="button" className="classrooms-manager__secondary" disabled={periodBlocked || weekIndex <= 0} onClick={() => changeWeek(String(availableWeeks[weekIndex - 1].id))}>Предыдущая неделя</button>
        <button type="button" className="classrooms-manager__secondary" disabled={periodBlocked || weekIndex < 0 || weekIndex >= availableWeeks.length - 1} onClick={() => changeWeek(String(availableWeeks[weekIndex + 1].id))}>Следующая неделя</button>
      </div>}
      {weekId && <section className="schedule-editor__panel" aria-label="Версии расписания">
        <h3>Версии расписания</h3>
        <div className="classrooms-manager__actions">
          <button type="button" disabled={listBlocked || hasDraft} onClick={() => void createDraft()}><AppIcon name="add" />{saving ? (publishing ? 'Выполнение...' : 'Создание...') : versions.some((item) => item.status === 'PUBLISHED') && !hasDraft ? 'Внести изменения' : 'Создать черновик'}</button>
          <button type="button" className="classrooms-manager__secondary" disabled={periodBlocked || listLoading} onClick={reloadVersions}><AppIcon name="refresh" />Обновить версии</button>
        </div>
        {listError && <p role="alert">{listError}</p>}{notice && <p role="status">{notice}</p>}
        {listLoading ? <p role="status">Загрузка версий...</p> : !listFailed && <>
          {canCopy && sourceWeeks.length > 0 && <div className="classrooms-manager__filters">
            <label>Копировать из недели<select value={sourceWeekId} disabled={listBlocked} onChange={(event) => setSourceWeekId(event.target.value)}><option value="">Выберите исходную неделю</option>{sourceWeeks.map((item) => <option key={item.id} value={item.id}>Неделя {item.number}: {dateLabel(item.startDate)} – {dateLabel(item.endDate)}</option>)}</select></label>
            <button type="button" className="classrooms-manager__secondary" disabled={listBlocked || !sourceWeekId} onClick={() => void copyWeek()}>Копировать расписание</button>
            <p className="classrooms-manager__hint">Копируются опубликованные занятия в новый черновик текущей недели. Исходное расписание не изменяется.</p>
          </div>}
          {hasDraft && <p className="classrooms-manager__hint">Черновик уже существует. Можно открыть его в списке.</p>}
          {draftVersion && <button type="button" className="classrooms-manager__danger" disabled={listBlocked || detailLoading} onClick={() => void removeSchedule('draft')}>Отменить черновик</button>}
          {pastWeek && versions.length > 0 && <button type="button" className="classrooms-manager__danger" disabled={listBlocked || detailLoading} onClick={() => void removeSchedule('week')}>Удалить расписание недели</button>}
          {archiveCount > 0 && <button type="button" className="classrooms-manager__secondary" aria-expanded={showHistory} disabled={periodBlocked} onClick={() => { if (showHistory && detail?.status === 'ARCHIVED') clearDetail(); setShowHistory(!showHistory); }}>{showHistory ? 'Скрыть историю версий' : 'Показать историю версий'} ({archiveCount})</button>}
          {versions.length === 0 ? <p>Версии расписания отсутствуют.</p> : visibleVersions.length === 0 ? <p>Сохранились только архивные версии. Откройте историю.</p> : <div className="classrooms-manager__table-wrapper" role="region" aria-label="Таблица версий" tabIndex={0}>
            <table className="classrooms-manager__table"><thead><tr><th scope="col">Версия</th><th scope="col">Статус</th><th scope="col">Занятий</th><th scope="col">Дата публикации</th><th scope="col">Действия</th></tr></thead><tbody>
              {[...visibleVersions].sort((a, b) => b.version - a.version).map((item) => <tr key={item.id}><th scope="row">Версия {item.version}</th><td>{statuses[item.status]}</td><td>{item._count.lessons}</td><td>{item.publishedAt ? new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Yekaterinburg' }).format(new Date(item.publishedAt)) : '—'}</td><td><button type="button" className="classrooms-manager__secondary" aria-pressed={selectedId === item.id} aria-label={`Открыть версию ${item.version}`} disabled={saving || lessonBusy || expired} onClick={() => openVersion(item.id)}>Открыть</button></td></tr>)}
            </tbody></table></div>}
        </>}
      </section>}
      {selectedId !== null && <section className="schedule-editor__panel" aria-label="Просмотр версии">
        {detailLoading && <p role="status">Загрузка занятий...</p>}
        {detailError && <p role="alert">{detailError}</p>}
        {detail && <>
          <h3>Версия {detail.version} — {statuses[detail.status]}</h3>
          <p>{detail.status === 'DRAFT' ? 'Черновик не виден в публичном расписании.' : 'Историческая или опубликованная версия доступна только для просмотра.'}</p>
          {detail.status === 'DRAFT' && <div className="classrooms-manager__actions"><button type="button" className="classrooms-manager__secondary" disabled={saving || lessonBusy || expired} onClick={() => setPreview(!preview)}>{preview ? 'Вернуться к редактированию' : 'Предпросмотр'}</button><button type="button" disabled={saving || lessonBusy || expired || detail.lessons.length === 0} onClick={() => void publish()}>{publishing ? 'Публикация...' : 'Опубликовать'}</button></div>}
          {detail.status === 'DRAFT' && !preview ? <AdminLessonEditor key={detail.id} scheduleId={detail.id} onBusyChange={setLessonBusy} onExpired={() => setExpired(true)} onChanged={() => { setListRevision((value) => value + 1); setDetailRevision((value) => value + 1); }} /> : detail.lessons.length === 0 ? <p>В этой версии пока нет занятий.</p> : <div className="classrooms-manager__table-wrapper" role="region" aria-label="Таблица занятий" tabIndex={0}>
            <table className="classrooms-manager__table"><thead><tr><th scope="col">Дата</th><th scope="col">Время</th><th scope="col">Группа и курс</th><th scope="col">Дисциплина</th><th scope="col">Вид занятия</th><th scope="col">Преподаватель</th><th scope="col">Аудитория</th></tr></thead><tbody>
              {detail.lessons.map((lesson) => <tr key={lesson.id}><td>{dateLabel(lesson.lessonDate)}</td><td>{lesson.startTime.slice(11, 16)}–{lesson.endTime.slice(11, 16)}</td><td>{lesson.groupAcademicYear.studyGroup.name}{lesson.subgroup ? ` — ${lesson.subgroup.name}` : ''} ({lesson.groupAcademicYear.course} курс)</td><th scope="row">{lesson.discipline.name}</th><td>{lessonTypes[lesson.lessonType]}</td><td>{[lesson.teacher.lastName, lesson.teacher.firstName, lesson.teacher.middleName].filter(Boolean).join(' ')}</td><td>{lesson.classroom?.number ?? 'Не назначена'}</td></tr>)}
            </tbody></table></div>}
        </>}
      </section>}
    </section>
  );
}
