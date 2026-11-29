import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  act,
  cleanup,
  renderHook,
} from '@testing-library/react';

import { useAccessibility } from './useAccessibility';

const STORAGE_KEY =
  'eds-schedule-accessibility';

const defaultSettings = {
  enabled: false,
  fontSize: 100,
  contrast: 'normal',
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();

  vi.restoreAllMocks();

  localStorage.clear();

  delete document.documentElement
    .dataset.accessibilityFont;

  delete document.documentElement
    .dataset.accessibilityContrast;
});

describe('useAccessibility', () => {
  it('FE-115: устанавливает настройки по умолчанию', () => {
    const { result } = renderHook(
      () => useAccessibility(),
    );

    expect(result.current.settings)
      .toEqual(defaultSettings);

    expect(
      document.documentElement
        .dataset.accessibilityFont,
    ).toBe('100');

    expect(
      document.documentElement
        .dataset.accessibilityContrast,
    ).toBe('normal');
  });

  it('FE-116: включает и отключает режим с сохранением настроек', () => {
    const { result } = renderHook(
      () => useAccessibility(),
    );

    act(() => {
      result.current.toggleAccessibility();
      result.current.changeFontSize(150);
      result.current.changeContrast('high');
    });

    expect(result.current.settings.enabled)
      .toBe(true);

    act(() => {
      result.current.toggleAccessibility();
    });

    expect(result.current.settings).toEqual({
      enabled: false,
      fontSize: 150,
      contrast: 'high',
    });

    expect(
      document.documentElement
        .dataset.accessibilityFont,
    ).toBe('100');

    expect(
      document.documentElement
        .dataset.accessibilityContrast,
    ).toBe('normal');

    act(() => {
      result.current.toggleAccessibility();
    });

    expect(
      document.documentElement
        .dataset.accessibilityFont,
    ).toBe('150');

    expect(
      document.documentElement
        .dataset.accessibilityContrast,
    ).toBe('high');
  });

  it('FE-117: применяет все предусмотренные размеры текста', () => {
    const { result } = renderHook(
      () => useAccessibility(),
    );

    act(() => {
      result.current.toggleAccessibility();
    });

    const sizes = [100, 125, 150] as const;

    for (const size of sizes) {
      act(() => {
        result.current.changeFontSize(size);
      });

      expect(result.current.settings.fontSize)
        .toBe(size);

      expect(
        document.documentElement
          .dataset.accessibilityFont,
      ).toBe(String(size));
    }
  });

  it('FE-118: переключает цветовые схемы', () => {
    const { result } = renderHook(
      () => useAccessibility(),
    );

    act(() => {
      result.current.toggleAccessibility();
      result.current.changeContrast('high');
    });

    expect(result.current.settings.contrast)
      .toBe('high');

    expect(
      document.documentElement
        .dataset.accessibilityContrast,
    ).toBe('high');

    act(() => {
      result.current.changeContrast('normal');
    });

    expect(
      document.documentElement
        .dataset.accessibilityContrast,
    ).toBe('normal');
  });

  it('FE-119: сбрасывает настройки без отключения специального режима', () => {
    const { result } = renderHook(
      () => useAccessibility(),
    );

    act(() => {
      result.current.toggleAccessibility();
      result.current.changeFontSize(150);
      result.current.changeContrast('high');
    });

    act(() => {
      result.current.resetSettings();
    });

    expect(result.current.settings).toEqual({
      enabled: true,
      fontSize: 100,
      contrast: 'normal',
    });

    expect(
      document.documentElement
        .dataset.accessibilityFont,
    ).toBe('100');

    expect(
      document.documentElement
        .dataset.accessibilityContrast,
    ).toBe('normal');
  });

  it('FE-120: сохраняет настройки и восстанавливает их при повторном запуске', () => {
    const firstHook = renderHook(
      () => useAccessibility(),
    );

    act(() => {
      firstHook.result.current.toggleAccessibility();
      firstHook.result.current.changeFontSize(125);
      firstHook.result.current.changeContrast('high');
    });

    const savedSettings = {
      enabled: true,
      fontSize: 125,
      contrast: 'high',
    };

    expect(
      JSON.parse(
        localStorage.getItem(STORAGE_KEY) ?? '{}',
      ),
    ).toEqual(savedSettings);

    firstHook.unmount();

    const secondHook = renderHook(
      () => useAccessibility(),
    );

    expect(secondHook.result.current.settings)
      .toEqual(savedSettings);

    expect(
      document.documentElement
        .dataset.accessibilityFont,
    ).toBe('125');

    expect(
      document.documentElement
        .dataset.accessibilityContrast,
    ).toBe('high');
  });

  it('FE-121: обрабатывает повреждённый JSON в localStorage', () => {
    localStorage.setItem(
      STORAGE_KEY,
      '{invalid json',
    );

    const { result } = renderHook(
      () => useAccessibility(),
    );

    expect(result.current.settings)
      .toEqual(defaultSettings);
  });

  it('FE-122: заменяет недопустимые значения стандартными', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        enabled: 'yes',
        fontSize: 500,
        contrast: 'unknown',
      }),
    );

    const { result } = renderHook(
      () => useAccessibility(),
    );

    expect(result.current.settings)
      .toEqual(defaultSettings);
  });

  it('FE-123: продолжает работать при недоступном localStorage', () => {
    vi.spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('Хранилище недоступно');
      });

    vi.spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Хранилище недоступно');
      });

    const { result } = renderHook(
      () => useAccessibility(),
    );

    expect(result.current.settings)
      .toEqual(defaultSettings);

    act(() => {
      result.current.toggleAccessibility();
      result.current.changeFontSize(150);
      result.current.changeContrast('high');
    });

    expect(result.current.settings).toEqual({
      enabled: true,
      fontSize: 150,
      contrast: 'high',
    });

    expect(
      document.documentElement
        .dataset.accessibilityFont,
    ).toBe('150');
  });

  it('FE-124: очищает атрибуты документа при размонтировании', () => {
    const { result, unmount } = renderHook(
      () => useAccessibility(),
    );

    act(() => {
      result.current.toggleAccessibility();
      result.current.changeFontSize(150);
      result.current.changeContrast('high');
    });

    unmount();

    expect(
      document.documentElement
        .dataset.accessibilityFont,
    ).toBeUndefined();

    expect(
      document.documentElement
        .dataset.accessibilityContrast,
    ).toBeUndefined();
  });
});
