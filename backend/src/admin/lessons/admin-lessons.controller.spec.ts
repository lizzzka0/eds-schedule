import { BadRequestException } from '@nestjs/common';
import { AdminLessonDto } from './dto/admin-lesson.dto';
import { AdminLessonsController } from './admin-lessons.controller';
import type { AdminLessonsService } from './admin-lessons.service';
const input = { groupAcademicYearId: 1, subgroupId: null, teacherId: 2, disciplineId: 3, classroomId: null, lessonDate: '2027-09-01', startTime: '09:00', endTime: '10:30', lessonType: 'LECTURE' };
describe('AdminLessonsController', () => {
  const service = { findContext: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() };
  const controller = new AdminLessonsController(service as unknown as AdminLessonsService);
  beforeEach(() => jest.resetAllMocks());
  it('BE-526: передаёт идентификатор версии', async () => { await controller.findContext('7'); expect(service.findContext).toHaveBeenCalledWith(7); });
  it('BE-527: валидирует создание', async () => { await controller.create('7', input); expect(service.create).toHaveBeenCalledWith(7, expect.any(AdminLessonDto)); });
  it('BE-528: передаёт оба идентификатора при изменении', async () => { await controller.update('7', '9', input); expect(service.update).toHaveBeenCalledWith(7, 9, expect.any(AdminLessonDto)); });
  it('BE-529: передаёт оба идентификатора при удалении', async () => { await controller.remove('7', '9'); expect(service.remove).toHaveBeenCalledWith(7, 9); });
  it('BE-530: отклоняет неверный идентификатор', async () => { await expect(controller.remove('7', '0')).rejects.toBeInstanceOf(BadRequestException); expect(service.remove).not.toHaveBeenCalled(); });
});
