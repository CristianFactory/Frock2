import { CheckCircle2, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import type { SupportedLocale, UiScalePreference } from "../../core/models";
import { isNativeAndroidRuntime } from "../../core/platform/webStorage";
import { getOnboardingAndWeatherCopy } from "../../i18n/onboardingAndWeatherCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { UiScaleSelector } from "../settings/UiScaleSelector";
import { WelcomeSlideIllustration } from "./WelcomeIllustrations";

export interface WelcomeGuideModalProps {
  visible: boolean;
  mode: "first_launch" | "replay";
  onComplete: () => Promise<void> | void;
  onSkip: () => Promise<void> | void;
  localeOverride?: SupportedLocale;
  uiScale?: UiScalePreference;
  onChangeUiScale?: (next: UiScalePreference) => Promise<void> | void;
}

export function WelcomeGuideModal({
  visible,
  mode,
  onComplete,
  onSkip,
  localeOverride,
  uiScale = "S",
  onChangeUiScale,
}: WelcomeGuideModalProps) {
  const { palette } = useFlockTheme();
  const { locale: activeLocale, t } = useTranslation();
  const locale = localeOverride ?? activeLocale;
  const copy = getOnboardingAndWeatherCopy(locale).welcome;

  const [stepIndex, setStepIndex] = useState(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (visible) {
      setStepIndex(0);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        setStepIndex((prev) => Math.min(copy.slides.length - 1, prev + 1));
      } else if (e.key === "ArrowLeft") {
        setStepIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === "Escape") {
        void onSkip();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [copy.slides.length, onSkip, visible]);

  if (!visible) return null;

  const slides = copy.slides;
  const current = slides[stepIndex] ?? slides[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === slides.length - 1;

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (touch) {
      swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.1) return;
    if (dx < 0) {
      setStepIndex((prev) => Math.min(slides.length - 1, prev + 1));
    } else {
      setStepIndex((prev) => Math.max(0, prev - 1));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
      data-flock-modal="true"
      data-testid="welcome-guide-overlay"
      className={`fixed inset-0 z-[9500] flex flex-col justify-between pt-safe overflow-y-auto ${
        isNativeAndroidRuntime() ? "flock-native-bottom-nav" : "pb-safe"
      }`}
      style={{
        backgroundColor: palette.background,
        color: palette.text,
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Bar: Step Counter + Skip */}
      <header className="w-full max-w-2xl mx-auto px-4 sm:px-6 pt-3 pb-2 flex items-center justify-between gap-3 shrink-0">
        <span
          className="text-xs font-extrabold tracking-wide uppercase"
          style={{ color: palette.primaryMid }}
        >
          {copy.stepOf(stepIndex + 1, slides.length)}
        </span>

        <button
          type="button"
          onClick={() => void onSkip()}
          data-testid="welcome-guide-skip"
          className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
          style={{ color: palette.textSecondary }}
        >
          {mode === "replay" && isLast ? copy.closeReplayCta : copy.skipCta}
        </button>
      </header>

      {/* Center Stage: Illustration + Hierarchical Copy */}
      <main className="w-full max-w-xl mx-auto px-5 py-3 flex-1 flex flex-col items-center">
        <div
          key={current.id}
          className="w-full my-auto flex flex-col items-center text-center gap-4 sm:gap-5 animate-flock-rise"
        >
          <WelcomeSlideIllustration slideId={current.id} activeUiScale={uiScale} />

          <div className="flex flex-col items-center gap-2 max-w-md">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold"
              style={{
                backgroundColor: palette.primarySoft,
                color: palette.primary,
              }}
            >
              <Sparkles size={12} color={palette.primaryMid} />
              <span>{current.badge}</span>
            </span>

            <h1
              className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight mt-0.5"
              style={{ color: palette.text }}
            >
              {current.title}
            </h1>

            <p
              className="text-sm sm:text-[15px] leading-relaxed"
              style={{ color: palette.textSecondary }}
            >
              {current.description}
            </p>
          </div>

          {current.id === "display_size" && onChangeUiScale ? (
            <div
              className="w-full rounded-2xl border p-3.5 text-left shadow-xs"
              data-testid="welcome-guide-ui-scale"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
              }}
            >
              <UiScaleSelector
                value={uiScale}
                onChange={(next) => {
                  void onChangeUiScale(next);
                }}
                defaultLabel={t.settings.uiScaleDefaultTag}
                activeLabel={t.settings.uiScaleActiveTag}
              />
            </div>
          ) : null}

          {current.bullets.length > 0 ? (
            <div
              className="w-full rounded-2xl border p-4 text-left flex flex-col gap-2.5 shadow-xs"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
              }}
            >
              {current.bullets.map((bullet, idx) => (
                <div key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2
                    size={17}
                    color={palette.primaryMid}
                    className="shrink-0 mt-0.5"
                  />
                  <span
                    className="text-xs sm:text-[13px] font-semibold leading-snug"
                    style={{ color: palette.text }}
                  >
                    {bullet}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </main>

      {/* Bottom Controls: Interactive Progress Dots + Navigation */}
      <footer className="w-full max-w-xl mx-auto px-5 pb-5 pt-2 flex flex-col gap-4 shrink-0">
        {/* Progress Dots */}
        <div
          className="flex flex-wrap items-center justify-center gap-1 sm:gap-2"
          aria-label={copy.stepOf(stepIndex + 1, slides.length)}
        >
          {slides.map((slide, idx) => {
            const active = idx === stepIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={copy.stepOf(idx + 1, slides.length)}
                className="p-1 sm:p-1.5 cursor-pointer flex items-center justify-center"
              >
                <span
                  className="block h-2 rounded-full transition-all duration-200"
                  style={{
                    width: active ? "22px" : "8px",
                    backgroundColor: active ? palette.primary : palette.border,
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Navigation Buttons */}
        <div className="flex items-center gap-3">
          {!isFirst ? (
            <button
              type="button"
              onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              data-testid="welcome-guide-prev"
              className="min-h-[48px] px-4 py-2.5 rounded-2xl border text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.text,
              }}
            >
              <ChevronLeft size={17} />
              <span>{copy.prevCta}</span>
            </button>
          ) : null}

          {!isLast ? (
            <button
              type="button"
              onClick={() => setStepIndex((prev) => Math.min(slides.length - 1, prev + 1))}
              data-testid="welcome-guide-next"
              className="flex-1 min-h-[48px] px-5 py-2.5 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer active:scale-[0.98] transition-transform"
              style={{
                backgroundColor: palette.primary,
                color: palette.onPrimary,
              }}
            >
              <span>{copy.nextCta}</span>
              <ChevronRight size={17} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onComplete()}
              data-testid="welcome-guide-start"
              className="flex-1 min-h-[48px] px-5 py-2.5 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-[0.98] transition-transform"
              style={{
                backgroundColor: palette.primary,
                color: palette.onPrimary,
              }}
            >
              <span>{mode === "replay" ? copy.closeReplayCta : copy.startCta}</span>
              <ChevronRight size={17} />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
