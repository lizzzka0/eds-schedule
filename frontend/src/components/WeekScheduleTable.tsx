import type { AcademicWeek } from '../types/academic-week';
import type { Lesson } from '../types/lesson';

import {
  getWeekDates,
  getTodayDate,
  formatDay,
} from '../utils/date';

import { LessonCard } from './LessonCard';

interface WeekScheduleTableProps {
  readonly week: AcademicWeek;
  readonly lessons: Lesson[];
}

interface TimeSlot {
  readonly startTime: string;
  readonly endTime: string;
}

export function WeekScheduleTable({
  week,
  lessons,
}: WeekScheduleTableProps) {
  const dates = getWeekDates(
    week.startDate,
    week.endDate,
  );

  const today = getTodayDate();

  const weekLessons = lessons.filter(
    (lesson) => dates.includes(lesson.date),
  );

  const timeSlotsMap = new Map<string, TimeSlot>();

  for (const lesson of weekLessons) {
    const key =
      `${lesson.startTime}-${lesson.endTime}`;

    timeSlotsMap.set(key, {
      startTime: lesson.startTime,
      endTime: lesson.endTime,
    });
  }

  const timeSlots = [...timeSlotsMap.values()]
    .sort(
      (first, second) =>
        first.startTime.localeCompare(
          second.startTime,
        ) ||
        first.endTime.localeCompare(
          second.endTime,
        ),
    );

  if (weekLessons.length === 0) {
    return (
      <div className="schedule-empty" role="status">
        <p>На выбранную неделю занятия не найдены.</p>
      </div>
    );
  }

  return (
    <div
      className="schedule-table-wrapper"
      role="region"
      aria-label="Табличное расписание учебной недели"
      tabIndex={0}
    >
      <table className="schedule-table">
        <caption>
          Расписание учебной недели №{week.number}
        </caption>

        <thead>
          <tr>
            <th scope="col">
              Время
            </th>

            {dates.map((date) => (
              <th
                key={date}
                scope="col"
                className={
                  date === today
                    ? 'schedule-table__today'
                    : undefined
                }
              >
                <span>{formatDay(date)}</span>

                {date === today && (
                  <span className="today-label">
                    Сегодня
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {timeSlots.map((slot) => (
            <tr
              key={`${slot.startTime}-${slot.endTime}`}
            >
              <th
                scope="row"
                className="schedule-table__time"
              >
                <time dateTime={slot.startTime}>
                  {slot.startTime}
                </time>

                <span aria-hidden="true">—</span>

                <time dateTime={slot.endTime}>
                  {slot.endTime}
                </time>
              </th>

              {dates.map((date) => {
                const cellLessons = weekLessons
                  .filter(
                    (lesson) =>
                      lesson.date === date &&
                      lesson.startTime ===
                        slot.startTime &&
                      lesson.endTime ===
                        slot.endTime,
                  )
                  .sort(
                    (first, second) =>
                      first.id - second.id,
                  );

                return (
                  <td
                    key={date}
                    className={
                      date === today
                        ? 'schedule-table__cell schedule-table__cell--today'
                        : 'schedule-table__cell'
                    }
                  >
                    {cellLessons.length === 0 ? (
                      <span
                        className="schedule-table__empty"
                        aria-label="Нет занятий"
                      >
                        —
                      </span>
                    ) : (
                      <div className="schedule-table__lessons">
                        {cellLessons.map((lesson) => (
                          <LessonCard
                            key={lesson.id}
                            lesson={lesson}
                            compact
                          />
                        ))}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
