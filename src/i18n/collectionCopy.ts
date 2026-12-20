import type { CollectionBadgeId } from "../core/collection/collectionConfig";
import type { SupportedLocale } from "../core/models";

export interface CollectionCopyPack {
  navTitle: string;
  navShortTitle: string;
  navSubtitle: string;
  title: string;
  inviteText: string;
  unlockedLabel: string;
  pendingLabel: string;
  creditsLabel: string;
  creditsUnit: string;
  creditsUnitSingular: string;
  getCreditsCta: string;
  watchAdInlineCta: (reward: number) => string;
  historyCta: string;
  unknownBreedTitle: string;
  unlockCostLabel: (cost: number) => string;
  unlockHintText: string;
  unlockTapCta: (cost: number) => string;
  unlockedOnLabel: (dateStr: string) => string;
  confirmModal: {
    title: string;
    body: (cost: number) => string;
    currentBalanceLabel: string;
    costLabel: string;
    balanceAfterLabel: string;
    insufficientTitle: string;
    insufficientBody: (needed: number, available: number) => string;
    confirmCta: (cost: number) => string;
    unlockingCta: string;
    getMoreCreditsCta: string;
    cancelCta: string;
  };
  creditsModal: {
    title: string;
    subtitle: string;
    currentBalanceLabel: string;
    howItWorksTitle: string;
    howItWorksBody: (reward: number) => string;
    watchRewardedCta: (reward: number) => string;
    loadingAdCta: string;
    adReadyHint: string;
    previewBannerTitle: string;
    previewBannerBody: string;
    watchingTitle: string;
    watchingHint: (secondsLeft: number) => string;
    completeNowHint: string;
    cancelEarlyCta: string;
    claimRewardCta: (reward: number) => string;
    rewardSuccessToast: (reward: number) => string;
    dismissedEarlyMsg: string;
    noFillMsg: string;
    offlineMsg: string;
    consentRequiredMsg: string;
    consentReviewCta: string;
    privacyOptionsTitle: string;
    privacyOptionsSubtitle: string;
    privacyOptionsCta: string;
    privacyPolicyCta: string;
    cooldownMsg: (seconds: number) => string;
    closeCta: string;
    termsNote: string;
    preparingAdStatus: string;
    adAvailableStatus: string;
    showingAdStatus: string;
    rewardReceivedTitle: string;
    loadErrorMsg: string;
    retryAdCta: string;
  };
  demoAd: {
    testBadge: string;
    unitLabel: string;
    rewardCountdown: (seconds: number) => string;
    rewardGrantedBanner: (reward: number) => string;
    headline: string;
    subheadline: string;
    installDemoBadge: string;
    closeEarlyCta: string;
    closeCompletedCta: (reward: number) => string;
    exitConfirmTitle: string;
    exitConfirmBody: string;
    keepWatchingCta: string;
    exitLoseCta: string;
  };
  historyModal: {
    title: string;
    subtitle: string;
    emptyState: string;
    balanceAfterLabel: (balance: number) => string;
    creditDeltaLabel: (delta: number) => string;
    reasons: {
      rewardedAd: string;
      breedUnlock: (breedName: string) => string;
      welcomeBonus: string;
      backupRestore: string;
      adjustment: string;
    };
  };
  badgesSectionTitle: string;
  badgeUnlockedToastTitle: string;
  badgeUnlockedToastBody: (badgeName: string) => string;
  badgeLockedHint: (threshold: number) => string;
  badgeEarnedHint: string;
  badges: Record<
    CollectionBadgeId,
    {
      name: string;
      subtitle: string;
      thresholdText: string;
    }
  >;
  dashboardCardTitle: string;
  dashboardCardCta: string;
  collectionPricingHint: (cost: number, reward: number) => string;
  dashboardHero: {
    title: string;
    discoveredCount: (unlocked: number, total: number) => string;
    percentCompleted: (percent: number) => string;
    viewCollectionCta: string;
    remainingToDiscover: (remaining: number) => string;
    nextBadgeGoal: (remaining: number, badgeName: string) => string;
    nearCategoryGoal: (remaining: number, categoryName: string) => string;
    halfwayMilestone: (percent: number) => string;
    albumCompleted: string;
    canUnlockNow: (count: number) => string;
    creditsNeedMore: (needed: number) => string;
    creditBalanceLabel: (balance: number) => string;
    earnCreditCta: (reward: number) => string;
  };
  weeklyChallenge: {
    title: string;
    subtitle: string;
    creditsProgress: (current: number, cost: number) => string;
    creditsAvailable: (balance: number) => string;
    creditsMissing: (missing: number) => string;
    readyToUnlockHint: string;
    daysRemaining: (days: number) => string;
    lastDayHoursRemaining: (hours: number) => string;
    cta: string;
    completedMessage: string;
    allUnlockedMessage: string;
    dismissReminderLabel: string;
  };
  collectionReminders: {
    sectionTitle: string;
    enableLabel: string;
    enableHint: string;
    timeLabel: string;
    weekdaysLabel: string;
    dayNames: {
      monday: string;
      wednesday: string;
      friday: string;
      sunday: string;
    };
    dayLetters: {
      monday: string;
      wednesday: string;
      friday: string;
      sunday: string;
    };
    messages: {
      monday: string;
      wednesday: string;
      friday: string;
      sunday: string;
    };
    notificationStatusTitle: string;
    statusGranted: string;
    statusDenied: string;
    statusDefault: string;
    statusUnavailable: string;
    permissionExplainTitle: string;
    permissionExplainBody: string;
    requestPermissionCta: string;
    backgroundLimitationNote: string;
  };
}

export const COLLECTION_COPY: Record<SupportedLocale, CollectionCopyPack> = {
  es: {
    navTitle: "Mi colección",
    navShortTitle: "Colección",
    navSubtitle: "Álbum ilustrado de 50 razas reales",
    title: "Mi colección",
    inviteText:
      "Descubre las 50 razas reales de gallinas del mundo, desbloquea sus fichas ilustradas y completa tu álbum avícola.",
    unlockedLabel: "Desbloqueadas",
    pendingLabel: "Pendientes",
    creditsLabel: "Créditos",
    creditsUnit: "créditos",
    creditsUnitSingular: "crédito",
    getCreditsCta: "Conseguir créditos",
    watchAdInlineCta: (reward) =>
      `Ver anuncio y conseguir ${reward} ${reward === 1 ? "crédito" : "créditos"}`,
    historyCta: "Historial",
    unknownBreedTitle: "Raza desconocida",
    unlockCostLabel: (cost) => `${cost} ${cost === 1 ? "crédito" : "créditos"}`,
    unlockHintText: "Desbloqueable con créditos",
    unlockTapCta: (cost) => `Desbloquear · ${cost}`,
    unlockedOnLabel: (dateStr) => `Descubierta el ${dateStr}`,
    confirmModal: {
      title: "Desbloquear gallina",
      body: (cost) =>
        `¿Quieres desbloquear esta raza de forma permanente por ${cost} créditos? Nunca se volverá a cobrar por ella.`,
      currentBalanceLabel: "Saldo actual",
      costLabel: "Coste del desbloqueo",
      balanceAfterLabel: "Saldo restante",
      insufficientTitle: "No tienes créditos suficientes",
      insufficientBody: (needed, available) =>
        `Necesitas ${needed} créditos para desbloquear esta gallina y ahora tienes ${available}. Puedes conseguir 1 crédito por cada anuncio recompensado voluntario.`,
      confirmCta: (cost) => `Desbloquear por ${cost} créditos`,
      unlockingCta: "Desbloqueando...",
      getMoreCreditsCta: "Conseguir créditos",
      cancelCta: "Cancelar",
    },
    creditsModal: {
      title: "Consigue créditos gratis",
      subtitle:
        "Obtén créditos de forma voluntaria viendo anuncios de vídeo recompensados sin interrumpir tu granja.",
      currentBalanceLabel: "Tu saldo disponible",
      howItWorksTitle: "Anuncio recompensado voluntario",
      howItWorksBody: (reward) =>
        `Recibirás exactamente ${reward} ${reward === 1 ? "crédito" : "créditos"} al completar el anuncio. Si lo cierras antes de terminar, no se añadirán créditos.`,
      watchRewardedCta: (reward) =>
        `Ver anuncio y conseguir ${reward} ${reward === 1 ? "crédito" : "créditos"}`,
      loadingAdCta: "Cargando anuncio...",
      adReadyHint: "Anuncio listo para mostrarse a pantalla completa.",
      previewBannerTitle: "Disponible en la aplicación Android",
      previewBannerBody:
        "Estás usando OILOAK en versión web (PWA). Los anuncios recompensados de AdMob están disponibles en la aplicación Android de OILOAK; tu colección y saldo de créditos funcionan con normalidad.",
      watchingTitle: "Anuncio en curso",
      watchingHint: (s) => `Completa el visionado (${s} s) para recibir +1 crédito...`,
      completeNowHint: "Anuncio completado. Validando recompensa...",
      cancelEarlyCta: "Cerrar antes (0 créditos)",
      claimRewardCta: (reward) =>
        `Recibir +${reward} ${reward === 1 ? "crédito" : "créditos"}`,
      rewardSuccessToast: (reward) =>
        reward === 1
          ? "¡Has conseguido 1 crédito!"
          : `¡Has conseguido ${reward} créditos!`,
      dismissedEarlyMsg: "Has cerrado el anuncio antes de tiempo. No se han concedido créditos.",
      noFillMsg: "Ahora mismo no hay anuncios disponibles. Inténtalo más tarde",
      offlineMsg:
        "No hay conexión a internet en este momento. Puedes seguir usando OILOAK y ver anuncios cuando recuperes la conexión.",
      consentRequiredMsg:
        "Debes revisar las preferencias de consentimiento y privacidad antes de solicitar anuncios.",
      consentReviewCta: "Revisar opciones de privacidad",
      privacyOptionsTitle: "Privacidad de anuncios",
      privacyOptionsSubtitle:
        "Gestiona tus preferencias de consentimiento para anuncios recompensados en OILOAK.",
      privacyOptionsCta: "Opciones de privacidad de anuncios",
      privacyPolicyCta: "Política de privacidad",
      cooldownMsg: (s) => `Ahora mismo no hay anuncios disponibles. Inténtalo de nuevo en ${s} s.`,
      closeCta: "Cerrar",
      termsNote:
        "Los créditos acumulados no caducan, no tienen límite diario y solo son válidos dentro de OILOAK.",
      preparingAdStatus: "Preparando anuncio...",
      adAvailableStatus: "Anuncio disponible",
      showingAdStatus: "Mostrando anuncio...",
      rewardReceivedTitle: "Recompensa recibida",
      loadErrorMsg: "Error al cargar o mostrar el anuncio. Puedes volver a intentarlo.",
      retryAdCta: "Volver a intentarlo",
    },
    demoAd: {
      testBadge: "Anuncio de prueba · AdMob Demo",
      unitLabel: "Unidad de prueba",
      rewardCountdown: (s) => `Recompensa en ${s} s`,
      rewardGrantedBanner: (r) => `Recompensa concedida: +${r} ${r === 1 ? "crédito" : "créditos"}`,
      headline: "Google AdMob · Rewarded Test Ad",
      subheadline:
        "Simulación oficial de anuncio recompensado de prueba para verificar la entrega de 1 crédito al completar el visionado.",
      installDemoBadge: "Anuncio de prueba oficial",
      closeEarlyCta: "Saltar / Cerrar",
      closeCompletedCta: (r) => `Volver a OILOAK (+${r} ${r === 1 ? "crédito" : "créditos"})`,
      exitConfirmTitle: "¿Cerrar antes de terminar?",
      exitConfirmBody: "Si sales ahora del anuncio de prueba, no recibirás 1 crédito.",
      keepWatchingCta: "Seguir viendo",
      exitLoseCta: "Salir (0 créditos)",
    },
    historyModal: {
      title: "Historial de créditos",
      subtitle: "Registro local de créditos añadidos y descontados.",
      emptyState: "Todavía no hay movimientos registrados.",
      balanceAfterLabel: (b) => `Saldo: ${b}`,
      creditDeltaLabel: (d) => {
        const abs = Math.abs(d);
        const unit = abs === 1 ? "crédito" : "créditos";
        return `${d > 0 ? `+${d}` : d} ${unit}`;
      },
      reasons: {
        rewardedAd: "Anuncio recompensado",
        breedUnlock: (name) => `Desbloqueo de gallina ${name}`,
        welcomeBonus: "Créditos iniciales de bienvenida",
        backupRestore: "Restauración de copia de seguridad",
        adjustment: "Ajuste de saldo",
      },
    },
    badgesSectionTitle: "Insignias de colección",
    badgeUnlockedToastTitle: "¡Nueva insignia desbloqueada!",
    badgeUnlockedToastBody: (name) => `Has obtenido la insignia permanente «${name}».`,
    badgeLockedHint: (t) => `Desbloquea ${t} gallinas`,
    badgeEarnedHint: "Insignia conseguida",
    badges: {
      explorer: {
        name: "Explorador",
        subtitle: "Primeros pasos en tu álbum avícola",
        thresholdText: "10 gallinas",
      },
      expert: {
        name: "Experto",
        subtitle: "Gran dominio de razas internacionales",
        thresholdText: "25 gallinas",
      },
      poultry_master: {
        name: "Maestro avícola",
        subtitle: "Colección completa de 50 razas reales",
        thresholdText: "50 gallinas",
      },
    },
    dashboardCardTitle: "Mi colección de gallinas",
    dashboardCardCta: "Abrir álbum",
    collectionPricingHint: (cost, reward) =>
      `Cada gallina cuesta ${cost} créditos · Cada anuncio completo suma +${reward}`,
    dashboardHero: {
      title: "Mi colección",
      discoveredCount: (unlocked, total) => `${unlocked} / ${total} gallinas descubiertas`,
      percentCompleted: (percent) => `${percent} % completado`,
      viewCollectionCta: "Ver mi colección",
      remainingToDiscover: (remaining) =>
        remaining === 1
          ? "Solo te falta 1 gallina para completar el álbum"
          : `Te faltan ${remaining} gallinas para completar el álbum`,
      nextBadgeGoal: (remaining, badgeName) =>
        `A ${remaining} ${remaining === 1 ? "gallina" : "gallinas"} de la insignia ${badgeName}`,
      nearCategoryGoal: (remaining, categoryName) =>
        `Solo ${remaining} más para completar «${categoryName}»`,
      halfwayMilestone: (percent) => `Ya llevas un ${percent} % del álbum completado`,
      albumCompleted: "¡Has descubierto las 50 razas reales de gallinas!",
      canUnlockNow: (count) =>
        count === 1
          ? "Tienes créditos suficientes para desbloquear 1 gallina"
          : `Puedes desbloquear ${count} gallinas con tus créditos`,
      creditsNeedMore: (needed) =>
        `Te ${needed === 1 ? "falta" : "faltan"} ${needed} ${needed === 1 ? "crédito" : "créditos"} para tu próximo desbloqueo`,
      creditBalanceLabel: (balance) =>
        `${balance} ${balance === 1 ? "crédito" : "créditos"} disponibles`,
      earnCreditCta: (reward) => `+${reward} crédito`,
    },
    weeklyChallenge: {
      title: "Reto semanal",
      subtitle: "Descubre una nueva gallina.",
      creditsProgress: (current, cost) => `${current}/${cost} créditos.`,
      creditsAvailable: (balance) =>
        `${balance} ${balance === 1 ? "crédito disponible" : "créditos disponibles"}`,
      creditsMissing: (missing) =>
        `Te ${missing === 1 ? "falta" : "faltan"} ${missing} ${
          missing === 1 ? "crédito" : "créditos"
        } para desbloquear una gallina`,
      readyToUnlockHint: "Ya tienes créditos suficientes para desbloquear una gallina",
      daysRemaining: (days) =>
        days <= 1 ? "Te queda 1 día." : `Te quedan ${days} días.`,
      lastDayHoursRemaining: (hours) =>
        hours <= 1
          ? "Último día · queda menos de 1 h."
          : `Último día · te quedan ${hours} h.`,
      cta: "Ir a mi colección",
      completedMessage:
        "¡Reto completado! Has descubierto una nueva gallina esta semana",
      allUnlockedMessage:
        "¡Álbum completado! Has descubierto las 50 razas reales de gallinas",
      dismissReminderLabel: "Cerrar recordatorio",
    },
    collectionReminders: {
      sectionTitle: "Recordatorios de colección",
      enableLabel: "Activar recordatorios semanales",
      enableHint:
        "Recibe avisos los lunes, miércoles, viernes y domingos si aún no has descubierto una nueva gallina esta semana.",
      timeLabel: "Hora del recordatorio",
      weekdaysLabel: "Días activos (L, X, V, D)",
      dayNames: {
        monday: "Lunes",
        wednesday: "Miércoles",
        friday: "Viernes",
        sunday: "Domingo",
      },
      dayLetters: {
        monday: "L",
        wednesday: "X",
        friday: "V",
        sunday: "D",
      },
      messages: {
        monday:
          "¡Nueva semana en OILOAK! Tienes siete días para descubrir una nueva gallina. ¡Empieza tu colección!",
        wednesday:
          "Tu colección te espera. Sigue reuniendo créditos para descubrir nuevas razas.",
        friday:
          "¡No olvides tu reto semanal! Todavía tienes tiempo para descubrir una nueva gallina.",
        sunday:
          "¡Último día! Descubre una nueva gallina antes de que termine la semana.",
      },
      notificationStatusTitle: "Notificaciones del navegador",
      statusGranted: "Permitidas (avisos activos mientras OILOAK esté abierta)",
      statusDenied:
        "Bloqueadas en el navegador (los avisos seguirán apareciendo dentro de la app)",
      statusDefault: "Sin solicitar todavía",
      statusUnavailable: "No disponibles en este navegador (solo avisos dentro de la app)",
      permissionExplainTitle: "¿Cómo funcionan estos avisos?",
      permissionExplainBody:
        "Los recordatorios se detienen al instante en cuanto descubres una nueva gallina esa semana y nunca consumen créditos ni datos en segundo plano.",
      requestPermissionCta: "Activar notificaciones",
      backgroundLimitationNote:
        "En esta PWA web sin servidor de push externo, las notificaciones del sistema solo pueden mostrarse cuando OILOAK está abierta; si la app estaba cerrada, verás el recordatorio dentro del panel al volver.",
    },
  },
  en: {
    navTitle: "My Collection",
    navShortTitle: "Collection",
    navSubtitle: "Illustrated album of 50 real breeds",
    title: "My Collection",
    inviteText:
      "Explore 50 real chicken breeds from around the world, unlock their illustrated profiles, and complete your poultry album.",
    unlockedLabel: "Unlocked",
    pendingLabel: "Pending",
    creditsLabel: "Credits",
    creditsUnit: "credits",
    creditsUnitSingular: "credit",
    getCreditsCta: "Get credits",
    watchAdInlineCta: (reward) =>
      `Watch ad & get ${reward} ${reward === 1 ? "credit" : "credits"}`,
    historyCta: "History",
    unknownBreedTitle: "Unknown breed",
    unlockCostLabel: (cost) => `${cost} ${cost === 1 ? "credit" : "credits"}`,
    unlockHintText: "Unlock with credits",
    unlockTapCta: (cost) => `Unlock · ${cost}`,
    unlockedOnLabel: (dateStr) => `Unlocked on ${dateStr}`,
    confirmModal: {
      title: "Unlock chicken breed",
      body: (cost) =>
        `Unlock this breed permanently for ${cost} credits? Once unlocked, it remains yours forever and is never charged again.`,
      currentBalanceLabel: "Current balance",
      costLabel: "Unlock cost",
      balanceAfterLabel: "Balance after",
      insufficientTitle: "Not enough credits",
      insufficientBody: (needed, available) =>
        `You need ${needed} credits to unlock this breed and currently have ${available}. You can earn 1 credit per completed voluntary rewarded ad.`,
      confirmCta: (cost) => `Unlock for ${cost} credits`,
      unlockingCta: "Unlocking...",
      getMoreCreditsCta: "Get credits",
      cancelCta: "Cancel",
    },
    creditsModal: {
      title: "Get free credits",
      subtitle:
        "Earn credits voluntarily by watching rewarded video ads without interrupting farm tasks.",
      currentBalanceLabel: "Your available balance",
      howItWorksTitle: "Voluntary rewarded ad",
      howItWorksBody: (reward) =>
        `You will receive exactly ${reward} ${reward === 1 ? "credit" : "credits"} upon completing the ad. Closing or cancelling early grants 0 credits.`,
      watchRewardedCta: (reward) =>
        `Watch ad & get ${reward} ${reward === 1 ? "credit" : "credits"}`,
      loadingAdCta: "Loading ad...",
      adReadyHint: "Ad ready to display fullscreen.",
      previewBannerTitle: "Available in the Android app",
      previewBannerBody:
        "You are using OILOAK in the web browser (PWA). Rewarded ads are available in the native OILOAK Android app; your collection and credit balance work without issues.",
      watchingTitle: "Ad in progress",
      watchingHint: (s) => `Complete viewing (${s}s) to earn +1 credit...`,
      completeNowHint: "Ad completed. Confirming reward...",
      cancelEarlyCta: "Close early (0 credits)",
      claimRewardCta: (reward) =>
        `Claim +${reward} ${reward === 1 ? "credit" : "credits"}`,
      rewardSuccessToast: (reward) =>
        reward === 1 ? "You earned 1 credit!" : `You earned ${reward} credits!`,
      dismissedEarlyMsg: "Closed before completion. No credits were granted.",
      noFillMsg: "No ads available right now. Please try again later",
      offlineMsg:
        "You are currently offline. Rewarded ads require an internet connection, while OILOAK keeps working offline.",
      consentRequiredMsg:
        "Please review privacy and consent options before requesting ads on this device.",
      consentReviewCta: "Review privacy options",
      privacyOptionsTitle: "Ad privacy",
      privacyOptionsSubtitle:
        "Manage your consent preferences for optional rewarded ads in OILOAK.",
      privacyOptionsCta: "Ad privacy options",
      privacyPolicyCta: "Privacy Policy",
      cooldownMsg: (s) => `No ads available right now. Try again in ${s}s.`,
      closeCta: "Close",
      termsNote:
        "Accumulated credits never expire, have no daily ad limit, and are usable only inside OILOAK.",
      preparingAdStatus: "Preparing ad...",
      adAvailableStatus: "Ad available",
      showingAdStatus: "Showing ad...",
      rewardReceivedTitle: "Reward received",
      loadErrorMsg: "Failed to load or show the ad. You can try again.",
      retryAdCta: "Try again",
    },
    demoAd: {
      testBadge: "Test Ad · AdMob Demo",
      unitLabel: "Test Ad Unit",
      rewardCountdown: (s) => `Reward in ${s}s`,
      rewardGrantedBanner: (r) => `Reward granted: +${r} ${r === 1 ? "credit" : "credits"}`,
      headline: "Google AdMob · Rewarded Test Ad",
      subheadline:
        "Official test rewarded ad simulation verifying +1 credit delivery strictly upon full completion.",
      installDemoBadge: "Official Test Creative",
      closeEarlyCta: "Skip / Close",
      closeCompletedCta: (r) => `Return to OILOAK (+${r} ${r === 1 ? "credit" : "credits"})`,
      exitConfirmTitle: "Close before finishing?",
      exitConfirmBody: "If you leave this test ad early, you will earn 0 credits.",
      keepWatchingCta: "Keep watching",
      exitLoseCta: "Exit (0 credits)",
    },
    historyModal: {
      title: "Credits history",
      subtitle: "Local ledger of added and spent credits.",
      emptyState: "No credit movements recorded yet.",
      balanceAfterLabel: (b) => `Balance: ${b}`,
      creditDeltaLabel: (d) => {
        const abs = Math.abs(d);
        const unit = abs === 1 ? "credit" : "credits";
        return `${d > 0 ? `+${d}` : d} ${unit}`;
      },
      reasons: {
        rewardedAd: "Rewarded ad",
        breedUnlock: (name) => `Unlocked ${name} hen`,
        welcomeBonus: "Initial welcome credits",
        backupRestore: "Backup restore",
        adjustment: "Balance adjustment",
      },
    },
    badgesSectionTitle: "Collection badges",
    badgeUnlockedToastTitle: "New badge unlocked!",
    badgeUnlockedToastBody: (name) => `You earned the permanent "${name}" badge.`,
    badgeLockedHint: (t) => `Unlock ${t} breeds`,
    badgeEarnedHint: "Badge earned",
    badges: {
      explorer: {
        name: "Explorer",
        subtitle: "First milestone in your breed album",
        thresholdText: "10 breeds",
      },
      expert: {
        name: "Expert",
        subtitle: "Deep knowledge of world breeds",
        thresholdText: "25 breeds",
      },
      poultry_master: {
        name: "Poultry Master",
        subtitle: "All 50 real chicken breeds unlocked",
        thresholdText: "50 breeds",
      },
    },
    dashboardCardTitle: "My Chicken Collection",
    dashboardCardCta: "Open album",
    collectionPricingHint: (cost, reward) =>
      `${cost} credits per breed unlock · +${reward} credit per completed ad`,
    dashboardHero: {
      title: "My Collection",
      discoveredCount: (unlocked, total) => `${unlocked} / ${total} hens discovered`,
      percentCompleted: (percent) => `${percent}% completed`,
      viewCollectionCta: "View my collection",
      remainingToDiscover: (remaining) =>
        remaining === 1
          ? "Only 1 breed left to complete your album"
          : `${remaining} breeds left to complete your album`,
      nextBadgeGoal: (remaining, badgeName) =>
        `${remaining} ${remaining === 1 ? "breed" : "breeds"} away from the ${badgeName} badge`,
      nearCategoryGoal: (remaining, categoryName) =>
        `Only ${remaining} left to finish "${categoryName}"`,
      halfwayMilestone: (percent) => `You've already completed ${percent}% of the album`,
      albumCompleted: "You unlocked all 50 real chicken breeds!",
      canUnlockNow: (count) =>
        count === 1
          ? "You have enough credits to unlock 1 breed right now"
          : `You can unlock ${count} breeds with your current credits`,
      creditsNeedMore: (needed) =>
        `${needed} more ${needed === 1 ? "credit" : "credits"} needed for your next unlock`,
      creditBalanceLabel: (balance) =>
        `${balance} ${balance === 1 ? "credit" : "credits"} available`,
      earnCreditCta: (reward) => `+${reward} credit`,
    },
    weeklyChallenge: {
      title: "Weekly challenge",
      subtitle: "Discover a new hen.",
      creditsProgress: (current, cost) => `${current}/${cost} credits.`,
      creditsAvailable: (balance) =>
        `${balance} ${balance === 1 ? "credit" : "credits"} available`,
      creditsMissing: (missing) =>
        `${missing} ${missing === 1 ? "credit" : "credits"} left to unlock a hen`,
      readyToUnlockHint: "You have enough credits to unlock a new hen now",
      daysRemaining: (days) =>
        days <= 1 ? "1 day remaining." : `${days} days remaining.`,
      lastDayHoursRemaining: (hours) =>
        hours <= 1
          ? "Last day · less than 1h left."
          : `Last day · ${hours}h left.`,
      cta: "Go to my collection",
      completedMessage:
        "Challenge completed! You discovered a new hen this week",
      allUnlockedMessage:
        "Album complete! You have discovered all 50 real chicken breeds",
      dismissReminderLabel: "Dismiss reminder",
    },
    collectionReminders: {
      sectionTitle: "Collection reminders",
      enableLabel: "Enable weekly reminders",
      enableHint:
        "Show reminders on Monday, Wednesday, Friday, and Sunday until you unlock a new hen that week.",
      timeLabel: "Reminder time",
      weekdaysLabel: "Active days (Mon, Wed, Fri, Sun)",
      dayNames: {
        monday: "Monday",
        wednesday: "Wednesday",
        friday: "Friday",
        sunday: "Sunday",
      },
      dayLetters: {
        monday: "M",
        wednesday: "W",
        friday: "F",
        sunday: "S",
      },
      messages: {
        monday:
          "New week in OILOAK! You have seven days to discover a new hen. Start your collection!",
        wednesday:
          "Your collection is waiting. Keep earning credits to discover new breeds.",
        friday:
          "Don't forget your weekly challenge! There is still time to discover a new hen.",
        sunday:
          "Last day! Discover a new hen before the week ends.",
      },
      notificationStatusTitle: "Browser notifications",
      statusGranted: "Allowed (active while OILOAK is open)",
      statusDenied:
        "Blocked in browser settings (in-app reminders will still appear)",
      statusDefault: "Not requested yet",
      statusUnavailable: "Unavailable in this browser (in-app reminders only)",
      permissionExplainTitle: "How these reminders work",
      permissionExplainBody:
        "Reminders stop immediately as soon as you discover a new hen during the week and never touch your credit rules.",
      requestPermissionCta: "Enable notifications",
      backgroundLimitationNote:
        "In this offline-first PWA without a remote push server, browser notifications can only fire while OILOAK is open; otherwise your reminder appears inside the dashboard when you return.",
    },
  },
  fr: {
    navTitle: "Ma collection",
    navShortTitle: "Collection",
    navSubtitle: "Album illustré de 50 races réelles",
    title: "Ma collection",
    inviteText:
      "Découvrez 50 races réelles de poules du monde entier, débloquez leurs fiches illustrées et complétez votre album.",
    unlockedLabel: "Débloquées",
    pendingLabel: "En attente",
    creditsLabel: "Crédits",
    creditsUnit: "crédits",
    creditsUnitSingular: "crédit",
    getCreditsCta: "Obtenir des crédits",
    watchAdInlineCta: (reward) =>
      `Voir une pub et gagner ${reward} ${reward === 1 ? "crédit" : "crédits"}`,
    historyCta: "Historique",
    unknownBreedTitle: "Race inconnue",
    unlockCostLabel: (cost) => `${cost} ${cost === 1 ? "crédit" : "crédits"}`,
    unlockHintText: "Déblocable avec des crédits",
    unlockTapCta: (cost) => `Débloquer · ${cost}`,
    unlockedOnLabel: (dateStr) => `Débloquée le ${dateStr}`,
    confirmModal: {
      title: "Débloquer cette poule",
      body: (cost) =>
        `Voulez-vous débloquer définitivement cette race pour ${cost} crédits ? Elle restera acquise pour toujours.`,
      currentBalanceLabel: "Solde actuel",
      costLabel: "Coût",
      balanceAfterLabel: "Solde après",
      insufficientTitle: "Crédits insuffisants",
      insufficientBody: (needed, available) =>
        `Il vous faut ${needed} crédits (vous en avez ${available}). Vous pouvez gagner 1 crédit par annonce récompensée complétée.`,
      confirmCta: (cost) => `Débloquer (${cost} crédits)`,
      unlockingCta: "Déblocage...",
      getMoreCreditsCta: "Obtenir des crédits",
      cancelCta: "Annuler",
    },
    creditsModal: {
      title: "Obtenir des crédits gratuits",
      subtitle:
        "Gagnez des crédits volontairement grâce aux annonces vidéo récompensées sans interrompre votre élevage.",
      currentBalanceLabel: "Votre solde disponible",
      howItWorksTitle: "Annonce récompensée volontaire",
      howItWorksBody: (reward) =>
        `Vous recevrez exactement ${reward} ${reward === 1 ? "crédit" : "crédits"} après visionnage complet. Une fermeture anticipée donne 0 crédit.`,
      watchRewardedCta: (reward) =>
        `Voir une pub et gagner ${reward} ${reward === 1 ? "crédit" : "crédits"}`,
      loadingAdCta: "Chargement de l'annonce...",
      adReadyHint: "Annonce prête à être affichée en plein écran.",
      previewBannerTitle: "Disponible dans l'application Android",
      previewBannerBody:
        "Vous utilisez OILOAK depuis le navigateur (PWA). Les annonces récompensées sont disponibles dans l'application Android OILOAK ; votre collection et votre solde restent accessibles sans erreur.",
      watchingTitle: "Annonce en cours",
      watchingHint: (s) => `Terminez le visionnage (${s} s) pour recevoir +1 crédit...`,
      completeNowHint: "Annonce terminée. Validation de la récompense...",
      cancelEarlyCta: "Fermer avant (0 crédit)",
      claimRewardCta: (reward) =>
        `Recevoir +${reward} ${reward === 1 ? "crédit" : "crédits"}`,
      rewardSuccessToast: (reward) =>
        reward === 1
          ? "Vous avez gagné 1 crédit !"
          : `Vous avez gagné ${reward} crédits !`,
      dismissedEarlyMsg: "Annonce fermée avant la fin. Aucun crédit attribué.",
      noFillMsg: "Aucune annonce disponible pour le moment. Réessayez plus tard",
      offlineMsg:
        "Aucune connexion Internet. Les annonces récompensées nécessitent une connexion, mais OILOAK continue de fonctionner hors ligne.",
      consentRequiredMsg:
        "Veuillez vérifier vos choix de confidentialité avant d'afficher des annonces.",
      consentReviewCta: "Gérer la confidentialité",
      privacyOptionsTitle: "Confidentialité des annonces",
      privacyOptionsSubtitle:
        "Gérez vos préférences de consentement pour les annonces récompensées dans OILOAK.",
      privacyOptionsCta: "Options de confidentialité",
      privacyPolicyCta: "Politique de confidentialité",
      cooldownMsg: (s) => `Aucune annonce disponible pour le moment ; réessayez dans ${s} s.`,
      closeCta: "Fermer",
      termsNote:
        "Les crédits n'expirent pas, n'ont pas de limite quotidienne et sont utilisables uniquement dans OILOAK.",
      preparingAdStatus: "Préparation de l'annonce...",
      adAvailableStatus: "Annonce disponible",
      showingAdStatus: "Affichage de l'annonce...",
      rewardReceivedTitle: "Récompense reçue",
      loadErrorMsg: "Erreur lors du chargement ou de l'affichage de l'annonce. Vous pouvez réessayer.",
      retryAdCta: "Réessayer",
    },
    demoAd: {
      testBadge: "Annonce test · AdMob Démo",
      unitLabel: "Unité de test",
      rewardCountdown: (s) => `Récompense dans ${s} s`,
      rewardGrantedBanner: (r) => `Récompense accordée : +${r} ${r === 1 ? "crédit" : "crédits"}`,
      headline: "Google AdMob · Rewarded Test Ad",
      subheadline:
        "Simulation officielle d'annonce récompensée test pour vérifier l'attribution de 1 crédit après visionnage complet.",
      installDemoBadge: "Annonce test officielle",
      closeEarlyCta: "Fermer",
      closeCompletedCta: (r) => `Revenir à OILOAK (+${r} ${r === 1 ? "crédit" : "crédits"})`,
      exitConfirmTitle: "Fermer avant la fin ?",
      exitConfirmBody: "Si vous quittez avant la fin, vous ne recevrez aucun crédit.",
      keepWatchingCta: "Continuer",
      exitLoseCta: "Quitter (0 crédit)",
    },
    historyModal: {
      title: "Historique des crédits",
      subtitle: "Suivi local des crédits ajoutés et dépensés.",
      emptyState: "Aucun mouvement enregistré pour le moment.",
      balanceAfterLabel: (b) => `Solde : ${b}`,
      creditDeltaLabel: (d) => {
        const abs = Math.abs(d);
        const unit = abs === 1 ? "crédit" : "crédits";
        return `${d > 0 ? `+${d}` : d} ${unit}`;
      },
      reasons: {
        rewardedAd: "Annonce récompensée",
        breedUnlock: (name) => `Déblocage de poule ${name}`,
        welcomeBonus: "Crédits de bienvenue",
        backupRestore: "Restauration de sauvegarde",
        adjustment: "Ajustement du solde",
      },
    },
    badgesSectionTitle: "Insignes de collection",
    badgeUnlockedToastTitle: "Nouvel insigne débloqué !",
    badgeUnlockedToastBody: (name) => `Vous avez obtenu l'insigne permanent « ${name} ».`,
    badgeLockedHint: (t) => `Débloquez ${t} poules`,
    badgeEarnedHint: "Insigne obtenu",
    badges: {
      explorer: {
        name: "Explorateur",
        subtitle: "Premières races de votre album",
        thresholdText: "10 poules",
      },
      expert: {
        name: "Expert",
        subtitle: "Grande maîtrise des races mondiales",
        thresholdText: "25 poules",
      },
      poultry_master: {
        name: "Maître avicole",
        subtitle: "Album complet de 50 races réelles",
        thresholdText: "50 poules",
      },
    },
    dashboardCardTitle: "Ma collection de poules",
    dashboardCardCta: "Ouvrir l'album",
    collectionPricingHint: (cost, reward) =>
      `${cost} crédits par race débloquée · +${reward} crédit par annonce complétée`,
    dashboardHero: {
      title: "Ma collection",
      discoveredCount: (unlocked, total) => `${unlocked} / ${total} poules découvertes`,
      percentCompleted: (percent) => `${percent} % complété`,
      viewCollectionCta: "Voir ma collection",
      remainingToDiscover: (remaining) =>
        remaining === 1
          ? "Plus qu'1 poule pour terminer votre album"
          : `Il vous reste ${remaining} poules à découvrir`,
      nextBadgeGoal: (remaining, badgeName) =>
        `À ${remaining} ${remaining === 1 ? "poule" : "poules"} de l'insigne ${badgeName}`,
      nearCategoryGoal: (remaining, categoryName) =>
        `Plus que ${remaining} pour compléter « ${categoryName} »`,
      halfwayMilestone: (percent) => `Vous avez déjà complété ${percent} % de l'album`,
      albumCompleted: "Vous avez découvert les 50 races réelles de poules !",
      canUnlockNow: (count) =>
        count === 1
          ? "Vous avez assez de crédits pour débloquer 1 poule"
          : `Vous pouvez débloquer ${count} poules avec vos crédits`,
      creditsNeedMore: (needed) =>
        `Il vous manque ${needed} ${needed === 1 ? "crédit" : "crédits"} pour le prochain déblocage`,
      creditBalanceLabel: (balance) =>
        `${balance} ${balance === 1 ? "crédit" : "crédits"} disponibles`,
      earnCreditCta: (reward) => `+${reward} crédit`,
    },
    weeklyChallenge: {
      title: "Défi hebdomadaire",
      subtitle: "Découvrez une nouvelle poule.",
      creditsProgress: (current, cost) => `${current}/${cost} crédits.`,
      creditsAvailable: (balance) =>
        `${balance} ${balance === 1 ? "crédit disponible" : "crédits disponibles"}`,
      creditsMissing: (missing) =>
        `Il vous manque ${missing} ${
          missing === 1 ? "crédit" : "crédits"
        } pour débloquer une poule`,
      readyToUnlockHint: "Vous avez assez de crédits pour débloquer une poule",
      daysRemaining: (days) =>
        days <= 1 ? "Il vous reste 1 jour." : `Il vous reste ${days} jours.`,
      lastDayHoursRemaining: (hours) =>
        hours <= 1
          ? "Dernier jour · moins d'1 h restante."
          : `Dernier jour · ${hours} h restantes.`,
      cta: "Voir ma collection",
      completedMessage:
        "Défi terminé ! Vous avez découvert une nouvelle poule cette semaine",
      allUnlockedMessage:
        "Album terminé ! Vous avez découvert les 50 races réelles de poules",
      dismissReminderLabel: "Fermer le rappel",
    },
    collectionReminders: {
      sectionTitle: "Rappels de collection",
      enableLabel: "Activer les rappels hebdomadaires",
      enableHint:
        "Affiche des rappels les lundi, mercredi, vendredi et dimanche tant qu'une nouvelle poule n'a pas été découverte.",
      timeLabel: "Heure du rappel",
      weekdaysLabel: "Jours actifs (L, M, V, D)",
      dayNames: {
        monday: "Lundi",
        wednesday: "Mercredi",
        friday: "Vendredi",
        sunday: "Dimanche",
      },
      dayLetters: {
        monday: "L",
        wednesday: "M",
        friday: "V",
        sunday: "D",
      },
      messages: {
        monday:
          "Nouvelle semaine dans OILOAK ! Vous avez sept jours pour découvrir une nouvelle poule. Commencez votre collection !",
        wednesday:
          "Votre collection vous attend. Continuez à réunir des crédits pour découvrir de nouvelles races.",
        friday:
          "N'oubliez pas votre défi hebdomadaire ! Vous avez encore le temps de découvrir une nouvelle poule.",
        sunday:
          "Dernier jour ! Découvrez une nouvelle poule avant la fin de la semaine.",
      },
      notificationStatusTitle: "Notifications du navigateur",
      statusGranted: "Autorisées (actives tant que OILOAK est ouverte)",
      statusDenied:
        "Bloquées dans le navigateur (les rappels restent visibles dans l'app)",
      statusDefault: "Pas encore demandées",
      statusUnavailable: "Indisponibles sur ce navigateur (rappels intégrés uniquement)",
      permissionExplainTitle: "Comment fonctionnent ces rappels ?",
      permissionExplainBody:
        "Les rappels s'arrêtent immédiatement dès qu'une nouvelle poule est débloquée pendant la semaine.",
      requestPermissionCta: "Activer les notifications",
      backgroundLimitationNote:
        "Dans cette PWA locale sans serveur push externe, les notifications navigateur ne peuvent s'afficher que lorsque OILOAK est ouverte ; sinon le rappel s'affiche dans l'application au retour.",
    },
  },
  eu: {
    navTitle: "Nire bilduma",
    navShortTitle: "Bilduma",
    navSubtitle: "50 benetako oilo arrazaren album ilustratua",
    title: "Nire bilduma",
    inviteText:
      "Ezagutu munduko 50 benetako oilo arraza, desblokeatu fitxa ilustratuak eta osatu zure hegazti-albuma.",
    unlockedLabel: "Desblokeatuak",
    pendingLabel: "Zain",
    creditsLabel: "Kredituak",
    creditsUnit: "kreditu",
    creditsUnitSingular: "kreditu",
    getCreditsCta: "Kredituak lortu",
    watchAdInlineCta: (reward) => `Iragarkia ikusi eta ${reward} kreditu lortu`,
    historyCta: "Historia",
    unknownBreedTitle: "Arraza ezezaguna",
    unlockCostLabel: (cost) => `${cost} kreditu`,
    unlockHintText: "Kredituekin desblokeagarria",
    unlockTapCta: (cost) => `Desblokeatu · ${cost}`,
    unlockedOnLabel: (dateStr) => `${dateStr}(e)an desblokeatua`,
    confirmModal: {
      title: "Oiloa desblokeatu",
      body: (cost) =>
        `Arraza hau betiko desblokeatu nahi duzu ${cost} kreditugatik? Ez zaizu berriro kobratuko.`,
      currentBalanceLabel: "Uneko saldoa",
      costLabel: "Desblokeatzeko kostua",
      balanceAfterLabel: "Ondorengo saldoa",
      insufficientTitle: "Ez duzu kreditu nahikorik",
      insufficientBody: (needed, available) =>
        `${needed} kreditu behar dituzu eta orain ${available} dituzu. Borondatezko iragarki bakoitzeko kreditu 1 lor dezakezu.`,
      confirmCta: (cost) => `${cost} kreditugatik desblokeatu`,
      unlockingCta: "Desblokeatzen...",
      getMoreCreditsCta: "Kredituak lortu",
      cancelCta: "Utzi",
    },
    creditsModal: {
      title: "Lortu kredituak doan",
      subtitle:
        "Lortu kredituak borondatez saritutako bideo-iragarkiekin, zure baserriko lana eten gabe.",
      currentBalanceLabel: "Zure saldo erabilgarria",
      howItWorksTitle: "Borondatezko saritutako iragarkia",
      howItWorksBody: (reward) =>
        `Iragarkia amaitzean zehazki ${reward} kreditu jasoko duzu. Lehenago ixten baduzu, 0 kreditu.`,
      watchRewardedCta: (reward) => `Iragarkia ikusi eta ${reward} kreditu lortu`,
      loadingAdCta: "Iragarkia kargatzen...",
      adReadyHint: "Iragarkia pantaila osoan erakusteko prest.",
      previewBannerTitle: "Android aplikazioan eskuragarri",
      previewBannerBody:
        "OILOAK nabigatzailetik (PWA) erabiltzen ari zara. Saritutako iragarkiak OILOAKen Android aplikazioan daude eskuragarri; zure bildumak eta saldoak errorerik gabe jarraitzen dute.",
      watchingTitle: "Iragarkia martxan",
      watchingHint: (s) => `Osatu ikustaldia (${s} s) +1 kreditu jasotzeko...`,
      completeNowHint: "Iragarkia osatuta. Saria balioztatzen...",
      cancelEarlyCta: "Lehenago itxi (0 kreditu)",
      claimRewardCta: (reward) => `Jaso +${reward} kreditu`,
      rewardSuccessToast: (reward) =>
        reward === 1 ? "Kreditu 1 lortu duzu!" : `${reward} kreditu lortu dituzu!`,
      dismissedEarlyMsg: "Amaitu aurretik itxi duzu. Ez da krediturik gehitu.",
      noFillMsg: "Une honetan ez dago iragarkirik eskuragarri. Saiatu geroago",
      offlineMsg:
        "Ez dago Interneteko konexiorik. Saritutako iragarkiek konexioa behar dute, baina OILOAKek lineaz kanpo jarraitzen du.",
      consentRequiredMsg:
        "Iragarkiak eskatu aurretik pribatutasun- eta baimen-aukerak berrikusi behar dituzu.",
      consentReviewCta: "Pribatutasun-aukerak berrikusi",
      privacyOptionsTitle: "Iragarkien pribatutasuna",
      privacyOptionsSubtitle:
        "Kudeatu OILOAKeko saritutako iragarkietarako baimen-lehentasunak.",
      privacyOptionsCta: "Pribatutasun-aukerak",
      privacyPolicyCta: "Pribatutasun-politika",
      cooldownMsg: (s) => `Une honetan ez dago iragarkirik eskuragarri; saiatu ${s} s barru.`,
      closeCta: "Itxi",
      termsNote:
        "Kredituak ez dira iraungitzen, ez dute eguneroko mugarik eta OILOAK barruan soilik erabiltzen dira.",
      preparingAdStatus: "Iragarkia prestatzen...",
      adAvailableStatus: "Iragarkia eskuragarri",
      showingAdStatus: "Iragarkia erakusten...",
      rewardReceivedTitle: "Saria jasota",
      loadErrorMsg: "Errorea iragarkia kargatzean edo erakustean. Berriro saia zaitezke.",
      retryAdCta: "Saiatu berriro",
    },
    demoAd: {
      testBadge: "Proba-iragarkia · AdMob Demo",
      unitLabel: "Proba-unitatea",
      rewardCountdown: (s) => `Saria ${s} s barru`,
      rewardGrantedBanner: (r) => `Saria emanda: +${r} kreditu`,
      headline: "Google AdMob · Rewarded Test Ad",
      subheadline:
        "Proba-iragarki sarituaren simulazio ofiziala, ikustaldia osatzean kreditu 1 ematen dela egiaztatzeko.",
      installDemoBadge: "Proba ofiziala",
      closeEarlyCta: "Itxi",
      closeCompletedCta: (r) => `Itzuli OILOAKera (+${r} kreditu)`,
      exitConfirmTitle: "Amaitu aurretik itxi?",
      exitConfirmBody: "Lehenago ateratzen bazara, ez duzu krediturik jasoko.",
      keepWatchingCta: "Jarraitu ikusten",
      exitLoseCta: "Irten (0 kreditu)",
    },
    historyModal: {
      title: "Kredituen historia",
      subtitle: "Gehitutako eta gastatutako kredituen erregistro lokala.",
      emptyState: "Oraindik ez dago mugimendurik erregistratuta.",
      balanceAfterLabel: (b) => `Saldoa: ${b}`,
      creditDeltaLabel: (d) => `${d > 0 ? `+${d}` : d} kreditu`,
      reasons: {
        rewardedAd: "Saritutako iragarkia",
        breedUnlock: (name) => `${name} oiloa desblokeatzea`,
        welcomeBonus: "Hasierako kredituak",
        backupRestore: "Segurtasun-kopia leheneratzea",
        adjustment: "Saldo-doikuntza",
      },
    },
    badgesSectionTitle: "Bildumako intsigniak",
    badgeUnlockedToastTitle: "Intsignia berria lortuta!",
    badgeUnlockedToastBody: (name) => `«${name}» intsignia iraunkorra lortu duzu.`,
    badgeLockedHint: (t) => `Desblokeatu ${t} oilo`,
    badgeEarnedHint: "Intsignia lortua",
    badges: {
      explorer: {
        name: "Esploratzailea",
        subtitle: "Bildumako lehen urratsak",
        thresholdText: "10 oilo",
      },
      expert: {
        name: "Aditua",
        subtitle: "Munduko arrazen ezagutza zabala",
        thresholdText: "25 oilo",
      },
      poultry_master: {
        name: "Hegazti-maisua",
        subtitle: "50 benetako arrazaren bilduma osoa",
        thresholdText: "50 oilo",
      },
    },
    dashboardCardTitle: "Nire oilo bilduma",
    dashboardCardCta: "Ireki albuma",
    collectionPricingHint: (cost, reward) =>
      `Oilo bakoitza ${cost} kreditu · Osatutako iragarki bakoitzak +${reward}`,
    dashboardHero: {
      title: "Nire bilduma",
      discoveredCount: (unlocked, total) => `${unlocked} / ${total} oilo aurkituta`,
      percentCompleted: (percent) => `% ${percent} osatuta`,
      viewCollectionCta: "Ikusi nire bilduma",
      remainingToDiscover: (remaining) =>
        remaining === 1
          ? "Oilo 1 baino ez zaizu falta albuma osatzeko"
          : `${remaining} oilo falta zaizkizu albuma osatzeko`,
      nextBadgeGoal: (remaining, badgeName) =>
        `${remaining} oilora duzu ${badgeName} intsignia`,
      nearCategoryGoal: (remaining, categoryName) =>
        `${remaining} baino ez dira falta «${categoryName}» osatzeko`,
      halfwayMilestone: (percent) => `Albumaren % ${percent} osatuta duzu jada`,
      albumCompleted: "50 benetako oilo arrazak aurkitu dituzu!",
      canUnlockNow: (count) =>
        count === 1
          ? "Oilo 1 desblokeatzeko adina kreditu dituzu"
          : `${count} oilo desblokea ditzakezu zure kredituekin`,
      creditsNeedMore: (needed) =>
        `${needed} kreditu falta zaizkizu hurrengo desblokeorako`,
      creditBalanceLabel: (balance) => `${balance} kreditu erabilgarri`,
      earnCreditCta: (reward) => `+${reward} kreditu`,
    },
    weeklyChallenge: {
      title: "Asteroko erronka",
      subtitle: "Aurkitu oilo berri bat.",
      creditsProgress: (current, cost) => `${current}/${cost} kreditu.`,
      creditsAvailable: (balance) => `${balance} kreditu erabilgarri`,
      creditsMissing: (missing) =>
        `${missing} kreditu falta zaizkizu oilo bat desblokeatzeko`,
      readyToUnlockHint: "Oilo bat desblokeatzeko adina kreditu dituzu dagoeneko",
      daysRemaining: (days) =>
        days <= 1 ? "Egun 1 geratzen zaizu." : `${days} egun geratzen zaizkizu.`,
      lastDayHoursRemaining: (hours) =>
        hours <= 1
          ? "Azken eguna · ordu 1 baino gutxiago."
          : `Azken eguna · ${hours} h geratzen dira.`,
      cta: "Joan nire bildumara",
      completedMessage:
        "Erronka osatuta! Aste honetan oilo berri bat aurkitu duzu",
      allUnlockedMessage:
        "Albuma osatuta! 50 benetako oilo arrazak aurkitu dituzu",
      dismissReminderLabel: "Itxi abisua",
    },
    collectionReminders: {
      sectionTitle: "Bildumako abisuak",
      enableLabel: "Asteroko abisuak aktibatu",
      enableHint:
        "Jaso abisuak astelehen, asteazken, ostiral eta igandeetan astean oilo berri bat lortu arte.",
      timeLabel: "Abisuaren ordua",
      weekdaysLabel: "Egun aktiboak (Al, Az, Or, Ig)",
      dayNames: {
        monday: "Astelehena",
        wednesday: "Asteazkena",
        friday: "Ostirala",
        sunday: "Igandea",
      },
      dayLetters: {
        monday: "Al",
        wednesday: "Az",
        friday: "Or",
        sunday: "Ig",
      },
      messages: {
        monday:
          "Aste berria OILOAKen! Zazpi egun dituzu oilo berri bat aurkitzeko. Hasi zure bilduma!",
        wednesday:
          "Zure bilduma zain dago. Jarraitu kredituak biltzen arraza berriak aurkitzeko.",
        friday:
          "Ez ahaztu zure asteroko erronka! Oraindik baduzu denbora oilo berri bat aurkitzeko.",
        sunday:
          "Azken eguna! Aurkitu oilo berri bat astea amaitu baino lehen.",
      },
      notificationStatusTitle: "Nabigatzaileko jakinarazpenak",
      statusGranted: "Baimenduta (OILOAK irekita dagoen bitartean)",
      statusDenied:
        "Nabigatzailean blokeatuta (abisuak aplikazio barruan agertuko dira)",
      statusDefault: "Oraindik eskatu gabe",
      statusUnavailable: "Ez daude erabilgarri (aplikazio barruko abisuak soilik)",
      permissionExplainTitle: "Nola funtzionatzen dute abisu hauek?",
      permissionExplainBody:
        "Astean oilo berri bat aurkitzen duzun unean bertan gelditzen dira abisuak.",
      requestPermissionCta: "Jakinarazpenak aktibatu",
      backgroundLimitationNote:
        "Push zerbitzaririk gabeko PWA honetan, sistema-jakinarazpenak OILOAK irekita dagoenean bakarrik agertzen dira; itxita badago, itzultzean ikusiko duzu abisua aplikazioan.",
    },
  },
  pt: {
    navTitle: "A minha coleção",
    navShortTitle: "Coleção",
    navSubtitle: "Álbum ilustrado de 50 raças reais",
    title: "A minha coleção",
    inviteText:
      "Descubra as 50 raças reais de galinhas do mundo, desbloqueie as suas fichas ilustradas e complete o seu álbum avícola.",
    unlockedLabel: "Desbloqueadas",
    pendingLabel: "Pendentes",
    creditsLabel: "Créditos",
    creditsUnit: "créditos",
    creditsUnitSingular: "crédito",
    getCreditsCta: "Obter créditos",
    watchAdInlineCta: (reward) =>
      `Ver anúncio e ganhar ${reward} ${reward === 1 ? "crédito" : "créditos"}`,
    historyCta: "Histórico",
    unknownBreedTitle: "Raça desconhecida",
    unlockCostLabel: (cost) => `${cost} ${cost === 1 ? "crédito" : "créditos"}`,
    unlockHintText: "Desbloqueável com créditos",
    unlockTapCta: (cost) => `Desbloquear · ${cost}`,
    unlockedOnLabel: (dateStr) => `Descoberta em ${dateStr}`,
    confirmModal: {
      title: "Desbloquear galinha",
      body: (cost) =>
        `Quer desbloquear esta raça permanentemente por ${cost} créditos? Nunca voltará a ser cobrada.`,
      currentBalanceLabel: "Saldo atual",
      costLabel: "Custo do desbloqueio",
      balanceAfterLabel: "Saldo restante",
      insufficientTitle: "Créditos insuficientes",
      insufficientBody: (needed, available) =>
        `Precisa de ${needed} créditos para desbloquear esta galinha e tem ${available}. Pode obter 1 crédito por cada anúncio premiado concluído.`,
      confirmCta: (cost) => `Desbloquear por ${cost} créditos`,
      unlockingCta: "A desbloquear...",
      getMoreCreditsCta: "Obter créditos",
      cancelCta: "Cancelar",
    },
    creditsModal: {
      title: "Obter créditos grátis",
      subtitle:
        "Ganhe créditos voluntariamente vendo anúncios de vídeo premiados sem interromper a quinta.",
      currentBalanceLabel: "O seu saldo disponível",
      howItWorksTitle: "Anúncio premiado voluntário",
      howItWorksBody: (reward) =>
        `Receberá exatamente ${reward} ${reward === 1 ? "crédito" : "créditos"} ao concluir o anúncio. Se fechar antes do fim, recebe 0 créditos.`,
      watchRewardedCta: (reward) =>
        `Ver anúncio e ganhar ${reward} ${reward === 1 ? "crédito" : "créditos"}`,
      loadingAdCta: "A carregar anúncio...",
      adReadyHint: "Anúncio pronto para mostrar em ecrã inteiro.",
      previewBannerTitle: "Disponível na aplicação Android",
      previewBannerBody:
        "Está a usar o OILOAK no navegador (PWA). Os anúncios premiados da AdMob estão disponíveis na aplicação Android do OILOAK; a sua coleção e saldo funcionam sem erros.",
      watchingTitle: "Anúncio em curso",
      watchingHint: (s) => `Conclua a visualização (${s}s) para receber +1 crédito...`,
      completeNowHint: "Anúncio concluído. A validar recompensa...",
      cancelEarlyCta: "Fechar antes (0 créditos)",
      claimRewardCta: (reward) =>
        `Receber +${reward} ${reward === 1 ? "crédito" : "créditos"}`,
      rewardSuccessToast: (reward) =>
        reward === 1 ? "Ganhou 1 crédito!" : `Ganhou ${reward} créditos!`,
      dismissedEarlyMsg: "Fechou antes de terminar. Nenhum crédito foi atribuído.",
      noFillMsg: "Não há anúncios disponíveis neste momento. Tente novamente mais tarde",
      offlineMsg:
        "Sem ligação à internet neste momento. Os anúncios premiados requerem ligação, mas pode continuar a usar o OILOAK.",
      consentRequiredMsg:
        "Reverta as preferências de privacidade antes de solicitar anúncios neste dispositivo.",
      consentReviewCta: "Rever opções de privacidade",
      privacyOptionsTitle: "Privacidade de anúncios",
      privacyOptionsSubtitle:
        "Gerir as preferências de consentimento para anúncios premiados no OILOAK.",
      privacyOptionsCta: "Opções de privacidade",
      privacyPolicyCta: "Política de privacidade",
      cooldownMsg: (s) => `Sem anúncios disponíveis neste momento; tente novamente em ${s}s.`,
      closeCta: "Fechar",
      termsNote:
        "Os créditos não expiram, não têm limite diário e só podem ser usados no OILOAK.",
      preparingAdStatus: "A preparar anúncio...",
      adAvailableStatus: "Anúncio disponível",
      showingAdStatus: "A mostrar anúncio...",
      rewardReceivedTitle: "Recompensa recebida",
      loadErrorMsg: "Erro ao carregar ou mostrar o anúncio. Pode tentar novamente.",
      retryAdCta: "Tentar novamente",
    },
    demoAd: {
      testBadge: "Anúncio de teste · AdMob Demo",
      unitLabel: "Unidade de teste",
      rewardCountdown: (s) => `Recompensa em ${s}s`,
      rewardGrantedBanner: (r) => `Recompensa atribuída: +${r} ${r === 1 ? "crédito" : "créditos"}`,
      headline: "Google AdMob · Rewarded Test Ad",
      subheadline:
        "Simulação oficial de anúncio premiado de teste para validar a entrega de 1 crédito após visualização completa.",
      installDemoBadge: "Anúncio de teste oficial",
      closeEarlyCta: "Fechar",
      closeCompletedCta: (r) => `Voltar ao OILOAK (+${r} ${r === 1 ? "crédito" : "créditos"})`,
      exitConfirmTitle: "Fechar antes de terminar?",
      exitConfirmBody: "Se sair agora do anúncio de teste, não receberá 1 crédito.",
      keepWatchingCta: "Continuar a ver",
      exitLoseCta: "Sair (0 créditos)",
    },
    historyModal: {
      title: "Histórico de créditos",
      subtitle: "Registo local de créditos adicionados e descontados.",
      emptyState: "Ainda não existem movimentos registados.",
      balanceAfterLabel: (b) => `Saldo: ${b}`,
      creditDeltaLabel: (d) => {
        const abs = Math.abs(d);
        const unit = abs === 1 ? "crédito" : "créditos";
        return `${d > 0 ? `+${d}` : d} ${unit}`;
      },
      reasons: {
        rewardedAd: "Anúncio premiado",
        breedUnlock: (name) => `Desbloqueio de galinha ${name}`,
        welcomeBonus: "Créditos iniciais de boas-vindas",
        backupRestore: "Restauro de cópia de segurança",
        adjustment: "Ajuste de saldo",
      },
    },
    badgesSectionTitle: "Insígnias da coleção",
    badgeUnlockedToastTitle: "Nova insígnia desbloqueada!",
    badgeUnlockedToastBody: (name) => `Conquistou a insígnia permanente «${name}».`,
    badgeLockedHint: (t) => `Desbloqueie ${t} galinhas`,
    badgeEarnedHint: "Insígnia obtida",
    badges: {
      explorer: {
        name: "Explorador",
        subtitle: "Primeiros passos no álbum avícola",
        thresholdText: "10 galinhas",
      },
      expert: {
        name: "Especialista",
        subtitle: "Grande domínio de raças mundiais",
        thresholdText: "25 galinhas",
      },
      poultry_master: {
        name: "Mestre avícola",
        subtitle: "Coleção completa de 50 raças reais",
        thresholdText: "50 galinhas",
      },
    },
    dashboardCardTitle: "A minha coleção de galinhas",
    dashboardCardCta: "Abrir álbum",
    collectionPricingHint: (cost, reward) =>
      `Cada galinha custa ${cost} créditos · Cada anúncio concluído dá +${reward}`,
    dashboardHero: {
      title: "A minha coleção",
      discoveredCount: (unlocked, total) => `${unlocked} / ${total} galinhas descobertas`,
      percentCompleted: (percent) => `${percent}% concluído`,
      viewCollectionCta: "Ver a minha coleção",
      remainingToDiscover: (remaining) =>
        remaining === 1
          ? "Falta apenas 1 galinha para completar o álbum"
          : `Faltam ${remaining} galinhas para completar o álbum`,
      nextBadgeGoal: (remaining, badgeName) =>
        `A ${remaining} ${remaining === 1 ? "galinha" : "galinhas"} da insígnia ${badgeName}`,
      nearCategoryGoal: (remaining, categoryName) =>
        `Faltam apenas ${remaining} para concluir «${categoryName}»`,
      halfwayMilestone: (percent) => `Já completou ${percent}% do álbum`,
      albumCompleted: "Descobriu todas as 50 raças reais de galinhas!",
      canUnlockNow: (count) =>
        count === 1
          ? "Tem créditos suficientes para desbloquear 1 galinha"
          : `Pode desbloquear ${count} galinhas com os seus créditos`,
      creditsNeedMore: (needed) =>
        `Faltam ${needed} ${needed === 1 ? "crédito" : "créditos"} para o próximo desbloqueio`,
      creditBalanceLabel: (balance) =>
        `${balance} ${balance === 1 ? "crédito" : "créditos"} disponíveis`,
      earnCreditCta: (reward) => `+${reward} crédito`,
    },
    weeklyChallenge: {
      title: "Desafio semanal",
      subtitle: "Descubra uma nova galinha.",
      creditsProgress: (current, cost) => `${current}/${cost} créditos.`,
      creditsAvailable: (balance) =>
        `${balance} ${balance === 1 ? "crédito disponível" : "créditos disponíveis"}`,
      creditsMissing: (missing) =>
        `Faltam ${missing} ${
          missing === 1 ? "crédito" : "créditos"
        } para desbloquear uma galinha`,
      readyToUnlockHint: "Já tem créditos suficientes para desbloquear uma galinha",
      daysRemaining: (days) =>
        days <= 1 ? "Falta 1 dia." : `Faltam ${days} dias.`,
      lastDayHoursRemaining: (hours) =>
        hours <= 1
          ? "Último dia · falta menos de 1 h."
          : `Último dia · faltam ${hours} h.`,
      cta: "Ir para a minha coleção",
      completedMessage:
        "Desafio concluído! Descobriu uma nova galinha esta semana",
      allUnlockedMessage:
        "Álbum completo! Descobriu todas as 50 raças reais de galinhas",
      dismissReminderLabel: "Fechar lembrete",
    },
    collectionReminders: {
      sectionTitle: "Lembretes da coleção",
      enableLabel: "Ativar lembretes semanais",
      enableHint:
        "Mostra avisos à segunda, quarta, sexta e domingo até descobrir uma nova galinha na semana.",
      timeLabel: "Hora do lembrete",
      weekdaysLabel: "Dias ativos (Seg, Qua, Sex, Dom)",
      dayNames: {
        monday: "Segunda",
        wednesday: "Quarta",
        friday: "Sexta",
        sunday: "Domingo",
      },
      dayLetters: {
        monday: "S",
        wednesday: "Q",
        friday: "S",
        sunday: "D",
      },
      messages: {
        monday:
          "Nova semana no OILOAK! Tem sete dias para descobrir uma nova galinha. Comece a sua coleção!",
        wednesday:
          "A sua coleção espera por si. Continue a juntar créditos para descobrir novas raças.",
        friday:
          "Não se esqueça do seu desafio semanal! Ainda tem tempo para descobrir uma nova galinha.",
        sunday:
          "Último dia! Descubra uma nova galinha antes do fim da semana.",
      },
      notificationStatusTitle: "Notificações do navegador",
      statusGranted: "Permitidas (ativas enquanto o OILOAK estiver aberto)",
      statusDenied:
        "Bloqueadas no navegador (os lembretes continuam visíveis na app)",
      statusDefault: "Ainda não solicitadas",
      statusUnavailable: "Indisponíveis neste navegador (apenas avisos na app)",
      permissionExplainTitle: "Como funcionam estes lembretes?",
      permissionExplainBody:
        "Os lembretes param imediatamente assim que desbloquear uma nova galinha durante a semana.",
      requestPermissionCta: "Ativar notificações",
      backgroundLimitationNote:
        "Nesta PWA offline sem servidor push externo, as notificações do navegador só disparam com o OILOAK aberto; caso contrário, o aviso aparece no painel ao voltar.",
    },
  },
};

export function getCollectionCopy(locale: SupportedLocale): CollectionCopyPack {
  return COLLECTION_COPY[locale] ?? COLLECTION_COPY.es;
}
