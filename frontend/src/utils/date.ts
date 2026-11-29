import type { AcademicWeek } from '../types/academic-week';

const SEMINARY_TIME_ZONE = 'Asia/Yekaterinburg';

export function getTodayDate(
  date: Date = new Date(),
): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SEMINARY_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find(
    (part) => part.type === 'year',
  )?.value;

  const month = parts.find(
    (part) => part.type === 'month',
  )?.value;

  const day = parts.find(
    (part) => part.type === 'day',
  )?.value;

  return `${year}-${month}-${day}`;
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

export function formatDay(date: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

export function formatWeekRange(
  startDate: string,
  endDate: string,
): string {
  return `${formatDate(startDate)} — ${formatDate(endDate)}`;
}

export function getWeekDates(
  startDate: string,
  endDate: string,
): string[] {
  const dates: string[] = [];

  const current = new Date(
    `${startDate}T00:00:00Z`,
  );

  const end = new Date(
    `${endDate}T00:00:00Z`,
  );

  while (current <= end) {
    dates.push(
      current.toISOString().slice(0, 10),
    );

    current.setUTCDate(
      current.getUTCDate() + 1,
    );
  }

  return dates;
}

export function findCurrentAcademicWeek(
  weeks: AcademicWeek[],
  today: string = getTodayDate(),
): AcademicWeek | undefined {
  return weeks.find(
    (week) =>
      week.startDate <= today &&
      today <= week.endDate,
  );
}

export function selectInitialAcademicWeek(
  weeks: AcademicWeek[],
  today: string = getTodayDate(),
): AcademicWeek | undefined {
  if (weeks.length === 0) {
    return undefined;
  }

  const sortedWeeks = [...weeks].sort(
    (first, second) =>
      first.startDate.localeCompare(
        second.startDate,
      ) || first.id - second.id,
  );

  const currentWeek = findCurrentAcademicWeek(
    sortedWeeks,
    today,
  );

  if (currentWeek) {
    return currentWeek;
  }

  const nextWeek = sortedWeeks.find(
    (week) => week.startDate > today,
  );

  if (nextWeek) {
    return nextWeek;
  }

  return sortedWeeks[sortedWeeks.length - 1];
}
