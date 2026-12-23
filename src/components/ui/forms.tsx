import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { Icon, type IconName } from "./icon";

// 16px on a phone so iOS does not zoom the page on focus; 14px from `md` up.
export const inputCls =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-[16px] text-slate-900 placeholder:text-slate-500 transition-[border-color,box-shadow] duration-150 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/25 disabled:bg-slate-50 disabled:text-slate-600 aria-[invalid=true]:border-rose-500 aria-[invalid=true]:focus:ring-rose-500/25 md:h-9 md:text-[14px]";

/** The button looks, as class strings, for links that must look like buttons. 44px high on touch, 36px from `md` up. */
const btnBase = "pressable focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-md px-4 text-[14px] font-medium no-underline disabled:cursor-not-allowed disabled:opacity-50 md:h-9";
export const btnPrimary = `${btnBase} bg-sky-700 text-white hover:bg-sky-800`;
export const btnSecondary = `${btnBase} border border-slate-300 bg-white text-slate-900 hover:bg-slate-50`;
/** A text link in the action colour. */
export const linkCls = "focus-ring rounded-sm font-medium text-sky-700 underline decoration-sky-700/30 underline-offset-2 hover:decoration-sky-700";

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-slate-900">{label}</span>
        {hint && <span className="text-[12px] text-slate-500">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { icon?: IconName };

export function TextInput({ icon, className = "", ...props }: InputProps) {
  if (icon) {
    return (
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
          <Icon name={icon} size={16} />
        </span>
        <input {...props} className={`${inputCls} pl-9 ${className}`} />
      </div>
    );
  }
  return <input {...props} className={`${inputCls} ${className}`} />;
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { icon?: IconName };

export function Select({ icon, className = "", children, ...props }: SelectProps) {
  return (
    <div className="relative">
      {icon && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
          <Icon name={icon} size={16} />
        </span>
      )}
      <select {...props} className={`${inputCls} cursor-pointer appearance-none pr-9 ${icon ? "pl-9" : ""} ${className}`}>
        {children}
      </select>
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">
        <Icon name="chevronDown" size={16} />
      </span>
    </div>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

/**
 * The one primary action of a view. `busy` is the loading state: the button is disabled, keeps full colour, and a
 * small turning mark sits before the label. Give it a `w-full` or a fixed width where the label changes while busy.
 */
export function PrimaryBtn({ children, className = "", busy = false, disabled, ...props }: BtnProps & { busy?: boolean }) {
  return (
    <button {...props} disabled={disabled || busy} aria-busy={busy || undefined} className={`${btnPrimary} ${busy ? "disabled:!opacity-100 disabled:cursor-progress" : ""} ${className}`}>
      {busy && <span aria-hidden className="busy-mark" />}
      {children}
    </button>
  );
}

/** A secondary action: white, a hairline, ink text. */
export function GhostBtn({ children, className = "", ...props }: BtnProps) {
  return <button {...props} className={`${btnSecondary} ${className}`}>{children}</button>;
}

export function Toggle({
  on,
  onChange,
  disabled,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => !disabled && onChange(!on)}
      className={`focus-ring relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors duration-150 ${on ? "bg-sky-700" : "bg-slate-300"} ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
    >
      <span className={`absolute left-0.5 top-0.5 h-[18px] w-[18px] rounded-full bg-white transition-transform duration-150 ${on ? "translate-x-4" : ""}`} />
    </button>
  );
}
