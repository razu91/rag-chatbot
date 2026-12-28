import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label?: string;
  error?: string;
  helperText?: string;
}

export default function Input({
  id,
  label,
  error,
  helperText,
  type = "text",
  className = "",
  disabled = false,
  ...props
}: InputProps) {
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

      <input
        {...props}
        id={id}
        type={type}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionId}
        className={`
          w-full rounded-lg border bg-white px-4 py-2.5 text-sm
          text-slate-900 placeholder:text-slate-400
          outline-none transition
          focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500
          disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60
          ${error ? "border-red-500 focus:ring-red-500 focus:border-red-500" : "border-slate-300"}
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
