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
} from '@testing-library/react';

import { LoginForm } from './LoginForm';

describe('LoginForm', () => {
  const onSubmit = vi.fn(
    () => Promise.resolve(),
  );

  const onClearError = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function renderForm(
    isSubmitting = false,
    error: string | null = null,
  ) {
    return render(
      <LoginForm
        isSubmitting={isSubmitting}
        error={error}
        onSubmit={onSubmit}
        onClearError={onClearError}
      />,
    );
  }

  function fillForm(
    username = 'test-admin',
    password = 'Test-Password-2026!',
  ) {
    fireEvent.change(
      screen.getByLabelText('Логин'),
      {
        target: {
          value: username,
        },
      },
    );

    fireEvent.change(
      screen.getByLabelText('Пароль'),
      {
        target: {
          value: password,
        },
      },
    );
  }

  it('FE-164: отображает форму и связанные с полями подписи', () => {
    renderForm();

    expect(
      screen.getByRole('heading', {
        name: 'Вход в систему',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Логин'),
    ).toHaveAttribute(
      'autocomplete',
      'username',
    );

    expect(
      screen.getByLabelText('Пароль'),
    ).toHaveAttribute(
      'autocomplete',
      'current-password',
    );

    expect(
      screen.getByRole('button', {
        name: 'Войти',
      }),
    ).toBeDisabled();
  });

  it('FE-165: разрешает отправку после заполнения полей', () => {
    renderForm();

    fillForm();

    expect(
      screen.getByRole('button', {
        name: 'Войти',
      }),
    ).toBeEnabled();
  });

  it('FE-166: позволяет показать и скрыть пароль', () => {
    renderForm();

    const passwordInput =
      screen.getByLabelText('Пароль');

    expect(passwordInput)
      .toHaveAttribute('type', 'password');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Показать',
      }),
    );

    expect(passwordInput)
      .toHaveAttribute('type', 'text');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Скрыть',
      }),
    );

    expect(passwordInput)
      .toHaveAttribute('type', 'password');
  });

  it('FE-167: передаёт нормализованный логин и исходный пароль', async () => {
    renderForm();

    fillForm(
      ' test-admin ',
      ' password with spaces ',
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Войти',
      }),
    );

    await waitFor(() => {
      expect(onSubmit)
        .toHaveBeenCalledWith({
          username: 'test-admin',
          password: ' password with spaces ',
        });
    });

    expect(onSubmit)
      .toHaveBeenCalledTimes(1);
  });

  it('FE-168: очищает и скрывает пароль после отправки', async () => {
    renderForm();

    fillForm();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Показать',
      }),
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Войти',
      }),
    );

    await waitFor(() => {
      expect(onSubmit)
        .toHaveBeenCalledTimes(1);
    });

    expect(
      screen.getByLabelText('Пароль'),
    ).toHaveValue('');

    expect(
      screen.getByLabelText('Пароль'),
    ).toHaveAttribute('type', 'password');
  });

  it('FE-169: отображает ошибку и запрашивает её очистку при изменении данных', () => {
    renderForm(
      false,
      'Неверный логин или пароль.',
    );

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Неверный логин или пароль.',
    );

    fireEvent.change(
      screen.getByLabelText('Логин'),
      {
        target: {
          value: 'test-admin',
        },
      },
    );

    expect(onClearError)
      .toHaveBeenCalledTimes(1);
  });

  it('FE-170: блокирует элементы управления во время входа', () => {
    renderForm(true);

    expect(
      screen.getByLabelText('Логин'),
    ).toBeDisabled();

    expect(
      screen.getByLabelText('Пароль'),
    ).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: 'Показать',
      }),
    ).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: 'Выполняется вход...',
      }),
    ).toBeDisabled();

    expect(onSubmit)
      .not.toHaveBeenCalled();
  });
});