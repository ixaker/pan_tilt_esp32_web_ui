type SpeedSliderProps = {
  value: number;
  disabled?: boolean;
  onChange: (speed: number) => void;
};

export function SpeedSlider({ value, disabled = false, onChange }: SpeedSliderProps) {
  return (
    <div className="speed-slider">
      <div className="speed-slider__header">
        <span className="speed-slider__label">Швидкість</span>
        <span className="speed-slider__value">{value}</span>
      </div>
      <input
        className="speed-slider__input"
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="speed-slider__ticks">
        <span>0</span>
        <span>50</span>
        <span>100</span>
      </div>
    </div>
  );
}
