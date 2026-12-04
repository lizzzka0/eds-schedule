import { useState } from 'react';

import type {
  AuthenticatedUser,
} from '../types/auth';

import {
  AdminClassrooms,
} from './AdminClassrooms';

import './AdminDashboard.css';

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
}

const SECTIONS: readonly AdminSectionInfo[] = [
  {
    id: 'dashboard',
    title: 'Главная',
    description: 'Панель управления',
  },
  {
    id: 'schedule',
    title: 'Расписание',
    description:
      'Создание, редактирование и публикация учебного расписания.',
  },
  {
    id: 'academic-periods',
    title: 'Учебные периоды',
    description:
      'Управление учебными годами, семестрами и неделями.',
  },
  {
    id: 'catalogs',
    title: 'Справочники',
    description:
      'Управление группами, преподавателями, дисциплинами и аудиториями.',
  },
  {
    id: 'archive',
    title: 'Архив',
    description:
      'Просмотр предыдущих версий учебного расписания.',
  },
];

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

  const currentSection =
    SECTIONS.find(
      (section) => section.id === activeSection,
    ) ?? SECTIONS[0];

  return (
    <div className="admin-dashboard">

      {/* Боковая панель */}

      <aside className="admin-sidebar">
        <div className="admin-sidebar__user">

          <div
            className="admin-sidebar__avatar"
            aria-hidden="true"
          >
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle
                cx="12"
                cy="8"
                r="4"
              />

              <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
            </svg>
          </div>

          <div className="admin-sidebar__identity">
            <h2>{user.fullName}</h2>

            <p>Администратор</p>

            <p>
              Логин: {user.username}
            </p>
          </div>
        </div>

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
              {section.title}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar__actions">
          <a
            href="/"
            className="admin-sidebar__back"
          >
            ← Публичное расписание
          </a>

          <button
            type="button"
            className="admin-sidebar__logout"
            disabled={isSigningOut}
            onClick={() => {
              void onSignOut();
            }}
          >
            {isSigningOut
              ? 'Завершение сеанса...'
              : 'Выйти из системы'}
          </button>

          {error && (
            <p
              className="auth-form__error"
              role="alert"
            >
              {error}
            </p>
          )}
        </div>
      </aside>

      {/* Основная область */}

      <section
        className="admin-workspace"
        aria-labelledby="admin-section-heading"
      >
        {activeSection === 'dashboard' ? (
          <>
            <div className="admin-workspace__heading">
              <h1 id="admin-section-heading">
                Панель управления
              </h1>

              <p>
                Кабинет методиста
                Екатеринбургской духовной семинарии.
              </p>
            </div>

            <div className="admin-welcome">
              <h2>
                Добро пожаловать!
              </h2>

              <p>
                Выберите необходимый раздел
                для работы с учебным расписанием.
              </p>
            </div>

            <div className="admin-section-grid">
              {SECTIONS.filter(
                (section) =>
                  section.id !== 'dashboard',
              ).map((section) => (
                <article
                  key={section.id}
                  className="admin-section-card"
                >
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
                    Перейти →
                  </button>
                </article>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="admin-workspace__heading">
              <h1 id="admin-section-heading">
                {currentSection.title}
              </h1>

              <p>
                {currentSection.description}
              </p>
            </div>

            {activeSection === 'catalogs' ? (
              <>
                <AdminClassrooms />

                <div>
                  <button
                    type="button"
                    disabled={isSigningOut}
                    onClick={() =>
                      setActiveSection('dashboard')
                    }
                  >
                    Вернуться на главную
                  </button>
                </div>
              </>
            ) : (
              <section className="admin-placeholder">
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
                  disabled={isSigningOut}
                  onClick={() =>
                    setActiveSection('dashboard')
                  }
                >
                  Вернуться на главную
                </button>
              </section>
            )}
          </>
        )}
      </section>
    </div>
  );
}
