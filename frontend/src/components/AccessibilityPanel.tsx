import { useId } from 'react';

import type {
  AccessibilitySettings,
  FontSize,
  ContrastMode,
} from '../hooks/useAccessibility';

interface AccessibilityPanelProps {
  readonly settings: AccessibilitySettings;

  readonly onToggle: () => void;

  readonly onFontSizeChange:
    (fontSize: FontSize) => void;

  readonly onContrastChange:
    (contrast: ContrastMode) => void;

  readonly onReset: () => void;
}

const FONT_SIZES: readonly FontSize[] = [
  100,
  125,
  150,
];

export function AccessibilityPanel({
  settings,
  onToggle,
  onFontSizeChange,
  onContrastChange,
  onReset,
}: AccessibilityPanelProps) {
  const panelId = useId();

  return (
    <div className="accessibility">
      <div className="accessibility__toolbar">
        <button
          type="button"
          className="accessibility__toggle"
          aria-expanded={settings.enabled}
          aria-controls={panelId}
          onClick={onToggle}
        >
          {settings.enabled
            ? 'Обычная версия сайта'
            : 'Версия для слабовидящих'}
        </button>
      </div>

      <section
        id={panelId}
        className="accessibility-panel"
        aria-label="Настройки доступности"
        hidden={!settings.enabled}
      >
        <div className="accessibility-panel__content">
          <h2>Настройки отображения</h2>

          <div className="accessibility-panel__fields">
            <fieldset
              className="accessibility-panel__group"
            >
              <legend>Размер текста</legend>

              <div className="accessibility-panel__options">
                {FONT_SIZES.map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={
                      settings.fontSize === size
                        ? 'accessibility-option accessibility-option--active'
                        : 'accessibility-option'
                    }
                    aria-pressed={
                      settings.fontSize === size
                    }
                    aria-label={`Размер текста ${size}%`}
                    onClick={() =>
                      onFontSizeChange(size)
                    }
                  >
                    <span
                      className={`accessibility-option__sample accessibility-option__sample--${size}`}
                      aria-hidden="true"
                    >
                      Аа
                    </span>

                    <span>{size}%</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset
              className="accessibility-panel__group"
            >
              <legend>Цветовая схема</legend>

              <div className="accessibility-panel__options">
                <button
                  type="button"
                  className={
                    settings.contrast === 'normal'
                      ? 'accessibility-option accessibility-option--active'
                      : 'accessibility-option'
                  }
                  aria-pressed={
                    settings.contrast === 'normal'
                  }
                  onClick={() =>
                    onContrastChange('normal')
                  }
                >
                  <span
                    className="accessibility-option__preview accessibility-option__preview--normal"
                    aria-hidden="true"
                  >
                    Аа
                  </span>

                  <span>Стандартная</span>
                </button>

                <button
                  type="button"
                  className={
                    settings.contrast === 'high'
                      ? 'accessibility-option accessibility-option--active'
                      : 'accessibility-option'
                  }
                  aria-pressed={
                    settings.contrast === 'high'
                  }
                  onClick={() =>
                    onContrastChange('high')
                  }
                >
                  <span
                    className="accessibility-option__preview accessibility-option__preview--high"
                    aria-hidden="true"
                  >
                    Аа
                  </span>

                  <span>Высокий контраст</span>
                </button>
              </div>
            </fieldset>
          </div>

          <div className="accessibility-panel__actions">
            <button
              type="button"
              className="accessibility-panel__reset"
              onClick={onReset}
            >
              Сбросить настройки
            </button>
          </div>

          <p
            className="accessibility-panel__hint"
            role="status"
          >
            Размер текста: {settings.fontSize}%.
            {' '}
            Цветовая схема:{' '}
            {settings.contrast === 'high'
              ? 'высококонтрастная'
              : 'стандартная'}.
          </p>
        </div>
      </section>
    </div>
  );
}
