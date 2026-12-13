import { useState } from 'react';

import { useScheduleCatalogs } from './hooks/useScheduleCatalogs';
import { useLessons } from './hooks/useLessons';
import { useAccessibility } from './hooks/useAccessibility';

import { WeekNavigation } from './components/WeekNavigation';
import { ScheduleFilters } from './components/ScheduleFilters';
import { ScheduleView } from './components/ScheduleView';
import { AccessibilityPanel } from './components/AccessibilityPanel';
import { CalendarExport } from './components/CalendarExport';
import { AppIcon } from './components/AppIcon';

import { selectInitialAcademicWeek } from './utils/date';

import type { LessonFilters } from './types/lesson-filters';

import './App.css';
import './components/PublicSchedule.icons.css';
import { SeminaryBrand } from './components/SeminaryBrand';

function App() {
  const accessibility = useAccessibility();

  const [filters, setFilters] =
    useState<LessonFilters>({});

  const catalogs = useScheduleCatalogs();

  const selectedWeek =
    catalogs.academicWeeks.find(
      (week) => week.id === filters.academicWeekId,
    ) ??
    selectInitialAcademicWeek(
      catalogs.academicWeeks,
    );

  const activeFilters: LessonFilters = {
    ...filters,
    academicWeekId: selectedWeek?.id,
  };

  const lessonsState = useLessons(
    activeFilters,
    Boolean(
      selectedWeek?.hasPublishedSchedule &&
      !catalogs.isLoading &&
      !catalogs.error,
    ),
  );

  const canExport = Boolean(
    selectedWeek?.hasPublishedSchedule &&
    !catalogs.isLoading &&
    !catalogs.error &&
    !lessonsState.isLoading &&
    !lessonsState.error &&
    lessonsState.lessons.length > 0,
  );

  const exportKey = JSON.stringify([
    activeFilters.academicWeekId,
    activeFilters.studyGroupId,
    activeFilters.teacherId,
    activeFilters.classroomId,
  ]);

  function handleWeekChange(weekId: number) {
    setFilters((previous) => ({
      ...previous,
      academicWeekId: weekId,
    }));
  }

  function handleFiltersChange(
    newFilters: LessonFilters,
  ) {
    setFilters(newFilters);
  }

  return (
    <div className="app">

      {/* Переход к основному содержимому */}

      <a
        className="skip-link"
        href="#main-content"
      >
        Перейти к расписанию
      </a>

      {/* Шапка сайта */}

      <header className="site-header">
        <div className="site-header__content">
          <div className="site-header__brand">
            <div className="site-header__organization site-header__organization--with-entry">
              <SeminaryBrand />

              <a
                className="admin-entry"
                href="/admin"
              >
                <AppIcon
                  name="user"
                  size={20}
                />

                Вход для сотрудников
              </a>
            </div>

            <p className="site-header__subtitle">
              <AppIcon
                name="schedule"
                size={21}
              />

              Электронное расписание
            </p>
          </div>

          <AccessibilityPanel
            settings={accessibility.settings}
            onToggle={accessibility.toggleAccessibility}
            onFontSizeChange={accessibility.changeFontSize}
            onContrastChange={accessibility.changeContrast}
            onReset={accessibility.resetSettings}
          />
        </div>
      </header>

      {/* Основное содержимое */}

      <main
        id="main-content"
        className="main-content"
        tabIndex={-1}
      >
        <div className="page-heading">
          <div className="public-page-title">
            <div className="public-page-title__icon">
              <AppIcon
                name="schedule"
                size={30}
                strokeWidth={1.7}
              />
            </div>

            <h1>Расписание занятий</h1>
          </div>

          <p>
            Просмотр учебного расписания по группам,
            преподавателям и аудиториям.
          </p>
        </div>

        {catalogs.isLoading ? (
          <div
            className="status-panel status-panel--loading"
            role="status"
          >
            <div className="public-status-icon">
              <AppIcon
                name="loading"
                size={36}
              />
            </div>

            <h2>Загрузка данных</h2>

            <p>
              Получаем учебные недели и справочники...
            </p>
          </div>
        ) : catalogs.error ? (
          <div
            className="status-panel status-panel--error"
            role="alert"
          >
            <div className="public-status-icon">
              <AppIcon
                name="warning"
                size={36}
              />
            </div>

            <h2>Не удалось загрузить данные</h2>

            <p>{catalogs.error}</p>

            <button
              type="button"
              onClick={catalogs.reload}
            >
              <AppIcon name="refresh" size={19} />

              Повторить загрузку
            </button>
          </div>
        ) : !selectedWeek ? (
          <div
            className="status-panel"
            role="status"
          >
            <div className="public-status-icon">
              <AppIcon
                name="academicPeriods"
                size={36}
              />
            </div>

            <h2>Учебные недели отсутствуют</h2>

            <p>
              Информация об учебных периодах
              пока недоступна.
            </p>

            <button
              type="button"
              onClick={catalogs.reload}
            >
              <AppIcon name="refresh" size={19} />

              Обновить данные
            </button>
          </div>
        ) : (
          <>
            {/* Навигация по неделям */}

            <WeekNavigation
              weeks={catalogs.academicWeeks}
              selectedWeekId={selectedWeek.id}
              onWeekChange={handleWeekChange}
            />

            {/* Фильтры расписания */}

            <ScheduleFilters
              studyGroups={catalogs.studyGroups}
              teachers={catalogs.teachers}
              classrooms={catalogs.classrooms}
              filters={activeFilters}
              onFiltersChange={handleFiltersChange}
            />

            {/* Состояние расписания */}

            {!selectedWeek.hasPublishedSchedule ? (
              <div
                className="status-panel status-panel--empty"
                role="status"
              >
                <div className="public-status-icon">
                  <AppIcon
                    name="time"
                    size={36}
                  />
                </div>

                <h2>Расписание пока не опубликовано</h2>

                <p>
                  Расписание на выбранную учебную
                  неделю ещё недоступно.
                </p>

                <p>
                  Выберите другую неделю или
                  проверьте расписание позднее.
                </p>

                <button
                  type="button"
                  onClick={catalogs.reload}
                >
                  <AppIcon name="refresh" size={19} />

                  Обновить данные
                </button>
              </div>
            ) : lessonsState.isLoading ? (
              <div
                className="status-panel status-panel--loading"
                role="status"
              >
                <div className="public-status-icon">
                  <AppIcon
                    name="loading"
                    size={36}
                  />
                </div>

                <h2>Загрузка расписания</h2>

                <p>
                  Получаем учебные занятия...
                </p>
              </div>
            ) : lessonsState.error ? (
              <div
                className="status-panel status-panel--error"
                role="alert"
              >
                <div className="public-status-icon">
                  <AppIcon
                    name="warning"
                    size={36}
                  />
                </div>

                <h2>Не удалось загрузить расписание</h2>

                <p>{lessonsState.error}</p>

                <button
                  type="button"
                  onClick={lessonsState.reload}
                >
                  <AppIcon name="refresh" size={19} />

                  Повторить загрузку
                </button>
              </div>
            ) : lessonsState.lessons.length === 0 ? (
              <div
                className="status-panel status-panel--empty"
                role="status"
              >
                <div className="public-status-icon">
                  <AppIcon
                    name="search"
                    size={36}
                  />
                </div>

                <h2>Занятия не найдены</h2>

                <p>
                  На выбранную неделю нет занятий,
                  соответствующих заданным фильтрам.
                </p>
              </div>
            ) : null}

            {/* Экспорт в календарь */}

            {canExport && (
              <CalendarExport
                key={exportKey}
                filters={activeFilters}
              />
            )}

            {/* Представление расписания */}

            <div hidden={!canExport}>
              <ScheduleView
                week={selectedWeek}
                lessons={lessonsState.lessons}
              />
            </div>
          </>
        )}
      </main>

      {/* Подвал сайта */}

      <footer className="site-footer">
        <p>
          Екатеринбургская духовная семинария
        </p>

        <p>
          Сервис электронного расписания
        </p>
      </footer>
    </div>
  );
}

export default App;