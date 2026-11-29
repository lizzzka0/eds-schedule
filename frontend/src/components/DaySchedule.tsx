import type { Lesson } from '../types/lesson';

import { formatDay } from '../utils/date';
import { LessonCard } from './LessonCard';

interface DayScheduleProps {
  readonly date: string;
  readonly lessons: Lesson[];
}

export function DaySchedule({
  date,
  lessons,
}: DayScheduleProps) {
  const dayLessons = lessons
    .filter((lesson) => lesson.date === date)
    .sort(
      (first, second) =>
        first.startTime.localeCompare(
          second.startTime,
        ) || first.id - second.id,
    );

  return (
    <section className="day-schedule">
      <div className="day-schedule__header">
        <h2>{formatDay(date)}</h2>

        <span className="day-schedule__count">
          Количество занятий: {dayLessons.length}
        </span>
      </div>

      {dayLessons.length === 0 ? (
        <div className="schedule-empty">
          <p>На выбранный день занятия не найдены.</p>
        </div>
      ) : (
        <div className="day-schedule__lessons">
          {dayLessons.map((lesson) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
            />
          ))}
        </div>
      )}
    </section>
  );
}
