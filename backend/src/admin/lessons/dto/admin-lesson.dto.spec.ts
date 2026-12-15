import { BadRequestException } from '@nestjs/common';
import { AdminLessonDto } from './admin-lesson.dto';
const input = { groupAcademicYearId: 1, subgroupId: null, teacherId: 2, disciplineId: 3, classroomId: null, lessonDate: '2027-09-01', startTime: '09:00', endTime: '10:30', lessonType: 'LECTURE' };
describe('AdminLessonDto', () => {
  it('BE-496: преобразует даты и время в UTC', () => { const dto = AdminLessonDto.from(input); expect(dto.lessonDate.toISOString()).toBe('2027-09-01T00:00:00.000Z'); expect(dto.startTime.toISOString()).toBe('1970-01-01T09:00:00.000Z'); expect(dto.subgroupId).toBeNull(); });
  it('BE-497: принимает необязательные связи', () => { expect(AdminLessonDto.from({ ...input, subgroupId: 4, classroomId: 5 })).toMatchObject({ subgroupId: 4, classroomId: 5 }); });
  it('BE-498: отклоняет не объект', () => { for (const value of [null, [], 1, 'text']) expect(() => AdminLessonDto.from(value)).toThrow(BadRequestException); });
  it('BE-499: отклоняет неверные идентификаторы', () => { for (const value of [0, -1, 1.5, '1', 2147483648]) expect(() => AdminLessonDto.from({ ...input, teacherId: value })).toThrow(BadRequestException); });
  it('BE-500: отклоняет отсутствующие nullable поля', () => { expect(() => AdminLessonDto.from({ ...input, subgroupId: undefined })).toThrow(BadRequestException); });
  it('BE-501: отклоняет несуществующую календарную дату', () => { for (const lessonDate of ['2027-02-29', '2027-09-31', '2027-9-1', '2027-09-01T00:00:00Z']) expect(() => AdminLessonDto.from({ ...input, lessonDate })).toThrow(BadRequestException); });
  it('BE-502: отклоняет неправильное время', () => { for (const startTime of ['24:00', '09:60', '9:00', '09:00:00']) expect(() => AdminLessonDto.from({ ...input, startTime })).toThrow(BadRequestException); });
  it('BE-503: отклоняет равное или обратное время', () => { for (const endTime of ['09:00', '08:59']) expect(() => AdminLessonDto.from({ ...input, endTime })).toThrow(BadRequestException); });
  it('BE-504: проверяет все виды занятия', () => { for (const lessonType of ['LECTURE', 'SEMINAR', 'PRACTICAL', 'CONSULTATION', 'EXAM', 'CREDIT']) expect(AdminLessonDto.from({ ...input, lessonType }).lessonType).toBe(lessonType); expect(() => AdminLessonDto.from({ ...input, lessonType: 'OTHER' })).toThrow(BadRequestException); });
  it('BE-505: проверяет идентификаторы маршрута', () => { expect(AdminLessonDto.routeId('12')).toBe(12); for (const value of ['0', '01', '1.5', '2147483648', 'abc']) expect(() => AdminLessonDto.routeId(value)).toThrow(BadRequestException); });
});
