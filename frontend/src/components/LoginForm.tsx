import {
  useId,
  useState,
} from 'react';

import type {
  FormEvent,
} from 'react';

import type {
  LoginCredentials,
} from '../types/auth';

interface LoginFormProps {
  readonly isSubmitting: boolean;

  readonly error: string | null;

  readonly onSubmit:
    (credentials: LoginCredentials) => Promise<void>;

  readonly onClearError: () => void;
}

export function LoginForm({
  isSubmitting,
  error,
  onSubmit,
  onClearError,
}: LoginFormProps) {
  const usernameId = useId();
  const passwordId = useId();
  const errorId = useId();

  const [username, setUsername] =
    useState('');

  const [password, setPassword] =
    useState('');

  const [showPassword, setShowPassword] =
    useState(false);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const credentials: LoginCredentials = {
      username: username.trim(),
      password,
    };

    setPassword('');
    setShowPassword(false);

    await onSubmit(credentials);
  }

  return (
    <section
      className="auth-card"
      aria-labelledby="login-heading"
    >
      <div
        className="auth-card__symbol"
        aria-hidden="true"
      >
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect
            x="4"
            y="10"
            width="16"
            height="11"
            rx="2"
          />

          <path d="M8 10V7a4 4 0 0 1 8 0v3" />

          <path d="M12 14v3" />
        </svg>
      </div>

      <div className="auth-card__heading">
        <h1 id="login-heading">
          Вход в систему
        </h1>

        <p>
          Кабинет сотрудника учебной части
        </p>
      </div>

      <form
        className="auth-form"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        aria-busy={isSubmitting}
      >
        <div className="auth-form__field">
          <label htmlFor={usernameId}>
            Логин
          </label>

          <input
            id={usernameId}
            name="username"
            type="text"
            value={username}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={100}
            placeholder="Введите логин"
            required
            disabled={isSubmitting}
            onChange={(event) => {
              setUsername(event.target.value);
              onClearError();
            }}
          />
        </div>

        <div className="auth-form__field">
          <label htmlFor={passwordId}>
            Пароль
          </label>

          <div className="auth-form__password">
            <input
              id={passwordId}
              name="password"
              type={
                showPassword
                  ? 'text'
                  : 'password'
              }
              value={password}
              autoComplete="current-password"
              maxLength={1024}
              placeholder="Введите пароль"
              required
              disabled={isSubmitting}
              aria-describedby={
                error ? errorId : undefined
              }
              onChange={(event) => {
                setPassword(event.target.value);
                onClearError();
              }}
            />

            <button
              type="button"
              className="auth-form__visibility"
              disabled={isSubmitting}
              onClick={() =>
                setShowPassword(
                  (previous) => !previous,
                )
              }
            >
              {showPassword
                ? 'Скрыть'
                : 'Показать'}
            </button>
          </div>
        </div>

        {error && (
          <p
            id={errorId}
            className="auth-form__error"
            role="alert"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          className="auth-form__submit"
          disabled={
            isSubmitting ||
            !username.trim() ||
            !password
          }
        >
          {isSubmitting
            ? 'Выполняется вход...'
            : 'Войти'}
        </button>
      </form>

      <a
        className="auth-card__back"
        href="/"
      >
        ← Вернуться к расписанию
      </a>
    </section>
  );
}
