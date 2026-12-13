import {
  useEffect,
  useRef,
  useState,
} from 'react';

import type {
  FormEvent,
} from 'react';

import {
  fetchAdminDisciplines,
  createDiscipline,
  updateDiscipline,
  deleteDiscipline,
} from '../api/admin-disciplines';

import {
  ApiError,
} from '../api/client';

import type {
  AdminDiscipline,
  DisciplineInput,
  DisciplineStatusFilter,
} from '../types/admin-discipline';

import { AppIcon } from './AppIcon';

import './AdminDisciplines.css';
import './AdminCatalog.icons.css';

// ==========================================
// Состояние формы
// ==========================================

interface DisciplineFormState {
  id: number | null;
  name: string;
  shortName: string;
  isActive: boolean;
}

const emptyForm: DisciplineFormState = {
  id: null,
  name: '',
  shortName: '',
  isActive: true,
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
        return 'Дисциплина не найдена. Обновите список.';

      case 409:
        return operation === 'delete'
          ? 'Нельзя удалить дисциплину, поскольку она используется в расписании. Вы можете её деактивировать.'
          : 'Дисциплина с таким наименованием уже существует.';
    }
  }

  return 'Не удалось выполнить операцию. Проверьте подключение к серверу.';
}

// ==========================================
// Справочник дисциплин
// ==========================================

export function AdminDisciplines() {
  const [disciplines, setDisciplines] =
    useState<AdminDiscipline[]>([]);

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

  const [statusFilter, setStatusFilter] =
    useState<DisciplineStatusFilter>('all');

  const [form, setForm] =
    useState<DisciplineFormState | null>(null);

  const [disciplineToDelete, setDisciplineToDelete] =
    useState<AdminDiscipline | null>(null);

  const busyRef = useRef(false);

  // ==========================================
  // Загрузка справочника
  // ==========================================

  useEffect(() => {
    const controller =
      new AbortController();

    async function loadDisciplines() {
      try {
        const data =
          await fetchAdminDisciplines(
            controller.signal,
          );

        if (controller.signal.aborted) {
          return;
        }

        setDisciplines(data);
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

    void loadDisciplines();

    return () => {
      controller.abort();
    };
  }, [loadVersion]);

  function reload(): void {
    setError(null);
    setIsLoading(true);

    setLoadVersion(
      (previous) => previous + 1,
    );
  }

  // ==========================================
  // Поиск и фильтрация
  // ==========================================

  const normalizedSearch =
    search.trim().toLocaleLowerCase('ru');

  const filteredDisciplines =
    disciplines.filter((discipline) => {
      const matchesSearch =
        discipline.name
          .toLocaleLowerCase('ru')
          .includes(normalizedSearch) ||
        (discipline.shortName ?? '')
          .toLocaleLowerCase('ru')
          .includes(normalizedSearch);

      const matchesStatus =
        statusFilter === 'all' ||
        (
          statusFilter === 'active' &&
          discipline.isActive
        ) ||
        (
          statusFilter === 'inactive' &&
          !discipline.isActive
        );

      return matchesSearch &&
        matchesStatus;
    }).sort(
      (first, second) =>
        first.name.localeCompare(
          second.name,
          'ru',
        ),
    );

  const activeCount =
    disciplines.filter(
      (discipline) => discipline.isActive,
    ).length;

  const inactiveCount =
    disciplines.length - activeCount;

  // ==========================================
  // Управление формой
  // ==========================================

  function openCreateForm(): void {
    setError(null);
    setNotice(null);
    setDisciplineToDelete(null);

    setForm({
      ...emptyForm,
    });
  }

  function openEditForm(
    discipline: AdminDiscipline,
  ): void {
    setError(null);
    setNotice(null);
    setDisciplineToDelete(null);

    setForm({
      id: discipline.id,
      name: discipline.name,
      shortName: discipline.shortName ?? '',
      isActive: discipline.isActive,
    });
  }

  function closeForm(): void {
    setForm(null);
    setError(null);
  }

  function updateForm(
    values: Partial<DisciplineFormState>,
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
      sessionExpired
    ) {
      return;
    }

    const name = form.name.trim();

    const shortName =
      form.shortName.trim();

    setError(null);
    setNotice(null);

    if (
      name.length === 0 ||
      name.length > 255
    ) {
      setError(
        'Укажите наименование дисциплины длиной от 1 до 255 символов.',
      );

      return;
    }

    if (shortName.length > 100) {
      setError(
        'Сокращённое наименование не должно превышать 100 символов.',
      );

      return;
    }

    const data: DisciplineInput = {
      name,
      shortName: shortName || null,
      isActive: form.isActive,
    };

    busyRef.current = true;
    setIsSaving(true);

    try {
      if (form.id === null) {
        const created =
          await createDiscipline(data);

        setDisciplines(
          (previous) => [
            ...previous,
            created,
          ],
        );

        setNotice(
          'Дисциплина успешно добавлена.',
        );
      } else {
        const updated =
          await updateDiscipline(
            form.id,
            data,
          );

        setDisciplines(
          (previous) =>
            previous.map(
              (discipline) =>
                discipline.id === updated.id
                  ? updated
                  : discipline,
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
    discipline: AdminDiscipline,
  ): void {
    setError(null);
    setNotice(null);
    setForm(null);

    setDisciplineToDelete(discipline);
  }

  async function confirmDelete(): Promise<void> {
    if (
      !disciplineToDelete ||
      busyRef.current ||
      sessionExpired
    ) {
      return;
    }

    const id = disciplineToDelete.id;

    busyRef.current = true;
    setIsSaving(true);
    setError(null);
    setNotice(null);

    try {
      await deleteDiscipline(id);

      setDisciplines(
        (previous) =>
          previous.filter(
            (discipline) =>
              discipline.id !== id,
          ),
      );

      setDisciplineToDelete(null);

      setNotice(
        'Дисциплина успешно удалена.',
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

  // ==========================================
  // Пользовательский интерфейс
  // ==========================================

  return (
    <section
      className="classrooms-manager"
      aria-label="Управление дисциплинами"
    >
      {/* Заголовок и основные действия */}

      <div className="classrooms-manager__header">
        <div>
          <h2 className="catalog-heading">
            <AppIcon
              name="disciplines"
              size={25}
            />

            Дисциплины
          </h2>

          <p>
            Управление учебными дисциплинами
            семинарии.
          </p>
        </div>

        <div className="classrooms-manager__actions">
          <button
            type="button"
            className="classrooms-manager__secondary"
            disabled={
              actionsDisabled ||
              form !== null ||
              disciplineToDelete !== null
            }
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
            disabled={
              actionsDisabled ||
              form !== null ||
              disciplineToDelete !== null
            }
            onClick={openCreateForm}
          >
            <AppIcon
              name="add"
              size={20}
            />

            Добавить дисциплину
          </button>
        </div>
      </div>

      {/* Статистика */}

      <div className="classrooms-manager__statistics">
        <div className="classrooms-manager__stat catalog-stat--total">
          <span>
            <AppIcon
              name="disciplines"
              size={23}
            />

            Всего дисциплин
          </span>

          <strong>{disciplines.length}</strong>
        </div>

        <div className="classrooms-manager__stat catalog-stat--active">
          <span>
            <AppIcon
              name="active"
              size={23}
            />

            Активные
          </span>

          <strong>{activeCount}</strong>
        </div>

        <div className="classrooms-manager__stat catalog-stat--inactive">
          <span>
            <AppIcon
              name="inactive"
              size={23}
            />

            Неактивные
          </span>

          <strong>{inactiveCount}</strong>
        </div>
      </div>

      {/* Сообщения */}

      {error && (
        <div
          className="classrooms-manager__error"
          role="alert"
        >
          <AppIcon
            name="warning"
            size={21}
          />

          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          className="classrooms-manager__notice"
          role="status"
        >
          <AppIcon
            name="active"
            size={21}
          />

          <span>{notice}</span>
        </div>
      )}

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

      {/* Форма дисциплины */}

      {form && (
        <form
          className="classrooms-manager__form"
          onSubmit={handleSubmit}
        >
          <h3 className="catalog-heading">
            <AppIcon
              name={form.id === null ? 'add' : 'edit'}
              size={22}
            />

            {form.id === null
              ? 'Добавление дисциплины'
              : 'Редактирование дисциплины'}
          </h3>

          <div className="classrooms-manager__fields">
            <label>
              Наименование дисциплины *

              <input
                type="text"
                value={form.name}
                maxLength={255}
                required
                disabled={
                  isSaving || sessionExpired
                }
                onChange={(event) =>
                  updateForm({
                    name: event.target.value,
                  })
                }
              />
            </label>

            <label>
              Сокращённое наименование

              <input
                type="text"
                value={form.shortName}
                maxLength={100}
                disabled={
                  isSaving || sessionExpired
                }
                onChange={(event) =>
                  updateForm({
                    shortName: event.target.value,
                  })
                }
              />
            </label>

            <label>
              Статус

              <select
                value={
                  form.isActive
                    ? 'active'
                    : 'inactive'
                }
                disabled={
                  isSaving || sessionExpired
                }
                onChange={(event) =>
                  updateForm({
                    isActive:
                      event.target.value ===
                      'active',
                  })
                }
              >
                <option value="active">
                  Активна
                </option>

                <option value="inactive">
                  Неактивна
                </option>
              </select>
            </label>
          </div>

          <p className="classrooms-manager__hint catalog-hint">
            <AppIcon
              name="info"
              size={17}
            />

            <span>
              * Обязательное поле.
              Деактивация дисциплины позволяет
              сохранить её в базе данных
              без физического удаления.
            </span>
          </p>

          <div className="classrooms-manager__actions">
            <button
              type="submit"
              disabled={actionsDisabled}
            >
              <AppIcon
                name={isSaving ? 'loading' : 'save'}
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

      {disciplineToDelete && (
        <section
          className="classrooms-manager__confirmation"
          aria-label="Подтверждение удаления"
        >
          <h3 className="catalog-heading">
            <AppIcon
              name="warning"
              size={23}
            />

            Удаление дисциплины
          </h3>

          <p>
            Вы действительно хотите удалить
            дисциплину «{disciplineToDelete.name}»?
          </p>

          <p>
            Это действие необратимо.
            Если дисциплина используется
            в расписании, удаление будет запрещено.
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
                name={isSaving ? 'loading' : 'delete'}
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
                setDisciplineToDelete(null);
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

      {/* Поиск и фильтрация */}

      <div className="classrooms-manager__filters">
        <label>
          <span className="catalog-field-label">
            <AppIcon
              name="search"
              size={18}
            />

            Поиск дисциплины
          </span>

          <input
            type="search"
            placeholder="Полное или сокращённое наименование"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </label>

        <label>
          <span className="catalog-field-label">
            <AppIcon
              name="filter"
              size={18}
            />

            Статус
          </span>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value as
                  DisciplineStatusFilter,
              )
            }
          >
            <option value="all">
              Все дисциплины
            </option>

            <option value="active">
              Активные
            </option>

            <option value="inactive">
              Неактивные
            </option>
          </select>
        </label>
      </div>

      {/* Таблица дисциплин */}

      {isLoading ? (
        <p
          className="catalog-loading"
          role="status"
        >
          <AppIcon
            name="loading"
            size={22}
          />

          Загрузка дисциплин...
        </p>
      ) : (
        <>
          <p className="classrooms-manager__hint">
            Найдено: {filteredDisciplines.length}
          </p>

          {filteredDisciplines.length === 0 ? (
            <div className="classrooms-manager__empty">
              <AppIcon
                name="search"
                size={32}
              />

              Дисциплины не найдены.
            </div>
          ) : (
            <div
              className="classrooms-manager__table-wrapper"
              role="region"
              aria-label="Таблица дисциплин"
              tabIndex={0}
            >
              <table className="classrooms-manager__table">
                <thead>
                  <tr>
                    <th scope="col">
                      Наименование
                    </th>

                    <th scope="col">
                      Сокращённое наименование
                    </th>

                    <th scope="col">
                      Статус
                    </th>

                    <th scope="col">
                      Действия
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredDisciplines.map(
                    (discipline) => (
                      <tr key={discipline.id}>
                        <th scope="row">
                          {discipline.name}
                        </th>

                        <td>
                          {discipline.shortName ?? '—'}
                        </td>

                        <td>
                          <span
                            className={
                              discipline.isActive
                                ? 'classrooms-manager__status classrooms-manager__status--active'
                                : 'classrooms-manager__status classrooms-manager__status--inactive'
                            }
                          >
                            <AppIcon
                              name={
                                discipline.isActive
                                  ? 'active'
                                  : 'inactive'
                              }
                              size={15}
                            />

                            {discipline.isActive
                              ? 'Активна'
                              : 'Неактивна'}
                          </span>
                        </td>

                        <td>
                          <div className="classrooms-manager__row-actions">
                            <button
                              type="button"
                              className="classrooms-manager__secondary"
                              aria-label={
                                `Редактировать дисциплину ${discipline.name}`
                              }
                              disabled={
                                actionsDisabled ||
                                form !== null ||
                                disciplineToDelete !== null
                              }
                              onClick={() =>
                                openEditForm(discipline)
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
                                `Удалить дисциплину ${discipline.name}`
                              }
                              disabled={
                                actionsDisabled ||
                                form !== null ||
                                disciplineToDelete !== null
                              }
                              onClick={() =>
                                requestDelete(discipline)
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