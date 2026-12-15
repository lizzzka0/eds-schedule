import type { AdminEditableLesson, AdminLessonContext } from '../types/admin-lesson';
import { dayTitle, gridDays, gridSlots, lessonTime, plusDays } from './lesson-week-grid';
import type { LessonSlot } from './lesson-week-grid';

interface Props {
  context: AdminLessonContext;
  rows: readonly AdminEditableLesson[];
  page: string;
  blocked: boolean;
  onPage: (day: string) => void;
  onAdd: (day: string, slot: LessonSlot) => void;
  onEdit: (row: AdminEditableLesson) => void;
}
export function AdminLessonWeekGrid({ context, rows, page, blocked, onPage, onAdd, onEdit }: Props) {
  const days = gridDays(page, context.endDate);
  const slots = gridSlots(rows);
  return <section className="lesson-week" aria-label="Недельная сетка">
    <div className="classrooms-manager__actions lesson-week__range">
      <button type="button" className="classrooms-manager__secondary" disabled={blocked || page <= context.startDate} onClick={() => { const previous = plusDays(page, -7); onPage(previous < context.startDate ? context.startDate : previous); }}>Предыдущие дни</button>
      <span>{page.split('-').reverse().join('.')} — {days[days.length - 1]?.split('-').reverse().join('.')}</span>
      <button type="button" className="classrooms-manager__secondary" disabled={blocked || plusDays(page, 7) > context.endDate} onClick={() => onPage(plusDays(page, 7))}>Следующие дни</button>
    </div>
    <p className="lesson-week__hint">Нажмите «+» для добавления или карточку для изменения занятия. Интервалы — подсказки, а не утверждённые звонки. Другие интервалы можно задать вручную. Наличие кнопки «+» не означает отсутствие конфликта.</p>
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
              return <button key={row.id} type="button" className="lesson-week__card" disabled={blocked} onClick={() => onEdit(row)} aria-label={`Изменить занятие ${row.id}: ${discipline}, ${day}, ${slot.start}`}>
                <strong>{discipline}</strong><span>{group ? `${group.studyGroup.name} · ${group.course} курс` : 'Группа недоступна'}{subgroup ? ` · ${subgroup.name}` : ''}</span>
                <span>{teacher ? [teacher.lastName, teacher.firstName, teacher.middleName].filter(Boolean).join(' ') : 'Преподаватель недоступен'}</span><small>{room ? `Ауд. ${room.number}` : 'Аудитория не назначена'}</small>
              </button>;
            })}
            <button type="button" className="lesson-week__add" disabled={blocked} aria-label={`Добавить занятие ${day} ${slot.start}–${slot.end}`} onClick={() => onAdd(day, slot)}>+</button>
          </div></td>;
        })}</tr>)}
      </tbody></table>
    </div>
  </section>;
}
