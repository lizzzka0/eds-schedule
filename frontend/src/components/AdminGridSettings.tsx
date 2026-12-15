import { useState } from 'react';
import type { LessonSlot } from './lesson-week-grid';
import { copyDefaultSlots, validSlots } from './lesson-editor-settings';

interface Props { slots: readonly LessonSlot[]; blocked: boolean; onSave: (slots: LessonSlot[]) => void; onCancel: () => void }
export function AdminGridSettings({ slots, blocked, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(() => slots.map((slot) => ({ ...slot })));
  const [error, setError] = useState(false);
  function update(index: number, field: keyof LessonSlot, value: string) {
    setError(false); setDraft((previous) => previous.map((slot, i) => i === index ? { ...slot, [field]: value } : slot));
  }
  return <form className="classrooms-manager__form lesson-grid-settings" aria-label="Настройка времени сетки" noValidate onSubmit={(event) => {
    event.preventDefault(); if (blocked) return;
    if (!validSlots(draft)) { setError(true); return; }
    onSave([...draft].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end)));
  }}>
    <h4>Интервалы для быстрого добавления</h4>
    <p>Изменения влияют только на подсказки для новых занятий. Время сохранённых занятий не меняется.</p>
    {error && <p role="alert">Укажите от 1 до 24 разных интервалов. Окончание должно быть позже начала.</p>}
    {draft.map((slot, index) => <div key={index} className="lesson-grid-settings__row">
      <span>Интервал {index + 1}</span>
      <label>Начало интервала {index + 1}<input type="time" value={slot.start} disabled={blocked} onChange={(event) => update(index, 'start', event.target.value)} /></label>
      <label>Окончание интервала {index + 1}<input type="time" value={slot.end} disabled={blocked} onChange={(event) => update(index, 'end', event.target.value)} /></label>
      <button type="button" className="classrooms-manager__secondary" aria-label={`Удалить интервал ${index + 1}`} disabled={blocked || draft.length === 1} onClick={() => { setDraft((previous) => previous.filter((_, i) => i !== index)); setError(false); }}>Удалить</button>
    </div>)}
    <div className="classrooms-manager__actions">
      <button type="button" disabled={blocked || draft.length >= 24} onClick={() => { setDraft((previous) => [...previous, { start: '', end: '' }]); setError(false); }}>Добавить интервал</button>
      <button type="button" className="classrooms-manager__secondary" disabled={blocked} onClick={() => { setDraft(copyDefaultSlots()); setError(false); }}>Стандартные интервалы</button>
      <button type="submit" disabled={blocked}>Сохранить время сетки</button>
      <button type="button" className="classrooms-manager__secondary" onClick={onCancel}>Отменить настройку времени</button>
    </div>
  </form>;
}
