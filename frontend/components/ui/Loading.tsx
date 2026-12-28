interface LoadingProps {
  size?: "sm" | "md" | "lg";
  text?: string;
  fullScreen?: boolean;
}

const sizes = {
  sm: "h-4 w-4 border-2",
  md: "h-7 w-7 border-[3px]",
  lg: "h-10 w-10 border-4",
};

export default function Loading({
  size = "md",
  text,
  fullScreen = false,
}: LoadingProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`
        flex flex-col items-center justify-center gap-3
        ${fullScreen ? "min-h-screen w-full" : "py-4"}
      `}
    >
      <div
        aria-hidden="true"
        className={`
          animate-spin rounded-full border-indigo-600
          border-t-transparent
          ${sizes[size]}
        `}
      />

      <span className="text-sm text-slate-500">
        {text || "Loading..."}
      </span>
    </div>
  );
}
