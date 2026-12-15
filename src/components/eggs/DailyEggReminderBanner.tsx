import { BellRing, Check, Clock, Plus } from "lucide-react";
import React from "react";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { Card } from "../ui/Card";

interface DailyEggReminderBannerProps {
  onRegisterNow: () => void;
  onRemindLater: () => void;
  onAlreadyLogged: () => void;
}

export function DailyEggReminderBanner({
  onRegisterNow,
  onRemindLater,
  onAlreadyLogged,
}: DailyEggReminderBannerProps) {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const copy = getUiCopy(locale);

  return (
    <Card
      className="p-3.5 border"
      style={{
        backgroundColor: palette.primarySoft,
        borderColor: palette.primaryMid,
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
          style={{ backgroundColor: palette.primary }}
        >
          <BellRing size={17} color={palette.onPrimary} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-extrabold" style={{ color: palette.text }}>
            {copy.dashboard.dailyReminder.title}
          </div>
          <p className="text-xs mt-0.5 leading-snug" style={{ color: palette.textSecondary }}>
            {copy.dashboard.dailyReminder.subtitle}
          </p>

          <div className="flex flex-wrap gap-1.5 mt-2.5">
            <button
              type="button"
              onClick={onRegisterNow}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <Plus size={13} />
              <span>{copy.dashboard.dailyReminder.registerNow}</span>
            </button>
            <button
              type="button"
              onClick={onRemindLater}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer inline-flex items-center gap-1"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.text,
              }}
            >
              <Clock size={12} color={palette.primaryMid} />
              <span>{copy.dashboard.dailyReminder.remindLater}</span>
            </button>
            <button
              type="button"
              onClick={onAlreadyLogged}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer inline-flex items-center gap-1"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.primary,
              }}
            >
              <Check size={12} />
              <span>{copy.dashboard.dailyReminder.alreadyLogged}</span>
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}
