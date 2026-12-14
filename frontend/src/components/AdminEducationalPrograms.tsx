import {
  useEffect,
  useRef,
  useState,
} from 'react';

import type {
  FormEvent,
} from 'react';

import {
  fetchAdminEducationalPrograms,
  createEducationalProgram,
  updateEducationalProgram,
  deleteEducationalProgram,
} from '../api/admin-educational-programs';

import {
  ApiError,
} from '../api/client';

import type {
  AdminEducationalProgram,
  EducationalProgramInput,
} from '../types/admin-educational-program';

import { AppIcon } from './AppIcon';

import './AdminEducationalPrograms.css';
import './AdminCatalog.icons.css';

// ==========================================
// Состояние формы
// ==========================================

interface ProgramFormState {
  id: number | null;
  name: string;
}

const emptyForm: ProgramFormState = {
  id: null,
  name: '',
};

type Operation =
  | 'load'
  | 'save'
  | 'delete';

// ==========================================
// Обработка ошибок
// ==========================================

function getErrorMessage(
  error: unknown,
  operation: Operation,
): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400:
        return 'Проверьте введённые данные.';

      case 401:
        return 'Сеанс авторизации завершён. Необходимо войти повторно.';

      case 403:
        return 'Сервер отклонил запрос.';

      case 404:
        return 'Образовательная программа не найдена. Обновите список.';

      case 409:
        if (operation === 'delete') {
          return 'Нельзя удалить образовательную программу, поскольку с ней связаны учебные группы.';
        }

        if (operation === 'save') {
          return 'Образовательная программа с таким наименованием уже существует.';
        }

        return 'Не удалось выполнить операцию из-за конфликта данных.';
    }
  }

  return 'Не удалось выполнить операцию. Проверьте подключение к серверу.';
}

// ==========================================
// Справочник образовательных программ
// ==========================================

export function AdminEducationalPrograms() {
  const [programs, setPrograms] =
    useState<AdminEducationalProgram[]>([]);

  const [isLoading, setIsLoading] =
    useState(true);

  const [isSaving, setIsSaving] =
    useState(false);

  const [loadVersion, setLoadVersion] =
    useState(0);

  const [error, setError] =
    useState<string | null>(null);

  const [notice, setNotice] =
    useState<string | null>(null);

  const [sessionExpired, setSessionExpired] =
    useState(false);

  const [search, setSearch] =
    useState('');

  const [form, setForm] =
    useState<ProgramFormState | null>(null);

  const [programToDelete, setProgramToDelete] =
    useState<AdminEducationalProgram | null>(null);

  const busyRef = useRef(false);

  // ==========================================
  // Загрузка справочника
  // ==========================================

  useEffect(() => {
    const controller =
      new AbortController();

    async function loadPrograms() {
      try {
        const data =
          await fetchAdminEducationalPrograms(
            controller.signal,
          );

        if (controller.signal.aborted) {
          return;
        }

        setPrograms(data);
        setError(null);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        if (
          error instanceof ApiError &&
          error.status === 401
        ) {
          setSessionExpired(true);
        }

        setError(
          getErrorMessage(error, 'load'),
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadPrograms();

    return () => {
      controller.abort();
    };
  }, [loadVersion]);

  // ==========================================
  // Обновление справочника
  // ==========================================

  function reload(): void {
    setError(null);
    setNotice(null);
    setIsLoading(true);

    setLoadVersion(
      (previous) => previous + 1,
    );
  }

  // ==========================================
  // Поиск и сортировка
  // ==========================================

  const normalizedSearch =
    search.trim().toLocaleLowerCase('ru');

  const filteredPrograms =
    programs.filter((program) =>
      program.name
        .toLocaleLowerCase('ru')
        .includes(normalizedSearch),
    ).sort((first, second) =>
      first.name.localeCompare(
        second.name,
        'ru',
      ) ||
      first.id - second.id,
    );

  // ==========================================
  // Управление формой
  // ==========================================

  function openCreateForm(): void {
    setError(null);
    setNotice(null);
    setProgramToDelete(null);

    setForm({
      ...emptyForm,
    });
  }

  function openEditForm(
    program: AdminEducationalProgram,
  ): void {
    setError(null);
    setNotice(null);
    setProgramToDelete(null);

    setForm({
      id: program.id,
      name: program.name,
    });
  }

  function closeForm(): void {
    setForm(null);
    setError(null);
  }

  function updateForm(
    values: Partial<ProgramFormState>,
  ): void {
    setForm(
      (previous) =>
        previous
          ? {
              ...previous,
              ...values,
            }
          : null,
    );
  }

  // ==========================================
  // Обработка ошибок операций
  // ==========================================

  function handleError(
    error: unknown,
    operation: Operation,
  ): void {
    if (
      error instanceof ApiError &&
      error.status === 401
    ) {
      setSessionExpired(true);
    }

    setError(
      getErrorMessage(error, operation),
    );
  }

  // ==========================================
  // Создание и редактирование
  // ==========================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();

    if (
      !form ||
      busyRef.current ||
      sessionExpired ||
      isLoading
    ) {
      return;
    }

    const name =
      form.name.trim();

    setError(null);
    setNotice(null);

    // Проверка наименования программы

    if (
      name.length === 0 ||
      name.length > 255
    ) {
      setError(
        'Укажите наименование образовательной программы длиной от 1 до 255 символов.',
      );

      return;
    }

    const data: EducationalProgramInput = {
      name,
    };

    busyRef.current = true;

    setIsSaving(true);

    try {
      if (form.id === null) {
        const created =
          await createEducationalProgram(
            data,
          );

        setPrograms(
          (previous) => [
            ...previous,
            created,
          ],
        );

        setNotice(
          'Образовательная программа успешно добавлена.',
        );
      } else {
        const updated =
          await updateEducationalProgram(
            form.id,
            data,
          );

        setPrograms(
          (previous) =>
            previous.map(
              (program) =>
                program.id === updated.id
                  ? updated
                  : program,
            ),
        );

        setNotice(
          'Изменения успешно сохранены.',
        );
      }

      setForm(null);
    } catch (error) {
      handleError(error, 'save');
    } finally {
      busyRef.current = false;

      setIsSaving(false);
    }
  }

  // ==========================================
  // Подтверждение удаления
  // ==========================================

  function requestDelete(
    program: AdminEducationalProgram,
  ): void {
    setError(null);
    setNotice(null);
    setForm(null);

    setProgramToDelete(program);
  }

  async function confirmDelete(): Promise<void> {
    if (
      !programToDelete ||
      busyRef.current ||
      sessionExpired ||
      isLoading
    ) {
      return;
    }

    const id =
      programToDelete.id;

    busyRef.current = true;

    setIsSaving(true);
    setError(null);
    setNotice(null);

    try {
      await deleteEducationalProgram(id);

      setPrograms(
        (previous) =>
          previous.filter(
            (program) =>
              program.id !== id,
          ),
      );

      setProgramToDelete(null);

      setNotice(
        'Образовательная программа успешно удалена.',
      );
    } catch (error) {
      handleError(error, 'delete');
    } finally {
      busyRef.current = false;

      setIsSaving(false);
    }
  }

  const actionsDisabled =
    isLoading ||
    isSaving ||
    sessionExpired;

  const catalogActionsDisabled =
    actionsDisabled ||
    form !== null ||
    programToDelete !== null;

  // ==========================================
  // Пользовательский интерфейс
  // ==========================================

  return (
    <section
      className="classrooms-manager educational-programs-manager"
      aria-label="Управление образовательными программами"
    >
      {/* Заголовок и основные действия */}

      <div className="classrooms-manager__header">
        <div>
          <h2 className="catalog-heading">
            <AppIcon
              name="catalogs"
              size={25}
            />

            Образовательные программы
          </h2>

          <p>
            Управление образовательными
            программами семинарии.
          </p>
        </div>

        <div className="classrooms-manager__actions">
          <button
            type="button"
            className="classrooms-manager__secondary"
            disabled={catalogActionsDisabled}
            onClick={reload}
          >
            <AppIcon
              name={isLoading ? 'loading' : 'refresh'}
              size={18}
            />

            Обновить
          </button>

          <button
            type="button"
            disabled={catalogActionsDisabled}
            onClick={openCreateForm}
          >
            <AppIcon
              name="add"
              size={20}
            />

            Добавить программу
          </button>
        </div>
      </div>

      {/* Статистика */}

      <div className="classrooms-manager__statistics">
        <div className="classrooms-manager__stat catalog-stat--total">
          <span>
            <AppIcon
              name="catalogs"
              size={23}
            />

            Всего образовательных программ
          </span>

          <strong>
            {programs.length}
          </strong>
        </div>
      </div>

      {/* Сообщения об ошибках */}

      {error && (
        <div
          className="classrooms-manager__error"
          role="alert"
        >
          <AppIcon
            name="warning"
            size={21}
          />

          <span>
            {error}
          </span>
        </div>
      )}

      {/* Уведомления об успешных операциях */}

      {notice && (
        <div
          className="classrooms-manager__notice"
          role="status"
        >
          <AppIcon
            name="active"
            size={21}
          />

          <span>
            {notice}
          </span>
        </div>
      )}

      {/* Истечение сеанса */}

      {sessionExpired && (
        <div className="classrooms-manager__session">
          <p>
            Несохранённые данные могут быть
            потеряны при повторном входе.
          </p>

          <a href="/admin">
            <AppIcon
              name="back"
              size={18}
            />

            Вернуться к авторизации
          </a>
        </div>
      )}

      {/* Форма образовательной программы */}

      {form && (
        <form
          className="classrooms-manager__form"
          onSubmit={handleSubmit}
        >
          <h3 className="catalog-heading">
            <AppIcon
              name={
                form.id === null
                  ? 'add'
                  : 'edit'
              }
              size={22}
            />

            {form.id === null
              ? 'Добавление образовательной программы'
              : 'Редактирование образовательной программы'}
          </h3>

          <div className="classrooms-manager__fields">
            <label>
              Наименование *

              <input
                type="text"
                value={form.name}
                maxLength={255}
                placeholder="Например, Теология"
                required
                disabled={
                  isSaving ||
                  sessionExpired
                }
                onChange={(event) =>
                  updateForm({
                    name: event.target.value,
                  })
                }
              />
            </label>
          </div>

          <p className="classrooms-manager__hint catalog-hint">
            <AppIcon
              name="info"
              size={17}
            />

            <span>
              * Обязательное поле.
              Наименование образовательной программы
              должно быть уникальным и содержать
              не более 255 символов.
            </span>
          </p>

          <div className="classrooms-manager__actions">
            <button
              type="submit"
              disabled={actionsDisabled}
            >
              <AppIcon
                name={
                  isSaving
                    ? 'loading'
                    : 'save'
                }
                size={18}
              />

              {isSaving
                ? 'Сохранение...'
                : 'Сохранить'}
            </button>

            <button
              type="button"
              className="classrooms-manager__secondary"
              disabled={isSaving}
              onClick={closeForm}
            >
              <AppIcon
                name="cancel"
                size={18}
              />

              Отмена
            </button>
          </div>
        </form>
      )}

      {/* Подтверждение удаления */}

      {programToDelete && (
        <section
          className="classrooms-manager__confirmation"
          aria-label="Подтверждение удаления"
        >
          <h3 className="catalog-heading">
            <AppIcon
              name="warning"
              size={23}
            />

            Удаление образовательной программы
          </h3>

          <p>
            Вы действительно хотите удалить
            образовательную программу «
            {programToDelete.name}
            » (ID: {programToDelete.id})?
          </p>

          <p>
            Это действие необратимо.
            Если с образовательной программой
            связаны учебные группы,
            удаление будет запрещено.
          </p>

          <div className="classrooms-manager__actions">
            <button
              type="button"
              className="classrooms-manager__danger"
              disabled={actionsDisabled}
              onClick={() =>
                void confirmDelete()
              }
            >
              <AppIcon
                name={
                  isSaving
                    ? 'loading'
                    : 'delete'
                }
                size={18}
              />

              {isSaving
                ? 'Удаление...'
                : 'Подтвердить удаление'}
            </button>

            <button
              type="button"
              className="classrooms-manager__secondary"
              disabled={isSaving}
              onClick={() => {
                setProgramToDelete(null);
                setError(null);
              }}
            >
              <AppIcon
                name="cancel"
                size={18}
              />

              Отмена
            </button>
          </div>
        </section>
      )}

      {/* Поиск образовательных программ */}

      <div className="classrooms-manager__filters">
        <label>
          <span className="catalog-field-label">
            <AppIcon
              name="search"
              size={18}
            />

            Поиск образовательной программы
          </span>

          <input
            type="search"
            placeholder="Наименование программы"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </label>
      </div>

      {/* Таблица образовательных программ */}

      {isLoading ? (
        <p
          className="catalog-loading"
          role="status"
        >
          <AppIcon
            name="loading"
            size={22}
          />

          Загрузка образовательных программ...
        </p>
      ) : (
        <>
          <p className="classrooms-manager__hint">
            Найдено: {filteredPrograms.length}
          </p>

          {filteredPrograms.length === 0 ? (
            <div className="classrooms-manager__empty">
              <AppIcon
                name="search"
                size={32}
              />

              Образовательные программы не найдены.
            </div>
          ) : (
            <div
              className="classrooms-manager__table-wrapper"
              role="region"
              aria-label="Таблица образовательных программ"
              tabIndex={0}
            >
              <table className="classrooms-manager__table">
                <thead>
                  <tr>
                    <th scope="col">
                      ID
                    </th>

                    <th scope="col">
                      Наименование образовательной программы
                    </th>

                    <th scope="col">
                      Действия
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredPrograms.map(
                    (program) => (
                      <tr key={program.id}>
                        <td>
                          {program.id}
                        </td>

                        <th scope="row">
                          {program.name}
                        </th>

                        <td>
                          <div className="classrooms-manager__row-actions">
                            <button
                              type="button"
                              className="classrooms-manager__secondary"
                              aria-label={
                                `Редактировать образовательную программу ${program.name} (ID: ${program.id})`
                              }
                              disabled={
                                catalogActionsDisabled
                              }
                              onClick={() =>
                                openEditForm(program)
                              }
                            >
                              <AppIcon
                                name="edit"
                                size={17}
                              />

                              Изменить
                            </button>

                            <button
                              type="button"
                              className="classrooms-manager__danger"
                              aria-label={
                                `Удалить образовательную программу ${program.name} (ID: ${program.id})`
                              }
                              disabled={
                                catalogActionsDisabled
                              }
                              onClick={() =>
                                requestDelete(program)
                              }
                            >
                              <AppIcon
                                name="delete"
                                size={17}
                              />

                              Удалить
                            </button>
                          </div>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}