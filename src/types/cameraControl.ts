export type JoystickValue = { pan: number; tilt: number };

/** Command sent to ESP32 over WebSocket. */
export type EspCommand = {
  panDir:  0 | 1;  // 0 = left/negative, 1 = right/positive
  panStep: number; // 0–100
  tiltDir:  0 | 1; // 0 = up/negative,   1 = down/positive
  tiltStep: number; // 0–100
};
