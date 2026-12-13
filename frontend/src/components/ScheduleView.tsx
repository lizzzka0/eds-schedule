import { useState } from 'react';

import type {
  AcademicWeek,
} from '../types/academic-week';

import type {
  Lesson,
} from '../types/lesson';

import {
  getWeekDates,
  getTodayDate,
  formatDay,
} from '../utils/date';

import { DaySchedule } from './DaySchedule';
import { WeekSchedule } from './WeekSchedule';
import { WeekScheduleTable } from './WeekScheduleTable';

import { AppIcon } from './AppIcon';

import './PublicSchedule.icons.css';

type ViewMode =
  | 'week'
  | 'table'
  | 'day';

interface ScheduleViewProps {
  readonly week: AcademicWeek;
  readonly lessons: Lesson[];
}

export function ScheduleView({
  week,
  lessons,
}: ScheduleViewProps) {
  const [viewMode, setViewMode] =
    useState<ViewMode>('week');

  const [selectedDate, setSelectedDate] =
    useState<string>(getTodayDate);

  const dates = getWeekDates(
    week.startDate,
    week.endDate,
  );

  const today = getTodayDate();

  const activeDate = dates.includes(selectedDate)
    ? selectedDate
    : dates.includes(today)
      ? today
      : dates[0];

  return (
    <section
      className="schedule-view"
      aria-label="Просмотр расписания"
    >
      {/* Панель управления режимами просмотра */}

      <div className="schedule-view__toolbar">
        <div
          className="schedule-view__switch"
          role="group"
          aria-label="Режим просмотра расписания"
        >
          <button
            type="button"
            className={
              viewMode === 'week'
                ? 'view-button view-button--active'
                : 'view-button'
            }
            aria-pressed={viewMode === 'week'}
            onClick={() => setViewMode('week')}
          >
            <AppIcon
              name="schedule"
              size={20}
            />

            Неделя
          </button>

          <button
            type="button"
            className={
              viewMode === 'table'
                ? 'view-button view-button--active'
                : 'view-button'
            }
            aria-pressed={viewMode === 'table'}
            onClick={() => setViewMode('table')}
          >
            <AppIcon
              name="table"
              size={20}
            />

            Таблица
          </button>

          <button
            type="button"
            className={
              viewMode === 'day'
                ? 'view-button view-button--active'
                : 'view-button'
            }
            aria-pressed={viewMode === 'day'}
            onClick={() => setViewMode('day')}
          >
            <AppIcon
              name="list"
              size={20}
            />

            День
          </button>
        </div>

        <span
          className="schedule-view__count"
          role="status"
        >
          <AppIcon
            name="disciplines"
            size={19}
          />

          Занятий за неделю: {lessons.length}
        </span>
      </div>

      {/* Выбор дня недели */}

      {viewMode === 'day' && (
        <div
          className="schedule-view__days"
          role="group"
          aria-label="Выбор дня недели"
        >
          {dates.map((date) => {
            const isSelected = date === activeDate;
            const isToday = date === today;

            return (
              <button
                key={date}
                type="button"
                className={
                  isSelected
                    ? 'day-button day-button--active'
                    : 'day-button'
                }
                aria-pressed={isSelected}
                aria-current={
                  isToday ? 'date' : undefined
                }
                onClick={() =>
                  setSelectedDate(date)
                }
              >
                {isToday && (
                  <AppIcon
                    name="schedule"
                    size={17}
                  />
                )}

                {formatDay(date)}
              </button>
            );
          })}
        </div>
      )}

      {/* Отображение расписания */}

      {viewMode === 'week' ? (
        <WeekSchedule
          week={week}
          lessons={lessons}
        />
      ) : viewMode === 'table' ? (
        <WeekScheduleTable
          week={week}
          lessons={lessons}
        />
      ) : activeDate ? (
        <DaySchedule
          date={activeDate}
          lessons={lessons}
        />
      ) : (
        <div className="schedule-empty">
          <p>Нет доступных учебных дней.</p>
        </div>
      )}
    </section>
  );
}