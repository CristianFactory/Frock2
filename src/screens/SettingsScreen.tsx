import {
  Bell,
  BookOpen,
  Check,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import {
  FlockBrandDivider,
  FlockLogoSlot,
  FlockNestMotif,
} from "../components/brand/FlockBrandSystem";
import { DashboardCustomizeModal } from "../components/dashboard/DashboardCustomizeModal";
import { CollectionReminderSettingsCard } from "../components/collection/CollectionReminderSettingsCard";
import { DailyReminderSettingsCard } from "../components/eggs/DailyReminderSettingsCard";
import { ConfirmDeleteModal } from "../components/flock/ConfirmDeleteModal";
import { PWAInstallButton } from "../components/pwa/PWAInstallUI";
import { AppHeader } from "../components/ui/AppHeader";
import { Card } from "../components/ui/Card";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { UiScaleSelector } from "../components/settings/UiScaleSelector";
import {
  backupAdapter,
  BackupValidationError,
  exportDatasetCsv,
  pickBackupJsonFile,
  saveExportedFile,
  validateBackupPayload,
  type ExportDatasetKind,
  type FlockBackupPayload,
  type LastBackupMeta,
} from "../core/backup/backupService";
import { rewardedAdService } from "../core/ads/rewardedAdService";
import type {
  CurrencyCode,
  DateFormatPreference,
  ManagementMode,
  SupportedLocale,
  ThemePreference,
  WeightUnitPreference,
} from "../core/models";
import { useAppRouter } from "../core/navigation/RouterContext";
import { useFlockApp } from "../core/state/FlockAppContext";
import { formatDateShort } from "../core/utils/formatting";
import { SUPPORTED_LANGUAGES, useTranslation } from "../i18n/I18nProvider";
import { getCollectionCopy } from "../i18n/collectionCopy";
import { getOnboardingAndWeatherCopy } from "../i18n/onboardingAndWeatherCopy";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

export function SettingsScreen() {
  const { navigate, hash } = useAppRouter();
  const { palette, resolvedScheme } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const collectionCopy = getCollectionCopy(locale);
  const welcomeCopy = getOnboardingAndWeatherCopy(locale).welcome;
  const {
    settings,
    updateSettings,
    setDemoDataEnabled,
    refreshSummary,
    openWelcomeGuideReplay,
  } = useFlockApp();

  const backupSectionRef = useRef<HTMLDivElement>(null);

  const [farmNameInput, setFarmNameInput] = useState(settings.farmName ?? "");
  const [brandTaglineInput, setBrandTaglineInput] = useState(settings.brandTagline ?? "");
  const [thresholdInput, setThresholdInput] = useState(
    String(settings.defaultFeedThreshold ?? 5)
  );
  const [newExpCat, setNewExpCat] = useState("");
  const [newFeedType, setNewFeedType] = useState("");
  const [packSizeInput, setPackSizeInput] = useState(String(settings.eggPricing.packSize));
  const [packPriceInput, setPackPriceInput] = useState(
    (settings.eggPricing.packPriceCents / 100).toFixed(2)
  );
  const [savedToast, setSavedToast] = useState(false);

  const [lastBackup, setLastBackup] = useState<LastBackupMeta | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [pendingRestorePayload, setPendingRestorePayload] =
    useState<FlockBackupPayload | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [privacyOptionsRequired, setPrivacyOptionsRequired] = useState<boolean>(() =>
    rewardedAdService.isPrivacyOptionsRequired()
  );
  const [privacyOpening, setPrivacyOpening] = useState(false);

  useEffect(() => {
    backupAdapter.getLastBackupMeta().then(setLastBackup).catch(() => {});
  }, []);

  useEffect(() => {
    setPrivacyOptionsRequired(rewardedAdService.isPrivacyOptionsRequired());
    const unsubscribe = rewardedAdService.subscribeConsent((info) => {
      setPrivacyOptionsRequired(info?.privacyOptionsRequirementStatus === "REQUIRED");
    });
    if (!rewardedAdService.getConsentSummary()) {
      void rewardedAdService.ensureConsentGathered();
    }
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (hash === "backup") {
      const timer = setTimeout(() => {
        backupSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [hash]);

  useEffect(() => {
    setFarmNameInput(settings.farmName ?? "");
    setBrandTaglineInput(settings.brandTagline ?? "");
    setThresholdInput(String(settings.defaultFeedThreshold ?? 5));
  }, [settings.farmName, settings.brandTagline, settings.defaultFeedThreshold]);

  useEffect(() => {
    setPackSizeInput(String(settings.eggPricing.packSize));
    setPackPriceInput((settings.eggPricing.packPriceCents / 100).toFixed(2));
  }, [settings.eggPricing.packPriceCents, settings.eggPricing.packSize]);

  const showSavedToast = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleSavePricing = async () => {
    const parsedSize = Math.max(1, Number.parseInt(packSizeInput, 10) || 12);
    const normalizedPrice = Number.parseFloat(packPriceInput.replace(",", "."));
    const parsedCents =
      Number.isFinite(normalizedPrice) && normalizedPrice >= 0
        ? Math.round(normalizedPrice * 100)
        : 250;
    await updateSettings({
      eggPricing: {
        packSize: parsedSize,
        packPriceCents: parsedCents,
        currency: settings.currency ?? "EUR",
      },
    });
    showSavedToast();
  };

  const handleSaveFarm = async () => {
    const parsedThreshold = Math.max(
      0,
      Number.parseFloat(thresholdInput.replace(",", ".")) || 5
    );
    await updateSettings({
      farmName: farmNameInput.trim(),
      brandTagline: brandTaglineInput.trim(),
      defaultFeedThreshold: parsedThreshold,
    });
    showSavedToast();
  };

  const handleAddCustomItem = async (
    kind: "expense" | "feed",
    value: string,
    clear: () => void
  ) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (kind === "expense") {
      if (settings.customExpenseCategories.includes(trimmed)) return;
      await updateSettings({
        customExpenseCategories: [...settings.customExpenseCategories, trimmed],
      });
    } else {
      if (settings.customFeedTypes.includes(trimmed)) return;
      await updateSettings({
        customFeedTypes: [...settings.customFeedTypes, trimmed],
      });
    }
    clear();
  };

  const mapBackupErr = (err: unknown): string => {
    if (err instanceof BackupValidationError) {
      if (err.code === "BACKUP_INVALID_JSON") return t.backup.errors.invalidJson;
      if (err.code === "BACKUP_INCOMPATIBLE_VERSION")
        return t.backup.errors.incompatibleVersion;
      if (err.code === "BACKUP_CORRUPTED") return t.backup.errors.corrupted;
    }
    return t.backup.errors.generic;
  };

  const handleCreateBackup = async () => {
    setBackupError(null);
    setBackupMessage(null);
    try {
      const payload = await backupAdapter.createFullBackup();
      const json = JSON.stringify(payload, null, 2);
      const filename = `flock-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const res = await saveExportedFile(filename, json, "application/json");
      if (res.saved) {
        const meta: LastBackupMeta = {
          exportedAt: payload.exportedAt,
          sizeBytes: res.sizeBytes,
        };
        await backupAdapter.saveLastBackupMeta(meta);
        setLastBackup(meta);
        setBackupMessage(t.backup.backupSuccess);
      }
    } catch (err) {
      setBackupError(mapBackupErr(err));
    }
  };

  const handlePickRestore = async (mergeOnly: boolean) => {
    setBackupError(null);
    setBackupMessage(null);
    try {
      const raw = await pickBackupJsonFile();
      if (!raw) return;
      const payload = validateBackupPayload(raw);
      if (mergeOnly) {
        await backupAdapter.importNonDuplicateData(payload);
        await refreshSummary();
        setBackupMessage(t.backup.importSuccess);
      } else {
        setPendingRestorePayload(payload);
      }
    } catch (err) {
      setBackupError(mapBackupErr(err));
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestorePayload) return;
    try {
      await backupAdapter.restoreFullBackup(pendingRestorePayload);
      setPendingRestorePayload(null);
      await refreshSummary();
      setBackupMessage(t.backup.restoreSuccess);
    } catch (err) {
      setPendingRestorePayload(null);
      setBackupError(mapBackupErr(err));
    }
  };

  const handleExportCsv = async (kind: ExportDatasetKind) => {
    setBackupError(null);
    setBackupMessage(null);
    try {
      const payload = await backupAdapter.createFullBackup();
      const csv = exportDatasetCsv(kind, payload);
      const filename = `flock-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
      const res = await saveExportedFile(filename, csv, "text/csv");
      if (res.saved) {
        setBackupMessage(t.backup.backupSuccess);
      }
    } catch (err) {
      setBackupError(mapBackupErr(err));
    }
  };

  const inputStyle = {
    backgroundColor: palette.surfaceMuted,
    borderColor: palette.border,
    color: palette.text,
  };

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={t.settings.title}
        leftAction="back"
        rightSlot={
          savedToast ? (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap"
              style={{ backgroundColor: "rgba(255,255,255,0.18)", color: palette.headerText }}
            >
              <Check size={13} />
              <span>{t.settings.pricingSavedFeedback}</span>
            </span>
          ) : undefined
        }
      />

      <ScreenContainer>

        {/* Farm & Brand Identity */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={t.settings.farmSection} />
          <Card>
            <div className="flex flex-col gap-3">
              {/* Live Brand Lockup Preview */}
              <div
                className="relative overflow-hidden rounded-2xl border p-3.5 flex items-center gap-3"
                style={{
                  backgroundColor: palette.surfaceWarm,
                  borderColor: palette.border,
                }}
              >
                <FlockNestMotif
                  className="pointer-events-none absolute -right-3 -bottom-2 w-28 h-auto"
                  opacity={resolvedScheme === "dark" ? 0.16 : 0.14}
                />
                <FlockLogoSlot size={46} />
                <div className="relative z-10 min-w-0 flex-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span
                      className="font-brand text-lg font-bold tracking-[0.03em] leading-none"
                      style={{ color: palette.primary }}
                    >
                      OILOAK
                    </span>
                    {farmNameInput.trim() ? (
                      <span
                        className="text-xs font-semibold truncate"
                        style={{ color: palette.textSecondary }}
                      >
                        · {farmNameInput.trim()}
                      </span>
                    ) : null}
                  </div>
                  <div
                    className="text-xs font-medium mt-1 truncate"
                    style={{ color: palette.textSecondary }}
                  >
                    {brandTaglineInput.trim() || copy.brand.defaultTagline}
                  </div>
                </div>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                  {t.settings.farmNameLabel}
                </span>
                <input
                  type="text"
                  value={farmNameInput}
                  onChange={(e) => setFarmNameInput(e.target.value)}
                  placeholder={t.settings.farmNamePlaceholder}
                  className="rounded-xl border px-3 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                  {copy.brand.taglineSettingLabel}
                </span>
                <input
                  type="text"
                  value={brandTaglineInput}
                  onChange={(e) => setBrandTaglineInput(e.target.value)}
                  placeholder={copy.brand.taglineSettingPlaceholder}
                  className="rounded-xl border px-3 py-2.5 text-sm outline-none"
                  style={inputStyle}
                />
                <span className="text-[11px]" style={{ color: palette.textMuted }}>
                  {copy.brand.taglineSettingHint}
                </span>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                  {t.settings.defaultThresholdLabel}
                </span>
                <input
                  type="number"
                  step="0.1"
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(e.target.value)}
                  className="rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
                  style={inputStyle}
                />
              </label>

              <button
                type="button"
                onClick={handleSaveFarm}
                className="self-start px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
              >
                {t.settings.saveGeneralButton}
              </button>

              <div className="h-px my-1" style={{ backgroundColor: palette.border }} />

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                  {t.settings.currencyLabel}
                </span>
                <SegmentedControl<CurrencyCode>
                  value={settings.currency}
                  onChange={(currency) => updateSettings({ currency })}
                  options={[
                    { value: "EUR", label: "EUR (€)" },
                    { value: "USD", label: "USD ($)" },
                    { value: "GBP", label: "GBP (£)" },
                  ]}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                  {t.settings.dateFormatLabel}
                </span>
                <SegmentedControl<DateFormatPreference>
                  value={settings.dateFormat}
                  onChange={(dateFormat) => updateSettings({ dateFormat })}
                  options={[
                    { value: "DD/MM/YYYY", label: "DD/MM/YYYY" },
                    { value: "MM/DD/YYYY", label: "MM/DD/YYYY" },
                    { value: "YYYY-MM-DD", label: "YYYY-MM-DD" },
                  ]}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                  {t.settings.weightUnitLabel}
                </span>
                <SegmentedControl<WeightUnitPreference>
                  value={settings.weightUnit}
                  onChange={(weightUnit) => updateSettings({ weightUnit })}
                  options={[
                    { value: "kg", label: "kg" },
                    { value: "lb", label: "lb" },
                  ]}
                />
              </div>
            </div>
          </Card>
        </div>

        {/* Language & Theme */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={t.settings.languageSection} />
          <Card>
            <div className="flex flex-wrap gap-2">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const selected = settings.locale === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => updateSettings({ locale: lang.code as SupportedLocale })}
                    className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                      borderColor: selected ? palette.primary : palette.border,
                      color: selected ? palette.onPrimary : palette.text,
                    }}
                  >
                    {lang.nativeName}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Interface Size (Global UI Scale S / M / L / XL) */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={t.settings.uiScaleSection} />
          <Card>
            <div className="flex flex-col gap-3">
              <p className="text-xs leading-relaxed" style={{ color: palette.textSecondary }}>
                {t.settings.uiScaleHint}
              </p>
              <UiScaleSelector
                value={settings.uiScale}
                onChange={(uiScale) => updateSettings({ uiScale })}
                defaultLabel={t.settings.uiScaleDefaultTag}
                activeLabel={t.settings.uiScaleActiveTag}
              />
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-2">
          <SectionHeader title={t.settings.appearanceSection} />
          <Card>
            <div className="flex flex-col gap-3">
              <SegmentedControl<ThemePreference>
                value={settings.theme}
                onChange={(theme) => updateSettings({ theme })}
                options={[
                  { value: "system", label: t.settings.themeSystem },
                  { value: "light", label: t.settings.themeLight },
                  { value: "dark", label: t.settings.themeDark },
                ]}
              />

              <button
                type="button"
                onClick={() => setCustomizeOpen(true)}
                className="min-h-[44px] w-full rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                style={{
                  backgroundColor: palette.surfaceMuted,
                  borderColor: palette.border,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <SlidersHorizontal size={16} color={palette.primary} className="shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                      {copy.dashboard.customization.customizeButton}
                    </div>
                    <div className="text-[11px] truncate" style={{ color: palette.textMuted }}>
                      {copy.dashboard.customization.modes[settings.dashboardLayout.mode].title} ·{" "}
                      {copy.dashboard.customization.cardSizes[settings.dashboardLayout.cardSize].title}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-extrabold shrink-0" style={{ color: palette.primary }}>
                  →
                </span>
              </button>

              <button
                type="button"
                onClick={openWelcomeGuideReplay}
                data-testid="settings-open-welcome-guide"
                className="min-h-[44px] w-full rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                style={{
                  backgroundColor: palette.surfaceMuted,
                  borderColor: palette.border,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <BookOpen size={16} color={palette.primary} className="shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                      {welcomeCopy.settingsOpenButton}
                    </div>
                    <div className="text-[11px] truncate" style={{ color: palette.textMuted }}>
                      {welcomeCopy.settingsCardSubtitle}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-extrabold shrink-0" style={{ color: palette.primary }}>
                  →
                </span>
              </button>
            </div>
          </Card>
        </div>

        {/* Default Management Mode */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={t.settings.managementSection} />
          <Card>
            <p className="text-xs mb-2.5" style={{ color: palette.textMuted }}>
              {t.settings.managementModeLabel}
            </p>
            <SegmentedControl<ManagementMode>
              value={settings.defaultManagementMode}
              onChange={(defaultManagementMode) => updateSettings({ defaultManagementMode })}
              options={[
                { value: "group", label: t.settings.modeGroup },
                { value: "individual", label: t.settings.modeIndividual },
                { value: "hybrid", label: t.settings.modeHybrid },
              ]}
            />
          </Card>
        </div>

        {/* Egg Pricing */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={t.settings.economySection} />
          <Card>
            <p className="text-xs mb-3" style={{ color: palette.textMuted }}>
              {t.settings.eggPricingHint}
            </p>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                  {t.settings.packSizeLabel}
                </span>
                <input
                  type="number"
                  min={1}
                  value={packSizeInput}
                  onChange={(e) => setPackSizeInput(e.target.value)}
                  className="rounded-xl border px-3 py-2 text-sm outline-none tabular-nums"
                  style={inputStyle}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                  {t.settings.packPriceLabel}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={packPriceInput}
                  onChange={(e) => setPackPriceInput(e.target.value)}
                  className="rounded-xl border px-3 py-2 text-sm outline-none tabular-nums"
                  style={inputStyle}
                />
              </label>
            </div>
            <button
              type="button"
              onClick={handleSavePricing}
              className="px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              {t.settings.savePricingButton}
            </button>
          </Card>
        </div>

        {/* Custom Lists */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={t.settings.customizationSection} />
          <Card>
            <div className="flex flex-col gap-4">
              <div>
                <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                  {t.settings.customExpenseCategoriesLabel}
                </span>
                <div className="flex gap-2 mt-1.5">
                  <input
                    type="text"
                    value={newExpCat}
                    onChange={(e) => setNewExpCat(e.target.value)}
                    placeholder={t.settings.addItemPlaceholder}
                    className="flex-1 rounded-xl border px-3 py-2 text-sm outline-none"
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCustomItem("expense", newExpCat, () => setNewExpCat(""))}
                    className="px-3 py-2 rounded-xl cursor-pointer"
                    style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {settings.customExpenseCategories.map((cat) => (
                    <span
                      key={cat}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
                      style={{ backgroundColor: palette.surfaceMuted, color: palette.text }}
                    >
                      {cat}
                      <button
                        type="button"
                        onClick={() =>
                          updateSettings({
                            customExpenseCategories: settings.customExpenseCategories.filter(
                              (c) => c !== cat
                            ),
                          })
                        }
                        className="cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                  {t.settings.customFeedTypesLabel}
                </span>
                <div className="flex gap-2 mt-1.5">
                  <input
                    type="text"
                    value={newFeedType}
                    onChange={(e) => setNewFeedType(e.target.value)}
                    placeholder={t.settings.addItemPlaceholder}
                    className="flex-1 rounded-xl border px-3 py-2 text-sm outline-none"
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCustomItem("feed", newFeedType, () => setNewFeedType(""))}
                    className="px-3 py-2 rounded-xl cursor-pointer"
                    style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {settings.customFeedTypes.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
                      style={{ backgroundColor: palette.surfaceMuted, color: palette.text }}
                    >
                      {item}
                      <button
                        type="button"
                        onClick={() =>
                          updateSettings({
                            customFeedTypes: settings.customFeedTypes.filter((c) => c !== item),
                          })
                        }
                        className="cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Demo Data */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={t.settings.dataSection} />
          <Card>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-sm font-bold" style={{ color: palette.text }}>
                  {t.settings.demoDataLabel}
                </div>
                <div className="text-xs mt-0.5" style={{ color: palette.textMuted }}>
                  {t.settings.demoDataDescription}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.demoDataEnabled}
                onChange={(e) => setDemoDataEnabled(e.target.checked)}
                className="w-5 h-5 cursor-pointer"
                style={{ accentColor: palette.primary }}
              />
            </label>
          </Card>
        </div>

        {/* Daily Egg Reminder Config */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={copy.eggs.dailyReminderSettings.sectionTitle} />
          <DailyReminderSettingsCard />
        </div>

        {/* Collection Weekly Challenge Reminders */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={collectionCopy.collectionReminders.sectionTitle} />
          <CollectionReminderSettingsCard />
        </div>

        {/* Notifications link */}
        <button
          type="button"
          onClick={() => navigate("/reminders")}
          className="text-left w-full cursor-pointer"
        >
          <Card>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: palette.primarySoft }}
                >
                  <Bell size={17} color={palette.primaryMid} />
                </div>
                <span className="text-sm font-bold" style={{ color: palette.text }}>
                  {t.settings.openRemindersButton}
                </span>
              </div>
              <span className="text-xs font-bold" style={{ color: palette.primaryMid }}>
                {t.tabs.reminders} →
              </span>
            </div>
          </Card>
        </button>

        <FlockBrandDivider />

        {/* Backup & Export */}
        <div ref={backupSectionRef} id="backup" className="flex flex-col gap-2 scroll-mt-20">
          <SectionHeader title={t.backup.sectionTitle} />
          <Card>
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs tabular-nums" style={{ color: palette.textMuted }}>
                <Database size={15} color={palette.primaryMid} />
                <span>
                  {t.backup.lastBackupLabel}:{" "}
                  {lastBackup
                    ? `${formatDateShort(lastBackup.exportedAt.slice(0, 10), locale)} (${Math.round(
                        lastBackup.sizeBytes / 1024
                      )} KB)`
                    : t.backup.neverBackedUp}
                </span>
              </div>

              {backupMessage ? (
                <div
                  className="p-2.5 rounded-xl text-xs font-bold"
                  style={{ backgroundColor: palette.accentSoft, color: palette.success }}
                >
                  {backupMessage}
                </div>
              ) : null}
              {backupError ? (
                <div
                  className="p-2.5 rounded-xl text-xs font-bold"
                  style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
                >
                  {backupError}
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCreateBackup}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                >
                  <Download size={14} />
                  <span>{t.backup.createBackupButton}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePickRestore(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: palette.surfaceMuted,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                >
                  <Upload size={14} />
                  <span>{t.backup.restoreBackupButton}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePickRestore(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: palette.surfaceMuted,
                    borderColor: palette.border,
                    color: palette.primary,
                  }}
                >
                  <Upload size={14} />
                  <span>{t.backup.importMergeButton}</span>
                </button>
              </div>

              <div className="h-px my-1" style={{ backgroundColor: palette.border }} />

              <div className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                {t.backup.exportSectionTitle}
              </div>
              <p className="text-xs" style={{ color: palette.textMuted }}>
                {t.backup.exportFormatsHint}
              </p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    "sales",
                    "expenses",
                    "buyers",
                    "production",
                    "inventory",
                    "stats",
                    "economic_report",
                  ] as ExportDatasetKind[]
                ).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => handleExportCsv(kind)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                      color: palette.text,
                    }}
                  >
                    <FileSpreadsheet size={13} color={palette.primaryMid} />
                    <span>{t.backup.datasets[kind]}</span>
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </div>

        {/* App Info */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={t.settings.storageSection} />
          <Card variant="muted">
            <div className="flex justify-between text-xs py-1">
              <span style={{ color: palette.textMuted }}>{t.settings.schemaVersionLabel}</span>
              <span className="font-bold tabular-nums" style={{ color: palette.text }}>
                v{settings.schemaVersion}
              </span>
            </div>
            <div className="flex justify-between text-xs py-1">
              <span style={{ color: palette.textMuted }}>{t.settings.storageEngineLabel}</span>
              <span className="font-bold" style={{ color: palette.text }}>
                {t.settings.storageEngineWeb}
              </span>
            </div>
            <div className="flex justify-between text-xs py-1">
              <span style={{ color: palette.textMuted }}>{t.settings.offlineStatusLabel}</span>
              <span className="font-bold" style={{ color: palette.text }}>
                {t.settings.offlineStatusValue}
              </span>
            </div>
            <a
              href="https://cristianfactory.github.io/Frock2/privacy-policy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-between gap-2 mt-2"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.primary,
              }}
            >
              <span>{{ es: "Política de privacidad", en: "Privacy policy", fr: "Politique de confidentialité", eu: "Pribatutasun-politika", pt: "Política de privacidade" }[locale] ?? "Privacy policy"}</span>
              <ExternalLink size={14} />
            </a>
            <div className="pt-2">
              <PWAInstallButton />
            </div>
            <div className="pt-2 mt-2 border-t" style={{ borderColor: palette.border }}>
              <a
                href="./privacy.html"
                className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 no-underline"
                style={{
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  color: palette.primary,
                }}
              >
                <ShieldCheck size={14} />
                <span>{collectionCopy.creditsModal.privacyPolicyCta}</span>
              </a>
            </div>
            {privacyOptionsRequired ? (
              <div className="pt-2 mt-2 border-t" style={{ borderColor: palette.border }}>
                <div className="text-xs font-bold mb-1" style={{ color: palette.text }}>
                  {collectionCopy.creditsModal.privacyOptionsTitle}
                </div>
                <p className="text-[11px] mb-2" style={{ color: palette.textMuted }}>
                  {collectionCopy.creditsModal.privacyOptionsSubtitle}
                </p>
                <button
                  type="button"
                  disabled={privacyOpening}
                  onClick={async () => {
                    if (privacyOpening) return;
                    setPrivacyOpening(true);
                    try {
                      await rewardedAdService.openPrivacyOptionsForm();
                    } finally {
                      setPrivacyOpening(false);
                    }
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    color: palette.primary,
                  }}
                >
                  <ShieldCheck size={14} />
                  <span>{collectionCopy.creditsModal.privacyOptionsCta}</span>
                </button>
              </div>
            ) : null}
          </Card>
        </div>

        <ConfirmDeleteModal
          visible={Boolean(pendingRestorePayload)}
          title={t.backup.restoreConfirmTitle}
          message={t.backup.restoreConfirmBody}
          confirmLabel={t.backup.restoreBackupButton}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleConfirmRestore}
          onCancel={() => setPendingRestorePayload(null)}
        />

        <DashboardCustomizeModal
          visible={customizeOpen}
          layout={settings.dashboardLayout}
          onChange={async (dashboardLayout) => {
            await updateSettings({ dashboardLayout });
          }}
          onClose={() => setCustomizeOpen(false)}
        />
      </ScreenContainer>
    </div>
  );
}
