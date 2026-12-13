import {
  useEffect,
  useRef,
  useState,
} from 'react';

import type {
  FormEvent,
} from 'react';

import {
  fetchAdminTeachers,
  createTeacher,
  updateTeacher,
  deleteTeacher,
} from '../api/admin-teachers';

import {
  ApiError,
} from '../api/client';

import type {
  AdminTeacher,
  TeacherInput,
  TeacherStatusFilter,
} from '../types/admin-teacher';

import { AppIcon } from './AppIcon';

import './AdminTeachers.css';
import './AdminCatalog.icons.css';

// ==========================================
// Состояние формы
// ==========================================

interface TeacherFormState {
  id: number | null;

  lastName: string;

  firstName: string;

  middleName: string;

  title: string;

  isActive: boolean;
}

const emptyForm: TeacherFormState = {
  id: null,
  lastName: '',
  firstName: '',
  middleName: '',
  title: '',
  isActive: true,
};

type Operation =
  | 'load'
  | 'save'
  | 'delete';

// ==========================================
// Формирование полного ФИО
// ==========================================

function getFullName(
  teacher: AdminTeacher,
): string {
  return [
    teacher.lastName,
    teacher.firstName,
    teacher.middleName,
  ]
    .filter(Boolean)
    .join(' ');
}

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
        return 'Преподаватель не найден. Обновите список.';

      case 409:
        return operation === 'delete'
          ? 'Нельзя удалить преподавателя, поскольку он используется в расписании. Вы можете его деактивировать.'
          : 'Не удалось сохранить данные из-за конфликта.';
    }
  }

  return 'Не удалось выполнить операцию. Проверьте подключение к серверу.';
}

// ==========================================
// Справочник преподавателей
// ==========================================

export function AdminTeachers() {
  const [teachers, setTeachers] =
    useState<AdminTeacher[]>([]);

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
    useState<TeacherStatusFilter>('all');

  const [form, setForm] =
    useState<TeacherFormState | null>(null);

  const [teacherToDelete, setTeacherToDelete] =
    useState<AdminTeacher | null>(null);

  const busyRef = useRef(false);

  // ==========================================
  // Загрузка справочника
  // ==========================================

  useEffect(() => {
    const controller =
      new AbortController();

    async function loadTeachers() {
      try {
        const data =
          await fetchAdminTeachers(
            controller.signal,
          );

        if (controller.signal.aborted) {
          return;
        }

        setTeachers(data);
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

    void loadTeachers();

    return () => {
      controller.abort();
    };
  }, [loadVersion]);

  function reload(): void {
    setError(null);
    setNotice(null);
    setIsLoading(true);

    setLoadVersion(
      (previous) => previous + 1,
    );
  }

  // ==========================================
  // Поиск, фильтрация и сортировка
  // ==========================================

  const normalizedSearch =
    search.trim().toLocaleLowerCase('ru');

  const filteredTeachers =
    teachers.filter((teacher) => {
      const fullName =
        getFullName(teacher)
          .toLocaleLowerCase('ru');

      const title =
        (teacher.title ?? '')
          .toLocaleLowerCase('ru');

      const matchesSearch =
        fullName.includes(normalizedSearch) ||
        title.includes(normalizedSearch);

      const matchesStatus =
        statusFilter === 'all' ||
        (
          statusFilter === 'active' &&
          teacher.isActive
        ) ||
        (
          statusFilter === 'inactive' &&
          !teacher.isActive
        );

      return matchesSearch &&
        matchesStatus;
    }).sort((first, second) =>
      first.lastName.localeCompare(
        second.lastName,
        'ru',
      ) ||
      first.firstName.localeCompare(
        second.firstName,
        'ru',
      ) ||
      (first.middleName ?? '').localeCompare(
        second.middleName ?? '',
        'ru',
      ) ||
      first.id - second.id,
    );

  const activeCount =
    teachers.filter(
      (teacher) => teacher.isActive,
    ).length;

  const inactiveCount =
    teachers.length - activeCount;

  // ==========================================
  // Управление формой
  // ==========================================

  function openCreateForm(): void {
    setError(null);
    setNotice(null);
    setTeacherToDelete(null);

    setForm({
      ...emptyForm,
    });
  }

  function openEditForm(
    teacher: AdminTeacher,
  ): void {
    setError(null);
    setNotice(null);
    setTeacherToDelete(null);

    setForm({
      id: teacher.id,

      lastName: teacher.lastName,

      firstName: teacher.firstName,

      middleName:
        teacher.middleName ?? '',

      title:
        teacher.title ?? '',

      isActive: teacher.isActive,
    });
  }

  function closeForm(): void {
    setForm(null);
    setError(null);
  }

  function updateForm(
    values: Partial<TeacherFormState>,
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

    const lastName =
      form.lastName.trim();

    const firstName =
      form.firstName.trim();

    const middleName =
      form.middleName.trim();

    const title =
      form.title.trim();

    setError(null);
    setNotice(null);

    // Проверка фамилии

    if (
      lastName.length === 0 ||
      lastName.length > 100
    ) {
      setError(
        'Укажите фамилию длиной от 1 до 100 символов.',
      );

      return;
    }

    // Проверка имени

    if (
      firstName.length === 0 ||
      firstName.length > 100
    ) {
      setError(
        'Укажите имя длиной от 1 до 100 символов.',
      );

      return;
    }

    // Проверка отчества

    if (middleName.length > 100) {
      setError(
        'Отчество не должно превышать 100 символов.',
      );

      return;
    }

    // Проверка звания или титула

    if (title.length > 150) {
      setError(
        'Звание или титул не должны превышать 150 символов.',
      );

      return;
    }

    const data: TeacherInput = {
      lastName,
      firstName,
      middleName: middleName || null,
      title: title || null,
      isActive: form.isActive,
    };

    busyRef.current = true;

    setIsSaving(true);

    try {
      if (form.id === null) {
        const created =
          await createTeacher(data);

        setTeachers(
          (previous) => [
            ...previous,
            created,
          ],
        );

        setNotice(
          'Преподаватель успешно добавлен.',
        );
      } else {
        const updated =
          await updateTeacher(
            form.id,
            data,
          );

        setTeachers(
          (previous) =>
            previous.map(
              (teacher) =>
                teacher.id === updated.id
                  ? updated
                  : teacher,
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
    teacher: AdminTeacher,
  ): void {
    setError(null);
    setNotice(null);
    setForm(null);

    setTeacherToDelete(teacher);
  }

  async function confirmDelete(): Promise<void> {
    if (
      !teacherToDelete ||
      busyRef.current ||
      sessionExpired
    ) {
      return;
    }

    const id = teacherToDelete.id;

    busyRef.current = true;

    setIsSaving(true);
    setError(null);
    setNotice(null);

    try {
      await deleteTeacher(id);

      setTeachers(
        (previous) =>
          previous.filter(
            (teacher) =>
              teacher.id !== id,
          ),
      );

      setTeacherToDelete(null);

      setNotice(
        'Преподаватель успешно удалён.',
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
    teacherToDelete !== null;

  // ==========================================
  // Пользовательский интерфейс
  // ==========================================

  return (
    <section
      className="classrooms-manager"
      aria-label="Управление преподавателями"
    >
      {/* Заголовок и основные действия */}

      <div className="classrooms-manager__header">
        <div>
          <h2 className="catalog-heading">
            <AppIcon
              name="teachers"
              size={25}
            />

            Преподаватели
          </h2>

          <p>
            Управление преподавательским
            составом семинарии.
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

            Добавить преподавателя
          </button>
        </div>
      </div>

      {/* Статистика */}

      <div className="classrooms-manager__statistics">
        <div className="classrooms-manager__stat catalog-stat--total">
          <span>
            <AppIcon
              name="teachers"
              size={23}
            />

            Всего преподавателей
          </span>

          <strong>
            {teachers.length}
          </strong>
        </div>

        <div className="classrooms-manager__stat catalog-stat--active">
          <span>
            <AppIcon
              name="active"
              size={23}
            />

            Активные
          </span>

          <strong>
            {activeCount}
          </strong>
        </div>

        <div className="classrooms-manager__stat catalog-stat--inactive">
          <span>
            <AppIcon
              name="inactive"
              size={23}
            />

            Неактивные
          </span>

          <strong>
            {inactiveCount}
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

      {/* Форма преподавателя */}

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
              ? 'Добавление преподавателя'
              : 'Редактирование преподавателя'}
          </h3>

          <div className="classrooms-manager__fields">

            {/* Фамилия */}

            <label>
              Фамилия *

              <input
                type="text"
                value={form.lastName}
                maxLength={100}
                required
                disabled={
                  isSaving ||
                  sessionExpired
                }
                onChange={(event) =>
                  updateForm({
                    lastName:
                      event.target.value,
                  })
                }
              />
            </label>

            {/* Имя */}

            <label>
              Имя *

              <input
                type="text"
                value={form.firstName}
                maxLength={100}
                required
                disabled={
                  isSaving ||
                  sessionExpired
                }
                onChange={(event) =>
                  updateForm({
                    firstName:
                      event.target.value,
                  })
                }
              />
            </label>

            {/* Отчество */}

            <label>
              Отчество

              <input
                type="text"
                value={form.middleName}
                maxLength={100}
                disabled={
                  isSaving ||
                  sessionExpired
                }
                onChange={(event) =>
                  updateForm({
                    middleName:
                      event.target.value,
                  })
                }
              />
            </label>

            {/* Звание или титул */}

            <label>
              Звание / титул

              <input
                type="text"
                value={form.title}
                maxLength={150}
                placeholder="Например, доцент"
                disabled={
                  isSaving ||
                  sessionExpired
                }
                onChange={(event) =>
                  updateForm({
                    title:
                      event.target.value,
                  })
                }
              />
            </label>

            {/* Статус активности */}

            <label>
              Статус

              <select
                value={
                  form.isActive
                    ? 'active'
                    : 'inactive'
                }
                disabled={
                  isSaving ||
                  sessionExpired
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
                  Активен
                </option>

                <option value="inactive">
                  Неактивен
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
              * Обязательные поля.
              Деактивация преподавателя
              исключает его из публичного
              справочника, сохраняя ранее
              созданные занятия.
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

      {teacherToDelete && (
        <section
          className="classrooms-manager__confirmation"
          aria-label="Подтверждение удаления"
        >
          <h3 className="catalog-heading">
            <AppIcon
              name="warning"
              size={23}
            />

            Удаление преподавателя
          </h3>

          <p>
            Вы действительно хотите удалить
            преподавателя «
            {getFullName(teacherToDelete)}
            » (ID: {teacherToDelete.id})?
          </p>

          <p>
            Это действие необратимо.
            Если преподаватель используется
            в расписании, удаление будет
            запрещено.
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
                setTeacherToDelete(null);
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

            Поиск преподавателя
          </span>

          <input
            type="search"
            placeholder="ФИО, звание или титул"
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
                  TeacherStatusFilter,
              )
            }
          >
            <option value="all">
              Все преподаватели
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

      {/* Таблица преподавателей */}

      {isLoading ? (
        <p
          className="catalog-loading"
          role="status"
        >
          <AppIcon
            name="loading"
            size={22}
          />

          Загрузка преподавателей...
        </p>
      ) : (
        <>
          <p className="classrooms-manager__hint">
            Найдено: {filteredTeachers.length}
          </p>

          {filteredTeachers.length === 0 ? (
            <div className="classrooms-manager__empty">
              <AppIcon
                name="search"
                size={32}
              />

              Преподаватели не найдены.
            </div>
          ) : (
            <div
              className="classrooms-manager__table-wrapper"
              role="region"
              aria-label="Таблица преподавателей"
              tabIndex={0}
            >
              <table className="classrooms-manager__table">
                <thead>
                  <tr>
                    <th scope="col">
                      ID
                    </th>

                    <th scope="col">
                      ФИО преподавателя
                    </th>

                    <th scope="col">
                      Звание / титул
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
                  {filteredTeachers.map(
                    (teacher) => (
                      <tr key={teacher.id}>
                        <td>
                          {teacher.id}
                        </td>

                        <th scope="row">
                          {getFullName(teacher)}
                        </th>

                        <td>
                          {teacher.title ?? '—'}
                        </td>

                        <td>
                          <span
                            className={
                              teacher.isActive
                                ? 'classrooms-manager__status classrooms-manager__status--active'
                                : 'classrooms-manager__status classrooms-manager__status--inactive'
                            }
                          >
                            <AppIcon
                              name={
                                teacher.isActive
                                  ? 'active'
                                  : 'inactive'
                              }
                              size={15}
                            />

                            {teacher.isActive
                              ? 'Активен'
                              : 'Неактивен'}
                          </span>
                        </td>

                        <td>
                          <div className="classrooms-manager__row-actions">
                            <button
                              type="button"
                              className="classrooms-manager__secondary"
                              aria-label={
                                `Редактировать преподавателя ${getFullName(teacher)} (ID: ${teacher.id})`
                              }
                              disabled={
                                catalogActionsDisabled
                              }
                              onClick={() =>
                                openEditForm(teacher)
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
                                `Удалить преподавателя ${getFullName(teacher)} (ID: ${teacher.id})`
                              }
                              disabled={
                                catalogActionsDisabled
                              }
                              onClick={() =>
                                requestDelete(teacher)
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