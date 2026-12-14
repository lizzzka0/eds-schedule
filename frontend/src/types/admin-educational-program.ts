// ==========================================
// Образовательная программа
// ==========================================

export interface AdminEducationalProgram {
  readonly id: number;
  readonly name: string;
}

// ==========================================
// Данные для создания и редактирования
// ==========================================

export interface EducationalProgramInput {
  name: string;
}