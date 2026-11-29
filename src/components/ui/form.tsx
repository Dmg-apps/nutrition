import * as React from "react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-lg border border-sand-300 bg-white px-3 text-ink placeholder:text-ink-muted/70 transition-colors focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200 disabled:bg-sand-100 aria-[invalid=true]:border-danger-600 aria-[invalid=true]:ring-danger-50";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "min-h-24 py-2", className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldBase, "h-10 pr-8", className)} {...props}>
      {children}
    </select>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-sm font-medium text-ink-soft", className)} {...props} />;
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
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !message && <p className="text-xs text-ink-muted">{hint}</p>}
      {message && (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs font-medium text-danger-600">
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
    <fieldset className={cn("grid gap-4 border-t border-sand-200 pt-6 first:border-t-0 first:pt-0", className)}>
      <div>
        <legend className="text-base font-semibold text-ink">{title}</legend>
        {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
      </div>
      {children}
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
      <span className="rounded-full border border-sand-300 bg-white px-3 py-1.5 text-sm text-ink-soft transition-colors peer-checked:border-sage-600 peer-checked:bg-sage-100 peer-checked:text-sage-900 peer-focus-visible:ring-2 peer-focus-visible:ring-sage-400">
        {label}
      </span>
    </label>
  );
}
