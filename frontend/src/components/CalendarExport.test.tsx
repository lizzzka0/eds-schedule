import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import { CalendarExport } from './CalendarExport';
import { fetchCalendar } from '../api/calendar';

import type {
  LessonFilters,
} from '../types/lesson-filters';

vi.mock('../api/calendar', () => ({
  fetchCalendar: vi.fn(),
}));

const filters: LessonFilters = {
  academicWeekId: 6,
  studyGroupId: 16,
  teacherId: 4,
  classroomId: 53,
};

const calendar = new Blob(
  ['BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n'],
  {
    type: 'text/calendar',
  },
);

const createObjectURL =
  vi.fn<(blob: Blob) => string>()
    .mockReturnValue('blob:calendar-test');

const revokeObjectURL =
  vi.fn<(url: string) => void>();

const downloads: {
  filename: string;
  href: string;
}[] = [];

function getExportButton() {
  return screen.getByRole('button', {
    name: 'Экспорт в календарь (.ics)',
  });
}

beforeEach(() => {
  vi.clearAllMocks();

  vi.useFakeTimers();

  downloads.length = 0;

  vi.mocked(fetchCalendar)
    .mockReset()
    .mockResolvedValue(calendar);

  vi.stubGlobal(
    'URL',
    Object.assign(class extends URL {}, {
      createObjectURL,
      revokeObjectURL,
    }),
  );

  vi.spyOn(
    HTMLAnchorElement.prototype,
    'click',
  ).mockImplementation(
    function (this: HTMLAnchorElement) {
      downloads.push({
        filename: this.download,
        href: this.href,
      });
    },
  );
});

afterEach(() => {
  cleanup();

  vi.runOnlyPendingTimers();
  vi.useRealTimers();

  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('CalendarExport', () => {
  it('FE-133: инициирует скачивание календарного файла', async () => {
    render(
      <CalendarExport filters={filters} />,
    );

    await act(async () => {
      fireEvent.click(getExportButton());
    });

    expect(createObjectURL)
      .toHaveBeenCalledWith(calendar);

    expect(downloads).toEqual([
      {
        filename: 'eds-schedule-week-6.ics',
        href: 'blob:calendar-test',
      },
    ]);

    expect(
      screen.getByRole('status').textContent,
    ).toBe(
      'Календарный файл сформирован. Скачивание запущено.',
    );
  });

  it('FE-134: передаёт действующие фильтры расписания', async () => {
    render(
      <CalendarExport filters={filters} />,
    );

    await act(async () => {
      fireEvent.click(getExportButton());
    });

    expect(fetchCalendar)
      .toHaveBeenCalledOnce();

    expect(fetchCalendar)
      .toHaveBeenCalledWith(
        filters,
        expect.anything(),
      );
  });

  it('FE-135: блокирует повторный запрос во время экспорта', async () => {
    let resolveRequest!: (blob: Blob) => void;

    vi.mocked(fetchCalendar)
      .mockImplementationOnce(
        () => new Promise<Blob>((resolve) => {
          resolveRequest = resolve;
        }),
      );

    render(
      <CalendarExport filters={filters} />,
    );

    fireEvent.click(getExportButton());

    const loadingButton =
      screen.getByRole('button', {
        name: 'Формирование файла...',
      }) as HTMLButtonElement;

    expect(loadingButton.disabled)
      .toBe(true);

    expect(
      screen.getByRole('region', {
        name: 'Экспорт расписания',
      }).getAttribute('aria-busy'),
    ).toBe('true');

    fireEvent.click(loadingButton);

    expect(fetchCalendar)
      .toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRequest(calendar);
    });

    expect(
      (getExportButton() as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it('FE-136: обрабатывает ошибку и позволяет повторить экспорт', async () => {
    vi.mocked(fetchCalendar)
      .mockRejectedValueOnce(
        new Error('Ошибка получения данных: HTTP 500'),
      );

    render(
      <CalendarExport filters={filters} />,
    );

    await act(async () => {
      fireEvent.click(getExportButton());
    });

    expect(
      screen.getByRole('alert').textContent,
    ).toBe(
      'Ошибка получения данных: HTTP 500',
    );

    expect(downloads).toHaveLength(0);

    expect(
      (getExportButton() as HTMLButtonElement)
        .disabled,
    ).toBe(false);

    await act(async () => {
      fireEvent.click(getExportButton());
    });

    expect(
      screen.queryByRole('alert'),
    ).toBeNull();

    expect(downloads).toHaveLength(1);

    expect(fetchCalendar)
      .toHaveBeenCalledTimes(2);
  });

  it('FE-137: обрабатывает ошибку неизвестного типа', async () => {
    vi.mocked(fetchCalendar)
      .mockRejectedValueOnce(
        'Неизвестная ошибка',
      );

    render(
      <CalendarExport filters={filters} />,
    );

    await act(async () => {
      fireEvent.click(getExportButton());
    });

    expect(
      screen.getByRole('alert').textContent,
    ).toBe(
      'Не удалось экспортировать расписание',
    );

    expect(createObjectURL)
      .not.toHaveBeenCalled();

    expect(downloads).toHaveLength(0);
  });

  it('FE-138: блокирует экспорт без учебной недели', () => {
    render(
      <CalendarExport filters={{}} />,
    );

    const button =
      getExportButton() as HTMLButtonElement;

    expect(button.disabled)
      .toBe(true);

    fireEvent.click(button);

    expect(fetchCalendar)
      .not.toHaveBeenCalled();
  });

  it('FE-139: отменяет запрос при размонтировании и игнорирует запоздалый ответ', async () => {
    let resolveRequest!: (blob: Blob) => void;

    vi.mocked(fetchCalendar)
      .mockImplementationOnce(
        () => new Promise<Blob>((resolve) => {
          resolveRequest = resolve;
        }),
      );

    const { unmount } = render(
      <CalendarExport filters={filters} />,
    );

    fireEvent.click(getExportButton());

    const signal =
      vi.mocked(fetchCalendar).mock.calls[0][1];

    expect(signal).toBeDefined();
    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);

    await act(async () => {
      resolveRequest(calendar);
    });

    expect(createObjectURL)
      .not.toHaveBeenCalled();

    expect(downloads).toHaveLength(0);
  });

  it('FE-140: освобождает временный URL после начала скачивания', async () => {
    render(
      <CalendarExport filters={filters} />,
    );

    await act(async () => {
      fireEvent.click(getExportButton());
    });

    expect(createObjectURL)
      .toHaveBeenCalledTimes(1);

    expect(revokeObjectURL)
      .not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);

    expect(revokeObjectURL)
      .toHaveBeenCalledOnce();

    expect(revokeObjectURL)
      .toHaveBeenCalledWith(
        'blob:calendar-test',
      );
  });
});
