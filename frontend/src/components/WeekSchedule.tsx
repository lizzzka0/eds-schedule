import type { Lesson } from '../types/lesson';
import type { AcademicWeek } from '../types/academic-week';

import {
  getWeekDates,
  formatDay,
  getTodayDate,
} from '../utils/date';

import { LessonCard } from './LessonCard';

interface WeekScheduleProps {
  readonly week: AcademicWeek;
  readonly lessons: Lesson[];
}

export function WeekSchedule({
  week,
  lessons,
}: WeekScheduleProps) {
  const dates = getWeekDates(
    week.startDate,
    week.endDate,
  );

  const today = getTodayDate();

  return (
    <div className="week-schedule">
      {dates.map((date) => {
        const dayLessons = lessons
          .filter(
            (lesson) => lesson.date === date,
          )
          .sort(
            (first, second) =>
              first.startTime.localeCompare(
                second.startTime,
              ) || first.id - second.id,
          );

        const isToday = date === today;

        return (
          <section
            key={date}
            className={
              isToday
                ? 'week-schedule__day week-schedule__day--today'
                : 'week-schedule__day'
            }
          >
            <div className="week-schedule__header">
              <h2>{formatDay(date)}</h2>

              {isToday && (
                <span className="today-label">
                  Сегодня
                </span>
              )}

              <span className="week-schedule__count">
                Занятий: {dayLessons.length}
              </span>
            </div>

            {dayLessons.length === 0 ? (
              <div className="schedule-empty">
                <p>Занятия не найдены.</p>
              </div>
            ) : (
              <div className="week-schedule__lessons">
                {dayLessons.map((lesson) => (
                  <LessonCard
                    key={lesson.id}
                    lesson={lesson}
                    compact
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
