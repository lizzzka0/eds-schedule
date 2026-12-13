import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import { AdminTeachers } from './AdminTeachers';

import {
  fetchAdminTeachers,
  createTeacher,
  updateTeacher,
  deleteTeacher,
} from '../api/admin-teachers';

import { ApiError } from '../api/client';

import type {
  AdminTeacher,
  TeacherInput,
} from '../types/admin-teacher';

// ==========================================
// Имитация клиентского API
// ==========================================

vi.mock('../api/admin-teachers', () => ({
  fetchAdminTeachers: vi.fn(),
  createTeacher: vi.fn(),
  updateTeacher: vi.fn(),
  deleteTeacher: vi.fn(),
}));

const fetchMock = vi.mocked(fetchAdminTeachers);

const createMock = vi.mocked(createTeacher);

const updateMock = vi.mocked(updateTeacher);

const deleteMock = vi.mocked(deleteTeacher);

// ==========================================
// Тестовые данные
// ==========================================

const teacher: AdminTeacher = {
  id: 1,
  lastName: 'Иванов',
  firstName: 'Александр',
  middleName: 'Сергеевич',
  title: 'Доцент',
  isActive: true,
};

const inactiveTeacher: AdminTeacher = {
  id: 2,
  lastName: 'Петров',
  firstName: 'Михаил',
  middleName: null,
  title: null,
  isActive: false,
};

const thirdTeacher: AdminTeacher = {
  id: 3,
  lastName: 'Смирнова',
  firstName: 'Елена',
  middleName: 'Викторовна',
  title: 'Профессор',
  isActive: true,
};

const teachers = [
  teacher,
  inactiveTeacher,
  thirdTeacher,
];

const newTeacherInput: TeacherInput = {
  lastName: 'Соколов',
  firstName: 'Павел',
  middleName: 'Николаевич',
  title: 'Преподаватель',
  isActive: true,
};

// ==========================================
// Вспомогательные функции
// ==========================================

function getFullName(
  teacher: AdminTeacher,
): string {
  return [
    teacher.lastName,
    teacher.firstName,
    teacher.middleName,
  ]
    .filter(Boolean)
    .join(' ');
}

async function renderManager() {
  render(<AdminTeachers />);

  await screen.findByRole('table');
}

function getRow(
  teacher: AdminTeacher,
) {
  return screen.getByRole('rowheader', {
    name: getFullName(teacher),
  }).closest('tr')!;
}

function getForm() {
  return screen.getByLabelText(
    /Фамилия/,
  ).closest('form')!;
}

function openCreateForm() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Добавить преподавателя',
    }),
  );
}

function openEditForm(
  selectedTeacher = teacher,
) {
  fireEvent.click(
    screen.getByRole('button', {
      name:
        `Редактировать преподавателя ${getFullName(selectedTeacher)} (ID: ${selectedTeacher.id})`,
    }),
  );
}

function openDeleteConfirmation(
  selectedTeacher = teacher,
) {
  fireEvent.click(
    screen.getByRole('button', {
      name:
        `Удалить преподавателя ${getFullName(selectedTeacher)} (ID: ${selectedTeacher.id})`,
    }),
  );
}

function fillForm(
  lastName = 'Соколов',
  firstName = 'Павел',
  middleName = 'Николаевич',
  title = 'Преподаватель',
) {
  fireEvent.change(
    screen.getByLabelText(/Фамилия/),
    {
      target: { value: lastName },
    },
  );

  fireEvent.change(
    screen.getByLabelText(/^Имя/),
    {
      target: { value: firstName },
    },
  );

  fireEvent.change(
    screen.getByLabelText('Отчество'),
    {
      target: { value: middleName },
    },
  );

  fireEvent.change(
    screen.getByLabelText('Звание / титул'),
    {
      target: { value: title },
    },
  );
}

function changeFormStatus(
  value: 'active' | 'inactive',
) {
  fireEvent.change(
    within(getForm()).getByLabelText(
      'Статус',
    ),
    {
      target: { value },
    },
  );
}

function saveForm() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Сохранить',
    }),
  );
}

function confirmDelete() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Подтвердить удаление',
    }),
  );
}

function changeSearch(value: string) {
  fireEvent.change(
    screen.getByRole('searchbox'),
    {
      target: { value },
    },
  );
}

function changeFilter(
  value: 'all' | 'active' | 'inactive',
) {
  fireEvent.change(
    screen.getByLabelText('Статус'),
    {
      target: { value },
    },
  );
}

function getStatistic(label: string) {
  return screen.getByText(
    label,
    { selector: 'span' },
  ).parentElement!;
}

// ==========================================
// Тестирование компонента
// ==========================================

describe('AdminTeachers', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    fetchMock.mockResolvedValue(
      teachers,
    );
  });

  // ========================================
  // Загрузка и отображение
  // ========================================

  it('FE-322: отображает состояние загрузки', () => {
    fetchMock.mockImplementation(
      () => new Promise(() => {}),
    );

    render(<AdminTeachers />);

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent(
      'Загрузка преподавателей...',
    );

    expect(
      screen.getByRole('button', {
        name: 'Добавить преподавателя',
      }),
    ).toBeDisabled();
  });

  it('FE-323: отображает сведения о преподавателях', async () => {
    await renderManager();

    expect(getRow(teacher))
      .toHaveTextContent('Доцент');

    expect(getRow(inactiveTeacher))
      .toHaveTextContent('Неактивен');

    expect(getRow(thirdTeacher))
      .toHaveTextContent('Профессор');

    expect(
      within(getRow(inactiveTeacher))
        .getByText('—'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 3'),
    ).toBeInTheDocument();
  });

  it('FE-324: отображает статистику преподавателей', async () => {
    await renderManager();

    expect(
      getStatistic('Всего преподавателей')
        .querySelector('strong'),
    ).toHaveTextContent('3');

    expect(
      getStatistic('Активные')
        .querySelector('strong'),
    ).toHaveTextContent('2');

    expect(
      getStatistic('Неактивные')
        .querySelector('strong'),
    ).toHaveTextContent('1');
  });

  it('FE-325: обрабатывает пустой справочник', async () => {
    fetchMock.mockResolvedValueOnce([]);

    render(<AdminTeachers />);

    expect(
      await screen.findByText(
        'Преподаватели не найдены.',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 0'),
    ).toBeInTheDocument();
  });

  it('FE-326: отображает ошибку загрузки', async () => {
    fetchMock.mockRejectedValueOnce(
      new Error('Network error'),
    );

    render(<AdminTeachers />);

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Не удалось выполнить операцию.',
    );
  });

  it('FE-327: позволяет повторно загрузить справочник', async () => {
    fetchMock.mockRejectedValueOnce(
      new Error('Network error'),
    );

    render(<AdminTeachers />);

    await screen.findByRole('alert');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Обновить',
      }),
    );

    expect(
      await screen.findByRole('table'),
    ).toBeInTheDocument();

    expect(fetchMock)
      .toHaveBeenCalledTimes(2);

    expect(
      screen.queryByRole('alert'),
    ).not.toBeInTheDocument();
  });

  it('FE-328: сортирует преподавателей по фамилии, имени, отчеству и ID', async () => {
    const sameNameTeacher: AdminTeacher = {
      ...teacher,
      id: 5,
    };

    const anotherMiddleName: AdminTeacher = {
      ...teacher,
      id: 6,
      middleName: 'Андреевич',
    };

    const anotherFirstName: AdminTeacher = {
      ...teacher,
      id: 4,
      firstName: 'Борис',
    };

    fetchMock.mockResolvedValueOnce([
      thirdTeacher,
      inactiveTeacher,
      sameNameTeacher,
      anotherFirstName,
      teacher,
      anotherMiddleName,
    ]);

    await renderManager();

    const rows = screen.getAllByRole(
      'row',
    ).slice(1);

    const ids = rows.map(
      (row) =>
        within(row)
          .getAllByRole('cell')[0]
          .textContent,
    );

    expect(ids).toEqual([
      '6',
      '1',
      '5',
      '4',
      '2',
      '3',
    ]);
  });

  // ========================================
  // Поиск и фильтрация
  // ========================================

  it('FE-329: выполняет поиск по полному ФИО', async () => {
    await renderManager();

    changeSearch(
      '  ИВАНОВ АЛЕКСАНДР СЕРГЕЕВИЧ  ',
    );

    expect(getRow(teacher))
      .toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: getFullName(inactiveTeacher),
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();
  });

  it('FE-330: выполняет поиск по званию или титулу', async () => {
    await renderManager();

    changeSearch('  профессор  ');

    expect(getRow(thirdTeacher))
      .toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();
  });

  it('FE-331: фильтрует активных преподавателей', async () => {
    await renderManager();

    changeFilter('active');

    expect(getRow(teacher))
      .toBeInTheDocument();

    expect(getRow(thirdTeacher))
      .toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: getFullName(inactiveTeacher),
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 2'),
    ).toBeInTheDocument();
  });

  it('FE-332: фильтрует неактивных преподавателей', async () => {
    await renderManager();

    changeFilter('inactive');

    expect(getRow(inactiveTeacher))
      .toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: getFullName(teacher),
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();
  });

  it('FE-333: одновременно применяет поиск и фильтр статуса', async () => {
    await renderManager();

    changeSearch('Михаил');

    changeFilter('inactive');

    expect(getRow(inactiveTeacher))
      .toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();

    changeFilter('active');

    expect(
      screen.getByText(
        'Преподаватели не найдены.',
      ),
    ).toBeInTheDocument();
  });

  it('FE-334: отображает отсутствие результатов поиска', async () => {
    await renderManager();

    changeSearch(
      'Несуществующий преподаватель',
    );

    expect(
      screen.getByText(
        'Преподаватели не найдены.',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 0'),
    ).toBeInTheDocument();
  });

  // ========================================
  // Создание преподавателя
  // ========================================

  it('FE-335: открывает пустую форму добавления', async () => {
    await renderManager();

    openCreateForm();

    expect(
      screen.getByRole('heading', {
        name: 'Добавление преподавателя',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/Фамилия/),
    ).toHaveValue('');

    expect(
      screen.getByLabelText(/^Имя/),
    ).toHaveValue('');

    expect(
      screen.getByLabelText('Отчество'),
    ).toHaveValue('');

    expect(
      screen.getByLabelText('Звание / титул'),
    ).toHaveValue('');

    expect(
      within(getForm()).getByLabelText(
        'Статус',
      ),
    ).toHaveValue('active');

    expect(
      screen.getByRole('button', {
        name: 'Добавить преподавателя',
      }),
    ).toBeDisabled();
  });

  it('FE-336: добавляет преподавателя и обновляет список', async () => {
    const createdTeacher: AdminTeacher = {
      id: 4,
      ...newTeacherInput,
    };

    createMock.mockResolvedValueOnce(
      createdTeacher,
    );

    await renderManager();

    openCreateForm();
    fillForm();
    saveForm();

    expect(
      await screen.findByText(
        'Преподаватель успешно добавлен.',
      ),
    ).toBeInTheDocument();

    expect(createMock)
      .toHaveBeenCalledWith(
        newTeacherInput,
      );

    expect(getRow(createdTeacher))
      .toHaveTextContent('Преподаватель');

    expect(
      screen.getByText('Найдено: 4'),
    ).toBeInTheDocument();

    expect(
      getStatistic('Всего преподавателей')
        .querySelector('strong'),
    ).toHaveTextContent('4');
  });

  it('FE-337: нормализует строки и необязательные поля', async () => {
    const input: TeacherInput = {
      lastName: 'Соколов',
      firstName: 'Павел',
      middleName: null,
      title: null,
      isActive: true,
    };

    createMock.mockResolvedValueOnce({
      id: 4,
      ...input,
    });

    await renderManager();

    openCreateForm();

    fillForm(
      '  Соколов  ',
      '  Павел  ',
      '   ',
      '',
    );

    saveForm();

    await screen.findByText(
      'Преподаватель успешно добавлен.',
    );

    expect(createMock)
      .toHaveBeenCalledWith(input);

    expect(
      screen.getByRole('rowheader', {
        name: 'Соколов Павел',
      }),
    ).toBeInTheDocument();
  });

  it('FE-338: допускает преподавателей с одинаковыми ФИО и различными ID', async () => {
    const duplicate: AdminTeacher = {
      ...teacher,
      id: 4,
    };

    createMock.mockResolvedValueOnce(
      duplicate,
    );

    await renderManager();

    openCreateForm();

    fillForm(
      teacher.lastName,
      teacher.firstName,
      teacher.middleName ?? '',
      teacher.title ?? '',
    );

    saveForm();

    await screen.findByText(
      'Преподаватель успешно добавлен.',
    );

    expect(
      screen.getAllByRole('rowheader', {
        name: getFullName(teacher),
      }),
    ).toHaveLength(2);

    expect(
      screen.getByRole('button', {
        name:
          `Редактировать преподавателя ${getFullName(teacher)} (ID: 1)`,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name:
          `Редактировать преподавателя ${getFullName(duplicate)} (ID: 4)`,
      }),
    ).toBeInTheDocument();
  });

  it('FE-339: отклоняет фамилию из пробелов', async () => {
    await renderManager();

    openCreateForm();

    fillForm('   ');

    saveForm();

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Укажите фамилию длиной от 1 до 100 символов.',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-340: отклоняет имя из пробелов', async () => {
    await renderManager();

    openCreateForm();

    fillForm('Соколов', '   ');

    saveForm();

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Укажите имя длиной от 1 до 100 символов.',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-341: отклоняет фамилию длиннее 100 символов', async () => {
    await renderManager();

    openCreateForm();

    fillForm('А'.repeat(101));

    fireEvent.submit(getForm());

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Укажите фамилию длиной от 1 до 100 символов.',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-342: отклоняет имя длиннее 100 символов', async () => {
    await renderManager();

    openCreateForm();

    fillForm(
      'Соколов',
      'А'.repeat(101),
    );

    fireEvent.submit(getForm());

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Укажите имя длиной от 1 до 100 символов.',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-343: отклоняет отчество длиннее 100 символов', async () => {
    await renderManager();

    openCreateForm();

    fillForm(
      'Соколов',
      'Павел',
      'А'.repeat(101),
    );

    fireEvent.submit(getForm());

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Отчество не должно превышать 100 символов.',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-344: отклоняет титул длиннее 150 символов', async () => {
    await renderManager();

    openCreateForm();

    fillForm(
      'Соколов',
      'Павел',
      'Николаевич',
      'А'.repeat(151),
    );

    fireEvent.submit(getForm());

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Звание или титул не должны превышать 150 символов.',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-345: позволяет отменить добавление преподавателя', async () => {
    await renderManager();

    openCreateForm();
    fillForm();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Отмена',
      }),
    );

    expect(
      screen.queryByRole('heading', {
        name: 'Добавление преподавателя',
      }),
    ).not.toBeInTheDocument();

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  // ========================================
  // Редактирование преподавателя
  // ========================================

  it('FE-346: заполняет форму существующими данными', async () => {
    await renderManager();

    openEditForm();

    expect(
      screen.getByRole('heading', {
        name: 'Редактирование преподавателя',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/Фамилия/),
    ).toHaveValue('Иванов');

    expect(
      screen.getByLabelText(/^Имя/),
    ).toHaveValue('Александр');

    expect(
      screen.getByLabelText('Отчество'),
    ).toHaveValue('Сергеевич');

    expect(
      screen.getByLabelText('Звание / титул'),
    ).toHaveValue('Доцент');

    expect(
      within(getForm()).getByLabelText(
        'Статус',
      ),
    ).toHaveValue('active');
  });

  it('FE-347: корректно отображает отсутствующие необязательные поля', async () => {
    await renderManager();

    openEditForm(inactiveTeacher);

    expect(
      screen.getByLabelText('Отчество'),
    ).toHaveValue('');

    expect(
      screen.getByLabelText('Звание / титул'),
    ).toHaveValue('');

    expect(
      within(getForm()).getByLabelText(
        'Статус',
      ),
    ).toHaveValue('inactive');
  });

  it('FE-348: сохраняет изменения преподавателя', async () => {
    const updatedTeacher: AdminTeacher = {
      ...teacher,
      ...newTeacherInput,
    };

    updateMock.mockResolvedValueOnce(
      updatedTeacher,
    );

    await renderManager();

    openEditForm();
    fillForm();
    saveForm();

    await screen.findByText(
      'Изменения успешно сохранены.',
    );

    expect(updateMock)
      .toHaveBeenCalledWith(
        1,
        newTeacherInput,
      );

    expect(getRow(updatedTeacher))
      .toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: getFullName(teacher),
      }),
    ).not.toBeInTheDocument();
  });

  it('FE-349: деактивирует преподавателя и обновляет статистику', async () => {
    updateMock.mockResolvedValueOnce({
      ...teacher,
      isActive: false,
    });

    await renderManager();

    openEditForm();

    changeFormStatus('inactive');

    saveForm();

    await screen.findByText(
      'Изменения успешно сохранены.',
    );

    expect(updateMock)
      .toHaveBeenCalledWith(1, {
        lastName: teacher.lastName,
        firstName: teacher.firstName,
        middleName: teacher.middleName,
        title: teacher.title,
        isActive: false,
      });

    expect(getRow(teacher))
      .toHaveTextContent('Неактивен');

    expect(
      getStatistic('Активные')
        .querySelector('strong'),
    ).toHaveTextContent('1');

    expect(
      getStatistic('Неактивные')
        .querySelector('strong'),
    ).toHaveTextContent('2');
  });

  it('FE-350: повторно активирует преподавателя', async () => {
    updateMock.mockResolvedValueOnce({
      ...inactiveTeacher,
      isActive: true,
    });

    await renderManager();

    openEditForm(inactiveTeacher);

    changeFormStatus('active');

    saveForm();

    await screen.findByText(
      'Изменения успешно сохранены.',
    );

    expect(updateMock)
      .toHaveBeenCalledWith(2, {
        lastName: inactiveTeacher.lastName,
        firstName: inactiveTeacher.firstName,
        middleName: null,
        title: null,
        isActive: true,
      });

    expect(
      within(getRow(inactiveTeacher))
        .getByText('Активен'),
    ).toBeInTheDocument();
  });

  it('FE-351: позволяет очистить отчество и титул', async () => {
    const updatedTeacher: AdminTeacher = {
      ...teacher,
      middleName: null,
      title: null,
    };

    updateMock.mockResolvedValueOnce(
      updatedTeacher,
    );

    await renderManager();

    openEditForm();

    fillForm(
      teacher.lastName,
      teacher.firstName,
      '',
      '   ',
    );

    saveForm();

    await screen.findByText(
      'Изменения успешно сохранены.',
    );

    expect(updateMock)
      .toHaveBeenCalledWith(1, {
        lastName: teacher.lastName,
        firstName: teacher.firstName,
        middleName: null,
        title: null,
        isActive: true,
      });

    expect(
      within(getRow(updatedTeacher))
        .getByText('—'),
    ).toBeInTheDocument();
  });

  it('FE-352: обрабатывает отсутствие редактируемого преподавателя', async () => {
    updateMock.mockRejectedValueOnce(
      new ApiError(404, 'Not found'),
    );

    await renderManager();

    openEditForm();
    saveForm();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Преподаватель не найден. Обновите список.',
    );

    expect(
      screen.getByLabelText(/Фамилия/),
    ).toHaveValue(teacher.lastName);
  });

  // ========================================
  // Удаление преподавателя
  // ========================================

  it('FE-353: запрашивает подтверждение удаления с указанием ФИО и ID', async () => {
    await renderManager();

    openDeleteConfirmation();

    const confirmation =
      screen.getByRole('region', {
        name: 'Подтверждение удаления',
      });

    expect(confirmation)
      .toHaveTextContent(
        getFullName(teacher),
      );

    expect(confirmation)
      .toHaveTextContent('ID: 1');

    expect(
      within(confirmation).getByRole(
        'button',
        {
          name: 'Подтвердить удаление',
        },
      ),
    ).toBeInTheDocument();

    expect(deleteMock)
      .not.toHaveBeenCalled();
  });

  it('FE-354: позволяет отменить удаление преподавателя', async () => {
    await renderManager();

    openDeleteConfirmation();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Отмена',
      }),
    );

    expect(
      screen.queryByRole('region', {
        name: 'Подтверждение удаления',
      }),
    ).not.toBeInTheDocument();

    expect(getRow(teacher))
      .toBeInTheDocument();

    expect(deleteMock)
      .not.toHaveBeenCalled();
  });

  it('FE-355: удаляет преподавателя после подтверждения', async () => {
    deleteMock.mockResolvedValueOnce(
      undefined,
    );

    await renderManager();

    openDeleteConfirmation();
    confirmDelete();

    expect(
      await screen.findByText(
        'Преподаватель успешно удалён.',
      ),
    ).toBeInTheDocument();

    expect(deleteMock)
      .toHaveBeenCalledWith(1);

    expect(
      screen.queryByRole('rowheader', {
        name: getFullName(teacher),
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 2'),
    ).toBeInTheDocument();

    expect(
      getStatistic('Всего преподавателей')
        .querySelector('strong'),
    ).toHaveTextContent('2');
  });

  it('FE-356: обрабатывает запрет удаления связанного преподавателя', async () => {
    deleteMock.mockRejectedValueOnce(
      new ApiError(409, 'Conflict'),
    );

    await renderManager();

    openDeleteConfirmation();
    confirmDelete();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Нельзя удалить преподавателя, поскольку он используется в расписании.',
    );

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Вы можете его деактивировать.',
    );

    expect(getRow(teacher))
      .toBeInTheDocument();
  });

  // ========================================
  // Авторизация и управление состоянием
  // ========================================

  it('FE-357: обрабатывает истечение сеанса при загрузке', async () => {
    fetchMock.mockRejectedValueOnce(
      new ApiError(401, 'Unauthorized'),
    );

    render(<AdminTeachers />);

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Сеанс авторизации завершён.',
    );

    expect(
      screen.getByRole('link', {
        name: 'Вернуться к авторизации',
      }),
    ).toHaveAttribute('href', '/admin');

    expect(
      screen.getByRole('button', {
        name: 'Добавить преподавателя',
      }),
    ).toBeDisabled();
  });

  it('FE-358: блокирует сохранение при истечении сеанса', async () => {
    createMock.mockRejectedValueOnce(
      new ApiError(401, 'Unauthorized'),
    );

    await renderManager();

    openCreateForm();
    fillForm();
    saveForm();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Сеанс авторизации завершён.',
    );

    expect(
      screen.getByRole('button', {
        name: 'Сохранить',
      }),
    ).toBeDisabled();

    expect(
      screen.getByLabelText(/Фамилия/),
    ).toBeDisabled();

    expect(
      screen.getByLabelText(/^Имя/),
    ).toBeDisabled();
  });

  it('FE-359: обрабатывает запрет административной операции', async () => {
    createMock.mockRejectedValueOnce(
      new ApiError(403, 'Forbidden'),
    );

    await renderManager();

    openCreateForm();
    fillForm();
    saveForm();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Сервер отклонил запрос.',
    );

    expect(
      screen.getByLabelText(/Фамилия/),
    ).toHaveValue('Соколов');
  });

  it('FE-360: блокирует повторное сохранение во время запроса', async () => {
    createMock.mockImplementationOnce(
      () => new Promise(() => {}),
    );

    await renderManager();

    openCreateForm();
    fillForm();
    saveForm();

    const savingButton =
      screen.getByRole('button', {
        name: 'Сохранение...',
      });

    expect(savingButton)
      .toBeDisabled();

    fireEvent.click(savingButton);

    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(createMock)
        .toHaveBeenCalledTimes(1);
    });

    expect(
      screen.getByRole('button', {
        name: 'Отмена',
      }),
    ).toBeDisabled();

    expect(
      screen.getByLabelText(/Фамилия/),
    ).toBeDisabled();
  });

  it('FE-361: отменяет запрос при размонтировании компонента', () => {
    fetchMock.mockImplementationOnce(
      () => new Promise(() => {}),
    );

    const { unmount } = render(
      <AdminTeachers />,
    );

    const signal =
      fetchMock.mock.calls[0][0];

    expect(signal?.aborted)
      .toBe(false);

    unmount();

    expect(signal?.aborted)
      .toBe(true);
  });
});