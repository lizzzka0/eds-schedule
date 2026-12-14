import { BadRequestException } from '@nestjs/common';
import { StudyGroupDto, SubgroupDto, parseRouteId } from './study-group.dto';

const group = { name: 'Т-1', programId: 1, studyForm: 'FULL_TIME', isActive: true };
const subgroup = { name: 'А', studyGroupId: 1, isActive: true };

describe('DTO учебных групп и подгрупп', () => {
  it('BE-331: нормализует наименование группы', () => {
    expect(StudyGroupDto.from({ ...group, name: ' Т-1 ' })).toEqual(new StudyGroupDto(1, 'Т-1', 'FULL_TIME', true));
  });

  it('BE-332: принимает заочную форму и неактивную группу', () => {
    expect(StudyGroupDto.from({ ...group, studyForm: 'PART_TIME', isActive: false })).toMatchObject({ studyForm: 'PART_TIME', isActive: false });
  });

  it('BE-333: отклоняет неверный объект', () => {
    for (const value of [null, [], '', 1]) expect(() => StudyGroupDto.from(value)).toThrow(BadRequestException);
  });

  it('BE-334: проверяет длину наименования группы', () => {
    for (const name of ['', '  ', 'А'.repeat(101), null]) expect(() => StudyGroupDto.from({ ...group, name })).toThrow(BadRequestException);
    expect(StudyGroupDto.from({ ...group, name: 'А'.repeat(100) }).name).toHaveLength(100);
  });

  it('BE-335: отклоняет неверный идентификатор программы', () => {
    for (const programId of [0, -1, 1.5, '1', 2147483648, undefined]) expect(() => StudyGroupDto.from({ ...group, programId })).toThrow(BadRequestException);
  });

  it('BE-336: отклоняет неизвестную форму обучения', () => {
    expect(() => StudyGroupDto.from({ ...group, studyForm: 'OTHER' })).toThrow(BadRequestException);
  });

  it('BE-337: проверяет логический статус', () => {
    for (const isActive of ['true', 1, null, undefined]) expect(() => StudyGroupDto.from({ ...group, isActive })).toThrow(BadRequestException);
  });

  it('BE-338: игнорирует лишние поля группы', () => {
    expect(StudyGroupDto.from({ ...group, course: 4 })).not.toHaveProperty('course');
  });

  it('BE-339: нормализует подгруппу', () => {
    expect(SubgroupDto.from({ ...subgroup, name: ' А ', isActive: false })).toEqual(new SubgroupDto(1, 'А', false));
  });

  it('BE-340: проверяет родительскую группу', () => {
    for (const studyGroupId of [0, '1', null, 2147483648]) expect(() => SubgroupDto.from({ ...subgroup, studyGroupId })).toThrow(BadRequestException);
  });

  it('BE-341: проверяет имя и статус подгруппы', () => {
    expect(() => SubgroupDto.from({ ...subgroup, name: ' ' })).toThrow(BadRequestException);
    expect(() => SubgroupDto.from({ ...subgroup, name: 'А'.repeat(101) })).toThrow(BadRequestException);
    expect(() => SubgroupDto.from({ ...subgroup, isActive: 'false' })).toThrow(BadRequestException);
  });

  it('BE-342: проверяет идентификатор маршрута', () => {
    expect(parseRouteId('2147483647')).toBe(2147483647);
    for (const id of ['', '01', '-1', '1.5', '2147483648']) expect(() => parseRouteId(id)).toThrow(BadRequestException);
  });

});
