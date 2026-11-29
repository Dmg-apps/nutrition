import * as React from "react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-md border border-sand-200 bg-white px-2.5 text-ink placeholder:text-ink-faint transition-[border-color,box-shadow] hover:border-sand-300 focus:border-sage-500 focus:outline-none focus:ring-[3px] focus:ring-sage-100 disabled:bg-sand-50 disabled:text-ink-muted aria-[invalid=true]:border-danger-600 aria-[invalid=true]:ring-danger-50";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, "h-9 md:h-8", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "min-h-20 py-1.5 leading-relaxed", className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldBase, "h-9 pr-7 md:h-8", className)} {...props}>
      {children}
    </select>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-xs font-medium text-ink-soft", className)} {...props} />;
}

interface FieldProps {
  label: string;
  htmlFor: string;
  error?: string[] | string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}

/** Envoltorio accesible: etiqueta + control + ayuda + error. */
export function Field({ label, htmlFor, error, hint, className, children }: FieldProps) {
  const message = Array.isArray(error) ? error[0] : error;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !message && <p className="text-[11px] text-ink-faint">{hint}</p>}
      {message && (
        <p id={`${htmlFor}-error`} role="alert" className="text-[11px] font-medium text-danger-600">
          {message}
        </p>
      )}
    </div>
  );
}

export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={cn("grid gap-6 border-t border-sand-200 py-6 first:border-t-0 first:pt-0 md:grid-cols-[200px_1fr]", className)}>
      <div>
        <legend className="text-[13px] font-semibold text-ink">{title}</legend>
        {description && <p className="mt-1 text-xs leading-relaxed text-ink-muted">{description}</p>}
      </div>
      <div className="grid min-w-0 gap-4">{children}</div>
    </fieldset>
  );
}

export function CheckboxPill({
  name,
  value,
  label,
  defaultChecked,
  checked,
  onChange,
}: {
  name: string;
  value: string;
  label: string;
  defaultChecked?: boolean;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        checked={checked}
        onChange={onChange ? (e) => onChange(e.target.checked) : undefined}
        className="peer sr-only"
      />
      <span className="inline-flex h-7 items-center rounded-md border border-sand-200 bg-white px-2.5 text-xs text-ink-soft transition-colors hover:border-sand-300 peer-checked:border-sage-600 peer-checked:bg-sage-50 peer-checked:text-sage-800 peer-focus-visible:ring-2 peer-focus-visible:ring-sage-300">
        {label}
      </span>
    </label>
  );
}
