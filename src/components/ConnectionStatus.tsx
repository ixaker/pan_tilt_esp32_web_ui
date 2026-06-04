import type { ConnectionStatus as Status } from "../hooks/useCameraSocket";

type Props = {
  status: Status;
};

const LABELS: Record<Status, string> = {
  connecting:   "Підключення...",
  connected:    "Підключено",
  disconnected: "З'єднання втрачено",
};

export function ConnectionStatus({ status }: Props) {
  return (
    <div className={`conn-status conn-status--${status}`}>
      <span className="conn-status__dot" />
      <span className="conn-status__label">{LABELS[status]}</span>
    </div>
  );
}
