import { ICalendarService } from './icalendar.service';

import { Lesson } from '../lessons/entities/lesson.entity';

describe('ICalendarService', () => {
  let service: ICalendarService;

  const generatedAt = new Date(
    '2026-11-23T03:00:00.000Z',
  );

  const lesson = new Lesson(
    4,
    '2026-11-23',
    '09:00',
    '10:30',
    'Церковнославянский язык',
    'Практическое занятие',
    'Иванов Александр Сергеевич',
    'ДЕМО-Б1 — Подгруппа 1',
    'ДЕМО-101',
  );

  const secondLesson = new Lesson(
    5,
    '2026-11-23',
    '09:00',
    '10:30',
    'Церковное пение',
    'Практическое занятие',
    'Кузнецова Анна Игоревна',
    'ДЕМО-Б1 — Подгруппа 2',
    'ДЕМО-203',
  );

  function unfold(calendar: string): string {
    return calendar.replace(/\r\n[ \t]/g, '');
  }

  beforeEach(() => {
    service = new ICalendarService();
  });

  it('BE-76: создаёт экземпляр сервиса', () => {
    expect(service).toBeDefined();
  });

  it('BE-77: формирует структуру календаря', () => {
    const result = service.generate(
      [lesson],
      generatedAt,
    );

    expect(result.startsWith(
      'BEGIN:VCALENDAR\r\n',
    )).toBe(true);

    expect(result).toContain('VERSION:2.0');
    expect(result).toContain('PRODID:');
    expect(result).toContain('CALSCALE:GREGORIAN');

    expect(result.endsWith(
      'END:VCALENDAR\r\n',
    )).toBe(true);
  });

  it('BE-78: создаёт календарное событие для занятия', () => {
    const result = service.generate(
      [lesson],
      generatedAt,
    );

    expect(result).toContain('BEGIN:VEVENT');
    expect(result).toContain('END:VEVENT');

    expect(result).toContain(
      'SUMMARY:Церковнославянский язык',
    );

    expect(result).toContain(
      'LOCATION:ДЕМО-101',
    );

    expect(result).toContain(
      'STATUS:CONFIRMED',
    );
  });

  it('BE-79: формирует устойчивый идентификатор события', () => {
    const firstExport = service.generate(
      [lesson],
      generatedAt,
    );

    const secondExport = service.generate(
      [lesson],
      new Date('2026-11-24T03:00:00Z'),
    );

    const expectedUid =
      'UID:lesson-4@eds-schedule.local';

    expect(firstExport).toContain(expectedUid);
    expect(secondExport).toContain(expectedUid);
  });

  it('BE-80: корректно формирует DTSTAMP', () => {
    const result = service.generate(
      [lesson],
      generatedAt,
    );

    expect(result).toContain(
      'DTSTAMP:20261123T030000Z',
    );
  });

  it('BE-81: преобразует время Екатеринбурга в UTC', () => {
    const result = service.generate(
      [lesson],
      generatedAt,
    );

    expect(result).toContain(
      'DTSTART:20261123T040000Z',
    );

    expect(result).toContain(
      'DTEND:20261123T053000Z',
    );
  });

  it('BE-82: учитывает переход на предыдущую дату при преобразовании в UTC', () => {
    const earlyLesson = new Lesson(
      9,
      '2026-11-23',
      '04:00',
      '06:00',
      lesson.discipline,
      lesson.lessonType,
      lesson.teacher,
      lesson.studyGroup,
      lesson.classroom,
    );

    const result = service.generate(
      [earlyLesson],
      generatedAt,
    );

    expect(result).toContain(
      'DTSTART:20261122T230000Z',
    );

    expect(result).toContain(
      'DTEND:20261123T010000Z',
    );
  });

  it('BE-83: включает сведения о занятии в описание события', () => {
    const result = unfold(
      service.generate([lesson], generatedAt),
    );

    expect(result).toContain(
      'DESCRIPTION:Вид занятия: Практическое занятие',
    );

    expect(result).toContain(
      'Учебная группа: ДЕМО-Б1 — Подгруппа 1',
    );

    expect(result).toContain(
      'Преподаватель: Иванов Александр Сергеевич',
    );

    expect(result).toContain(
      'Аудитория: ДЕМО-101',
    );
  });

  it('BE-84: сохраняет параллельные занятия как отдельные события', () => {
    const result = service.generate(
      [lesson, secondLesson],
      generatedAt,
    );

    expect(
      result.match(/BEGIN:VEVENT/g),
    ).toHaveLength(2);

    expect(
      result.match(/END:VEVENT/g),
    ).toHaveLength(2);

    expect(result).toContain(
      'UID:lesson-4@eds-schedule.local',
    );

    expect(result).toContain(
      'UID:lesson-5@eds-schedule.local',
    );
  });

  it('BE-85: экранирует специальные символы', () => {
    const specialLesson = new Lesson(
      10,
      lesson.date,
      lesson.startTime,
      lesson.endTime,
      'Тема, часть; раздел\\текст\nНовая строка',
      lesson.lessonType,
      lesson.teacher,
      lesson.studyGroup,
      lesson.classroom,
    );

    const result = unfold(
      service.generate(
        [specialLesson],
        generatedAt,
      ),
    );

    expect(result).toContain(
      'SUMMARY:Тема\\, часть\\; раздел\\\\текст\\nНовая строка',
    );
  });

  it('BE-86: не допускает добавления свойств через перенос строки', () => {
    const specialLesson = new Lesson(
      11,
      lesson.date,
      lesson.startTime,
      lesson.endTime,
      'Дисциплина\r\nEND:VEVENT',
      lesson.lessonType,
      lesson.teacher,
      lesson.studyGroup,
      lesson.classroom,
    );

    const result = unfold(
      service.generate(
        [specialLesson],
        generatedAt,
      ),
    );

    expect(result).toContain(
      'SUMMARY:Дисциплина\\nEND:VEVENT',
    );

    expect(
      result
        .split('\r\n')
        .filter((line) => line === 'END:VEVENT'),
    ).toHaveLength(1);
  });

  it('BE-87: переносит длинные строки без превышения 75 байт', () => {
    const result = service.generate(
      [lesson],
      generatedAt,
    );

    expect(result).toContain('\r\n ');

    for (const line of result.split('\r\n')) {
      expect(
        Buffer.byteLength(line, 'utf8'),
      ).toBeLessThanOrEqual(75);
    }
  });

  it('BE-88: сохраняет длинные русскоязычные строки после разворачивания', () => {
    const longDiscipline =
      'История Русской Православной Церкви '.repeat(5);

    const longLesson = new Lesson(
      12,
      lesson.date,
      lesson.startTime,
      lesson.endTime,
      longDiscipline,
      lesson.lessonType,
      lesson.teacher,
      lesson.studyGroup,
      lesson.classroom,
    );

    const result = unfold(
      service.generate(
        [longLesson],
        generatedAt,
      ),
    );

    expect(result).toContain(
      `SUMMARY:${longDiscipline}\r\n`,
    );
  });

  it('BE-89: использует окончания строк CRLF', () => {
    const result = service.generate(
      [lesson],
      generatedAt,
    );

    expect(result).toContain('\r\n');

    const withoutCrLf = result.replace(
      /\r\n/g,
      '',
    );

    expect(withoutCrLf).not.toContain('\n');
    expect(withoutCrLf).not.toContain('\r');
  });

  it('BE-90: отклоняет формирование календаря без занятий', () => {
    expect(() =>
      service.generate([], generatedAt),
    ).toThrow(
      'Невозможно сформировать календарь без занятий',
    );
  });
});
