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
} from '@testing-library/react';

import { AdminPage } from './AdminPage';

import {
  login,
  logout,
  fetchCurrentUser,
} from '../api/auth';

import type {
  AuthenticatedUser,
} from '../types/auth';

vi.mock('../api/auth', () => ({
  login: vi.fn(),
  logout: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

const loginMock = vi.mocked(login);

const logoutMock = vi.mocked(logout);

const fetchCurrentUserMock =
  vi.mocked(fetchCurrentUser);

const user: AuthenticatedUser = {
  id: 1,
  username: 'test-admin',
  fullName: 'Тестовый методист',
  role: 'ADMIN',
};

describe('AdminPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    localStorage.clear();

    fetchCurrentUserMock
      .mockResolvedValue(null);

    loginMock.mockResolvedValue(user);

    logoutMock.mockResolvedValue(undefined);
  });

  it('FE-177: отображает форму входа неавторизованному пользователю', async () => {
    render(<AdminPage />);

    expect(
      await screen.findByRole('heading', {
        name: 'Вход в систему',
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Панель управления',
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Версия для слабовидящих',
      }),
    ).toBeInTheDocument();
  });

  it('FE-178: открывает административную панель при существующем сеансе', async () => {
    fetchCurrentUserMock
      .mockResolvedValueOnce(user);

    render(<AdminPage />);

    expect(
      await screen.findByRole('heading', {
        name: 'Панель управления',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(user.fullName),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Вход в систему',
      }),
    ).not.toBeInTheDocument();
  });

  it('FE-179: выполняет вход через форму и открывает кабинет', async () => {
    fetchCurrentUserMock
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(user);

    render(<AdminPage />);

    await screen.findByRole('heading', {
      name: 'Вход в систему',
    });

    fireEvent.change(
      screen.getByLabelText('Логин'),
      {
        target: {
          value: 'test-admin',
        },
      },
    );

    fireEvent.change(
      screen.getByLabelText('Пароль'),
      {
        target: {
          value: 'Test-Password-2026!',
        },
      },
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Войти',
      }),
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Панель управления',
      }),
    ).toBeInTheDocument();

    expect(loginMock)
      .toHaveBeenCalledWith({
        username: 'test-admin',
        password: 'Test-Password-2026!',
      });

    expect(fetchCurrentUserMock)
      .toHaveBeenCalledTimes(2);
  });

  it('FE-180: возвращает пользователя к форме входа после выхода', async () => {
    fetchCurrentUserMock
      .mockResolvedValueOnce(user);

    render(<AdminPage />);

    await screen.findByRole('heading', {
      name: 'Панель управления',
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Выйти из системы',
      }),
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Вход в систему',
      }),
    ).toBeInTheDocument();

    expect(logoutMock)
      .toHaveBeenCalledTimes(1);

    expect(
      screen.queryByRole('heading', {
        name: 'Панель управления',
      }),
    ).not.toBeInTheDocument();
  });

  it('FE-181: отображает ошибку проверки сеанса и позволяет повторить запрос', async () => {
    fetchCurrentUserMock
      .mockRejectedValueOnce(
        new Error('Сервер недоступен'),
      )
      .mockResolvedValueOnce(user);

    render(<AdminPage />);

    expect(
      await screen.findByRole('heading', {
        name: 'Не удалось загрузить кабинет',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Не удалось проверить сеанс авторизации.',
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Повторить попытку',
      }),
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Панель управления',
      }),
    ).toBeInTheDocument();
  });
});