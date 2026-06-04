import { useEffect, useRef, useState, useCallback } from "react";
import type { EspCommand } from "../types/cameraControl";

export type ConnectionStatus = "connecting" | "connected" | "disconnected";

const STOP: EspCommand = { panDir: 0, panStep: 0, tiltDir: 0, tiltStep: 0 };
const RECONNECT_MS = 10_000;

function closeSocket(socket: WebSocket) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(STOP));
    socket.close();
  } else if (socket.readyState === WebSocket.CONNECTING) {
    socket.close();
  }
}

export function useCameraSocket(url: string) {
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const socketRef = useRef<WebSocket | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sendCommand = useCallback((command: EspCommand) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(command));
    }
  }, []);

  useEffect(() => {
    function connect() {
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }

      let socket: WebSocket;
      try {
        socket = new WebSocket(url);
      } catch {
        setStatus("disconnected");
        timerRef.current = setTimeout(connect, RECONNECT_MS);
        return;
      }

      socketRef.current = socket;
      setStatus("connecting");

      socket.onopen = () => setStatus("connected");
      socket.onerror = () => {
        setStatus("disconnected");
      };
      socket.onclose = () => {
        socketRef.current = null;
        setStatus("disconnected");
        timerRef.current = setTimeout(connect, RECONNECT_MS);
      };
    }

    connect();

    return () => {
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
      const socket = socketRef.current;
      socketRef.current = null;
      if (socket) closeSocket(socket);
    };
  }, [url]);

  return { status, sendCommand };
}
