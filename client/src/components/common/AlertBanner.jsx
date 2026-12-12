const VARIANT_CLASSES = {
  error: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
  success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  warning: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  info: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
};

export default function AlertBanner({
  variant = 'error',
  title,
  message,
  onDismiss,
  className = '',
}) {
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className={`rounded-lg border px-4 py-3 text-sm flex items-start justify-between gap-3 ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.error} ${className}`}
    >
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <p className={title ? 'mt-0.5 opacity-90' : ''}>{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs opacity-75 hover:opacity-100 shrink-0"
          aria-label="Dismiss alert"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
