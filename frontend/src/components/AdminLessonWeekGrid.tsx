import { useState } from 'react';
import { AdminGridSettings } from './AdminGridSettings';
import type { AdminEditableLesson, AdminLessonContext } from '../types/admin-lesson';
import { dayTitle, gridDays, gridSlots, lessonTime, plusDays } from './lesson-week-grid';
import type { LessonSlot } from './lesson-week-grid';

interface Props {
  context: AdminLessonContext;
  rows: readonly AdminEditableLesson[];
  conflictIds: ReadonlySet<number>;
  page: string;
  blocked: boolean;
  shortcuts: readonly LessonSlot[];
  onShortcutsChange: (slots: LessonSlot[]) => void;
  onPage: (day: string) => void;
  onAdd: (day: string, slot: LessonSlot) => void;
  onEdit: (row: AdminEditableLesson) => void;
}
export function AdminLessonWeekGrid({ context, rows, conflictIds, page, blocked, shortcuts, onShortcutsChange, onPage, onAdd, onEdit }: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const days = gridDays(page, context.endDate);
  const slots = gridSlots(rows, shortcuts);
  const gridBlocked = blocked || settingsOpen;
  return <section className="lesson-week" aria-label="Недельная сетка">
    <div className="classrooms-manager__actions lesson-week__range">
      <button type="button" className="classrooms-manager__secondary" disabled={gridBlocked || page <= context.startDate} onClick={() => { const previous = plusDays(page, -7); onPage(previous < context.startDate ? context.startDate : previous); }}>Предыдущие дни</button>
      <span>{page.split('-').reverse().join('.')} — {days[days.length - 1]?.split('-').reverse().join('.')}</span>
      <button type="button" className="classrooms-manager__secondary" disabled={gridBlocked || plusDays(page, 7) > context.endDate} onClick={() => onPage(plusDays(page, 7))}>Следующие дни</button>
    </div>
    <div className="classrooms-manager__actions"><button type="button" className="classrooms-manager__secondary" disabled={blocked || settingsOpen} onClick={() => setSettingsOpen(true)}>Настроить время сетки</button></div>
    {settingsOpen && <AdminGridSettings slots={shortcuts} blocked={blocked} onSave={(value) => { onShortcutsChange(value); setSettingsOpen(false); }} onCancel={() => setSettingsOpen(false)} />}
    <p className="lesson-week__hint">Нажмите «+» для добавления или карточку для изменения занятия. Интервалы можно настроить, а время отдельного занятия изменить в форме. Наличие кнопки «+» не означает отсутствие конфликта.</p>
    <div className="lesson-week__scroll" role="region" aria-label="Сетка занятий по дням и времени" tabIndex={0}>
      <table className="lesson-week__table"><thead><tr><th scope="col">Время</th>{days.map((day) => <th key={day} scope="col">{dayTitle(day)}</th>)}</tr></thead><tbody>
        {slots.map((slot) => <tr key={`${slot.start}/${slot.end}`}><th scope="row">{slot.start}–{slot.end}</th>{days.map((day) => {
          const lessons = rows.filter((row) => row.lessonDate.slice(0, 10) === day && lessonTime(row.startTime) === slot.start && lessonTime(row.endTime) === slot.end);
          return <td key={day}><div className="lesson-week__cell">
            {lessons.map((row) => {
              const group = context.groups.find((item) => item.id === row.groupAcademicYearId);
              const teacher = context.teachers.find((item) => item.id === row.teacherId);
              const discipline = context.disciplines.find((item) => item.id === row.disciplineId)?.name ?? 'Дисциплина недоступна';
              const subgroup = context.subgroups.find((item) => item.id === row.subgroupId);
              const room = context.classrooms.find((item) => item.id === row.classroomId);
              return <button key={row.id} type="button" className={conflictIds.has(row.id) ? 'lesson-week__card lesson-week__card--conflict' : 'lesson-week__card'} disabled={gridBlocked} onClick={() => onEdit(row)} aria-label={`Изменить занятие ${row.id}: ${discipline}, ${day}, ${slot.start}`}>
                {conflictIds.has(row.id) && <span className="lesson-conflict-badge">Есть конфликт</span>}
                <strong>{discipline}</strong><span>{group ? `${group.studyGroup.name} · ${group.course} курс` : 'Группа недоступна'}{subgroup ? ` · ${subgroup.name}` : ''}</span>
                <span>{teacher ? [teacher.lastName, teacher.firstName, teacher.middleName].filter(Boolean).join(' ') : 'Преподаватель недоступен'}</span><small>{room ? `Ауд. ${room.number}` : 'Аудитория не назначена'}</small>
              </button>;
            })}
            <button type="button" className="lesson-week__add" disabled={gridBlocked} aria-label={`Добавить занятие ${day} ${slot.start}–${slot.end}`} onClick={() => onAdd(day, slot)}>+</button>
          </div></td>;
        })}</tr>)}
      </tbody></table>
    </div>
  </section>;
}
