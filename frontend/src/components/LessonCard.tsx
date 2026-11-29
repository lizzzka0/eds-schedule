import type { Lesson } from '../types/lesson';

interface LessonCardProps {
  readonly lesson: Lesson;
  readonly compact?: boolean;
}

export function LessonCard({
  lesson,
  compact = false,
}: LessonCardProps) {
  const lessonTypeClasses: Record<string, string> = {
    Лекция: 'lecture',
    Семинар: 'seminar',
    'Практическое занятие': 'practical',
    Консультация: 'consultation',
    Экзамен: 'exam',
    Зачёт: 'credit',
  };

  const typeClass =
    lessonTypeClasses[lesson.lessonType] ??
    'default';

  const className = [
    'lesson-card',
    `lesson-card--${typeClass}`,
    compact ? 'lesson-card--compact' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      className={className}
      aria-label={`${lesson.discipline}, ${lesson.studyGroup}`}
    >
      <div className="lesson-card__header">
        <div className="lesson-card__time">
          <time dateTime={lesson.startTime}>
            {lesson.startTime}
          </time>

          <span aria-hidden="true"> — </span>

          <time dateTime={lesson.endTime}>
            {lesson.endTime}
          </time>
        </div>

        <span className="lesson-card__type">
          {lesson.lessonType}
        </span>
      </div>

      <h3 className="lesson-card__discipline">
        {lesson.discipline}
      </h3>

      <dl className="lesson-card__details">
        <div className="lesson-card__detail">
          <dt>Учебная группа</dt>
          <dd>{lesson.studyGroup}</dd>
        </div>

        <div className="lesson-card__detail">
          <dt>Преподаватель</dt>
          <dd>{lesson.teacher}</dd>
        </div>

        <div className="lesson-card__detail">
          <dt>Аудитория</dt>
          <dd>{lesson.classroom}</dd>
        </div>
      </dl>
    </article>
  );
}
