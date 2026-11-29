import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import { ScheduleFilters } from './ScheduleFilters';

import type { StudyGroup } from '../types/study-group';
import type { Teacher } from '../types/teacher';
import type { Classroom } from '../types/classroom';
import type { LessonFilters } from '../types/lesson-filters';

/* Тестовые справочные данные */

const studyGroups: StudyGroup[] = [
  {
    id: 16,
    name: 'ДЕМО-Б1',
    programId: 1,
    programName: 'Демонстрационная программа',
    studyForm: 'FULL_TIME',
  },
  {
    id: 17,
    name: 'ДЕМО-Б2',
    programId: 1,
    programName: 'Демонстрационная программа',
    studyForm: 'FULL_TIME',
  },
];

const teachers: Teacher[] = [
  {
    id: 4,
    lastName: 'Иванов',
    firstName: 'Александр',
    middleName: 'Сергеевич',
    fullName: 'Иванов Александр Сергеевич',
    title: null,
  },
  {
    id: 5,
    lastName: 'Петров',
    firstName: 'Михаил',
    middleName: 'Андреевич',
    fullName: 'Петров Михаил Андреевич',
    title: null,
  },
];

const classrooms: Classroom[] = [
  {
    id: 53,
    number: 'ДЕМО-101',
    name: 'Учебная аудитория',
    capacity: 30,
  },
  {
    id: 54,
    number: 'ДЕМО-102',
    name: null,
    capacity: 25,
  },
];

/* Вспомогательная функция отображения */

function renderFilters(
  filters: LessonFilters = {
    academicWeekId: 6,
  },
) {
  const onFiltersChange = vi.fn();

  const result = render(
    <ScheduleFilters
      studyGroups={studyGroups}
      teachers={teachers}
      classrooms={classrooms}
      filters={filters}
      onFiltersChange={onFiltersChange}
    />,
  );

  return {
    ...result,
    onFiltersChange,
  };
}

afterEach(() => {
  cleanup();
});

/* Тестирование фильтров */

describe('ScheduleFilters', () => {
  it('FE-55: отображает все три фильтра', () => {
    renderFilters();

    expect(
      screen.getByRole('combobox', {
        name: 'Учебная группа',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('combobox', {
        name: 'Преподаватель',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('combobox', {
        name: 'Аудитория',
      }),
    ).toBeTruthy();
  });

  it('FE-56: отображает учебные группы из справочника', () => {
    renderFilters();

    const select = screen.getByRole(
      'combobox',
      { name: 'Учебная группа' },
    );

    const options = within(select)
      .getAllByRole('option');

    expect(
      options.map((option) =>
        option.textContent,
      ),
    ).toEqual([
      'Все учебные группы',
      'ДЕМО-Б1',
      'ДЕМО-Б2',
    ]);
  });

  it('FE-57: отображает преподавателей из справочника', () => {
    renderFilters();

    const select = screen.getByRole(
      'combobox',
      { name: 'Преподаватель' },
    );

    const options = within(select)
      .getAllByRole('option');

    expect(
      options.map((option) =>
        option.textContent,
      ),
    ).toEqual([
      'Все преподаватели',
      'Иванов Александр Сергеевич',
      'Петров Михаил Андреевич',
    ]);
  });

  it('FE-58: отображает аудитории с названием и без названия', () => {
    renderFilters();

    const select = screen.getByRole(
      'combobox',
      { name: 'Аудитория' },
    );

    expect(
      within(select).getByRole('option', {
        name: 'Все аудитории',
      }),
    ).toBeTruthy();

    expect(
      within(select).getByRole('option', {
        name: /ДЕМО-101.*Учебная аудитория/,
      }),
    ).toBeTruthy();

    expect(
      within(select).getByRole('option', {
        name: 'ДЕМО-102',
      }),
    ).toBeTruthy();
  });

  it('FE-59: передаёт идентификатор выбранной учебной группы', () => {
    const { onFiltersChange } =
      renderFilters();

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Учебная группа',
      }),
      {
        target: { value: '16' },
      },
    );

    expect(onFiltersChange)
      .toHaveBeenCalledWith({
        academicWeekId: 6,
        studyGroupId: 16,
      });
  });

  it('FE-60: передаёт идентификатор выбранного преподавателя', () => {
    const { onFiltersChange } =
      renderFilters();

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Преподаватель',
      }),
      {
        target: { value: '4' },
      },
    );

    expect(onFiltersChange)
      .toHaveBeenCalledWith({
        academicWeekId: 6,
        teacherId: 4,
      });
  });

  it('FE-61: передаёт идентификатор выбранной аудитории', () => {
    const { onFiltersChange } =
      renderFilters();

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Аудитория',
      }),
      {
        target: { value: '53' },
      },
    );

    expect(onFiltersChange)
      .toHaveBeenCalledWith({
        academicWeekId: 6,
        classroomId: 53,
      });
  });

  it('FE-62: сохраняет остальные фильтры при изменении одного', () => {
    const { onFiltersChange } =
      renderFilters({
        academicWeekId: 6,
        studyGroupId: 16,
        teacherId: 4,
      });

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Аудитория',
      }),
      {
        target: { value: '53' },
      },
    );

    expect(onFiltersChange)
      .toHaveBeenCalledWith({
        academicWeekId: 6,
        studyGroupId: 16,
        teacherId: 4,
        classroomId: 53,
      });
  });

  it('FE-63: удаляет отдельный фильтр при выборе всех значений', () => {
    const { onFiltersChange } =
      renderFilters({
        academicWeekId: 6,
        studyGroupId: 16,
        teacherId: 4,
      });

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Учебная группа',
      }),
      {
        target: { value: '' },
      },
    );

    expect(onFiltersChange)
      .toHaveBeenCalledWith({
        academicWeekId: 6,
        studyGroupId: undefined,
        teacherId: 4,
      });
  });

  it('FE-64: отображает количество активных фильтров', () => {
    renderFilters({
      academicWeekId: 6,
      studyGroupId: 16,
      teacherId: 4,
      classroomId: 53,
    });

    expect(
      screen.getByText(
        'Активных фильтров: 3',
      ),
    ).toBeTruthy();
  });

  it('FE-65: сбрасывает фильтры и сохраняет учебную неделю', () => {
    const { onFiltersChange } =
      renderFilters({
        academicWeekId: 6,
        studyGroupId: 16,
        teacherId: 4,
        classroomId: 53,
      });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Сбросить фильтры',
      }),
    );

    expect(onFiltersChange)
      .toHaveBeenCalledOnce();

    expect(onFiltersChange)
      .toHaveBeenCalledWith({
        academicWeekId: 6,
      });
  });

  it('FE-66: блокирует сброс при отсутствии активных фильтров', () => {
    const { onFiltersChange } =
      renderFilters();

    const resetButton =
      screen.getByRole('button', {
        name: 'Сбросить фильтры',
      }) as HTMLButtonElement;

    expect(resetButton.disabled)
      .toBe(true);

    fireEvent.click(resetButton);

    expect(onFiltersChange)
      .not.toHaveBeenCalled();
  });

  it('FE-67: корректно отображает пустые справочники', () => {
    render(
      <ScheduleFilters
        studyGroups={[]}
        teachers={[]}
        classrooms={[]}
        filters={{ academicWeekId: 6 }}
        onFiltersChange={vi.fn()}
      />,
    );

    const selects =
      screen.getAllByRole('combobox');

    expect(selects).toHaveLength(3);

    for (const select of selects) {
      expect(
        within(select).getAllByRole('option'),
      ).toHaveLength(1);
    }

    expect(
      screen.getByRole('option', {
        name: 'Все учебные группы',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('option', {
        name: 'Все преподаватели',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('option', {
        name: 'Все аудитории',
      }),
    ).toBeTruthy();
  });

  it('FE-68: отображает ранее выбранные значения фильтров', () => {
    renderFilters({
      academicWeekId: 6,
      studyGroupId: 16,
      teacherId: 4,
      classroomId: 53,
    });

    const groupSelect =
      screen.getByRole('combobox', {
        name: 'Учебная группа',
      }) as HTMLSelectElement;

    const teacherSelect =
      screen.getByRole('combobox', {
        name: 'Преподаватель',
      }) as HTMLSelectElement;

    const classroomSelect =
      screen.getByRole('combobox', {
        name: 'Аудитория',
      }) as HTMLSelectElement;

    expect(groupSelect.value).toBe('16');
    expect(teacherSelect.value).toBe('4');
    expect(classroomSelect.value).toBe('53');
  });
});
