import { AlertTriangle } from "lucide-react";
import React from "react";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { ModalSheet } from "../ui/ModalSheet";

interface ConfirmDeleteModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteModal({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  const { palette } = useFlockTheme();

  return (
    <ModalSheet
      visible={visible}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.border,
              color: palette.textSecondary,
            }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl text-sm font-bold cursor-pointer text-white"
            style={{ backgroundColor: palette.danger }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div
        className="flex items-start gap-3 p-3.5 rounded-xl border"
        style={{ backgroundColor: palette.dangerSoft, borderColor: palette.danger }}
      >
        <AlertTriangle size={20} color={palette.danger} className="shrink-0 mt-0.5" />
        <p className="text-sm leading-5" style={{ color: palette.text }}>
          {message}
        </p>
      </div>
    </ModalSheet>
  );
}
