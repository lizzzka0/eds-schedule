import {
  useEffect,
  useRef,
  useState,
} from 'react';

import type {
  FormEvent,
} from 'react';

import {
  fetchAdminClassrooms,
  createClassroom,
  updateClassroom,
  deleteClassroom,
} from '../api/admin-classrooms';

import {
  ApiError,
} from '../api/client';

import type {
  AdminClassroom,
  ClassroomInput,
  ClassroomStatusFilter,
} from '../types/admin-classroom';

import { AppIcon } from './AppIcon';

import './AdminClassrooms.css';
import './AdminCatalog.icons.css';

// ==========================================
// Состояние формы
// ==========================================

interface ClassroomFormState {
  id: number | null;
  number: string;
  name: string;
  capacity: string;
  isActive: boolean;
}

const emptyForm: ClassroomFormState = {
  id: null,
  number: '',
  name: '',
  capacity: '',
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
        return 'Аудитория не найдена. Обновите список.';

      case 409:
        return operation === 'delete'
          ? 'Нельзя удалить аудиторию, поскольку она используется в расписании. Вы можете её деактивировать.'
          : 'Аудитория с таким номером уже существует.';
    }
  }

  return 'Не удалось выполнить операцию. Проверьте подключение к серверу.';
}

// ==========================================
// Справочник аудиторий
// ==========================================

export function AdminClassrooms() {
  const [classrooms, setClassrooms] =
    useState<AdminClassroom[]>([]);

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
    useState<ClassroomStatusFilter>('all');

  const [form, setForm] =
    useState<ClassroomFormState | null>(null);

  const [classroomToDelete, setClassroomToDelete] =
    useState<AdminClassroom | null>(null);

  const busyRef = useRef(false);

  // ==========================================
  // Загрузка справочника
  // ==========================================

  useEffect(() => {
    const controller =
      new AbortController();

    async function loadClassrooms() {
      try {
        const data =
          await fetchAdminClassrooms(
            controller.signal,
          );

        if (controller.signal.aborted) {
          return;
        }

        setClassrooms(data);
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

    void loadClassrooms();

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

  const filteredClassrooms =
    classrooms.filter((classroom) => {
      const matchesSearch =
        classroom.number
          .toLocaleLowerCase('ru')
          .includes(normalizedSearch) ||
        (classroom.name ?? '')
          .toLocaleLowerCase('ru')
          .includes(normalizedSearch);

      const matchesStatus =
        statusFilter === 'all' ||
        (
          statusFilter === 'active' &&
          classroom.isActive
        ) ||
        (
          statusFilter === 'inactive' &&
          !classroom.isActive
        );

      return matchesSearch &&
        matchesStatus;
    }).sort(
      (first, second) =>
        first.number.localeCompare(
          second.number,
          'ru',
          { numeric: true },
        ),
    );

  const activeCount =
    classrooms.filter(
      (classroom) => classroom.isActive,
    ).length;

  const inactiveCount =
    classrooms.length - activeCount;

  // ==========================================
  // Управление формой
  // ==========================================

  function openCreateForm(): void {
    setError(null);
    setNotice(null);
    setClassroomToDelete(null);

    setForm({
      ...emptyForm,
    });
  }

  function openEditForm(
    classroom: AdminClassroom,
  ): void {
    setError(null);
    setNotice(null);
    setClassroomToDelete(null);

    setForm({
      id: classroom.id,
      number: classroom.number,
      name: classroom.name ?? '',
      capacity:
        classroom.capacity === null
          ? ''
          : String(classroom.capacity),
      isActive: classroom.isActive,
    });
  }

  function closeForm(): void {
    setForm(null);
    setError(null);
  }

  function updateForm(
    values: Partial<ClassroomFormState>,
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

    const number = form.number.trim();
    const name = form.name.trim();

    const capacityText =
      form.capacity.trim();

    const capacity =
      capacityText === ''
        ? null
        : Number(capacityText);

    setError(null);
    setNotice(null);

    if (
      number.length === 0 ||
      number.length > 30
    ) {
      setError(
        'Укажите номер аудитории длиной от 1 до 30 символов.',
      );

      return;
    }

    if (name.length > 150) {
      setError(
        'Наименование не должно превышать 150 символов.',
      );

      return;
    }

    if (
      capacity !== null &&
      (
        !Number.isInteger(capacity) ||
        capacity <= 0 ||
        capacity > 2147483647
      )
    ) {
      setError(
        'Вместимость должна быть положительным целым числом.',
      );

      return;
    }

    const data: ClassroomInput = {
      number,
      name: name || null,
      capacity,
      isActive: form.isActive,
    };

    busyRef.current = true;
    setIsSaving(true);

    try {
      if (form.id === null) {
        const created =
          await createClassroom(data);

        setClassrooms(
          (previous) => [
            ...previous,
            created,
          ],
        );

        setNotice(
          'Аудитория успешно добавлена.',
        );
      } else {
        const updated =
          await updateClassroom(
            form.id,
            data,
          );

        setClassrooms(
          (previous) =>
            previous.map(
              (classroom) =>
                classroom.id === updated.id
                  ? updated
                  : classroom,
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
    classroom: AdminClassroom,
  ): void {
    setError(null);
    setNotice(null);
    setForm(null);

    setClassroomToDelete(classroom);
  }

  async function confirmDelete(): Promise<void> {
    if (
      !classroomToDelete ||
      busyRef.current ||
      sessionExpired
    ) {
      return;
    }

    const id = classroomToDelete.id;

    busyRef.current = true;
    setIsSaving(true);
    setError(null);
    setNotice(null);

    try {
      await deleteClassroom(id);

      setClassrooms(
        (previous) =>
          previous.filter(
            (classroom) =>
              classroom.id !== id,
          ),
      );

      setClassroomToDelete(null);

      setNotice(
        'Аудитория успешно удалена.',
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
      aria-label="Управление аудиториями"
    >
      {/* Заголовок и основные действия */}

      <div className="classrooms-manager__header">
        <div>
          <h2 className="catalog-heading">
            <AppIcon
              name="classrooms"
              size={25}
            />

            Аудитории
          </h2>

          <p>
            Управление учебными помещениями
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
              classroomToDelete !== null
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
              classroomToDelete !== null
            }
            onClick={openCreateForm}
          >
            <AppIcon
              name="add"
              size={20}
            />

            Добавить аудиторию
          </button>
        </div>
      </div>

      {/* Статистика */}

      <div className="classrooms-manager__statistics">
        <div className="classrooms-manager__stat catalog-stat--total">
          <span>
            <AppIcon
              name="classrooms"
              size={23}
            />

            Всего аудиторий
          </span>

          <strong>{classrooms.length}</strong>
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

      {/* Форма аудитории */}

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
              ? 'Добавление аудитории'
              : 'Редактирование аудитории'}
          </h3>

          <div className="classrooms-manager__fields">
            <label>
              Номер аудитории *

              <input
                type="text"
                value={form.number}
                maxLength={30}
                required
                disabled={
                  isSaving || sessionExpired
                }
                onChange={(event) =>
                  updateForm({
                    number: event.target.value,
                  })
                }
              />
            </label>

            <label>
              Наименование

              <input
                type="text"
                value={form.name}
                maxLength={150}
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
              Вместимость

              <input
                type="number"
                min={1}
                max={2147483647}
                step={1}
                value={form.capacity}
                disabled={
                  isSaving || sessionExpired
                }
                onChange={(event) =>
                  updateForm({
                    capacity: event.target.value,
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
              Неактивные аудитории исключаются
              из публичного справочника.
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

      {classroomToDelete && (
        <section
          className="classrooms-manager__confirmation"
          aria-label="Подтверждение удаления"
        >
          <h3 className="catalog-heading">
            <AppIcon
              name="warning"
              size={23}
            />

            Удаление аудитории
          </h3>

          <p>
            Вы действительно хотите удалить
            аудиторию «{classroomToDelete.number}»?
          </p>

          <p>
            Это действие необратимо.
            Если аудитория используется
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
                setClassroomToDelete(null);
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

            Поиск аудитории
          </span>

          <input
            type="search"
            placeholder="Номер или наименование"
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
                  ClassroomStatusFilter,
              )
            }
          >
            <option value="all">
              Все аудитории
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

      {/* Таблица аудиторий */}

      {isLoading ? (
        <p
          className="catalog-loading"
          role="status"
        >
          <AppIcon
            name="loading"
            size={22}
          />

          Загрузка аудиторий...
        </p>
      ) : (
        <>
          <p className="classrooms-manager__hint">
            Найдено: {filteredClassrooms.length}
          </p>

          {filteredClassrooms.length === 0 ? (
            <div className="classrooms-manager__empty">
              <AppIcon
                name="search"
                size={32}
              />

              Аудитории не найдены.
            </div>
          ) : (
            <div
              className="classrooms-manager__table-wrapper"
              role="region"
              aria-label="Таблица аудиторий"
              tabIndex={0}
            >
              <table className="classrooms-manager__table">
                <thead>
                  <tr>
                    <th scope="col">Номер</th>

                    <th scope="col">
                      Наименование
                    </th>

                    <th scope="col">
                      Вместимость
                    </th>

                    <th scope="col">Статус</th>

                    <th scope="col">
                      Действия
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredClassrooms.map(
                    (classroom) => (
                      <tr key={classroom.id}>
                        <th scope="row">
                          {classroom.number}
                        </th>

                        <td>
                          {classroom.name ?? '—'}
                        </td>

                        <td>
                          {classroom.capacity ?? '—'}
                        </td>

                        <td>
                          <span
                            className={
                              classroom.isActive
                                ? 'classrooms-manager__status classrooms-manager__status--active'
                                : 'classrooms-manager__status classrooms-manager__status--inactive'
                            }
                          >
                            <AppIcon
                              name={
                                classroom.isActive
                                  ? 'active'
                                  : 'inactive'
                              }
                              size={15}
                            />

                            {classroom.isActive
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
                                `Редактировать аудиторию ${classroom.number}`
                              }
                              disabled={
                                actionsDisabled ||
                                form !== null ||
                                classroomToDelete !== null
                              }
                              onClick={() =>
                                openEditForm(classroom)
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
                                `Удалить аудиторию ${classroom.number}`
                              }
                              disabled={
                                actionsDisabled ||
                                form !== null ||
                                classroomToDelete !== null
                              }
                              onClick={() =>
                                requestDelete(classroom)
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