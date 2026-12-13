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

import { AdminDisciplines } from './AdminDisciplines';

import {
  fetchAdminDisciplines,
  createDiscipline,
  updateDiscipline,
  deleteDiscipline,
} from '../api/admin-disciplines';

import { ApiError } from '../api/client';

import type {
  AdminDiscipline,
} from '../types/admin-discipline';

// ==========================================
// Имитация клиентского API
// ==========================================

vi.mock('../api/admin-disciplines', () => ({
  fetchAdminDisciplines: vi.fn(),
  createDiscipline: vi.fn(),
  updateDiscipline: vi.fn(),
  deleteDiscipline: vi.fn(),
}));

const fetchMock = vi.mocked(
  fetchAdminDisciplines,
);

const createMock = vi.mocked(
  createDiscipline,
);

const updateMock = vi.mocked(
  updateDiscipline,
);

const deleteMock = vi.mocked(
  deleteDiscipline,
);

// ==========================================
// Тестовые данные
// ==========================================

const discipline: AdminDiscipline = {
  id: 1,
  name: 'Догматическое богословие',
  shortName: 'ДБ',
  isActive: true,
};

const inactiveDiscipline: AdminDiscipline = {
  id: 2,
  name: 'История Церкви',
  shortName: null,
  isActive: false,
};

const thirdDiscipline: AdminDiscipline = {
  id: 3,
  name: 'Литургика',
  shortName: 'ЛИТ',
  isActive: true,
};

const disciplines = [
  discipline,
  inactiveDiscipline,
  thirdDiscipline,
];

// ==========================================
// Вспомогательные функции
// ==========================================

async function renderManager() {
  render(<AdminDisciplines />);

  await screen.findByRole('table');
}

function getRow(name: string) {
  return screen.getByRole('rowheader', {
    name,
  }).closest('tr')!;
}

function getForm() {
  return screen.getByLabelText(
    /Наименование дисциплины/,
  ).closest('form')!;
}

function openCreateForm() {
  fireEvent.click(
    screen.getByRole('button', {
      name: /Добавить дисциплину/,
    }),
  );
}

function openEditForm(
  name = discipline.name,
) {
  fireEvent.click(
    screen.getByRole('button', {
      name: `Редактировать дисциплину ${name}`,
    }),
  );
}

function openDeleteConfirmation(
  name = discipline.name,
) {
  fireEvent.click(
    screen.getByRole('button', {
      name: `Удалить дисциплину ${name}`,
    }),
  );
}

function fillForm(
  name = 'Новая дисциплина',
  shortName = 'НД',
) {
  fireEvent.change(
    screen.getByLabelText(
      /Наименование дисциплины/,
    ),
    {
      target: { value: name },
    },
  );

  fireEvent.change(
    screen.getByLabelText(
      'Сокращённое наименование',
    ),
    {
      target: { value: shortName },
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

// ==========================================
// Тестирование компонента
// ==========================================

describe('AdminDisciplines', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    fetchMock.mockResolvedValue(
      disciplines,
    );
  });

  // ========================================
  // Загрузка и отображение
  // ========================================

  it('FE-259: отображает состояние загрузки', () => {
    fetchMock.mockImplementation(
      () => new Promise(() => {}),
    );

    render(<AdminDisciplines />);

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent(
      'Загрузка дисциплин...',
    );

    expect(
      screen.getByRole('button', {
        name: /Добавить дисциплину/,
      }),
    ).toBeDisabled();
  });

  it('FE-260: отображает полученные дисциплины', async () => {
    await renderManager();

    expect(getRow(discipline.name))
      .toHaveTextContent('ДБ');

    expect(getRow(inactiveDiscipline.name))
      .toHaveTextContent('Неактивна');

    expect(getRow(thirdDiscipline.name))
      .toHaveTextContent('ЛИТ');

    expect(
      screen.getByText('Найдено: 3'),
    ).toBeInTheDocument();
  });

  it('FE-261: отображает статистику дисциплин', async () => {
    await renderManager();

    const total = screen.getByText(
      'Всего дисциплин',
    ).parentElement!;

    const active = screen.getByText(
      'Активные',
      { selector: 'span' },
    ).parentElement!;

    const inactive = screen.getByText(
      'Неактивные',
      { selector: 'span' },
    ).parentElement!;

    expect(total)
      .toHaveTextContent('3');

    expect(active)
      .toHaveTextContent('2');

    expect(inactive)
      .toHaveTextContent('1');
  });

  it('FE-262: обрабатывает пустой справочник', async () => {
    fetchMock.mockResolvedValueOnce([]);

    render(<AdminDisciplines />);

    expect(
      await screen.findByText(
        'Дисциплины не найдены.',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 0'),
    ).toBeInTheDocument();
  });

  it('FE-263: отображает ошибку загрузки', async () => {
    fetchMock.mockRejectedValueOnce(
      new Error('Network error'),
    );

    render(<AdminDisciplines />);

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Не удалось выполнить операцию.',
    );
  });

  it('FE-264: позволяет повторно загрузить справочник', async () => {
    fetchMock.mockRejectedValueOnce(
      new Error('Network error'),
    );

    render(<AdminDisciplines />);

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

  it('FE-265: сортирует дисциплины по наименованию', async () => {
    fetchMock.mockResolvedValueOnce([
      thirdDiscipline,
      inactiveDiscipline,
      discipline,
    ]);

    await renderManager();

    const headers = screen.getAllByRole(
      'rowheader',
    );

    expect(
      headers.map(
        (header) => header.textContent,
      ),
    ).toEqual([
      discipline.name,
      inactiveDiscipline.name,
      thirdDiscipline.name,
    ]);
  });

  // ========================================
  // Поиск и фильтрация
  // ========================================

  it('FE-266: выполняет поиск по полному наименованию', async () => {
    await renderManager();

    changeSearch('Догматическое');

    expect(getRow(discipline.name))
      .toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: inactiveDiscipline.name,
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();
  });

  it('FE-267: выполняет поиск по сокращённому наименованию без учёта регистра', async () => {
    await renderManager();

    changeSearch('  лит  ');

    expect(getRow(thirdDiscipline.name))
      .toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();
  });

  it('FE-268: фильтрует активные дисциплины', async () => {
    await renderManager();

    changeFilter('active');

    expect(getRow(discipline.name))
      .toBeInTheDocument();

    expect(getRow(thirdDiscipline.name))
      .toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: inactiveDiscipline.name,
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 2'),
    ).toBeInTheDocument();
  });

  it('FE-269: фильтрует неактивные дисциплины', async () => {
    await renderManager();

    changeFilter('inactive');

    expect(getRow(inactiveDiscipline.name))
      .toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: discipline.name,
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();
  });

  it('FE-270: одновременно применяет поиск и фильтр статуса', async () => {
    await renderManager();

    changeSearch('История');
    changeFilter('inactive');

    expect(getRow(inactiveDiscipline.name))
      .toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();

    changeFilter('active');

    expect(
      screen.getByText(
        'Дисциплины не найдены.',
      ),
    ).toBeInTheDocument();
  });

  it('FE-271: отображает отсутствие результатов поиска', async () => {
    await renderManager();

    changeSearch(
      'Несуществующая дисциплина',
    );

    expect(
      screen.getByText(
        'Дисциплины не найдены.',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 0'),
    ).toBeInTheDocument();
  });

  // ========================================
  // Создание дисциплины
  // ========================================

  it('FE-272: открывает форму добавления', async () => {
    await renderManager();

    openCreateForm();

    expect(
      screen.getByRole('heading', {
        name: 'Добавление дисциплины',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(
        /Наименование дисциплины/,
      ),
    ).toHaveValue('');

    expect(
      screen.getByLabelText(
        'Сокращённое наименование',
      ),
    ).toHaveValue('');

    expect(
      within(getForm()).getByLabelText(
        'Статус',
      ),
    ).toHaveValue('active');

    expect(
      screen.getByRole('button', {
        name: /Добавить дисциплину/,
      }),
    ).toBeDisabled();
  });

  it('FE-273: добавляет дисциплину и обновляет список', async () => {
    createMock.mockResolvedValueOnce({
      id: 4,
      name: 'Новая дисциплина',
      shortName: 'НД',
      isActive: true,
    });

    await renderManager();

    openCreateForm();
    fillForm();
    saveForm();

    await waitFor(() => {
      expect(createMock)
        .toHaveBeenCalledWith({
          name: 'Новая дисциплина',
          shortName: 'НД',
          isActive: true,
        });
    });

    expect(
      await screen.findByText(
        'Дисциплина успешно добавлена.',
      ),
    ).toBeInTheDocument();

    expect(getRow('Новая дисциплина'))
      .toHaveTextContent('НД');

    expect(
      screen.getByText('Найдено: 4'),
    ).toBeInTheDocument();
  });

  it('FE-274: нормализует данные и необязательные поля', async () => {
    createMock.mockResolvedValueOnce({
      id: 4,
      name: 'Новая дисциплина',
      shortName: null,
      isActive: true,
    });

    await renderManager();

    openCreateForm();

    fillForm(
      '  Новая дисциплина  ',
      '   ',
    );

    saveForm();

    await waitFor(() => {
      expect(createMock)
        .toHaveBeenCalledWith({
          name: 'Новая дисциплина',
          shortName: null,
          isActive: true,
        });
    });

    await screen.findByText(
      'Дисциплина успешно добавлена.',
    );

    expect(getRow('Новая дисциплина'))
      .toHaveTextContent('—');
  });

  it('FE-275: отклоняет наименование из пробелов', async () => {
    await renderManager();

    openCreateForm();

    fillForm('   ');

    saveForm();

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Укажите наименование дисциплины длиной от 1 до 255 символов.',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-276: отклоняет слишком длинное сокращённое наименование', async () => {
    await renderManager();

    openCreateForm();

    fillForm(
      'Новая дисциплина',
      'А'.repeat(101),
    );

    fireEvent.submit(getForm());

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Сокращённое наименование не должно превышать 100 символов.',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-277: позволяет отменить добавление', async () => {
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
        name: 'Добавление дисциплины',
      }),
    ).not.toBeInTheDocument();

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-278: обрабатывает дублирование наименования', async () => {
    createMock.mockRejectedValueOnce(
      new ApiError(409, 'Conflict'),
    );

    await renderManager();

    openCreateForm();

    fillForm(
      discipline.name,
      discipline.shortName ?? '',
    );

    saveForm();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Дисциплина с таким наименованием уже существует.',
    );

    expect(
      screen.getByLabelText(
        /Наименование дисциплины/,
      ),
    ).toHaveValue(discipline.name);
  });

  // ========================================
  // Редактирование дисциплины
  // ========================================

  it('FE-279: заполняет форму существующими данными', async () => {
    await renderManager();

    openEditForm();

    expect(
      screen.getByRole('heading', {
        name: 'Редактирование дисциплины',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(
        /Наименование дисциплины/,
      ),
    ).toHaveValue(discipline.name);

    expect(
      screen.getByLabelText(
        'Сокращённое наименование',
      ),
    ).toHaveValue('ДБ');

    expect(
      within(getForm()).getByLabelText(
        'Статус',
      ),
    ).toHaveValue('active');
  });

  it('FE-280: сохраняет изменения дисциплины', async () => {
    updateMock.mockResolvedValueOnce({
      ...discipline,
      name: 'Обновлённая дисциплина',
      shortName: 'ОД',
    });

    await renderManager();

    openEditForm();

    fillForm(
      'Обновлённая дисциплина',
      'ОД',
    );

    saveForm();

    await waitFor(() => {
      expect(updateMock)
        .toHaveBeenCalledWith(1, {
          name: 'Обновлённая дисциплина',
          shortName: 'ОД',
          isActive: true,
        });
    });

    expect(
      await screen.findByText(
        'Изменения успешно сохранены.',
      ),
    ).toBeInTheDocument();

    expect(getRow('Обновлённая дисциплина'))
      .toHaveTextContent('ОД');

    expect(
      screen.queryByRole('rowheader', {
        name: discipline.name,
      }),
    ).not.toBeInTheDocument();
  });

  it('FE-281: деактивирует дисциплину', async () => {
    updateMock.mockResolvedValueOnce({
      ...discipline,
      isActive: false,
    });

    await renderManager();

    openEditForm();

    fireEvent.change(
      within(getForm()).getByLabelText(
        'Статус',
      ),
      {
        target: { value: 'inactive' },
      },
    );

    saveForm();

    await waitFor(() => {
      expect(updateMock)
        .toHaveBeenCalledWith(1, {
          name: discipline.name,
          shortName: 'ДБ',
          isActive: false,
        });
    });

    await screen.findByText(
      'Изменения успешно сохранены.',
    );

    expect(getRow(discipline.name))
      .toHaveTextContent('Неактивна');
  });

  it('FE-282: обрабатывает отсутствие редактируемой дисциплины', async () => {
    updateMock.mockRejectedValueOnce(
      new ApiError(404, 'Not found'),
    );

    await renderManager();

    openEditForm();
    saveForm();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Дисциплина не найдена. Обновите список.',
    );
  });

  // ========================================
  // Удаление дисциплины
  // ========================================

  it('FE-283: запрашивает подтверждение удаления', async () => {
    await renderManager();

    openDeleteConfirmation();

    const confirmation = screen.getByRole(
      'region',
      {
        name: 'Подтверждение удаления',
      },
    );

    expect(confirmation)
      .toHaveTextContent(discipline.name);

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

  it('FE-284: отменяет удаление дисциплины', async () => {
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

    expect(getRow(discipline.name))
      .toBeInTheDocument();

    expect(deleteMock)
      .not.toHaveBeenCalled();
  });

  it('FE-285: удаляет дисциплину после подтверждения', async () => {
    deleteMock.mockResolvedValueOnce(
      undefined,
    );

    await renderManager();

    openDeleteConfirmation();
    confirmDelete();

    expect(
      await screen.findByText(
        'Дисциплина успешно удалена.',
      ),
    ).toBeInTheDocument();

    expect(deleteMock)
      .toHaveBeenCalledWith(1);

    expect(
      screen.queryByRole('rowheader', {
        name: discipline.name,
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 2'),
    ).toBeInTheDocument();
  });

  it('FE-286: обрабатывает запрет удаления связанной дисциплины', async () => {
    deleteMock.mockRejectedValueOnce(
      new ApiError(409, 'Conflict'),
    );

    await renderManager();

    openDeleteConfirmation();
    confirmDelete();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Нельзя удалить дисциплину, поскольку она используется в расписании.',
    );

    expect(getRow(discipline.name))
      .toBeInTheDocument();
  });

  // ========================================
  // Авторизация и управление состоянием
  // ========================================

  it('FE-287: обрабатывает истечение сеанса при загрузке', async () => {
    fetchMock.mockRejectedValueOnce(
      new ApiError(401, 'Unauthorized'),
    );

    render(<AdminDisciplines />);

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
        name: /Добавить дисциплину/,
      }),
    ).toBeDisabled();
  });

  it('FE-288: блокирует сохранение при истечении сеанса', async () => {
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
      screen.getByLabelText(
        /Наименование дисциплины/,
      ),
    ).toBeDisabled();
  });

  it('FE-289: обрабатывает запрет административной операции', async () => {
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
  });

  it('FE-290: блокирует повторное сохранение во время запроса', async () => {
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

    expect(createMock)
      .toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('button', {
        name: 'Отмена',
      }),
    ).toBeDisabled();
  });

  it('FE-291: отменяет запрос при размонтировании компонента', () => {
    fetchMock.mockImplementationOnce(
      () => new Promise(() => {}),
    );

    const { unmount } = render(
      <AdminDisciplines />,
    );

    const signal =
      fetchMock.mock.calls[0][0];

    expect(signal?.aborted)
      .toBe(false);

    unmount();

    expect(signal?.aborted)
      .toBe(true);
  });

  // ========================================
  // Дополнительные проверки
  // ========================================

  it('FE-292: отклоняет наименование длиннее 255 символов', async () => {
    await renderManager();

    openCreateForm();

    fillForm(
      'А'.repeat(256),
      'НД',
    );

    fireEvent.submit(getForm());

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Укажите наименование дисциплины длиной от 1 до 255 символов.',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-293: повторно активирует дисциплину', async () => {
    updateMock.mockResolvedValueOnce({
      ...inactiveDiscipline,
      isActive: true,
    });

    await renderManager();

    openEditForm(
      inactiveDiscipline.name,
    );

    fireEvent.change(
      within(getForm()).getByLabelText(
        'Статус',
      ),
      {
        target: { value: 'active' },
      },
    );

    saveForm();

    await waitFor(() => {
      expect(updateMock)
        .toHaveBeenCalledWith(2, {
          name: inactiveDiscipline.name,
          shortName: null,
          isActive: true,
        });
    });

    await screen.findByText(
      'Изменения успешно сохранены.',
    );

    expect(
      within(
        getRow(inactiveDiscipline.name),
      ).getByText('Активна'),
    ).toBeInTheDocument();
  });
});