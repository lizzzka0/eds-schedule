import { useEffect, useState } from 'react';

export type FontSize = 100 | 125 | 150;
export type ContrastMode = 'normal' | 'high';

export interface AccessibilitySettings {
  readonly enabled: boolean;
  readonly fontSize: FontSize;
  readonly contrast: ContrastMode;
}

const STORAGE_KEY = 'eds-schedule-accessibility';

const DEFAULT_SETTINGS: AccessibilitySettings = {
  enabled: false,
  fontSize: 100,
  contrast: 'normal',
};

function loadSettings(): AccessibilitySettings {
  try {
    const savedSettings = localStorage.getItem(STORAGE_KEY);

    if (!savedSettings) {
      return DEFAULT_SETTINGS;
    }

    const parsed: unknown = JSON.parse(savedSettings);

    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_SETTINGS;
    }

    const settings = parsed as Partial<AccessibilitySettings>;

    return {
      enabled:
        typeof settings.enabled === 'boolean'
          ? settings.enabled
          : false,

      fontSize:
        settings.fontSize === 100 ||
        settings.fontSize === 125 ||
        settings.fontSize === 150
          ? settings.fontSize
          : 100,

      contrast:
        settings.contrast === 'high'
          ? 'high'
          : 'normal',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useAccessibility() {
  const [settings, setSettings] =
    useState<AccessibilitySettings>(loadSettings);

  useEffect(() => {
    const root = document.documentElement;

    root.dataset.accessibilityFont = String(
      settings.enabled ? settings.fontSize : 100,
    );

    root.dataset.accessibilityContrast =
      settings.enabled ? settings.contrast : 'normal';

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(settings),
      );
    } catch {
      // Настройки работают даже без localStorage.
    }

    return () => {
      delete root.dataset.accessibilityFont;
      delete root.dataset.accessibilityContrast;
    };
  }, [settings]);

  function toggleAccessibility() {
    setSettings((previous) => ({
      ...previous,
      enabled: !previous.enabled,
    }));
  }

  function changeFontSize(fontSize: FontSize) {
    setSettings((previous) => ({
      ...previous,
      fontSize,
    }));
  }

  function changeContrast(contrast: ContrastMode) {
    setSettings((previous) => ({
      ...previous,
      contrast,
    }));
  }

  function resetSettings() {
    setSettings((previous) => ({
      ...DEFAULT_SETTINGS,
      enabled: previous.enabled,
    }));
  }

  return {
    settings,
    toggleAccessibility,
    changeFontSize,
    changeContrast,
    resetSettings,
  };
}
