import { Injectable } from '@nestjs/common';

import { Lesson } from '../lessons/entities/lesson.entity';

@Injectable()
export class ICalendarService {
  private readonly timezoneOffset = '+05:00';

  public generate(
    lessons: readonly Lesson[],
    generatedAt: Date = new Date(),
  ): string {
    if (lessons.length === 0) {
      throw new Error(
        'Невозможно сформировать календарь без занятий',
      );
    }

    const timestamp = this.formatUtcDate(generatedAt);

    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//EDS Schedule//Academic Schedule//RU',
      'CALSCALE:GREGORIAN',
      'X-WR-CALNAME:Расписание занятий ЕДС',
      'X-WR-TIMEZONE:Asia/Yekaterinburg',
    ];

    for (const lesson of lessons) {
      lines.push(
        ...this.createEvent(lesson, timestamp),
      );
    }

    lines.push('END:VCALENDAR');

    return (
      lines
        .map((line) => this.foldLine(line))
        .join('\r\n') + '\r\n'
    );
  }

  private createEvent(
    lesson: Lesson,
    timestamp: string,
  ): string[] {
    const startDate = this.toUtcDate(
      lesson.date,
      lesson.startTime,
    );

    const endDate = this.toUtcDate(
      lesson.date,
      lesson.endTime,
    );

    const description = [
      `Вид занятия: ${lesson.lessonType}`,
      `Учебная группа: ${lesson.studyGroup}`,
      `Преподаватель: ${lesson.teacher}`,
      `Аудитория: ${lesson.classroom}`,
    ].join('\n');

    return [
      'BEGIN:VEVENT',

      `UID:lesson-${lesson.id}@eds-schedule.local`,

      `DTSTAMP:${timestamp}`,

      `DTSTART:${startDate}`,

      `DTEND:${endDate}`,

      `SUMMARY:${this.escapeText(lesson.discipline)}`,

      `DESCRIPTION:${this.escapeText(description)}`,

      `LOCATION:${this.escapeText(lesson.classroom)}`,

      'STATUS:CONFIRMED',

      'END:VEVENT',
    ];
  }

  private toUtcDate(
    date: string,
    time: string,
  ): string {
    const localDate = new Date(
      `${date}T${time}:00${this.timezoneOffset}`,
    );

    return this.formatUtcDate(localDate);
  }

  private formatUtcDate(date: Date): string {
    return date
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  }

  private escapeText(value: string): string {
    return value
      .replace(/\\/g, '\\\\')
      .replace(/\r\n|\r|\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }

  private foldLine(line: string): string {
    const parts: string[] = [];

    let currentLine = '';
    let currentBytes = 0;

    for (const character of line) {
      const characterBytes =
        Buffer.byteLength(character, 'utf8');

      if (currentBytes + characterBytes > 75) {
        parts.push(currentLine);

        currentLine = ' ';
        currentBytes = 1;
      }

      currentLine += character;
      currentBytes += characterBytes;
    }

    parts.push(currentLine);

    return parts.join('\r\n');
  }
}
