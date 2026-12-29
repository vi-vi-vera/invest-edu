interface EnabledSwitchProps {
  enabled: number;
  label: string;
  onChange: () => void;
  disabled?: boolean;
}

export default function EnabledSwitch({ enabled, label, onChange, disabled = false }: EnabledSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={enabled === 1}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${enabled === 1 ? 'border-brand-teal bg-brand-teal' : 'border-line bg-surface-soft'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow-panel transition-transform duration-200 ${enabled === 1 ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}
