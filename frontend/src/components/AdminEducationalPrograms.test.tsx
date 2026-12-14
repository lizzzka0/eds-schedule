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

import { AdminEducationalPrograms } from './AdminEducationalPrograms';

import {
  fetchAdminEducationalPrograms,
  createEducationalProgram,
  updateEducationalProgram,
  deleteEducationalProgram,
} from '../api/admin-educational-programs';

import { ApiError } from '../api/client';

import type {
  AdminEducationalProgram,
} from '../types/admin-educational-program';

vi.mock('../api/admin-educational-programs', () => ({
  fetchAdminEducationalPrograms: vi.fn(),
  createEducationalProgram: vi.fn(),
  updateEducationalProgram: vi.fn(),
  deleteEducationalProgram: vi.fn(),
}));

const fetchMock = vi.mocked(fetchAdminEducationalPrograms);
const createMock = vi.mocked(createEducationalProgram);
const updateMock = vi.mocked(updateEducationalProgram);
const deleteMock = vi.mocked(deleteEducationalProgram);

const program: AdminEducationalProgram = {
  id: 1,
  name: 'Теология',
};

const secondProgram: AdminEducationalProgram = {
  id: 2,
  name: 'История Церкви',
};

const thirdProgram: AdminEducationalProgram = {
  id: 3,
  name: 'Пастырское служение',
};

const programs = [program, secondProgram, thirdProgram];

const newProgram: AdminEducationalProgram = {
  id: 4,
  name: 'Новая образовательная программа',
};

const validationError =
  'Укажите наименование образовательной программы длиной от 1 до 255 символов.';

const sessionError =
  'Сеанс авторизации завершён. Необходимо войти повторно.';

function button(name: string) {
  return screen.getByRole('button', { name });
}

function nameInput() {
  return screen.getByLabelText('Наименование *');
}

function getForm(): HTMLFormElement {
  const form = nameInput().closest('form');

  if (!form) {
    throw new Error('Форма образовательной программы не найдена');
  }

  return form;
}

function getRow(name: string): HTMLElement {
  const row = screen.getByRole('rowheader', { name }).closest('tr');

  if (!row) {
    throw new Error('Строка образовательной программы не найдена');
  }

  return row;
}

function queryProgram(name: string) {
  return screen.queryByRole('rowheader', { name });
}

async function renderManager() {
  const result = render(<AdminEducationalPrograms />);

  await screen.findByRole('table');

  return result;
}

function changeSearch(value: string) {
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value },
  });
}

function openCreateForm() {
  fireEvent.click(button('Добавить программу'));
}

function openEditForm(item = program) {
  fireEvent.click(button(
    `Редактировать образовательную программу ${item.name} (ID: ${item.id})`,
  ));
}

function fillForm(value = newProgram.name) {
  fireEvent.change(nameInput(), {
    target: { value },
  });
}

function saveForm() {
  fireEvent.click(button('Сохранить'));
}

function openDeleteConfirmation(item = program) {
  fireEvent.click(button(
    `Удалить образовательную программу ${item.name} (ID: ${item.id})`,
  ));
}

function confirmation() {
  return screen.getByRole('region', {
    name: 'Подтверждение удаления',
  });
}

function confirmDelete() {
  fireEvent.click(button('Подтвердить удаление'));
}

describe('AdminEducationalPrograms', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchMock.mockResolvedValue(programs);
  });

  // ========================================
  // Загрузка и отображение
  // ========================================

  it('FE-391: отображает состояние загрузки', () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));

    render(<AdminEducationalPrograms />);

    expect(screen.getByRole('status'))
      .toHaveTextContent('Загрузка образовательных программ...');
    expect(button('Добавить программу')).toBeDisabled();
    expect(button('Обновить')).toBeDisabled();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('FE-392: отображает полученные программы и их идентификаторы', async () => {
    await renderManager();

    for (const item of programs) {
      expect(within(getRow(item.name)).getByRole('cell', {
        name: String(item.id),
      })).toBeInTheDocument();
    }

    expect(screen.getByText('Найдено: 3')).toBeInTheDocument();
  });

  it('FE-393: отображает общее количество программ', async () => {
    await renderManager();

    const stat = screen.getByText('Всего образовательных программ')
      .parentElement!;

    expect(within(stat).getByText('3')).toBeInTheDocument();
  });

  it('FE-394: обрабатывает пустой справочник', async () => {
    fetchMock.mockResolvedValueOnce([]);

    render(<AdminEducationalPrograms />);

    expect(await screen.findByText('Образовательные программы не найдены.'))
      .toBeInTheDocument();
    expect(screen.getByText('Найдено: 0')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('FE-395: отображает ошибку загрузки', async () => {
    fetchMock.mockRejectedValueOnce(new Error('Network error'));

    render(<AdminEducationalPrograms />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не удалось выполнить операцию. Проверьте подключение к серверу.',
    );
  });

  it('FE-396: позволяет повторно загрузить справочник после ошибки', async () => {
    fetchMock.mockRejectedValueOnce(new Error('Network error'));

    render(<AdminEducationalPrograms />);

    await screen.findByRole('alert');
    fireEvent.click(button('Обновить'));

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('FE-397: сортирует программы по наименованию', async () => {
    await renderManager();

    expect(screen.getAllByRole('rowheader').map(
      (header) => header.textContent,
    )).toEqual([
      secondProgram.name,
      thirdProgram.name,
      program.name,
    ]);
  });

  // ========================================
  // Поиск
  // ========================================

  it('FE-398: выполняет поиск по части наименования', async () => {
    await renderManager();

    changeSearch('История');

    expect(getRow(secondProgram.name)).toBeInTheDocument();
    expect(queryProgram(program.name)).not.toBeInTheDocument();
    expect(queryProgram(thirdProgram.name)).not.toBeInTheDocument();
    expect(screen.getByText('Найдено: 1')).toBeInTheDocument();
  });

  it('FE-399: выполняет поиск без учёта регистра и внешних пробелов', async () => {
    await renderManager();

    changeSearch('  тЕоЛоГиЯ  ');

    expect(getRow(program.name)).toBeInTheDocument();
    expect(screen.getByText('Найдено: 1')).toBeInTheDocument();
  });

  it('FE-400: отображает отсутствие результатов поиска', async () => {
    await renderManager();

    changeSearch('Несуществующая программа');

    expect(screen.getByText('Образовательные программы не найдены.'))
      .toBeInTheDocument();
    expect(screen.getByText('Найдено: 0')).toBeInTheDocument();
  });

  it('FE-401: восстанавливает список после очистки поиска', async () => {
    await renderManager();

    changeSearch('История');
    changeSearch('');

    expect(screen.getAllByRole('rowheader')).toHaveLength(3);
    expect(screen.getByText('Найдено: 3')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // ========================================
  // Создание образовательной программы
  // ========================================

  it('FE-402: открывает пустую форму добавления', async () => {
    await renderManager();
    openCreateForm();

    expect(screen.getByRole('heading', {
      name: 'Добавление образовательной программы',
    })).toBeInTheDocument();
    expect(nameInput()).toHaveValue('');
    expect(nameInput()).toBeRequired();
    expect(nameInput()).toHaveAttribute('maxlength', '255');
  });

  it('FE-403: создаёт программу и обновляет список', async () => {
    createMock.mockResolvedValueOnce(newProgram);

    await renderManager();
    openCreateForm();
    fillForm();
    saveForm();

    expect(await screen.findByText(
      'Образовательная программа успешно добавлена.',
    )).toBeInTheDocument();
    expect(createMock).toHaveBeenCalledWith({ name: newProgram.name });
    expect(getRow(newProgram.name)).toBeInTheDocument();
    expect(screen.getByText('Найдено: 4')).toBeInTheDocument();
    expect(screen.queryByRole('heading', {
      name: 'Добавление образовательной программы',
    })).not.toBeInTheDocument();
  });

  it('FE-404: удаляет внешние пробелы из наименования', async () => {
    createMock.mockResolvedValueOnce(newProgram);

    await renderManager();
    openCreateForm();
    fillForm(`  ${newProgram.name}  `);
    saveForm();

    await screen.findByText('Образовательная программа успешно добавлена.');
    expect(createMock).toHaveBeenCalledWith({ name: newProgram.name });
  });

  it('FE-405: отклоняет наименование из пробелов', async () => {
    await renderManager();
    openCreateForm();
    fillForm('   ');
    saveForm();

    expect(screen.getByRole('alert')).toHaveTextContent(validationError);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('FE-406: отклоняет наименование длиннее 255 символов', async () => {
    await renderManager();
    openCreateForm();
    fillForm('А'.repeat(256));
    fireEvent.submit(getForm());

    expect(screen.getByRole('alert')).toHaveTextContent(validationError);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('FE-407: принимает наименование из 255 символов', async () => {
    const name = 'А'.repeat(255);
    createMock.mockResolvedValueOnce({ id: 4, name });

    await renderManager();
    openCreateForm();
    fillForm(name);
    saveForm();

    await screen.findByText('Образовательная программа успешно добавлена.');
    expect(createMock).toHaveBeenCalledWith({ name });
    expect(getRow(name)).toBeInTheDocument();
  });

  it('FE-408: позволяет отменить добавление программы', async () => {
    await renderManager();
    openCreateForm();
    fillForm();
    fireEvent.click(button('Отмена'));

    expect(screen.queryByRole('heading', {
      name: 'Добавление образовательной программы',
    })).not.toBeInTheDocument();
    expect(createMock).not.toHaveBeenCalled();
    expect(button('Добавить программу')).toBeEnabled();
  });

  it('FE-409: обрабатывает дублирование наименования', async () => {
    createMock.mockRejectedValueOnce(new ApiError(409, 'Conflict'));

    await renderManager();
    openCreateForm();
    fillForm(program.name);
    saveForm();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Образовательная программа с таким наименованием уже существует.',
    );
    expect(nameInput()).toHaveValue(program.name);
    expect(screen.getByText('Найдено: 3')).toBeInTheDocument();
  });

  it('FE-410: обрабатывает ошибку некорректных данных от сервера', async () => {
    createMock.mockRejectedValueOnce(new ApiError(400, 'Bad Request'));

    await renderManager();
    openCreateForm();
    fillForm();
    saveForm();

    expect(await screen.findByRole('alert'))
      .toHaveTextContent('Проверьте введённые данные.');
    expect(nameInput()).toHaveValue(newProgram.name);
  });

  // ========================================
  // Редактирование
  // ========================================

  it('FE-411: заполняет форму существующим наименованием', async () => {
    await renderManager();
    openEditForm();

    expect(screen.getByRole('heading', {
      name: 'Редактирование образовательной программы',
    })).toBeInTheDocument();
    expect(nameInput()).toHaveValue(program.name);
  });

  it('FE-412: сохраняет изменения и обновляет строку таблицы', async () => {
    const updated = { ...program, name: 'Обновлённая программа' };
    updateMock.mockResolvedValueOnce(updated);

    await renderManager();
    openEditForm();
    fillForm(updated.name);
    saveForm();

    expect(await screen.findByText('Изменения успешно сохранены.'))
      .toBeInTheDocument();
    expect(updateMock).toHaveBeenCalledWith(program.id, {
      name: updated.name,
    });
    expect(getRow(updated.name)).toBeInTheDocument();
    expect(queryProgram(program.name)).not.toBeInTheDocument();
    expect(screen.getByText('Найдено: 3')).toBeInTheDocument();
  });

  it('FE-413: отменяет редактирование без сохранения изменений', async () => {
    await renderManager();
    openEditForm();
    fillForm('Изменённое наименование');
    fireEvent.click(button('Отмена'));

    expect(updateMock).not.toHaveBeenCalled();
    expect(getRow(program.name)).toBeInTheDocument();
    expect(queryProgram('Изменённое наименование')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', {
      name: 'Редактирование образовательной программы',
    })).not.toBeInTheDocument();
  });

  it('FE-414: обрабатывает отсутствие редактируемой программы', async () => {
    updateMock.mockRejectedValueOnce(new ApiError(404, 'Not found'));

    await renderManager();
    openEditForm();
    saveForm();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Образовательная программа не найдена. Обновите список.',
    );
    expect(getRow(program.name)).toBeInTheDocument();
  });

  // ========================================
  // Удаление
  // ========================================

  it('FE-415: запрашивает подтверждение удаления', async () => {
    await renderManager();
    openDeleteConfirmation();

    expect(confirmation()).toHaveTextContent(program.name);
    expect(within(confirmation()).getByRole('button', {
      name: 'Подтвердить удаление',
    })).toBeInTheDocument();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('FE-416: отменяет удаление программы', async () => {
    await renderManager();
    openDeleteConfirmation();
    fireEvent.click(within(confirmation()).getByRole('button', {
      name: 'Отмена',
    }));

    expect(screen.queryByRole('region', {
      name: 'Подтверждение удаления',
    })).not.toBeInTheDocument();
    expect(getRow(program.name)).toBeInTheDocument();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('FE-417: удаляет программу после подтверждения', async () => {
    deleteMock.mockResolvedValueOnce(undefined);

    await renderManager();
    openDeleteConfirmation();
    confirmDelete();

    expect(await screen.findByText(
      'Образовательная программа успешно удалена.',
    )).toBeInTheDocument();
    expect(deleteMock).toHaveBeenCalledWith(program.id);
    expect(queryProgram(program.name)).not.toBeInTheDocument();
    expect(screen.getByText('Найдено: 2')).toBeInTheDocument();
    expect(screen.queryByRole('region', {
      name: 'Подтверждение удаления',
    })).not.toBeInTheDocument();
  });

  it('FE-418: обрабатывает запрет удаления программы со связанными группами', async () => {
    deleteMock.mockRejectedValueOnce(new ApiError(409, 'Conflict'));

    await renderManager();
    openDeleteConfirmation();
    confirmDelete();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Нельзя удалить образовательную программу, поскольку с ней связаны учебные группы.',
    );
    expect(getRow(program.name)).toBeInTheDocument();
    expect(confirmation()).toBeInTheDocument();
  });

  // ========================================
  // Авторизация и управление состоянием
  // ========================================

  it('FE-419: обрабатывает истечение сеанса при загрузке', async () => {
    fetchMock.mockRejectedValueOnce(new ApiError(401, 'Unauthorized'));

    render(<AdminEducationalPrograms />);

    expect(await screen.findByRole('alert')).toHaveTextContent(sessionError);
    expect(screen.getByRole('link', {
      name: 'Вернуться к авторизации',
    })).toHaveAttribute('href', '/admin');
    expect(button('Добавить программу')).toBeDisabled();
    expect(button('Обновить')).toBeDisabled();
  });

  it('FE-420: блокирует сохранение при истечении сеанса', async () => {
    createMock.mockRejectedValueOnce(new ApiError(401, 'Unauthorized'));

    await renderManager();
    openCreateForm();
    fillForm();
    saveForm();

    expect(await screen.findByRole('alert')).toHaveTextContent(sessionError);
    expect(button('Сохранить')).toBeDisabled();
    expect(nameInput()).toBeDisabled();

    fireEvent.submit(getForm());

    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it('FE-421: обрабатывает запрет административной операции', async () => {
    createMock.mockRejectedValueOnce(new ApiError(403, 'Forbidden'));

    await renderManager();
    openCreateForm();
    fillForm();
    saveForm();

    expect(await screen.findByRole('alert'))
      .toHaveTextContent('Сервер отклонил запрос.');
    expect(button('Сохранить')).toBeEnabled();
  });

  it('FE-422: блокирует повторное сохранение во время запроса', async () => {
    createMock.mockImplementationOnce(() => new Promise(() => {}));

    await renderManager();
    openCreateForm();
    fillForm();
    saveForm();

    expect(button('Сохранение...')).toBeDisabled();
    expect(button('Отмена')).toBeDisabled();
    expect(nameInput()).toBeDisabled();

    fireEvent.click(button('Сохранение...'));
    fireEvent.submit(getForm());

    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it('FE-423: отменяет запрос загрузки при размонтировании', () => {
    fetchMock.mockImplementationOnce(() => new Promise(() => {}));

    const { unmount } = render(<AdminEducationalPrograms />);

    const signal = fetchMock.mock.calls[0][0];

    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
  });

  it('FE-424: блокирует другие действия справочника при открытой форме', async () => {
    await renderManager();
    openCreateForm();

    expect(button('Добавить программу')).toBeDisabled();
    expect(button('Обновить')).toBeDisabled();
    expect(button(
      `Редактировать образовательную программу ${program.name} (ID: ${program.id})`,
    )).toBeDisabled();
    expect(button(
      `Удалить образовательную программу ${program.name} (ID: ${program.id})`,
    )).toBeDisabled();

    fireEvent.click(button('Отмена'));

    expect(button('Добавить программу')).toBeEnabled();
    expect(button('Обновить')).toBeEnabled();
  });

  it('FE-425: блокирует повторное удаление во время запроса', async () => {
    deleteMock.mockImplementationOnce(() => new Promise(() => {}));

    await renderManager();
    openDeleteConfirmation();
    confirmDelete();

    await waitFor(() => {
      expect(button('Удаление...')).toBeDisabled();
    });

    expect(button('Отмена')).toBeDisabled();
    expect(button('Обновить')).toBeDisabled();

    fireEvent.click(button('Удаление...'));

    expect(deleteMock).toHaveBeenCalledTimes(1);
  });
});
