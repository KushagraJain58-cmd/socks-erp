import React, { useEffect } from "react";
import { createPortal } from "react-dom";

/**
 * Small animated confirmation dialog. Rendered into document.body so the
 * overlay always covers the whole screen.
 */
function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  loading = false,
  icon: Icon,
  onConfirm,
  onCancel
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && !loading && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const danger = tone === "danger";

  return createPortal(
    <div
      className="overlay-enter fixed inset-0 z-[1100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => !loading && onCancel()}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="modal-pop w-full max-w-md rounded-[28px] border border-white/10 bg-[color:var(--background)] p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {Icon ? (
          <div
            className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${
              danger
                ? "bg-[color:var(--danger)]/15 text-[color:var(--danger)]"
                : "bg-[color:var(--accent)]/15 text-[color:var(--accent)]"
            }`}
          >
            <Icon className="h-6 w-6" />
          </div>
        ) : null}
        <h3 className="text-xl font-semibold text-[color:var(--text-strong)]">{title}</h3>
        <div className="mt-2 text-sm text-[color:var(--text-soft)]">{message}</div>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-[color:var(--text-soft)] transition hover:bg-white/10 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold transition active:scale-95 disabled:opacity-70 ${
              danger
                ? "bg-[color:var(--danger)] text-white hover:opacity-90"
                : "bg-[color:var(--accent)] text-[color:var(--accent-contrast)] hover:opacity-90"
            }`}
          >
            {loading ? <span className="spinner spinner-sm" /> : null}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default ConfirmModal;
