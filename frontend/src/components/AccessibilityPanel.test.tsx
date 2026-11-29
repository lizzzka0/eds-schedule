import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import { AccessibilityPanel } from './AccessibilityPanel';

import type {
  AccessibilitySettings,
} from '../hooks/useAccessibility';

const defaultSettings: AccessibilitySettings = {
  enabled: false,
  fontSize: 100,
  contrast: 'normal',
};

function renderPanel(
  settings: AccessibilitySettings = defaultSettings,
) {
  const callbacks = {
    onToggle: vi.fn(),
    onFontSizeChange: vi.fn(),
    onContrastChange: vi.fn(),
    onReset: vi.fn(),
  };

  const result = render(
    <AccessibilityPanel
      settings={settings}
      {...callbacks}
    />,
  );

  return {
    ...result,
    ...callbacks,
  };
}

afterEach(() => {
  cleanup();
});

describe('AccessibilityPanel', () => {
  it('FE-96: скрывает настройки при выключенном режиме', () => {
    renderPanel();

    const button = screen.getByRole('button', {
      name: 'Версия для слабовидящих',
    });

    expect(
      button.getAttribute('aria-expanded'),
    ).toBe('false');

    expect(
      screen.queryByRole('region', {
        name: 'Настройки доступности',
      }),
    ).toBeNull();
  });

  it('FE-97: вызывает обработчик переключения режима', () => {
    const { onToggle } = renderPanel();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Версия для слабовидящих',
      }),
    );

    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('FE-98: передаёт выбранный размер текста', () => {
    const { onFontSizeChange } = renderPanel({
      ...defaultSettings,
      enabled: true,
    });

    for (const size of [100, 125, 150]) {
      fireEvent.click(
        screen.getByRole('button', {
          name: `Размер текста ${size}%`,
        }),
      );

      expect(onFontSizeChange)
        .toHaveBeenLastCalledWith(size);
    }

    expect(onFontSizeChange)
      .toHaveBeenCalledTimes(3);
  });

  it('FE-99: передаёт выбранную цветовую схему', () => {
    const { onContrastChange } = renderPanel({
      ...defaultSettings,
      enabled: true,
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Высокий контраст',
      }),
    );

    expect(onContrastChange)
      .toHaveBeenLastCalledWith('high');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Стандартная',
      }),
    );

    expect(onContrastChange)
      .toHaveBeenLastCalledWith('normal');
  });

  it('FE-100: вызывает сброс настроек', () => {
    const { onReset } = renderPanel({
      enabled: true,
      fontSize: 150,
      contrast: 'high',
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Сбросить настройки',
      }),
    );

    expect(onReset).toHaveBeenCalledOnce();
  });

  it('FE-101: отображает текущие настройки и состояние элементов', () => {
    renderPanel({
      enabled: true,
      fontSize: 150,
      contrast: 'high',
    });

    expect(
      screen.getByRole('button', {
        name: 'Обычная версия сайта',
      }).getAttribute('aria-expanded'),
    ).toBe('true');

    expect(
      screen.getByRole('region', {
        name: 'Настройки доступности',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('button', {
        name: 'Размер текста 150%',
      }).getAttribute('aria-pressed'),
    ).toBe('true');

    expect(
      screen.getByRole('button', {
        name: 'Высокий контраст',
      }).getAttribute('aria-pressed'),
    ).toBe('true');

    const status = screen.getByRole('status');

    expect(status.textContent).toContain('150%');

    expect(status.textContent)
      .toContain('высококонтрастная');
  });
});
