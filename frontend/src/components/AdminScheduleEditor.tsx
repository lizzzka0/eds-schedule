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
// Показываем только известные пользовательские сообщения сервера, а не произвольные детали ошибок.
const scheduleConflictReasons = new Set([
  'Выберите другую учебную неделю',
  'Копирование доступно только в пределах одного семестра',
  'В целевой неделе уже есть черновик или публикация',
  'В исходной неделе нет опубликованных занятий',
  'Не все занятия помещаются в границы целевой недели',
  'В исходном расписании есть неактивные или некорректные справочные данные',
  'Достигнут предел номера версии',
  'Данные изменились. Обновите расписание',
  'Публиковать можно только черновик',
  'Черновик не содержит занятий',
  'Устраните конфликты расписания перед публикацией',
  'Проверьте даты и время занятий перед публикацией',
  'В черновике есть неактивные или некорректные справочные данные',
]);
function scheduleConflictMessage(cause: unknown, operation: 'copy' | 'publish'): string {
  if (!(cause instanceof ApiError) || cause.status !== 409) return message(cause);
  const knownReason = cause.conflictReason && scheduleConflictReasons.has(cause.conflictReason) ? cause.conflictReason : undefined;
  if (operation === 'copy') {
    return knownReason
      ? `Копирование отклонено: ${knownReason}. Исходное расписание не изменено.`
      : 'Копирование отклонено: следующая неделя может быть занята, либо занятия не подходят по датам или справочникам. Исходное расписание не изменено.';
  }
  return knownReason
    ? `Публикация отклонена: ${knownReason}. Черновик сохранён.`
    : 'Публикация отклонена: проверьте конфликты, наличие занятий, даты, активность справочников и статус версии.';
}
function dateLabel(date: string): string { return date.slice(0, 10).split('-').reverse().join('.'); }

export function AdminScheduleEditor({ archiveOnly = false, onInteractionLockChange }: { readonly archiveOnly?: boolean; readonly onInteractionLockChange?: (locked: boolean) => void } = {}) {
  const [years, setYears] = useState<AdminAcademicYear[]>([]);
  const [semesters, setSemesters] = useState<AdminSemester[]>([]);
  const [weeks, setWeeks] = useState<AdminAcademicWeek[]>([]);
  const [yearId, setYearId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [weekId, setWeekId] = useState('');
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
  const [lessonEditing, setLessonEditing] = useState(false);
  const interactionLocked = saving || lessonBusy || lessonEditing;
  useEffect(() => {
    onInteractionLockChange?.(interactionLocked);
    return () => onInteractionLockChange?.(false);
  }, [interactionLocked, onInteractionLockChange]);
  useEffect(() => {
    if (!interactionLocked) return;
    const preventLoss = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', preventLoss);
    return () => window.removeEventListener('beforeunload', preventLoss);
  }, [interactionLocked]);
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
  const selectedWeek = availableWeeks[weekIndex];
  const pastWeek = Boolean(selectedWeek && selectedWeek.endDate.slice(0, 10) < getTodayDate());
  const visibleVersions = versions.filter((item) => archiveOnly ? item.status === 'ARCHIVED' || (pastWeek && item.status === 'PUBLISHED') : showHistory || item.status !== 'ARCHIVED');
  const publishedVersion = versions.find((item) => item.status === 'PUBLISHED');
  const nextWeek = weekIndex >= 0 ? availableWeeks[weekIndex + 1] : undefined;
  const canCopy = !archiveOnly && Boolean(publishedVersion && publishedVersion._count.lessons > 0 && nextWeek);
  const periodBlocked = periodLoading || periodFailed || interactionLocked || expired;
  const listBlocked = periodBlocked || listLoading || listFailed || !weekId;

  function clearDetail() { setPreview(false); setSelectedId(null); setDetail(null); setDetailError(null); setDetailLoading(false); }
  function changeWeek(value: string) {
    autoOpenDraft.current = !archiveOnly && Boolean(value);
    setShowHistory(false); setWeekId(value); setVersions([]); setListError(null); setListFailed(false); setListLoading(Boolean(value)); setNotice(null); clearDetail();
  }
  function openVersion(id: number) {
    setPreview(false);
    autoOpenDraft.current = false; setDetail(null); setDetailError(null); setDetailLoading(true); setSelectedId(id); setDetailRevision((value) => value + 1);
  }
  function reloadPeriods() {
    setYearId(''); setSemesterId(''); changeWeek(''); setPeriodError(null); setPeriodLoading(true); setPeriodRevision((value) => value + 1);
  }
  function reloadVersions() {
    autoOpenDraft.current = !archiveOnly; setVersions([]); setListError(null); setListLoading(true); setNotice(null); clearDetail(); setListRevision((value) => value + 1);
  }
  async function createDraft() {
    if (archiveOnly || listBlocked || hasDraft || busy.current) return;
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
    if (listBlocked || !canCopy || !nextWeek || !selectedWeek || busy.current) return;
    const source = selectedWeek;
    const target = nextWeek;
    if (!window.confirm(`Скопировать опубликованное расписание недели №${source.number} на неделю №${target.number} (${dateLabel(target.startDate)} – ${dateLabel(target.endDate)})? Будет создан черновик, исходное расписание сохранится.`)) return;
    busy.current = true; setSaving(true); setListError(null); setNotice(null);
    try {
      const row = await copyAdminSchedule(source.id, target.id);
      if (!mounted.current) return;
      changeWeek(String(target.id));
      setNotice('Расписание скопировано в черновик следующей недели.');
      openVersion(row.id);
    } catch (cause) {
      if (!mounted.current) return;
      if (cause instanceof ApiError && cause.status === 401) setExpired(true);
      setListError(scheduleConflictMessage(cause, 'copy'));
    } finally { busy.current = false; if (mounted.current) setSaving(false); }
  }

  async function removeSchedule(kind: 'draft' | 'week') {
    if (listBlocked || detailLoading || busy.current || (kind === 'draft' ? archiveOnly || !draftVersion : !pastWeek || !versions.length)) return;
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
    if (archiveOnly || !detail || detail.status !== 'DRAFT' || interactionLocked || expired || busy.current) return;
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
      setDetailError(scheduleConflictMessage(cause, 'publish'));
    } finally { busy.current = false; if (mounted.current) { setSaving(false); setPublishing(false); } }
  }

  return (
    <section className="classrooms-manager schedule-editor" aria-label={archiveOnly ? 'Архив расписаний' : 'Редактор расписания'}>
      <header className="classrooms-manager__header"><div><h2>{archiveOnly ? 'Архив расписаний' : 'Редактор расписания'}</h2><p>{archiveOnly ? 'Выберите неделю: здесь доступны предыдущие версии и публикации завершившихся недель.' : 'Выберите учебную неделю, составьте расписание и опубликуйте его.'}</p></div>
        <button type="button" className="classrooms-manager__secondary" disabled={periodLoading || interactionLocked || expired} onClick={reloadPeriods}><AppIcon name="refresh" />Обновить периоды</button>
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
        <h3>{archiveOnly ? 'Архивные расписания' : 'Версии расписания'}</h3>
        <div className="classrooms-manager__actions">
          {!archiveOnly && <button type="button" disabled={listBlocked || hasDraft} onClick={() => void createDraft()}><AppIcon name={versions.some((item) => item.status === 'PUBLISHED') && !hasDraft ? 'edit' : 'add'} />{saving ? (publishing ? 'Выполнение...' : 'Создание...') : versions.some((item) => item.status === 'PUBLISHED') && !hasDraft ? 'Внести изменения' : 'Создать черновик'}</button>}
          <button type="button" className="classrooms-manager__secondary" disabled={periodBlocked || listLoading} onClick={reloadVersions}><AppIcon name="refresh" />Обновить версии</button>
        </div>
        {listError && <p role="alert">{listError}</p>}{notice && <p role="status">{notice}</p>}
        {listLoading ? <p role="status">Загрузка версий...</p> : !listFailed && <>
          {!archiveOnly && publishedVersion && <div className="schedule-editor__panel" aria-label="Копирование на следующую неделю">
            <div className="classrooms-manager__actions">
              <button type="button" className="classrooms-manager__secondary" disabled={listBlocked || !canCopy} onClick={() => void copyWeek()}><AppIcon name="copy" />Копировать на следующую неделю</button>
            </div>
            <p className="classrooms-manager__hint">{!nextWeek ? 'Следующей учебной недели в этом семестре нет. Добавьте её в учебных периодах, если семестр ещё продолжается.' : publishedVersion._count.lessons === 0 ? 'В опубликованном расписании нет занятий.' : `Следующая неделя: №${nextWeek.number}, ${dateLabel(nextWeek.startDate)} – ${dateLabel(nextWeek.endDate)}. Будет создан черновик на основе действующей публикации без перезаписи существующего расписания.`}</p>
          </div>}
          {!archiveOnly && !publishedVersion && <p className="classrooms-manager__hint">Для копирования на следующую неделю сначала опубликуйте расписание.</p>}
          {!archiveOnly && hasDraft && <p className="classrooms-manager__hint">Черновик уже существует. Можно открыть его в списке.</p>}
          {!archiveOnly && draftVersion && <button type="button" className="classrooms-manager__danger" disabled={listBlocked || detailLoading} onClick={() => void removeSchedule('draft')}><AppIcon name="cancel" />Отменить черновик</button>}
          {pastWeek && versions.length > 0 && <button type="button" className="classrooms-manager__danger" disabled={listBlocked || detailLoading} onClick={() => void removeSchedule('week')}><AppIcon name="delete" />Удалить расписание недели</button>}
          {!archiveOnly && <button type="button" className="classrooms-manager__secondary" aria-expanded={showHistory} disabled={listBlocked || archiveCount === 0} onClick={() => { if (showHistory && detail?.status === 'ARCHIVED') clearDetail(); setShowHistory(!showHistory); }}><AppIcon name="archive" />{showHistory ? 'Скрыть историю версий' : 'Показать историю версий'} ({archiveCount})</button>}
          {!archiveOnly && archiveCount === 0 && <p className="classrooms-manager__hint">История появится после повторной публикации расписания этой недели.</p>}
          {archiveOnly && visibleVersions.length === 0 ? <p>Архивные расписания отсутствуют.</p> : versions.length === 0 ? <p>Версии расписания отсутствуют.</p> : visibleVersions.length === 0 ? <p>Сохранились только архивные версии. Откройте историю.</p> : <div className="classrooms-manager__table-wrapper" role="region" aria-label="Таблица версий" tabIndex={0}>
            <table className="classrooms-manager__table"><thead><tr><th scope="col">Версия</th><th scope="col">Статус</th><th scope="col">Занятий</th><th scope="col">Дата публикации</th><th scope="col">Действия</th></tr></thead><tbody>
              {[...visibleVersions].sort((a, b) => b.version - a.version).map((item) => <tr key={item.id}><th scope="row">Версия {item.version}</th><td>{statuses[item.status]}</td><td>{item._count.lessons}</td><td>{item.publishedAt ? new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Yekaterinburg' }).format(new Date(item.publishedAt)) : '—'}</td><td><button type="button" className="classrooms-manager__secondary" aria-pressed={selectedId === item.id} aria-label={`Открыть версию ${item.version}`} disabled={interactionLocked || expired} onClick={() => openVersion(item.id)}>Открыть</button></td></tr>)}
            </tbody></table></div>}
        </>}
      </section>}
      {selectedId !== null && <section className="schedule-editor__panel" aria-label="Просмотр версии">
        {detailLoading && <p role="status">Загрузка занятий...</p>}
        {detailError && <p role="alert">{detailError}</p>}
        {detail && <>
          <h3>Версия {detail.version} — {statuses[detail.status]}</h3>
          <p>{detail.status === 'DRAFT' ? 'Черновик не виден в публичном расписании.' : 'Историческая или опубликованная версия доступна только для просмотра.'}</p>
          {!archiveOnly && lessonEditing && <p className="classrooms-manager__hint" role="status">Сохраните занятие или завершите текущую операцию, чтобы сменить неделю, открыть другую версию или опубликовать расписание.</p>}
          {!archiveOnly && detail.status === 'DRAFT' && <div className="classrooms-manager__actions"><button type="button" className="classrooms-manager__secondary" disabled={interactionLocked || expired} onClick={() => setPreview(!preview)}><AppIcon name={preview ? 'edit' : 'show'} />{preview ? 'Вернуться к редактированию' : 'Предпросмотр'}</button><button type="button" disabled={interactionLocked || expired || detail.lessons.length === 0} onClick={() => void publish()}><AppIcon name="check" />{publishing ? 'Публикация...' : 'Опубликовать'}</button></div>}
          {!archiveOnly && detail.status === 'DRAFT' && !preview ? <AdminLessonEditor key={detail.id} scheduleId={detail.id} onBusyChange={setLessonBusy} onEditingChange={setLessonEditing} onExpired={() => setExpired(true)} onChanged={() => { setListRevision((value) => value + 1); setDetailRevision((value) => value + 1); }} /> : detail.lessons.length === 0 ? <p>В этой версии пока нет занятий.</p> : <div className="classrooms-manager__table-wrapper" role="region" aria-label="Таблица занятий" tabIndex={0}>
            <table className="classrooms-manager__table"><thead><tr><th scope="col">Дата</th><th scope="col">Время</th><th scope="col">Группа и курс</th><th scope="col">Дисциплина</th><th scope="col">Вид занятия</th><th scope="col">Преподаватель</th><th scope="col">Аудитория</th></tr></thead><tbody>
              {detail.lessons.map((lesson) => <tr key={lesson.id}><td>{dateLabel(lesson.lessonDate)}</td><td>{lesson.startTime.slice(11, 16)}–{lesson.endTime.slice(11, 16)}</td><td>{lesson.groupAcademicYear.studyGroup.name}{lesson.subgroup ? ` — ${lesson.subgroup.name}` : ''} ({lesson.groupAcademicYear.course} курс)</td><th scope="row">{lesson.discipline.name}</th><td>{lessonTypes[lesson.lessonType]}</td><td>{[lesson.teacher.lastName, lesson.teacher.firstName, lesson.teacher.middleName].filter(Boolean).join(' ')}</td><td>{lesson.classroom?.number ?? 'Не назначена'}</td></tr>)}
            </tbody></table></div>}
        </>}
      </section>}
    </section>
  );
}
