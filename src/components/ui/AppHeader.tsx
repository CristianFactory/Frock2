import { ArrowLeft, Check, Globe, Menu } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import type { SupportedLocale } from "../../core/models";
import { useAppRouter } from "../../core/navigation/RouterContext";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { SUPPORTED_LANGUAGES } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FlockOfficialMark } from "../brand/FlockArtwork";

interface AppHeaderProps {
  title: string;
  leftAction?: "menu" | "back";
  onOpenDrawer?: () => void;
  showLanguageButton?: boolean;
  rightSlot?: React.ReactNode;
}

export function AppHeader({
  title,
  leftAction = "back",
  onOpenDrawer,
  showLanguageButton = false,
  rightSlot,
}: AppHeaderProps) {
  const { palette } = useFlockTheme();
  const { goBack } = useAppRouter();
  const { settings, updateSettings } = useFlockApp();
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [langMenuOpen]);

  const isBrandTitle = title.trim().toUpperCase() === "OILOAK";

  return (
    <header
      className="sticky top-0 z-30 w-full pt-safe transition-colors border-b border-white/10"
      style={{
        backgroundColor: palette.headerBg,
        color: palette.headerText,
      }}
    >
      <div className="max-w-5xl mx-auto h-14 px-2 sm:px-4 flex items-center justify-between gap-2">
        {/* Left Control (44x44 touch target) */}
        <div className="flex items-center justify-start min-w-[44px] shrink-0">
          {leftAction === "menu" ? (
            <button
              type="button"
              onClick={onOpenDrawer}
              aria-label="Menu"
              className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
            >
              <Menu size={22} color={palette.headerText} strokeWidth={2.2} />
            </button>
          ) : (
            <button
              type="button"
              onClick={goBack}
              aria-label="Back"
              className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
            >
              <ArrowLeft size={21} color={palette.headerText} strokeWidth={2.2} />
            </button>
          )}
        </div>

        {/* Center Title */}
        {isBrandTitle ? (
          <div className="flex-1 flex items-center justify-center gap-2.5 min-w-0 px-1">
            <FlockOfficialMark
              size={38}
              variant="standalone"
              tone="dark"
              className="shrink-0 sm:w-[40px] sm:h-[40px]"
            />
            <h1
              className="font-brand text-[22px] sm:text-[24px] font-bold tracking-[0.06em] text-center truncate leading-none"
              style={{ color: palette.headerText }}
            >
              {title}
            </h1>
          </div>
        ) : (
          <h1
            className="flex-1 min-w-0 text-[17px] sm:text-[18px] font-extrabold tracking-tight text-center truncate px-1"
            style={{ color: palette.headerText }}
          >
            {title}
          </h1>
        )}

        {/* Right Control */}
        <div className="relative flex items-center justify-end min-w-[44px] shrink-0" ref={popoverRef}>
          {rightSlot}
          {showLanguageButton ? (
            <>
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                aria-label="Language"
                className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
              >
                <Globe size={20} color={palette.headerText} strokeWidth={2} />
              </button>

              {langMenuOpen ? (
                <div
                  className="absolute right-1 top-12 w-44 rounded-2xl border py-1.5 shadow-xl z-50"
                  style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                >
                  {SUPPORTED_LANGUAGES.map((lang) => {
                    const selected = settings.locale === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          updateSettings({ locale: lang.code as SupportedLocale });
                          setLangMenuOpen(false);
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold cursor-pointer hover:opacity-85 transition-opacity"
                        style={{
                          backgroundColor: selected ? palette.primarySoft : "transparent",
                          color: selected ? palette.primary : palette.text,
                        }}
                      >
                        <span>{lang.nativeName}</span>
                        {selected ? <Check size={14} /> : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}
