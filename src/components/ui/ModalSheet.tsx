import { X } from "lucide-react";
import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { isNativeAndroidRuntime } from "../../core/platform/webStorage";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface ModalSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function ModalSheet({
  visible,
  title,
  onClose,
  children,
  footer,
}: ModalSheetProps) {
  const { palette } = useFlockTheme();
  const isNativeAndroid = isNativeAndroidRuntime();

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, onClose]);

  if (!visible) return null;

  const content = (
    <div
      data-flock-modal="true"
      className="fixed inset-0 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4 flock-modal-backdrop-safe"
      style={{ position: "fixed", inset: 0, zIndex: 9000 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-lg flock-modal-sheet rounded-t-3xl sm:rounded-2xl border flex flex-col overflow-hidden shadow-2xl"
        style={{
          backgroundColor: palette.surface,
          borderColor: palette.border,
          color: palette.text,
        }}
      >
        <div
          className="flex items-center justify-between gap-3 px-5 py-4 border-b shrink-0"
          style={{ borderColor: palette.border }}
        >
          <h3 className="text-[17px] font-extrabold tracking-tight truncate">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full cursor-pointer hover:opacity-80"
            style={{ backgroundColor: palette.surfaceMuted, color: palette.textSecondary }}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div
          className={`p-5 overflow-y-auto flex-1 flex flex-col gap-3.5 ${
            !footer
              ? isNativeAndroid
                ? "flock-native-modal-body-safe"
                : "flock-modal-body-safe"
              : ""
          }`}
        >
          {children}
        </div>
        {footer ? (
          <div
            className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-end gap-2.5 shrink-0 ${
              isNativeAndroid
                ? "flock-native-modal-footer-safe"
                : "flock-modal-footer-safe"
            }`}
            style={{ borderColor: palette.border, backgroundColor: palette.background }}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(content, document.body);
  }
  return content;
}

interface FormFieldProps {
  label: string;
  children: React.ReactNode;
}

export function FormField({ label, children }: FormFieldProps) {
  const { palette } = useFlockTheme();
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
        {label}
      </span>
      {children}
    </label>
  );
}

export function useInputStyle() {
  const { palette } = useFlockTheme();
  return {
    backgroundColor: palette.background,
    borderColor: palette.border,
    color: palette.text,
  };
}
