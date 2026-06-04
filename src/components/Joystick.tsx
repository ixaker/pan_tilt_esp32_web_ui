import { useRef, useEffect, useState, useCallback } from "react";
import type { JoystickValue } from "../types/cameraControl";

export type { JoystickValue };

type JoystickProps = {
  value: JoystickValue;
  disabled?: boolean;
  onChange: (value: JoystickValue) => void;
  onRelease: () => void;
};

const HANDLE_R = 34; // px, radius of the handle circle

export function Joystick({
  value,
  disabled = false,
  onChange,
  onRelease,
}: JoystickProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(false);
  const [maxRadius, setMaxRadius] = useState(0);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const update = () => setMaxRadius(el.offsetWidth / 2 - HANDLE_R - 6);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Release when disabled mid-gesture
  useEffect(() => {
    if (disabled && activeRef.current) {
      activeRef.current = false;
      onRelease();
    }
  }, [disabled, onRelease]);

  const computeValue = useCallback(
    (clientX: number, clientY: number): JoystickValue => {
      const el = trackRef.current;
      if (!el) return { pan: 0, tilt: 0 };
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const mr = rect.width / 2 - HANDLE_R - 6;
      if (dist === 0 || mr <= 0) return { pan: 0, tilt: 0 };
      const clamped = Math.min(dist, mr);
      const angle = Math.atan2(dy, dx);
      return {
        pan: (Math.cos(angle) * clamped) / mr,
        tilt: (Math.sin(angle) * clamped) / mr,
      };
    },
    [],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activeRef.current = true;
    onChange(computeValue(e.clientX, e.clientY));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeRef.current || disabled) return;
    onChange(computeValue(e.clientX, e.clientY));
  };

  const handlePointerUp = () => {
    if (!activeRef.current) return;
    activeRef.current = false;
    onRelease();
  };

  const handlePointerCancel = () => {
    if (!activeRef.current) return;
    activeRef.current = false;
    onRelease();
  };

  const isActive = value.pan !== 0 || value.tilt !== 0;
  const ox = value.pan * maxRadius;
  const oy = value.tilt * maxRadius;

  return (
    <div
      ref={trackRef}
      className={`joystick${disabled ? " joystick--disabled" : ""}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      {/* Guide rings */}
      <div className="joystick__ring joystick__ring--outer" />
      <div className="joystick__ring joystick__ring--inner" />
      {/* Crosshair */}
      <div className="joystick__cross joystick__cross--h" />
      <div className="joystick__cross joystick__cross--v" />
      {/* Center dot */}
      <div className="joystick__center-dot" />
      {/* Handle */}
      <div
        className={`joystick__handle${isActive ? " joystick__handle--active" : ""}`}
        style={{ transform: `translate(${ox}px, ${oy}px)` }}
      />
    </div>
  );
}
