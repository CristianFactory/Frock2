import { Download, MoreVertical, Share, Smartphone, WifiOff, X } from "lucide-react";
import React, { useState } from "react";
import type { SupportedLocale } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FlockOfficialMark } from "../brand/FlockArtwork";
import { ModalSheet } from "../ui/ModalSheet";
import { useOnlineStatus, usePWAInstall } from "../../pwa/usePWAInstall";

interface PwaCopy {
  installTitle: string;
  installButton: string;
  installSubNative: string;
  installSubManual: string;
  drawerLabel: string;
  guideTitle: string;
  iosStep1: string;
  iosStep2: string;
  androidStep1: string;
  androidStep2: string;
  iframeNotice: string;
  close: string;
  offlineLabel: string;
}

const PWA_COPY: Record<SupportedLocale, PwaCopy> = {
  es: {
    installTitle: "Instalar OILOAK en el móvil",
    installButton: "Instalar app",
    installSubNative: "Acceso directo en tu pantalla de inicio y uso sin conexión",
    installSubManual: "Añade OILOAK a tu pantalla de inicio como aplicación",
    drawerLabel: "Instalar en el móvil",
    guideTitle: "Cómo instalar OILOAK",
    iosStep1: "Pulsa el botón Compartir en la barra inferior o superior de Safari.",
    iosStep2: "Desliza hacia abajo y selecciona «Añadir a pantalla de inicio».",
    androidStep1: "Abre el menú del navegador (los tres puntos ⋮ arriba a la derecha).",
    androidStep2: "Pulsa «Instalar aplicación» o «Añadir a pantalla de inicio».",
    iframeNotice:
      "Si estás viendo OILOAK dentro de una ventana previa, ábrela primero directamente en Chrome o Safari para que aparezca la instalación.",
    close: "Entendido",
    offlineLabel: "Sin conexión — usando datos locales guardados",
  },
  en: {
    installTitle: "Install OILOAK on your phone",
    installButton: "Install app",
    installSubNative: "Home screen icon and offline access",
    installSubManual: "Add OILOAK to your home screen as an app",
    drawerLabel: "Install on mobile",
    guideTitle: "How to install OILOAK",
    iosStep1: "Tap the Share button in Safari's toolbar.",
    iosStep2: "Scroll down and tap \"Add to Home Screen\".",
    androidStep1: "Open the browser menu (three dots ⋮ in the top-right corner).",
    androidStep2: "Tap \"Install app\" or \"Add to Home screen\".",
    iframeNotice:
      "If you are viewing OILOAK inside an embedded preview frame, open it directly in Chrome or Safari first to enable installation.",
    close: "Got it",
    offlineLabel: "Offline mode — using saved local data",
  },
  fr: {
    installTitle: "Installer OILOAK sur votre mobile",
    installButton: "Installer l'app",
    installSubNative: "Icône sur l'écran d'accueil et mode hors ligne",
    installSubManual: "Ajoutez OILOAK à votre écran d'accueil comme application",
    drawerLabel: "Installer sur mobile",
    guideTitle: "Comment installer OILOAK",
    iosStep1: "Appuyez sur le bouton Partager dans la barre de Safari.",
    iosStep2: "Faites défiler et touchez « Sur l'écran d'accueil ».",
    androidStep1: "Ouvrez le menu du navigateur (les trois points ⋮ en haut à droite).",
    androidStep2: "Touchez « Installer l'application » ou « Ajouter à l'écran d'accueil ».",
    iframeNotice:
      "Si vous consultez OILOAK dans un aperçu intégré, ouvrez-la d'abord directement dans Chrome ou Safari pour activer l'installation.",
    close: "Compris",
    offlineLabel: "Hors ligne — données locales utilisées",
  },
  eu: {
    installTitle: "Instalatu OILOAK mugikorrean",
    installButton: "Instalatu app-a",
    installSubNative: "Hasierako pantailako ikonoa eta konexiorik gabeko erabilera",
    installSubManual: "Gehitu OILOAK hasierako pantailara aplikazio gisa",
    drawerLabel: "Mugikorrean instalatu",
    guideTitle: "Nola instalatu OILOAK",
    iosStep1: "Sakatu Partekatu botoia Safariko tresna-barran.",
    iosStep2: "Egin behera eta hautatu «Gehitu hasierako pantailara».",
    androidStep1: "Ireki nabigatzailearen menua (goiko eskuineko hiru puntuak ⋮).",
    androidStep2: "Sakatu «Instalatu aplikazioa» edo «Gehitu hasierako pantailara».",
    iframeNotice:
      "OILOAK aurrebista txertatu batean ikusten ari bazara, ireki zuzenean Chrome edo Safarin lehenik instalazioa gaitzeko.",
    close: "Ulertuta",
    offlineLabel: "Konexiorik gabe — tokiko datuak erabiltzen",
  },
  pt: {
    installTitle: "Instalar OILOAK no telemóvel",
    installButton: "Instalar app",
    installSubNative: "Ícone no ecrã inicial e acesso sem ligação",
    installSubManual: "Adicione o OILOAK ao ecrã inicial como aplicação",
    drawerLabel: "Instalar no telemóvel",
    guideTitle: "Como instalar o OILOAK",
    iosStep1: "Toque no botão Partilhar na barra do Safari.",
    iosStep2: "Deslize e escolha «Adicionar ao ecrã principal».",
    androidStep1: "Abra o menu do navegador (os três pontos ⋮ no canto superior direito).",
    androidStep2: "Toque em «Instalar aplicação» ou «Adicionar ao ecrã principal».",
    iframeNotice:
      "Se está a ver o OILOAK numa janela integrada, abra primeiro diretamente no Chrome ou Safari para ativar a instalação.",
    close: "Entendido",
    offlineLabel: "Sem ligação — a usar dados locais guardados",
  },
};

function InstallGuideModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const { isIOS, isInIframe } = usePWAInstall();
  const copy = PWA_COPY[locale] ?? PWA_COPY.es;

  return (
    <ModalSheet
      visible={visible}
      title={copy.guideTitle}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
          style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
        >
          {copy.close}
        </button>
      }
    >
      <div className="flex flex-col gap-3.5 py-1">
        <div className="flex items-center gap-3">
          <FlockOfficialMark size={44} variant="appIcon" />
          <div className="min-w-0">
            <div className="font-brand text-base font-bold" style={{ color: palette.primary }}>
              OILOAK
            </div>
            <div className="text-xs font-medium" style={{ color: palette.textSecondary }}>
              {copy.installSubManual}
            </div>
          </div>
        </div>

        {isInIframe ? (
          <div
            className="rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed"
            style={{
              backgroundColor: palette.warningSoft,
              borderColor: palette.warning,
              color: palette.text,
            }}
          >
            {copy.iframeNotice}
          </div>
        ) : null}

        {isIOS ? (
          <div
            className="rounded-2xl border p-3.5 flex flex-col gap-2.5 text-xs leading-relaxed"
            style={{ backgroundColor: palette.surfaceWarm, borderColor: palette.border }}
          >
            <div className="flex items-start gap-2.5">
              <Share size={16} color={palette.primaryMid} className="shrink-0 mt-0.5" />
              <span style={{ color: palette.text }}>1. {copy.iosStep1}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Smartphone size={16} color={palette.primaryMid} className="shrink-0 mt-0.5" />
              <span style={{ color: palette.text }}>2. {copy.iosStep2}</span>
            </div>
          </div>
        ) : (
          <div
            className="rounded-2xl border p-3.5 flex flex-col gap-2.5 text-xs leading-relaxed"
            style={{ backgroundColor: palette.surfaceWarm, borderColor: palette.border }}
          >
            <div className="flex items-start gap-2.5">
              <MoreVertical size={16} color={palette.primaryMid} className="shrink-0 mt-0.5" />
              <span style={{ color: palette.text }}>1. {copy.androidStep1}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Download size={16} color={palette.primaryMid} className="shrink-0 mt-0.5" />
              <span style={{ color: palette.text }}>2. {copy.androidStep2}</span>
            </div>
          </div>
        )}
      </div>
    </ModalSheet>
  );
}

/**
 * Compact button suitable for Settings, Drawer, or Desktop Sidebar.
 */
export function PWAInstallButton({
  variant = "button",
}: {
  variant?: "button" | "drawerRow";
}) {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const copy = PWA_COPY[locale] ?? PWA_COPY.es;

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setGuideOpen(true);
      }
    } else {
      setGuideOpen(true);
    }
  };

  return (
    <>
      {variant === "drawerRow" ? (
        <button
          type="button"
          onClick={handleClick}
          className="flex items-center gap-3.5 px-2.5 py-2.5 rounded-xl text-left font-bold text-[14px] cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
          style={{ color: palette.primary }}
        >
          <Download size={19} strokeWidth={2} color={palette.primaryMid} />
          <span>{copy.drawerLabel}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer active:scale-[0.98] transition-transform"
          style={{
            backgroundColor: palette.primary,
            color: palette.onPrimary,
          }}
        >
          <Download size={15} />
          <span>{copy.installButton}</span>
        </button>
      )}

      <InstallGuideModal visible={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}

/**
 * Dismissible floating prompt shown only when the browser exposes native
 * installability or on iOS Safari outside standalone mode.
 */
export function PWAInstallBanner() {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const copy = PWA_COPY[locale] ?? PWA_COPY.es;

  if (isInstalled || dismissed || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleInstall = async () => {
    if (isInstallable) {
      await install();
    } else {
      setGuideOpen(true);
    }
  };

  return (
    <>
      <div
        className="fixed bottom-[70px] lg:bottom-4 left-3 right-3 lg:left-auto lg:right-5 lg:w-[360px] z-30 rounded-2xl border p-3 shadow-lg flex items-center gap-3"
        style={{
          backgroundColor: palette.surface,
          borderColor: palette.crestBorder,
        }}
      >
        <FlockOfficialMark size={40} variant="appIcon" className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
            {copy.installTitle}
          </div>
          <div className="text-[11px] truncate" style={{ color: palette.textSecondary }}>
            {isInstallable ? copy.installSubNative : copy.installSubManual}
          </div>
        </div>
        <button
          type="button"
          onClick={handleInstall}
          className="px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer"
          style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
        >
          {copy.installButton}
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={copy.close}
          className="p-1 rounded-lg cursor-pointer opacity-60 hover:opacity-100"
          style={{ color: palette.textSecondary }}
        >
          <X size={15} />
        </button>
      </div>

      <InstallGuideModal visible={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { locale } = useTranslation();
  const { palette } = useFlockTheme();

  if (isOnline) return null;

  const copy = PWA_COPY[locale] ?? PWA_COPY.es;

  return (
    <div
      className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full border shadow-md flex items-center gap-2 text-[11px] font-bold"
      style={{
        backgroundColor: palette.warningSoft,
        borderColor: palette.warning,
        color: palette.text,
      }}
    >
      <WifiOff size={13} color={palette.warning} />
      <span>{copy.offlineLabel}</span>
    </div>
  );
}
