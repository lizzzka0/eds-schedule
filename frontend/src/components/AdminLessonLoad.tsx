import { useState } from 'react';
import type { AdminEditableLesson, AdminLessonContext } from '../types/admin-lesson';
import { ACADEMIC_MINUTES, disciplineMinutes, formatAcademicHours, limitKey, parseLimit, totalMinutes } from './lesson-editor-settings';
import type { WeeklyLimits } from './lesson-editor-settings';

interface Props { context: AdminLessonContext; rows: readonly AdminEditableLesson[]; groupId: string | null; limits: WeeklyLimits; blocked: boolean; onLimitChange: (key: string, value: number | undefined) => void }
export function AdminLessonLoad({ context, rows, groupId, limits, blocked, onLimitChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const totals = disciplineMinutes(rows);
  const minutes = totalMinutes(rows);
  const disciplines = context.disciplines.filter((item) => totals.has(item.id) || (groupId !== null && (limits[limitKey(groupId, item.id)] !== undefined)));
  const available = context.disciplines.filter((item) => item.isActive && !disciplines.some((row) => row.id === item.id));
  const over = groupId !== null && disciplines.some((item) => {
    const limit = limits[limitKey(groupId, item.id)];
    return limit !== undefined && (totals.get(item.id) ?? 0) > limit * ACADEMIC_MINUTES;
  });
  return <section className="lesson-load" aria-label="Учебная нагрузка">
    <div className="lesson-load__summary">
      <div><h4>Учебная нагрузка</h4><p aria-live="polite">Распределено за выбранную учебную неделю: <strong>{formatAcademicHours(minutes)} ак. ч.</strong> ({minutes} мин)</p></div>
      <button type="button" className="classrooms-manager__secondary" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? 'Скрыть нагрузку по дисциплинам' : 'Нагрузка по дисциплинам'}</button>
    </div>
    {over && <p className="lesson-load__warning" role="status">Превышен локальный недельный лимит по одной или нескольким дисциплинам.</p>}
    {expanded && <>
      <p>Расчёт по занятиям выбранной версии и текущему фильтру за весь учебный период недели. 1 академический час = 45 минут. Занятия разных подгрупп суммируются отдельно; это суммарная длительность занятий, а не индивидуальная нагрузка студента.</p>
      <p>{groupId === null ? 'Для задания необязательных недельных лимитов выберите одну учебную группу.' : 'Показаны дисциплины с занятиями этой группы за неделю и дисциплины с заданным лимитом. Лимиты хранятся в этом браузере для группы данного учебного года. Пустое поле — без лимита. Превышение не запрещает сохранение. Это не официальный учебный план.'}</p>
      {groupId !== null && available.length > 0 && <AddDisciplineLimit key={groupId} groupId={groupId} available={available} blocked={blocked} onLimitChange={onLimitChange} />}
      {disciplines.length === 0 ? <p>Нет дисциплин для расчёта.</p> : <div className="lesson-load__scroll" role="region" aria-label="Таблица учебной нагрузки" tabIndex={0}>
        <table className="lesson-load__table"><thead><tr><th scope="col">Дисциплина</th><th scope="col">Распределено, ак. ч.</th>{groupId !== null && <><th scope="col">Лимит, ак. ч.</th><th scope="col">Осталось / превышение</th></>}</tr></thead><tbody>
          {disciplines.map((item) => {
            const used = totals.get(item.id) ?? 0;
            const key = groupId === null ? '' : limitKey(groupId, item.id);
            const limit = groupId === null ? undefined : limits[key];
            const left = limit === undefined ? null : limit * ACADEMIC_MINUTES - used;
            return <tr key={item.id}><th scope="row">{item.name}</th><td>{formatAcademicHours(used)} ({used} мин)</td>{groupId !== null && <><td><input type="number" min={0} max={999} step={1} aria-label={`Лимит: ${item.name}`} value={limit ?? ''} disabled={blocked} onChange={(event) => { const text = event.target.value; const value = parseLimit(text); if (text === '' || value !== undefined) onLimitChange(key, value); }} /></td><td className={left !== null && left < 0 ? 'lesson-load__warning' : undefined}>{left === null ? 'Не задан' : left < 0 ? `Превышение: ${formatAcademicHours(-left)} ак. ч.` : `Осталось: ${formatAcademicHours(left)} ак. ч.`}</td></>}</tr>;
          })}
        </tbody></table>
      </div>}
    </>}
  </section>;
}

function AddDisciplineLimit({ groupId, available, blocked, onLimitChange }: { groupId: string; available: AdminLessonContext['disciplines']; blocked: boolean; onLimitChange: Props['onLimitChange'] }) {
  const [selected, setSelected] = useState('');
  const [hours, setHours] = useState('');
  const validSelection = available.some((item) => String(item.id) === selected);
  const limit = parseLimit(hours);
  return <div className="lesson-week__toolbar">
    <label>Дисциплина для лимита<select value={validSelection ? selected : ''} disabled={blocked} onChange={(event) => setSelected(event.target.value)}><option value="">Выберите дисциплину</option>{available.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label>Недельный лимит, ак. ч.<input type="number" min={0} max={999} step={1} value={hours} disabled={blocked} onChange={(event) => setHours(event.target.value)} /></label>
    <button type="button" className="classrooms-manager__secondary" disabled={blocked || !validSelection || limit === undefined} onClick={() => { if (validSelection && limit !== undefined) { onLimitChange(limitKey(groupId, selected), limit); setSelected(''); setHours(''); } }}>Добавить дисциплину в нагрузку</button>
  </div>;
}
