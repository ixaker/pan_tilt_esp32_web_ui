import { useState, useCallback } from "react";
import type { JoystickValue } from "../types/cameraControl";
import type { MotionSettings } from "../hooks/useMotionSettings";
import { ConnectionStatus } from "./ConnectionStatus";
import { Joystick } from "./Joystick";
import { useCameraSocket } from "../hooks/useCameraSocket";
import { useJoystick } from "../hooks/useJoystick";
import {
  useMotionSettings,
  DEFAULT_MOTION_SETTINGS,
} from "../hooks/useMotionSettings";

const ZERO: JoystickValue = { pan: 0, tilt: 0 };

const WS_URL =
  import.meta.env.DEV && import.meta.env.VITE_WS_URL
    ? import.meta.env.VITE_WS_URL
    : `ws://${window.location.host}/ws`;

type MotionField = {
  key: keyof MotionSettings;
  label: string;
  min: number;
  max: number;
  step: number;
};

const MOTION_FIELDS: MotionField[] = [
  {
    key: "sendIntervalMs",
    label: "Інтервал (мс)",
    min: 10,
    max: 500,
    step: 5,
  },
  // { key: "minStep", label: "Мін. крок", min: 1, max: 50, step: 1 },
  { key: "maxStep", label: "Макс. крок", min: 1, max: 5000, step: 1 },
  { key: "deadzone", label: "Мертва зона", min: 0, max: 0.4, step: 0.01 },
  { key: "curve", label: "Крива", min: 1, max: 5, step: 0.1 },
  { key: "axisLockRatio", label: "Фіксація осі", min: 0, max: 1, step: 0.05 },
];

function formatValue(key: keyof MotionSettings, value: number): string {
  if (key === "deadzone") return value.toFixed(2);
  if (key === "curve") return value.toFixed(1);
  if (key === "axisLockRatio") return value.toFixed(2);
  return String(value);
}

export function ControlPanel() {
  const { settings, updateSettings } = useMotionSettings();
  const { status, sendCommand } = useCameraSocket(WS_URL);
  const { handleChange, sendStop } = useJoystick(sendCommand, settings);
  const [joystick, setJoystick] = useState<JoystickValue>(ZERO);

  const isConnected = status === "connected";

  const handleJoystickChange = useCallback(
    (value: JoystickValue) => {
      setJoystick(value);
      handleChange(value);
    },
    [handleChange],
  );

  const handleJoystickRelease = useCallback(() => {
    setJoystick(ZERO);
    sendStop();
  }, [sendStop]);

  const handleResetMotionSettings = () =>
    updateSettings(DEFAULT_MOTION_SETTINGS);
  return (
    <div className="panel">
      <header className="panel__header">
        <h1 className="panel__title">Camera Control</h1>
        <ConnectionStatus status={status} />
      </header>

      <main className="panel__main">
        <section className="panel__section panel__section--joystick">
          <Joystick
            value={joystick}
            disabled={!isConnected}
            onChange={handleJoystickChange}
            onRelease={handleJoystickRelease}
          />
        </section>

        <section className="panel__section">
          {MOTION_FIELDS.map(({ key, label, min, max, step }) => (
            <div key={key} className="motion-field">
              <div className="motion-field__header">
                <span className="motion-field__label">{label}</span>
                <span className="motion-field__value">
                  {formatValue(key, settings[key])}
                </span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={settings[key]}
                onChange={(e) =>
                  updateSettings({
                    [key]: parseFloat(e.target.value),
                  } as Partial<MotionSettings>)
                }
                className="motion-field__range"
              />
            </div>
          ))}
          <button
            className="refresh_button"
            type="button"
            onClick={handleResetMotionSettings}
          >
            Default
          </button>
        </section>
      </main>
    </div>
  );
}
