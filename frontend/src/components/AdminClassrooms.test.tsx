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

import { AdminClassrooms } from './AdminClassrooms';

import {
  fetchAdminClassrooms,
  createClassroom,
  updateClassroom,
  deleteClassroom,
} from '../api/admin-classrooms';

import { ApiError } from '../api/client';

import type {
  AdminClassroom,
} from '../types/admin-classroom';

// ==========================================
// Имитация клиентского API
// ==========================================

vi.mock('../api/admin-classrooms', () => ({
  fetchAdminClassrooms: vi.fn(),
  createClassroom: vi.fn(),
  updateClassroom: vi.fn(),
  deleteClassroom: vi.fn(),
}));

const fetchMock = vi.mocked(
  fetchAdminClassrooms,
);

const createMock = vi.mocked(
  createClassroom,
);

const updateMock = vi.mocked(
  updateClassroom,
);

const deleteMock = vi.mocked(
  deleteClassroom,
);

// ==========================================
// Тестовые данные
// ==========================================

const classroom: AdminClassroom = {
  id: 1,
  number: '101',
  name: 'Учебная аудитория',
  capacity: 30,
  isActive: true,
};

const inactiveClassroom: AdminClassroom = {
  id: 2,
  number: '102',
  name: null,
  capacity: null,
  isActive: false,
};

const thirdClassroom: AdminClassroom = {
  id: 3,
  number: '201',
  name: 'Компьютерный класс',
  capacity: 20,
  isActive: true,
};

const classrooms = [
  classroom,
  inactiveClassroom,
  thirdClassroom,
];

// ==========================================
// Вспомогательные функции
// ==========================================

async function renderManager() {
  render(<AdminClassrooms />);

  await screen.findByRole('table');
}

function getRow(number: string) {
  return screen.getByRole('row', {
    name: new RegExp(`^${number}\\s`),
  });
}

function openCreateForm() {
  fireEvent.click(
    screen.getByRole('button', {
      name: /Добавить аудиторию/,
    }),
  );
}

function openEditForm(number = '101') {
  fireEvent.click(
    screen.getByRole('button', {
      name: `Редактировать аудиторию ${number}`,
    }),
  );
}

function openDeleteConfirmation(
  number = '101',
) {
  fireEvent.click(
    screen.getByRole('button', {
      name: `Удалить аудиторию ${number}`,
    }),
  );
}

function fillForm(
  number = '301',
  name = 'Новая аудитория',
  capacity = '25',
) {
  fireEvent.change(
    screen.getByLabelText(/Номер аудитории/),
    {
      target: { value: number },
    },
  );

  fireEvent.change(
    screen.getByLabelText('Наименование'),
    {
      target: { value: name },
    },
  );

  fireEvent.change(
    screen.getByLabelText('Вместимость'),
    {
      target: { value: capacity },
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

// ==========================================
// Тестирование компонента
// ==========================================

describe('AdminClassrooms', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    fetchMock.mockResolvedValue(
      classrooms,
    );
  });

  // ========================================
  // Загрузка и отображение
  // ========================================

  it('FE-204: отображает состояние загрузки', () => {
    fetchMock.mockImplementation(
      () => new Promise(() => {}),
    );

    render(<AdminClassrooms />);

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent(
      'Загрузка аудиторий...',
    );

    expect(
      screen.getByRole('button', {
        name: /Добавить аудиторию/,
      }),
    ).toBeDisabled();
  });

  it('FE-205: отображает полученные аудитории', async () => {
    await renderManager();

    expect(getRow('101'))
      .toHaveTextContent('Учебная аудитория');

    expect(getRow('102'))
      .toHaveTextContent('Неактивна');

    expect(getRow('201'))
      .toHaveTextContent('Компьютерный класс');

    expect(
      screen.getByText('Найдено: 3'),
    ).toBeInTheDocument();
  });

  it('FE-206: отображает статистику аудиторий', async () => {
    await renderManager();

    const total = screen.getByText(
      'Всего аудиторий',
    ).parentElement!;

    const active = screen.getByText(
      'Активные',
      { selector: 'span' },
    ).parentElement!;

    const inactive = screen.getByText(
      'Неактивные',
      { selector: 'span' },
    ).parentElement!;

    expect(total).toHaveTextContent('3');
    expect(active).toHaveTextContent('2');
    expect(inactive).toHaveTextContent('1');
  });

  it('FE-207: обрабатывает пустой справочник', async () => {
    fetchMock.mockResolvedValueOnce([]);

    render(<AdminClassrooms />);

    expect(
      await screen.findByText(
        'Аудитории не найдены.',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 0'),
    ).toBeInTheDocument();
  });

  it('FE-208: отображает ошибку загрузки', async () => {
    fetchMock.mockRejectedValueOnce(
      new Error('Network error'),
    );

    render(<AdminClassrooms />);

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Не удалось выполнить операцию.',
    );
  });

  it('FE-209: позволяет повторно загрузить справочник', async () => {
    fetchMock.mockRejectedValueOnce(
      new Error('Network error'),
    );

    render(<AdminClassrooms />);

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

  it('FE-210: сортирует аудитории по номеру', async () => {
    fetchMock.mockResolvedValueOnce([
      { ...classroom, number: '10' },
      { ...inactiveClassroom, number: '2' },
      { ...thirdClassroom, number: '1' },
    ]);

    await renderManager();

    const headers = screen.getAllByRole(
      'rowheader',
    );

    expect(
      headers.map(
        (header) => header.textContent,
      ),
    ).toEqual(['1', '2', '10']);
  });

  // ========================================
  // Поиск и фильтрация
  // ========================================

  it('FE-211: выполняет поиск по номеру', async () => {
    await renderManager();

    fireEvent.change(
      screen.getByRole('searchbox'),
      {
        target: { value: '101' },
      },
    );

    expect(getRow('101'))
      .toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: '102',
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();
  });

  it('FE-212: выполняет поиск по наименованию без учёта регистра', async () => {
    await renderManager();

    fireEvent.change(
      screen.getByRole('searchbox'),
      {
        target: {
          value: '  КОМПЬЮТЕРНЫЙ  ',
        },
      },
    );

    expect(getRow('201'))
      .toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();
  });

  it('FE-213: фильтрует активные аудитории', async () => {
    await renderManager();

    fireEvent.change(
      screen.getByLabelText('Статус'),
      {
        target: { value: 'active' },
      },
    );

    expect(getRow('101'))
      .toBeInTheDocument();

    expect(getRow('201'))
      .toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: '102',
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 2'),
    ).toBeInTheDocument();
  });

  it('FE-214: фильтрует неактивные аудитории', async () => {
    await renderManager();

    fireEvent.change(
      screen.getByLabelText('Статус'),
      {
        target: { value: 'inactive' },
      },
    );

    expect(getRow('102'))
      .toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('rowheader', {
        name: '101',
      }),
    ).not.toBeInTheDocument();
  });

  it('FE-215: одновременно применяет поиск и фильтр статуса', async () => {
    await renderManager();

    fireEvent.change(
      screen.getByRole('searchbox'),
      {
        target: { value: '10' },
      },
    );

    fireEvent.change(
      screen.getByLabelText('Статус'),
      {
        target: { value: 'inactive' },
      },
    );

    expect(getRow('102'))
      .toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 1'),
    ).toBeInTheDocument();
  });

  it('FE-216: отображает отсутствие результатов поиска', async () => {
    await renderManager();

    fireEvent.change(
      screen.getByRole('searchbox'),
      {
        target: {
          value: 'Несуществующая аудитория',
        },
      },
    );

    expect(
      screen.getByText(
        'Аудитории не найдены.',
      ),
    ).toBeInTheDocument();
  });

  // ========================================
  // Создание аудитории
  // ========================================

  it('FE-217: открывает форму добавления', async () => {
    await renderManager();

    openCreateForm();

    expect(
      screen.getByRole('heading', {
        name: 'Добавление аудитории',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(
        /Номер аудитории/,
      ),
    ).toHaveValue('');

    expect(
      screen.getByRole('button', {
        name: /Добавить аудиторию/,
      }),
    ).toBeDisabled();
  });

  it('FE-218: добавляет аудиторию и обновляет список', async () => {
    createMock.mockResolvedValueOnce({
      id: 4,
      number: '301',
      name: 'Новая аудитория',
      capacity: 25,
      isActive: true,
    });

    await renderManager();

    openCreateForm();
    fillForm();
    saveForm();

    await waitFor(() => {
      expect(createMock)
        .toHaveBeenCalledWith({
          number: '301',
          name: 'Новая аудитория',
          capacity: 25,
          isActive: true,
        });
    });

    expect(
      await screen.findByText(
        'Аудитория успешно добавлена.',
      ),
    ).toBeInTheDocument();

    expect(getRow('301'))
      .toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 4'),
    ).toBeInTheDocument();
  });

  it('FE-219: нормализует данные и необязательные поля', async () => {
    createMock.mockResolvedValueOnce({
      id: 4,
      number: '301',
      name: null,
      capacity: null,
      isActive: true,
    });

    await renderManager();

    openCreateForm();

    fillForm(' 301 ', '   ', '');

    saveForm();

    await waitFor(() => {
      expect(createMock)
        .toHaveBeenCalledWith({
          number: '301',
          name: null,
          capacity: null,
          isActive: true,
        });
    });

    await screen.findByText(
      'Аудитория успешно добавлена.',
    );
  });

  it('FE-220: отклоняет номер из пробелов', async () => {
    await renderManager();

    openCreateForm();

    fillForm('   ');

    saveForm();

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Укажите номер аудитории',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-221: отклоняет отрицательную вместимость', async () => {
    await renderManager();

    openCreateForm();

    fillForm('301', 'Аудитория', '-5');

    const form = screen.getByLabelText(
      /Номер аудитории/,
    ).closest('form')!;

    fireEvent.submit(form);

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Вместимость должна быть положительным целым числом.',
    );

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-222: позволяет отменить добавление', async () => {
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
        name: 'Добавление аудитории',
      }),
    ).not.toBeInTheDocument();

    expect(createMock)
      .not.toHaveBeenCalled();
  });

  it('FE-223: обрабатывает дублирование номера', async () => {
    createMock.mockRejectedValueOnce(
      new ApiError(409, 'Conflict'),
    );

    await renderManager();

    openCreateForm();
    fillForm('101');
    saveForm();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Аудитория с таким номером уже существует.',
    );

    expect(
      screen.getByLabelText(
        /Номер аудитории/,
      ),
    ).toHaveValue('101');
  });

  // ========================================
  // Редактирование аудитории
  // ========================================

  it('FE-224: заполняет форму существующими данными', async () => {
    await renderManager();

    openEditForm();

    expect(
      screen.getByRole('heading', {
        name: 'Редактирование аудитории',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(
        /Номер аудитории/,
      ),
    ).toHaveValue('101');

    expect(
      screen.getByLabelText('Наименование'),
    ).toHaveValue('Учебная аудитория');

    expect(
      screen.getByLabelText('Вместимость'),
    ).toHaveValue(30);
  });

  it('FE-225: сохраняет изменения аудитории', async () => {
    updateMock.mockResolvedValueOnce({
      ...classroom,
      name: 'Обновлённая аудитория',
      capacity: 40,
    });

    await renderManager();

    openEditForm();

    fillForm(
      '101',
      'Обновлённая аудитория',
      '40',
    );

    saveForm();

    await waitFor(() => {
      expect(updateMock)
        .toHaveBeenCalledWith(1, {
          number: '101',
          name: 'Обновлённая аудитория',
          capacity: 40,
          isActive: true,
        });
    });

    expect(
      await screen.findByText(
        'Изменения успешно сохранены.',
      ),
    ).toBeInTheDocument();

    expect(getRow('101'))
      .toHaveTextContent(
        'Обновлённая аудитория',
      );
  });

  it('FE-226: деактивирует аудиторию', async () => {
    updateMock.mockResolvedValueOnce({
      ...classroom,
      isActive: false,
    });

    await renderManager();

    openEditForm();

    fireEvent.change(
      screen.getAllByLabelText('Статус')[0],
      {
        target: { value: 'inactive' },
      },
    );

    saveForm();

    await waitFor(() => {
      expect(updateMock)
        .toHaveBeenCalledWith(1, {
          number: '101',
          name: 'Учебная аудитория',
          capacity: 30,
          isActive: false,
        });
    });

    await screen.findByText(
      'Изменения успешно сохранены.',
    );

    expect(getRow('101'))
      .toHaveTextContent('Неактивна');
  });

  it('FE-227: обрабатывает отсутствие редактируемой аудитории', async () => {
    updateMock.mockRejectedValueOnce(
      new ApiError(404, 'Not found'),
    );

    await renderManager();

    openEditForm();
    saveForm();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Аудитория не найдена. Обновите список.',
    );
  });

  // ========================================
  // Удаление аудитории
  // ========================================

  it('FE-228: запрашивает подтверждение удаления', async () => {
    await renderManager();

    openDeleteConfirmation();

    const confirmation = screen.getByRole(
      'region',
      {
        name: 'Подтверждение удаления',
      },
    );

    expect(confirmation)
      .toHaveTextContent('101');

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

  it('FE-229: отменяет удаление аудитории', async () => {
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

    expect(getRow('101'))
      .toBeInTheDocument();

    expect(deleteMock)
      .not.toHaveBeenCalled();
  });

  it('FE-230: удаляет аудиторию после подтверждения', async () => {
    deleteMock.mockResolvedValueOnce(
      undefined,
    );

    await renderManager();

    openDeleteConfirmation();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Подтвердить удаление',
      }),
    );

    expect(
      await screen.findByText(
        'Аудитория успешно удалена.',
      ),
    ).toBeInTheDocument();

    expect(deleteMock)
      .toHaveBeenCalledWith(1);

    expect(
      screen.queryByRole('rowheader', {
        name: '101',
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('Найдено: 2'),
    ).toBeInTheDocument();
  });

  it('FE-231: обрабатывает запрет удаления связанной аудитории', async () => {
    deleteMock.mockRejectedValueOnce(
      new ApiError(409, 'Conflict'),
    );

    await renderManager();

    openDeleteConfirmation();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Подтвердить удаление',
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Нельзя удалить аудиторию, поскольку она используется в расписании.',
    );

    expect(getRow('101'))
      .toBeInTheDocument();
  });

  // ========================================
  // Авторизация и управление состоянием
  // ========================================

  it('FE-232: обрабатывает истечение сеанса при загрузке', async () => {
    fetchMock.mockRejectedValueOnce(
      new ApiError(401, 'Unauthorized'),
    );

    render(<AdminClassrooms />);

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
        name: /Добавить аудиторию/,
      }),
    ).toBeDisabled();
  });

  it('FE-233: блокирует сохранение при истечении сеанса', async () => {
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
        /Номер аудитории/,
      ),
    ).toBeDisabled();
  });

  it('FE-234: обрабатывает запрет административной операции', async () => {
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

  it('FE-235: блокирует повторное сохранение во время запроса', async () => {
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

    expect(createMock)
      .toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('button', {
        name: 'Отмена',
      }),
    ).toBeDisabled();
  });

  it('FE-236: отменяет запрос при размонтировании компонента', () => {
    fetchMock.mockImplementationOnce(
      () => new Promise(() => {}),
    );

    const { unmount } = render(
      <AdminClassrooms />,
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