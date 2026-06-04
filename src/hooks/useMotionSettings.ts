import { useState, useCallback } from "react";

export type MotionSettings = {
  sendIntervalMs: number;
  minStep: number;
  maxStep: number;
  deadzone: number;
  curve: number;
  axisLockRatio: number;
};

export const DEFAULT_MOTION_SETTINGS: MotionSettings = {
  sendIntervalMs: 150,
  minStep: 1,
  maxStep: 1500,
  deadzone: 0.16,
  curve: 3,
  axisLockRatio: 0.5,
};

const LS_KEY = "camjoy_motion_settings";

function loadSettings(): MotionSettings {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return DEFAULT_MOTION_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<MotionSettings>;
    return { ...DEFAULT_MOTION_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_MOTION_SETTINGS;
  }
}

export function useMotionSettings() {
  const [settings, setSettings] = useState<MotionSettings>(loadSettings);

  const updateSettings = useCallback((patch: Partial<MotionSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(next));
      } catch {
        // localStorage unavailable
      }
      return next;
    });
  }, []);

  return { settings, updateSettings };
}
