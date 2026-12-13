import {
  useEffect,
  useRef,
  useState,
} from 'react';

import { fetchCalendar } from '../api/calendar';

import type {
  LessonFilters,
} from '../types/lesson-filters';

import { AppIcon } from './AppIcon';

import './PublicSchedule.icons.css';

interface CalendarExportProps {
  readonly filters: LessonFilters;
}

// ==========================================
// Сохранение календарного файла
// ==========================================

function saveCalendarFile(
  blob: Blob,
  filename: string,
): void {
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');

  link.href = url;
  link.download = filename;

  try {
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

// ==========================================
// Экспорт расписания
// ==========================================

export function CalendarExport({
  filters,
}: CalendarExportProps) {
  const [isExporting, setIsExporting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [message, setMessage] =
    useState<string | null>(null);

  const controllerRef =
    useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  async function handleExport() {
    if (
      controllerRef.current !== null ||
      filters.academicWeekId === undefined
    ) {
      return;
    }

    const controller = new AbortController();

    controllerRef.current = controller;

    setIsExporting(true);
    setError(null);
    setMessage(null);

    try {
      const calendar = await fetchCalendar(
        filters,
        controller.signal,
      );

      if (controller.signal.aborted) {
        return;
      }

      const filename =
        `eds-schedule-week-${filters.academicWeekId}.ics`;

      saveCalendarFile(calendar, filename);

      setMessage(
        'Календарный файл сформирован. Скачивание запущено.',
      );
    } catch (error: unknown) {
      if (controller.signal.aborted) {
        return;
      }

      setError(
        error instanceof Error
          ? error.message
          : 'Не удалось экспортировать расписание',
      );
    } finally {
      controllerRef.current = null;

      if (!controller.signal.aborted) {
        setIsExporting(false);
      }
    }
  }

  return (
    <section
      className="calendar-export"
      aria-label="Экспорт расписания"
      aria-busy={isExporting}
    >
      <div className="calendar-export__content">
        <h2 className="public-section-heading">
          <AppIcon
            name="schedule"
            size={25}
          />

          Экспорт расписания
        </h2>

        <p>
          Скачайте расписание выбранной недели
          с учётом установленных фильтров
          для добавления в личный календарь.
        </p>
      </div>

      <button
        type="button"
        className="calendar-export__button"
        disabled={
          isExporting ||
          filters.academicWeekId === undefined
        }
        onClick={() => void handleExport()}
      >
        <AppIcon
          name={
            isExporting
              ? 'loading'
              : 'download'
          }
          size={20}
        />

        {isExporting
          ? 'Формирование файла...'
          : 'Экспорт в календарь (.ics)'}
      </button>

      {error && (
        <p
          className="calendar-export__error"
          role="alert"
        >
          <AppIcon
            name="warning"
            size={20}
          />

          <span>{error}</span>
        </p>
      )}

      {message && (
        <p
          className="calendar-export__success"
          role="status"
        >
          <AppIcon
            name="active"
            size={20}
          />

          <span>{message}</span>
        </p>
      )}
    </section>
  );
}