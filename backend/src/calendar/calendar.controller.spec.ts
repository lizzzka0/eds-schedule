
import {
  BadRequestException,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';

import {
  Test,
  TestingModule,
} from '@nestjs/testing';

import { CalendarController } from './calendar.controller';
import { ICalendarService } from './icalendar.service';

import { LessonsService } from '../lessons/lessons.service';

import { Lesson } from '../lessons/entities/lesson.entity';

import { LessonFiltersDto } from '../lessons/dto/lesson-filters.dto';

describe('CalendarController', () => {
  let controller: CalendarController;
  let module: TestingModule;

  const mockLessons: Lesson[] = [
    new Lesson(
      4,
      '2026-11-23',
      '09:00',
      '10:30',
      'Церковнославянский язык',
      'Практическое занятие',
      'Иванов Александр Сергеевич',
      'ДЕМО-Б1 — Подгруппа 1',
      'ДЕМО-101',
    ),
  ];

  const mockCalendar = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EDS Schedule//Test//RU',
    'BEGIN:VEVENT',
    'UID:lesson-4@eds-schedule.local',
    'DTSTAMP:20261123T030000Z',
    'DTSTART:20261123T040000Z',
    'DTEND:20261123T053000Z',
    'SUMMARY:Церковнославянский язык',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');

  const mockLessonsService = {
    findAll: jest.fn(
      (_filters: LessonFiltersDto): Promise<Lesson[]> =>
        Promise.resolve([]),
    ),
  };

  const mockCalendarService = {
    generate: jest.fn(
      (_lessons: readonly Lesson[]): string => '',
    ),
  };

  beforeEach(async () => {
    mockLessonsService.findAll.mockReset();

    mockCalendarService.generate.mockReset();

    mockLessonsService.findAll
      .mockResolvedValue(mockLessons);

    mockCalendarService.generate
      .mockReturnValue(mockCalendar);

    module = await Test.createTestingModule({
      controllers: [CalendarController],
      providers: [
        {
          provide: LessonsService,
          useValue: mockLessonsService,
        },
        {
          provide: ICalendarService,
          useValue: mockCalendarService,
        },
      ],
    }).compile();

    controller = module.get<CalendarController>(
      CalendarController,
    );
  });

  afterEach(async () => {
    await module.close();
  });

  it('BE-91: создаёт экземпляр контроллера', () => {
    expect(controller).toBeDefined();
  });

  it('BE-92: передаёт идентификатор учебной недели в LessonsService', async () => {
    const filters = new LessonFiltersDto(6);

    await controller.exportCalendar(filters);

    expect(
      mockLessonsService.findAll,
    ).toHaveBeenCalledTimes(1);

    expect(
      mockLessonsService.findAll,
    ).toHaveBeenCalledWith(filters);
  });

  it('BE-93: передаёт все четыре фильтра в LessonsService', async () => {
    const filters = new LessonFiltersDto(
      6,
      16,
      4,
      53,
    );

    await controller.exportCalendar(filters);

    expect(
      mockLessonsService.findAll,
    ).toHaveBeenCalledWith(filters);
  });

  it('BE-94: передаёт полученные занятия в ICalendarService', async () => {
    await controller.exportCalendar(
      new LessonFiltersDto(6),
    );

    expect(
      mockCalendarService.generate,
    ).toHaveBeenCalledTimes(1);

    expect(
      mockCalendarService.generate,
    ).toHaveBeenCalledWith(mockLessons);
  });

  it('BE-95: возвращает календарный файл с корректными заголовками', async () => {
    const result = await controller.exportCalendar(
      new LessonFiltersDto(6),
    );

    expect(result).toBeInstanceOf(StreamableFile);

    expect(result.getHeaders()).toEqual({
      type: 'text/calendar; charset=utf-8',
      disposition:
        'attachment; filename="eds-schedule-week-6.ics"',
      length: Buffer.byteLength(
        mockCalendar,
        'utf8',
      ),
    });
  });

  it('BE-96: сохраняет содержимое календаря в кодировке UTF-8', async () => {
    const result = await controller.exportCalendar(
      new LessonFiltersDto(6),
    );

    const chunks: Buffer[] = [];

    for await (const chunk of result.getStream()) {
      chunks.push(
        Buffer.isBuffer(chunk)
          ? chunk
          : Buffer.from(chunk),
      );
    }

    const content = Buffer.concat(chunks)
      .toString('utf8');

    expect(content).toBe(mockCalendar);

    expect(content).toContain(
      'Церковнославянский язык',
    );
  });

  it('BE-97: отклоняет запрос без учебной недели', async () => {
    const filters = new LessonFiltersDto();

    await expect(
      controller.exportCalendar(filters),
    ).rejects.toThrow(BadRequestException);

    expect(
      mockLessonsService.findAll,
    ).not.toHaveBeenCalled();

    expect(
      mockCalendarService.generate,
    ).not.toHaveBeenCalled();
  });

  it('BE-98: отклоняет экспорт при отсутствии занятий', async () => {
    mockLessonsService.findAll
      .mockResolvedValue([]);

    await expect(
      controller.exportCalendar(
        new LessonFiltersDto(6),
      ),
    ).rejects.toThrow(NotFoundException);

    expect(
      mockCalendarService.generate,
    ).not.toHaveBeenCalled();
  });

  it('BE-99: корректно передаёт ошибку получения занятий', async () => {
    mockLessonsService.findAll
      .mockRejectedValueOnce(
        new Error('Ошибка подключения к базе данных'),
      );

    await expect(
      controller.exportCalendar(
        new LessonFiltersDto(6),
      ),
    ).rejects.toThrow(
      'Ошибка подключения к базе данных',
    );

    expect(
      mockCalendarService.generate,
    ).not.toHaveBeenCalled();
  });
});
