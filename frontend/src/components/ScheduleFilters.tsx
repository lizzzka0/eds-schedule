import { useId } from 'react';

import type { StudyGroup } from '../types/study-group';
import type { Teacher } from '../types/teacher';
import type { Classroom } from '../types/classroom';
import type { LessonFilters } from '../types/lesson-filters';

import { AppIcon } from './AppIcon';

import './PublicSchedule.icons.css';

interface ScheduleFiltersProps {
  readonly studyGroups: StudyGroup[];
  readonly teachers: Teacher[];
  readonly classrooms: Classroom[];
  readonly filters: LessonFilters;

  readonly onFiltersChange: (
    filters: LessonFilters,
  ) => void;
}

export function ScheduleFilters({
  studyGroups,
  teachers,
  classrooms,
  filters,
  onFiltersChange,
}: ScheduleFiltersProps) {
  const groupSelectId = useId();
  const teacherSelectId = useId();
  const classroomSelectId = useId();

  const activeFiltersCount = [
    filters.studyGroupId,
    filters.teacherId,
    filters.classroomId,
  ].filter(
    (value) => value !== undefined,
  ).length;

  function updateFilter(
    name:
      | 'studyGroupId'
      | 'teacherId'
      | 'classroomId',
    value: string,
  ) {
    onFiltersChange({
      ...filters,
      [name]:
        value === ''
          ? undefined
          : Number(value),
    });
  }

  function resetFilters() {
    onFiltersChange({
      academicWeekId: filters.academicWeekId,
    });
  }

  return (
    <section
      className="schedule-filters"
      aria-label="Фильтры расписания"
    >
      {/* Заголовок */}

      <div className="schedule-filters__header">
        <h2 className="public-section-heading">
          <AppIcon name="filter" size={24} />
          Фильтры расписания
        </h2>

        <span aria-live="polite">
          {activeFiltersCount > 0
            ? `Активных фильтров: ${activeFiltersCount}`
            : 'Фильтры не выбраны'}
        </span>
      </div>

      {/* Поля фильтрации */}

      <div className="schedule-filters__fields">

        {/* Учебная группа */}

        <div className="schedule-filters__field">
          <label
            htmlFor={groupSelectId}
            className="public-field-label"
          >
            <AppIcon name="groups" size={20} />
            Учебная группа
          </label>

          <select
            id={groupSelectId}
            value={filters.studyGroupId ?? ''}
            onChange={(event) =>
              updateFilter(
                'studyGroupId',
                event.target.value,
              )
            }
          >
            <option value="">
              Все учебные группы
            </option>

            {studyGroups.map((group) => (
              <option
                key={group.id}
                value={group.id}
              >
                {group.name}
              </option>
            ))}
          </select>
        </div>

        {/* Преподаватель */}

        <div className="schedule-filters__field">
          <label
            htmlFor={teacherSelectId}
            className="public-field-label"
          >
            <AppIcon name="teachers" size={20} />
            Преподаватель
          </label>

          <select
            id={teacherSelectId}
            value={filters.teacherId ?? ''}
            onChange={(event) =>
              updateFilter(
                'teacherId',
                event.target.value,
              )
            }
          >
            <option value="">
              Все преподаватели
            </option>

            {teachers.map((teacher) => (
              <option
                key={teacher.id}
                value={teacher.id}
              >
                {teacher.fullName}
              </option>
            ))}
          </select>
        </div>

        {/* Аудитория */}

        <div className="schedule-filters__field">
          <label
            htmlFor={classroomSelectId}
            className="public-field-label"
          >
            <AppIcon name="classrooms" size={20} />
            Аудитория
          </label>

          <select
            id={classroomSelectId}
            value={filters.classroomId ?? ''}
            onChange={(event) =>
              updateFilter(
                'classroomId',
                event.target.value,
              )
            }
          >
            <option value="">
              Все аудитории
            </option>

            {classrooms.map((classroom) => (
              <option
                key={classroom.id}
                value={classroom.id}
              >
                {classroom.number}
                {classroom.name
                  ? ` — ${classroom.name}`
                  : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Сброс фильтров */}

      <div className="schedule-filters__actions">
        <button
          type="button"
          className="schedule-filters__reset"
          disabled={activeFiltersCount === 0}
          onClick={resetFilters}
        >
          <AppIcon name="refresh" size={18} />
          Сбросить фильтры
        </button>
      </div>
    </section>
  );
}