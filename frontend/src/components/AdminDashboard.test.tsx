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
  within,
} from '@testing-library/react';

import {
  AdminDashboard,
} from './AdminDashboard';

import type {
  AuthenticatedUser,
} from '../types/auth';

// Изолируем тестирование навигации
// от клиентского API справочника.

vi.mock('./AdminClassrooms', () => ({
  AdminClassrooms: () => (
    <section aria-label="Управление аудиториями">
      <h2>Аудитории</h2>
    </section>
  ),
}));

const user: AuthenticatedUser = {
  id: 1,
  username: 'test-admin',
  fullName: 'Тестовый методист',
  role: 'ADMIN',
};

describe('AdminDashboard', () => {
  const onSignOut = vi.fn(
    () => Promise.resolve(),
  );

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function renderDashboard(
    isSigningOut = false,
    error: string | null = null,
  ) {
    return render(
      <AdminDashboard
        user={user}
        isSigningOut={isSigningOut}
        error={error}
        onSignOut={onSignOut}
      />,
    );
  }

  function getNavigation() {
    return screen.getByRole('navigation', {
      name: 'Разделы административной панели',
    });
  }

  it('FE-171: отображает сведения о методисте и главную страницу', () => {
    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Панель управления',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(user.fullName),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        `Логин: ${user.username}`,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Администратор'),
    ).toBeInTheDocument();

    expect(
      within(getNavigation()).getByRole(
        'button',
        { name: 'Главная' },
      ),
    ).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('FE-172: содержит все пять пунктов административного меню', () => {
    renderDashboard();

    const navigation = getNavigation();

    expect(
      within(navigation).getAllByRole(
        'button',
      ),
    ).toHaveLength(5);

    for (const section of [
      'Главная',
      'Расписание',
      'Учебные периоды',
      'Справочники',
      'Архив',
    ]) {
      expect(
        within(navigation).getByRole(
          'button',
          { name: section },
        ),
      ).toBeInTheDocument();
    }
  });

  it('FE-173: переключает разделы и обозначает активный пункт меню', () => {
    renderDashboard();

    const navigation = getNavigation();

    for (const section of [
      'Расписание',
      'Учебные периоды',
      'Справочники',
      'Архив',
    ]) {
      const button =
        within(navigation).getByRole(
          'button',
          { name: section },
        );

      fireEvent.click(button);

      expect(
        screen.getByRole('heading', {
          name: section,
          level: 1,
        }),
      ).toBeInTheDocument();

      expect(button).toHaveAttribute(
        'aria-current',
        'true',
      );

      if (section === 'Справочники') {
        expect(
          screen.getByRole('region', {
            name: 'Управление аудиториями',
          }),
        ).toBeInTheDocument();

        expect(
          screen.queryByRole('heading', {
            name: 'Раздел находится в разработке',
          }),
        ).not.toBeInTheDocument();
      } else {
        expect(
          screen.getByRole('heading', {
            name: 'Раздел находится в разработке',
          }),
        ).toBeInTheDocument();

        expect(
          screen.queryByRole('region', {
            name: 'Управление аудиториями',
          }),
        ).not.toBeInTheDocument();
      }
    }
  });

  it('FE-174: открывает справочник через карточку и возвращает на главную', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Перейти в раздел «Справочники»',
      }),
    );

    expect(
      screen.getByRole('heading', {
        name: 'Справочники',
        level: 1,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: 'Аудитории',
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Вернуться на главную',
      }),
    );

    expect(
      screen.getByRole('heading', {
        name: 'Панель управления',
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('region', {
        name: 'Управление аудиториями',
      }),
    ).not.toBeInTheDocument();
  });

  it('FE-175: поддерживает выход и переход к публичному расписанию', () => {
    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: /Публичное расписание/,
      }),
    ).toHaveAttribute('href', '/');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Выйти из системы',
      }),
    );

    expect(onSignOut)
      .toHaveBeenCalledTimes(1);
  });

  it('FE-176: обрабатывает состояние выхода и сообщение об ошибке', () => {
    renderDashboard(
      true,
      'Не удалось завершить сеанс.',
    );

    expect(
      screen.getByRole('button', {
        name: 'Завершение сеанса...',
      }),
    ).toBeDisabled();

    const navigation = getNavigation();

    for (const button of within(
      navigation,
    ).getAllByRole('button')) {
      expect(button).toBeDisabled();
    }

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Не удалось завершить сеанс.',
    );

    expect(onSignOut)
      .not.toHaveBeenCalled();
  });
});
