import { useId } from 'react';

import type {
  AcademicWeek,
} from '../types/academic-week';

import {
  findCurrentAcademicWeek,
  formatWeekRange,
} from '../utils/date';

import { AppIcon } from './AppIcon';

import './PublicSchedule.icons.css';

interface WeekNavigationProps {
  readonly weeks: AcademicWeek[];
  readonly selectedWeekId: number;
  readonly onWeekChange: (weekId: number) => void;
}

export function WeekNavigation({
  weeks,
  selectedWeekId,
  onWeekChange,
}: WeekNavigationProps) {
  const selectId = useId();

  const sortedWeeks = [...weeks].sort(
    (first, second) =>
      first.startDate.localeCompare(
        second.startDate,
      ) || first.id - second.id,
  );

  const selectedIndex = sortedWeeks.findIndex(
    (week) => week.id === selectedWeekId,
  );

  const selectedWeek = sortedWeeks[selectedIndex];

  const currentWeek = findCurrentAcademicWeek(
    sortedWeeks,
  );

  if (!selectedWeek) {
    return null;
  }

  const previousWeek =
    sortedWeeks[selectedIndex - 1];

  const nextWeek =
    sortedWeeks[selectedIndex + 1];

  return (
    <section
      className="week-navigation"
      aria-label="Навигация по учебным неделям"
    >
      <div className="week-navigation__header">
        <button
          type="button"
          className="week-navigation__arrow"
          aria-label="Предыдущая учебная неделя"
          disabled={!previousWeek}
          onClick={() => {
            if (previousWeek) {
              onWeekChange(previousWeek.id);
            }
          }}
        >
          <AppIcon
            name="previous"
            size={26}
          />
        </button>

        <div
          className="week-navigation__period"
          aria-live="polite"
        >
          <div
            className="public-week-icon"
            aria-hidden="true"
          >
            <AppIcon
              name="schedule"
              size={30}
              strokeWidth={1.7}
            />
          </div>

          <h2>
            {formatWeekRange(
              selectedWeek.startDate,
              selectedWeek.endDate,
            )}
          </h2>

          <p>
            Учебная неделя №{selectedWeek.number}
          </p>

          <p>
            {selectedWeek.academicYear} учебный год
            {' · '}
            {selectedWeek.semesterNumber} семестр
          </p>
        </div>

        <button
          type="button"
          className="week-navigation__arrow"
          aria-label="Следующая учебная неделя"
          disabled={!nextWeek}
          onClick={() => {
            if (nextWeek) {
              onWeekChange(nextWeek.id);
            }
          }}
        >
          <AppIcon
            name="next"
            size={26}
          />
        </button>
      </div>

      <div className="week-navigation__controls">
        <div className="week-navigation__select">
          <label
            htmlFor={selectId}
            className="public-field-label"
          >
            <AppIcon
              name="academicPeriods"
              size={19}
            />

            Учебная неделя
          </label>

          <select
            id={selectId}
            value={selectedWeekId}
            onChange={(event) =>
              onWeekChange(
                Number(event.target.value),
              )
            }
          >
            {sortedWeeks.map((week) => (
              <option
                key={week.id}
                value={week.id}
              >
                Неделя №{week.number}
                {' — '}
                {formatWeekRange(
                  week.startDate,
                  week.endDate,
                )}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="week-navigation__today"
          disabled={
            !currentWeek ||
            currentWeek.id === selectedWeekId
          }
          onClick={() => {
            if (currentWeek) {
              onWeekChange(currentWeek.id);
            }
          }}
        >
          <AppIcon
            name="schedule"
            size={19}
          />

          Текущая неделя
        </button>
      </div>

      <p
        className={
          selectedWeek.hasPublishedSchedule
            ? 'week-status week-status--published'
            : 'week-status week-status--unpublished'
        }
        role="status"
      >
        <AppIcon
          name={
            selectedWeek.hasPublishedSchedule
              ? 'active'
              : 'time'
          }
          size={19}
        />

        {selectedWeek.hasPublishedSchedule
          ? 'Расписание опубликовано'
          : 'Расписание пока не опубликовано'}
      </p>
    </section>
  );
}