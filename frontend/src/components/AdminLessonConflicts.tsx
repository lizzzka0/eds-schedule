import type { AdminEditableLesson, AdminLessonContext } from '../types/admin-lesson';
import { conflictLabels } from './lesson-conflicts';
import type { LessonConflict } from './lesson-conflicts';
import { lessonConflictTitle } from './lesson-conflict-title';

interface Props { context: AdminLessonContext; conflicts: readonly LessonConflict[]; blocked: boolean; onEdit: (row: AdminEditableLesson) => void }
export function AdminLessonConflicts({ context, conflicts, blocked, onEdit }: Props) {
  const byId = new Map(context.lessons.map((row) => [row.id, row]));
  return <section className={conflicts.length ? 'lesson-conflicts lesson-conflicts--warning' : 'lesson-conflicts'} aria-label="Проверка конфликтов">
    <h4>Проверка конфликтов</h4>
    <p role="status">{conflicts.length ? `Найдено конфликтующих пар: ${conflicts.length}` : 'Конфликтов нет'}</p>
    <p>Проверяется весь черновик выбранной недели, независимо от фильтра. Граничные интервалы не пересекаются.</p>
    {conflicts.length > 0 && <details><summary>Показать причины и исправить занятия</summary><p>Черновик можно сохранить с конфликтами для дальнейшего исправления.</p><ol className="lesson-conflicts__pairs">
      {conflicts.map((conflict) => {
        const a = byId.get(conflict.lessonId); const b = byId.get(conflict.otherLessonId);
        if (!a || !b) return null;
        return <li key={`${a.id}/${b.id}`}><strong>{conflict.reasons.map((reason) => conflictLabels[reason]).join('; ')}</strong>
          <div className="lesson-conflicts__pair">{[a, b].map((row) => <div key={row.id}><p>{lessonConflictTitle(context, row)}</p><button type="button" className="classrooms-manager__secondary" aria-label={`Исправить занятие ${row.id}`} disabled={blocked} onClick={() => onEdit(row)}>Исправить</button></div>)}</div>
        </li>;
      })}
    </ol></details>}
  </section>;
}
