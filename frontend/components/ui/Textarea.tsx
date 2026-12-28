import type { TextareaHTMLAttributes } from "react";

interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  id: string;
  label?: string;
  error?: string;
  helperText?: string;
}

export default function Textarea({
  id,
  label,
  error,
  helperText,
  disabled = false,
  className = "",
  ...props
}: TextareaProps) {
  const descriptionId = error
    ? `${id}-error`
    : helperText
      ? `${id}-helper`
      : undefined;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-slate-700"
        >
          {label}
          {props.required && (
            <span className="ml-1 text-red-500">*</span>
          )}
        </label>
      )}

      <textarea
        {...props}
        id={id}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionId}
        className={`
          w-full rounded-lg border bg-white px-4 py-3 text-sm
          text-slate-900 placeholder:text-slate-400
          outline-none transition resize-y
          focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500
          disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60
          ${error ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-slate-300"}
          ${className}
        `}
      />

      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${id}-helper`} className="text-sm text-slate-500">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
