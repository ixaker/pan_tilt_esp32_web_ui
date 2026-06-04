import { useRef, useCallback, useEffect, useLayoutEffect } from "react";
import type { EspCommand, JoystickValue } from "../types/cameraControl";
import type { MotionSettings } from "./useMotionSettings";

type SendCommand = (command: EspCommand) => void;

const STOP_CMD: EspCommand = {
  panDir: 0,
  panStep: 0,
  tiltDir: 0,
  tiltStep: 0,
};

const ZERO: JoystickValue = { pan: 0, tilt: 0 };

function lockToAxis(value: JoystickValue, ratio: number): JoystickValue {
  if (ratio === 0) return value;

  const absPan = Math.abs(value.pan);
  const absTilt = Math.abs(value.tilt);
  const total = absPan + absTilt;
  if (total === 0) return ZERO;

  // snapThreshold: fraction of total motion an axis must reach to snap.
  // ratio=0 → threshold=1.0 (never snaps); ratio=1 → threshold=0.5 (always snaps to nearest cardinal).
  const snapThreshold = 1 - ratio * 0.5;
  const panFraction = absPan / total;

  if (panFraction >= snapThreshold) return { pan: value.pan, tilt: 0 };
  if (panFraction <= 1 - snapThreshold) return { pan: 0, tilt: value.tilt };
  return value;
}

function calcStep(axis: number, minStep: number, maxStep: number, curve: number): number {
  if (axis === 0) return 0;
  const safeMax = Math.max(maxStep, minStep);
  const power = Math.pow(Math.abs(axis), curve);
  return Math.round(minStep + power * (safeMax - minStep));
}

function toEspCommand(
  pan: number,
  tilt: number,
  minStep: number,
  maxStep: number,
  curve: number,
): EspCommand {
  return {
    panDir: pan > 0 ? 0 : 1,
    panStep: calcStep(pan, minStep, maxStep, curve),
    tiltDir: tilt > 0 ? 0 : 1,
    tiltStep: calcStep(tilt, minStep, maxStep, curve),
  };
}

export function useJoystick(sendCommand: SendCommand, settings: MotionSettings) {
  const settingsRef = useRef(settings);
  const sendCommandRef = useRef(sendCommand);

  useLayoutEffect(() => {
    settingsRef.current = settings;
    sendCommandRef.current = sendCommand;
  });

  const latestCommandRef = useRef<EspCommand | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stoppedRef = useRef(true);

  const stopLoop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const sendStop = useCallback(() => {
    stopLoop();
    latestCommandRef.current = null;
    if (!stoppedRef.current) {
      sendCommandRef.current(STOP_CMD);
      stoppedRef.current = true;
    }
  }, [stopLoop]);

  const startLoop = useCallback(() => {
    if (intervalRef.current) return;
    intervalRef.current = setInterval(() => {
      const command = latestCommandRef.current;
      if (command) sendCommandRef.current(command);
    }, settingsRef.current.sendIntervalMs);
  }, []);

  // Restart loop with new timing when sendIntervalMs changes while active
  useEffect(() => {
    if (!intervalRef.current) return;
    clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      const command = latestCommandRef.current;
      if (command) sendCommandRef.current(command);
    }, settings.sendIntervalMs);
  }, [settings.sendIntervalMs]);

  const handleChange = useCallback(
    (value: JoystickValue) => {
      const { deadzone, minStep, maxStep, curve, axisLockRatio } = settingsRef.current;
      const magnitude = Math.sqrt(value.pan ** 2 + value.tilt ** 2);

      if (magnitude < deadzone) {
        sendStop();
        return;
      }

      const axisLocked = lockToAxis(value, axisLockRatio);

      if (axisLocked.pan === 0 && axisLocked.tilt === 0) {
        sendStop();
        return;
      }

      latestCommandRef.current = toEspCommand(axisLocked.pan, axisLocked.tilt, minStep, maxStep, curve);
      stoppedRef.current = false;
      startLoop();
    },
    [sendStop, startLoop],
  );

  useEffect(() => {
    const onBlur = () => sendStop();

    const onVisibilityChange = () => {
      if (document.hidden) sendStop();
    };

    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      sendStop();
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [sendStop]);

  return { handleChange, sendStop, ZERO };
}
