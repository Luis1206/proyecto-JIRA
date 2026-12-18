interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 bg-[#1A2421] text-white text-xs px-4 py-2.5 rounded-lg shadow-lg z-50 flex items-center gap-2"
    >
      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
