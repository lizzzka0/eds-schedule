import { useState } from 'react';

import type {
  AuthenticatedUser,
} from '../types/auth';

import {
  AdminClassrooms,
} from './AdminClassrooms';

import {
  AdminDisciplines,
} from './AdminDisciplines';

import {
  AdminTeachers,
} from './AdminTeachers';

import {
  AdminEducationalPrograms,
} from './AdminEducationalPrograms';

import { AdminStudyGroups } from './AdminStudyGroups';
import { AdminAcademicPeriods } from './AdminAcademicPeriods';
import { AdminScheduleEditor } from './AdminScheduleEditor';
import { AdminGroupAcademicYears } from './AdminGroupAcademicYears';

import {
  AppIcon,
} from './AppIcon';

import type {
  AppIconName,
} from './AppIcon';

import './AdminDashboard.css';
import './AdminDashboard.icons.css';

// ==========================================
// Разделы административной панели
// ==========================================

type AdminSection =
  | 'dashboard'
  | 'schedule'
  | 'academic-periods'
  | 'catalogs'
  | 'archive';

interface AdminSectionInfo {
  readonly id: AdminSection;
  readonly title: string;
  readonly description: string;
  readonly icon: AppIconName;
}

const SECTIONS: readonly AdminSectionInfo[] = [
  {
    id: 'dashboard',
    title: 'Главная',
    description: 'Панель управления',
    icon: 'home',
  },
  {
    id: 'schedule',
    title: 'Расписание',
    description:
      'Создание, редактирование и публикация учебного расписания.',
    icon: 'schedule',
  },
  {
    id: 'academic-periods',
    title: 'Учебные периоды',
    description:
      'Управление учебными годами, семестрами и неделями.',
    icon: 'academicPeriods',
  },
  {
    id: 'catalogs',
    title: 'Справочники',
    description:
      'Управление образовательными программами, учебными группами, преподавателями, дисциплинами и аудиториями.',
    icon: 'catalogs',
  },
  {
    id: 'archive',
    title: 'Архив',
    description:
      'Просмотр предыдущих версий учебного расписания.',
    icon: 'archive',
  },
];

// ==========================================
// Административные справочники
// ==========================================

type AdminCatalog =
  | 'classrooms'
  | 'disciplines'
  | 'teachers'
  | 'educational-programs'
  | 'study-groups'
  | 'group-academic-years';

interface AdminCatalogInfo {
  readonly id: AdminCatalog;
  readonly title: string;
  readonly icon: AppIconName;
}

const CATALOGS: readonly AdminCatalogInfo[] = [
  {
    id: 'classrooms',
    title: 'Аудитории',
    icon: 'classrooms',
  },
  {
    id: 'disciplines',
    title: 'Дисциплины',
    icon: 'disciplines',
  },
  {
    id: 'teachers',
    title: 'Преподаватели',
    icon: 'teachers',
  },
  {
    id: 'educational-programs',
    title: 'Образовательные программы',
    icon: 'catalogs',
  },
  {
    id: 'study-groups',
    title: 'Учебные группы и подгруппы',
    icon: 'groups',
  },
  {
    id: 'group-academic-years',
    title: 'Группы по учебным годам',
    icon: 'academicPeriods',
  },
];

// ==========================================
// Свойства компонента
// ==========================================

interface AdminDashboardProps {
  readonly user: AuthenticatedUser;
  readonly isSigningOut: boolean;
  readonly error: string | null;
  readonly onSignOut: () => Promise<void>;
}

// ==========================================
// Административная панель
// ==========================================

export function AdminDashboard({
  user,
  isSigningOut,
  error,
  onSignOut,
}: AdminDashboardProps) {
  const [activeSection, setActiveSection] =
    useState<AdminSection>('dashboard');

  const [activeCatalog, setActiveCatalog] =
    useState<AdminCatalog>('classrooms');

  const currentSection =
    SECTIONS.find(
      (section) => section.id === activeSection,
    ) ?? SECTIONS[0];

  return (
    <div className="admin-dashboard">

      {/* Боковая панель */}

      <aside className="admin-sidebar">

        {/* Сведения о пользователе */}

        <div className="admin-sidebar__user">
          <div
            className="admin-sidebar__avatar"
            aria-hidden="true"
          >
            <AppIcon
              name="user"
              size={34}
              strokeWidth={1.5}
            />
          </div>

          <div className="admin-sidebar__identity">
            <h2>{user.fullName}</h2>

            <p className="admin-sidebar__role">
              <AppIcon
                name="settings"
                size={15}
              />
              Администратор
            </p>

            <p>
              Логин: {user.username}
            </p>
          </div>
        </div>

        {/* Основная навигация */}

        <nav
          className="admin-navigation"
          aria-label="Разделы административной панели"
        >
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              className={
                activeSection === section.id
                  ? 'admin-navigation__item admin-navigation__item--active'
                  : 'admin-navigation__item'
              }
              aria-current={
                activeSection === section.id
                  ? 'true'
                  : undefined
              }
              disabled={isSigningOut}
              onClick={() =>
                setActiveSection(section.id)
              }
            >
              <AppIcon
                name={section.icon}
                size={21}
              />

              <span>
                {section.title}
              </span>
            </button>
          ))}
        </nav>

        {/* Дополнительные действия */}

        <div className="admin-sidebar__actions">
          <a
            href="/"
            className="admin-sidebar__back"
          >
            <AppIcon
              name="back"
              size={18}
            />

            <span>
              Публичное расписание
            </span>
          </a>

          <button
            type="button"
            className="admin-sidebar__logout"
            disabled={isSigningOut}
            onClick={() => {
              void onSignOut();
            }}
          >
            <AppIcon
              name={
                isSigningOut
                  ? 'loading'
                  : 'logout'
              }
              size={19}
            />

            <span>
              {isSigningOut
                ? 'Завершение сеанса...'
                : 'Выйти из системы'}
            </span>
          </button>

          {error && (
            <p
              className="auth-form__error"
              role="alert"
            >
              <AppIcon
                name="warning"
                size={18}
              />

              <span>{error}</span>
            </p>
          )}
        </div>
      </aside>

      {/* Основная рабочая область */}

      <section
        className="admin-workspace"
        aria-labelledby="admin-section-heading"
      >

        {/* Заголовок текущего раздела */}

        <div className="admin-workspace__heading">
          <div className="admin-workspace__title">

            <div className="admin-workspace__icon">
              <AppIcon
                name={currentSection.icon}
                size={28}
              />
            </div>

            <h1 id="admin-section-heading">
              {activeSection === 'dashboard'
                ? 'Панель управления'
                : currentSection.title}
            </h1>
          </div>

          <p>
            {activeSection === 'dashboard'
              ? 'Кабинет методиста Екатеринбургской духовной семинарии.'
              : currentSection.description}
          </p>
        </div>

        {/* Главная страница */}

        {activeSection === 'dashboard' ? (
          <>
            <div className="admin-welcome">
              <div className="admin-welcome__heading">
                <AppIcon
                  name="user"
                  size={26}
                />

                <h2>
                  Добро пожаловать!
                </h2>
              </div>

              <p>
                Выберите необходимый раздел
                для работы с учебным расписанием.
              </p>
            </div>

            {/* Карточки разделов */}

            <div className="admin-section-grid">
              {SECTIONS.filter(
                (section) =>
                  section.id !== 'dashboard',
              ).map((section) => (
                <article
                  key={section.id}
                  className="admin-section-card"
                >
                  <div className="admin-section-card__icon">
                    <AppIcon
                      name={section.icon}
                      size={30}
                      strokeWidth={1.7}
                    />
                  </div>

                  <h2>
                    {section.title}
                  </h2>

                  <p>
                    {section.description}
                  </p>

                  <button
                    type="button"
                    disabled={isSigningOut}
                    aria-label={`Перейти в раздел «${section.title}»`}
                    onClick={() =>
                      setActiveSection(section.id)
                    }
                  >
                    <span>Перейти</span>

                    <AppIcon
                      name="forward"
                      size={18}
                    />
                  </button>
                </article>
              ))}
            </div>
          </>
        ) : activeSection === 'schedule' ? (
          <>
            <AdminScheduleEditor />
            <div className="admin-workspace__footer">
              <button type="button" className="admin-return-button" disabled={isSigningOut} onClick={() => setActiveSection('dashboard')}>
                <AppIcon name="back" size={18} /> Вернуться на главную
              </button>
            </div>
          </>
        ) : activeSection === 'academic-periods' ? (
          <>
            <AdminAcademicPeriods />
            <div className="admin-workspace__footer">
              <button type="button" className="admin-return-button" disabled={isSigningOut} onClick={() => setActiveSection('dashboard')}>
                <AppIcon name="back" size={18} /> Вернуться на главную
              </button>
            </div>
          </>
        ) : activeSection === 'catalogs' ? (
          <>

            {/* Навигация между справочниками */}

            <nav
              className="admin-catalog-navigation"
              aria-label="Административные справочники"
            >
              {CATALOGS.map((catalog) => (
                <button
                  key={catalog.id}
                  type="button"
                  className={
                    activeCatalog === catalog.id
                      ? 'admin-catalog-navigation__item admin-catalog-navigation__item--active'
                      : 'admin-catalog-navigation__item'
                  }
                  aria-pressed={
                    activeCatalog === catalog.id
                  }
                  disabled={isSigningOut}
                  onClick={() =>
                    setActiveCatalog(catalog.id)
                  }
                >
                  <AppIcon
                    name={catalog.icon}
                    size={20}
                  />

                  <span>
                    {catalog.title}
                  </span>
                </button>
              ))}
            </nav>

            {/* Справочник аудиторий */}

            {activeCatalog === 'classrooms' && (
              <AdminClassrooms />
            )}

            {/* Справочник дисциплин */}

            {activeCatalog === 'disciplines' && (
              <AdminDisciplines />
            )}

            {/* Справочник преподавателей */}

            {activeCatalog === 'teachers' && (
              <AdminTeachers />
            )}

            {/* Справочник образовательных программ */}

            {activeCatalog === 'educational-programs' && (
              <AdminEducationalPrograms />
            )}

            {activeCatalog === 'study-groups' && (
              <AdminStudyGroups />
            )}

            {activeCatalog === 'group-academic-years' && (
              <AdminGroupAcademicYears />
            )}

            {/* Возвращение на главную */}

            <div className="admin-workspace__footer">
              <button
                type="button"
                className="admin-return-button"
                disabled={isSigningOut}
                onClick={() =>
                  setActiveSection('dashboard')
                }
              >
                <AppIcon
                  name="back"
                  size={18}
                />

                <span>
                  Вернуться на главную
                </span>
              </button>
            </div>
          </>
        ) : (

          /* Разделы в разработке */

          <section className="admin-placeholder">
            <div className="admin-placeholder__icon">
              <AppIcon
                name={currentSection.icon}
                size={38}
                strokeWidth={1.5}
              />
            </div>

            <h2>
              Раздел находится в разработке
            </h2>

            <p>
              Функциональность данного раздела
              будет доступна после подключения
              соответствующих серверных операций.
            </p>

            <button
              type="button"
              className="admin-return-button"
              disabled={isSigningOut}
              onClick={() =>
                setActiveSection('dashboard')
              }
            >
              <AppIcon
                name="back"
                size={18}
              />

              <span>
                Вернуться на главную
              </span>
            </button>
          </section>
        )}
      </section>
    </div>
  );
}