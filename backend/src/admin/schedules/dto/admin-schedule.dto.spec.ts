import { BadRequestException } from '@nestjs/common';
import { AdminScheduleDto } from './admin-schedule.dto';

describe('AdminScheduleDto', () => {
  it('BE-473: принимает корректный идентификатор недели', () => { expect(AdminScheduleDto.from({ academicWeekId: 12 }).academicWeekId).toBe(12); });

  it('BE-474: не принимает некорректное тело', () => { for (const value of [null, [], 'x', 1, {}]) expect(() => AdminScheduleDto.from(value)).toThrow(BadRequestException); });

  it('BE-475: проверяет тип и диапазон идентификатора', () => { for (const value of [0, -1, 1.5, '1', true, 2147483648, NaN, null]) expect(() => AdminScheduleDto.from({ academicWeekId: value })).toThrow(BadRequestException); });

  it('BE-476: не переносит авторство и статус из тела', () => { expect(AdminScheduleDto.from({ academicWeekId: 2, createdById: 999, status: 'PUBLISHED', version: 90 })).toEqual(new AdminScheduleDto(2)); });

  it('BE-477: преобразует параметры маршрута и запроса', () => { expect(AdminScheduleDto.parseId('12')).toBe(12); expect(AdminScheduleDto.parseId('2147483647')).toBe(2147483647); });

  it('BE-478: отклоняет неоднозначные и неверные параметры', () => { for (const value of [undefined, '', '0', '-1', '01', '1.2', '1e2', ' 1', '2147483648', ['1'], 1]) expect(() => AdminScheduleDto.parseId(value)).toThrow(BadRequestException); });
});
