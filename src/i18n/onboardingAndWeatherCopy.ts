import type { SupportedLocale } from "../core/models";

export type WeatherConditionKind =
  | "clear"
  | "partly_cloudy"
  | "cloudy"
  | "rain"
  | "heavy_rain"
  | "storm"
  | "snow"
  | "fog";

export type WelcomeSlideId =
  | "welcome"
  | "eggs"
  | "hens"
  | "sales"
  | "weather"
  | "modules"
  | "display_size"
  | "collection"
  | "start";

export interface WelcomeSlideCopy {
  id: WelcomeSlideId;
  badge: string;
  title: string;
  description: string;
  bullets: string[];
}

export interface OnboardingAndWeatherCopy {
  welcome: {
    skipCta: string;
    prevCta: string;
    nextCta: string;
    startCta: string;
    closeReplayCta: string;
    stepOf: (step: number, total: number) => string;
    settingsCardTitle: string;
    settingsCardSubtitle: string;
    settingsOpenButton: string;
    slides: WelcomeSlideCopy[];
  };
  weather: {
    moduleTitle: string;
    compactLabel: string;
    expandedLabel: string;
    formatSectionTitle: string;
    formatOptions: {
      auto: string;
      compact: string;
      expanded: string;
    };
    setupTitle: string;
    setupBody: string;
    useAutoLocationCta: string;
    chooseManualCityCta: string;
    changeLocationCta: string;
    refreshCta: string;
    refreshingLabel: string;
    maxTempLabel: string;
    minTempLabel: string;
    rainProbLabel: string;
    windLabel: string;
    upcomingDaysTitle: string;
    lastUpdatedLabel: (timeText: string) => string;
    offlineUsingCache: string;
    offlineNoCache: string;
    staleWarning: string;
    fetchErrorTitle: string;
    fetchErrorFallback: string;
    missingKeyNotice: string;
    retryCta: string;
    attributionLabel: (providerName: string) => string;
    conditions: Record<WeatherConditionKind, string>;
    locationModal: {
      title: string;
      autoSectionTitle: string;
      autoExplanation: string;
      requestAutoCta: string;
      locatingLabel: string;
      permissionDeniedNotice: string;
      manualSectionTitle: string;
      searchPlaceholder: string;
      searchButton: string;
      searchingLabel: string;
      noResults: string;
      searchRequiresKeyNote: string;
      manualCoordsToggle: string;
      manualCoordsTitle: string;
      manualLocalityLabel: string;
      manualLatLabel: string;
      manualLonLabel: string;
      saveManualCoordsCta: string;
      invalidCoordsError: string;
      activeLocationLabel: string;
      autoTag: string;
      manualTag: string;
      doneCta: string;
    };
  };
}

export const ONBOARDING_AND_WEATHER_COPY: Record<SupportedLocale, OnboardingAndWeatherCopy> = {
  es: {
    welcome: {
      skipCta: "Saltar",
      prevCta: "Anterior",
      nextCta: "Siguiente",
      startCta: "Empezar a usar OILOAK",
      closeReplayCta: "Volver a OILOAK",
      stepOf: (step, total) => `Paso ${step} de ${total}`,
      settingsCardTitle: "Guía de bienvenida",
      settingsCardSubtitle: "Repasa las pantallas iniciales de OILOAK sin modificar tus datos ni ajustes.",
      settingsOpenButton: "Ver guía de bienvenida",
      slides: [
        {
          id: "welcome",
          badge: "Bienvenido a OILOAK",
          title: "¡Bienvenido a OILOAK!",
          description:
            "Todo lo que necesitas para cuidar tu gallinero y organizar tu producción de huevos, en un solo lugar.",
          bullets: [
            "Pensado para granjas familiares, pequeños corrales y puesta diaria.",
            "Funciona sin conexión para apuntar datos en cualquier momento.",
            "Personaliza tu pantalla de inicio según lo que uses cada día.",
          ],
        },
        {
          id: "eggs",
          badge: "Controla tus huevos",
          title: "Cada huevo cuenta",
          description: "Lleva la puesta al día con claridad y sin olvidar ningún día.",
          bullets: [
            "Registrar las recogidas diarias en segundos.",
            "Consultar el historial de puesta por semanas y calendario.",
            "Controlar las existencias disponibles, autoconsumo y roturas.",
            "Registrar recogidas de días anteriores con fecha real.",
          ],
        },
        {
          id: "hens",
          badge: "Cuida de tus gallinas",
          title: "Tu gallinero, bajo control",
          description: "Organiza tus gallineros, grupos de aves y cuidados diarios.",
          bullets: [
            "Gestionar gallinas y grupos por gallinero.",
            "Registrar información de salud, tratamientos y botiquín.",
            "Controlar alimentación, agua y consumo del corral.",
            "Consultar toda la información del gallinero al instante.",
          ],
        },
        {
          id: "sales",
          badge: "Organiza tus ventas",
          title: "Tus huevos, tus clientes",
          description: "Ordena encargos, entregas semanales y cuentas sin papeles sueltos.",
          bullets: [
            "Registrar clientes habituales y compradores.",
            "Apuntar pedidos en pocos toques.",
            "Controlar entregas, cobros y saldos pendientes.",
            "Consultar ingresos, gastos y estadísticas reales.",
          ],
        },
        {
          id: "weather",
          badge: "Consulta el tiempo",
          title: "Prepárate para cada día",
          description: "Anticípate al calor, la lluvia o el frío directamente desde el inicio.",
          bullets: [
            "Consultar el tiempo actual de tu zona.",
            "Revisar temperaturas máxima/mínima y probabilidad de lluvia.",
            "Conocer la previsión de los próximos días.",
            "Organizar mejor las tareas y cuidados del gallinero.",
          ],
        },
        {
          id: "modules",
          badge: "Menú modular",
          title: "Tu inicio, a tu medida",
          description:
            "Activa, oculta y ordena los módulos de la app según lo que necesites en tu día a día.",
          bullets: [
            "Accede a todas las secciones desde el botón Módulos de la barra inferior.",
            "Elige qué tarjetas mostrar u ocultar en la pantalla de inicio.",
            "Reordena los módulos o cambia entre vista simple y completa.",
            "Mantén siempre a mano el reto semanal y la colección de gallinas.",
          ],
        },
        {
          id: "display_size",
          badge: "Tamaño de la app",
          title: "Elige el tamaño ideal",
          description:
            "Adapta textos, botones, iconos y tarjetas con cuatro tamaños: S, M, L y XL.",
          bullets: [
            "Pruébalo aquí mismo: el cambio se aplica al instante y se guarda en tu dispositivo.",
            "Puedes volver a cambiarlo cuando quieras en Ajustes → Tamaño de interfaz.",
          ],
        },
        {
          id: "collection",
          badge: "Descubre las gallinas",
          title: "¡Colecciona tus gallinas!",
          description: "Explora el álbum de OILOAK y amplía tu colección poco a poco.",
          bullets: [
            "Descubrir 50 razas de gallinas coleccionables ilustradas.",
            "Desbloquear cartas e insignias en tu álbum.",
            "Conseguir créditos viendo anuncios bonificados cuando quieras.",
            "Completar la colección y sus retos semanales.",
          ],
        },
        {
          id: "start",
          badge: "Listo para empezar",
          title: "Todo preparado para empezar",
          description:
            "No necesitas configurarlo todo ahora. Empieza registrando tus primeras recogidas y descubre OILOAK poco a poco.",
          bullets: [
            "Puedes volver a ver esta guía cuando quieras desde Ajustes.",
            "Tus datos se guardan localmente en tu dispositivo.",
          ],
        },
      ],
    },
    weather: {
      moduleTitle: "El tiempo en tu corral",
      compactLabel: "Compacto",
      expandedLabel: "Ampliado",
      formatSectionTitle: "Vista del tiempo en inicio",
      formatOptions: {
        auto: "Seguir panel",
        compact: "Compacto",
        expanded: "Ampliado",
      },
      setupTitle: "Configura tu ubicación",
      setupBody:
        "Elige detección aproximada automática o busca tu localidad manualmente para ver la previsión diaria del corral.",
      useAutoLocationCta: "Usar mi ubicación",
      chooseManualCityCta: "Buscar localidad",
      changeLocationCta: "Cambiar zona",
      refreshCta: "Actualizar",
      refreshingLabel: "Actualizando...",
      maxTempLabel: "Máx",
      minTempLabel: "Mín",
      rainProbLabel: "Lluvia",
      windLabel: "Viento",
      upcomingDaysTitle: "Próximos días",
      lastUpdatedLabel: (timeText) => `Última actualización: ${timeText}`,
      offlineUsingCache: "Sin conexión · Mostrando última previsión guardada",
      offlineNoCache: "Sin conexión y sin previsión guardada para esta zona todavía.",
      staleWarning: "Previsión antigua · Conéctate y actualiza cuando puedas.",
      fetchErrorTitle: "No se pudo actualizar el tiempo",
      fetchErrorFallback: "Comprueba tu conexión o vuelve a intentarlo más tarde.",
      missingKeyNotice:
        "Para activar la previsión web y la búsqueda de ciudades añade tu clave gratuita de OpenWeatherMap (VITE_OPENWEATHER_API_KEY) en .env.",
      retryCta: "Reintentar",
      attributionLabel: (provider) => `Previsión: ${provider}`,
      conditions: {
        clear: "Despejado",
        partly_cloudy: "Poco nuboso",
        cloudy: "Nublado",
        rain: "Lluvia",
        heavy_rain: "Lluvia fuerte",
        storm: "Tormenta",
        snow: "Nieve",
        fog: "Niebla",
      },
      locationModal: {
        title: "Ubicación meteorológica",
        autoSectionTitle: "Ubicación aproximada automática",
        autoExplanation:
          "OILOAK solo consulta tu ubicación aproximada cuando la solicitas aquí para mostrar el tiempo de tu zona. Puedes elegir una ciudad manualmente si lo prefieres.",
        requestAutoCta: "Detectar mi zona ahora",
        locatingLabel: "Obteniendo ubicación aproximada...",
        permissionDeniedNotice:
          "Permiso de ubicación no concedido. No pasa nada: busca o introduce tu localidad abajo para ver el tiempo igualmente.",
        manualSectionTitle: "Buscar localidad manualmente",
        searchPlaceholder: "Ej.: Segovia, Bilbao, Toledo...",
        searchButton: "Buscar",
        searchingLabel: "Buscando localidades...",
        noResults: "No encontramos localidades con ese nombre. Prueba con otra población cercana.",
        searchRequiresKeyNote:
          "La búsqueda por nombre utiliza OpenWeather Geocoding (VITE_OPENWEATHER_API_KEY). También puedes guardar una ubicación manual con coordenadas abajo.",
        manualCoordsToggle: "Introducir ubicación por coordenadas",
        manualCoordsTitle: "Localidad manual (latitud y longitud)",
        manualLocalityLabel: "Nombre de la zona o pueblo",
        manualLatLabel: "Latitud",
        manualLonLabel: "Longitud",
        saveManualCoordsCta: "Guardar ubicación",
        invalidCoordsError: "Introduce un nombre y coordenadas válidas (latitud -90 a 90, longitud -180 a 180).",
        activeLocationLabel: "Zona activa",
        autoTag: "Automática",
        manualTag: "Manual",
        doneCta: "Listo",
      },
    },
  },
  en: {
    welcome: {
      skipCta: "Skip",
      prevCta: "Back",
      nextCta: "Next",
      startCta: "Start using OILOAK",
      closeReplayCta: "Return to OILOAK",
      stepOf: (step, total) => `Step ${step} of ${total}`,
      settingsCardTitle: "Welcome guide",
      settingsCardSubtitle: "Review OILOAK's introductory walkthrough without changing any farm data.",
      settingsOpenButton: "View welcome guide",
      slides: [
        {
          id: "welcome",
          badge: "Welcome to OILOAK",
          title: "Welcome to OILOAK!",
          description:
            "Everything you need to care for your chicken coop and organize egg production, all in one place.",
          bullets: [
            "Built for backyard coops, homesteads, and daily egg tracking.",
            "Works reliably offline wherever your coops are located.",
            "Customize your home screen around your daily routine.",
          ],
        },
        {
          id: "eggs",
          badge: "Track your eggs",
          title: "Every egg counts",
          description: "Keep daily laying logs crisp, accurate, and easy to review.",
          bullets: [
            "Log daily egg collections in just a couple of taps.",
            "Review weekly laying trends and calendar history.",
            "Track available egg stock, home use, and breakages.",
            "Backfill missed collections on real past dates.",
          ],
        },
        {
          id: "hens",
          badge: "Care for your hens",
          title: "Your coop, under control",
          description: "Organize coops, hen groups, feed, and flock wellness.",
          bullets: [
            "Manage coops, flocks, and individual hens cleanly.",
            "Log health notes, treatments, and your medicine kit.",
            "Track feed supplies, stock levels, and fresh water care.",
            "Check coop capacity and status at a glance.",
          ],
        },
        {
          id: "sales",
          badge: "Organize sales",
          title: "Your eggs, your customers",
          description: "Keep regular buyers, orders, deliveries, and finances clear.",
          bullets: [
            "Save regular customers and egg buyers.",
            "Jot down egg orders quickly without affecting stock early.",
            "Track deliveries, collections, and pending balances.",
            "Review income, expenses, and production statistics.",
          ],
        },
        {
          id: "weather",
          badge: "Check the weather",
          title: "Prepare for every day",
          description: "Plan coop routines around temperature shifts and rain right from Home.",
          bullets: [
            "Check local current weather conditions.",
            "View high/low temperatures and rain probability.",
            "Review the multi-day forecast ahead.",
            "Plan coop cleaning, water care, and flock chores calmly.",
          ],
        },
        {
          id: "modules",
          badge: "Modular menu",
          title: "Your home screen, your way",
          description:
            "Show, hide, and reorder app modules around your daily coop routine.",
          bullets: [
            "Reach every section quickly from the Modules button in the bottom bar.",
            "Pick which cards stay visible or hidden on Home.",
            "Reorder modules or switch between simple and full layouts.",
            "Keep your weekly challenge and hen collection always close at hand.",
          ],
        },
        {
          id: "display_size",
          badge: "App size",
          title: "Pick the size that suits you",
          description:
            "Scale text, buttons, icons, and cards across four comfortable sizes: S, M, L, and XL.",
          bullets: [
            "Try it right here: changes apply immediately and stay saved on your device.",
            "Adjust it anytime later in Settings → Interface size.",
          ],
        },
        {
          id: "collection",
          badge: "Discover hens",
          title: "Collect your hens!",
          description: "Explore OILOAK's illustrated breed album at your own pace.",
          bullets: [
            "Discover 50 collectible illustrated chicken breeds.",
            "Unlock cards and milestone badges.",
            "Earn credits by choosing to watch optional rewarded ads.",
            "Complete the full breed collection and weekly challenges.",
          ],
        },
        {
          id: "start",
          badge: "Ready to start",
          title: "All set to begin",
          description:
            "You do not need to configure everything now. Start by logging your first egg collections and discover OILOAK step by step.",
          bullets: [
            "You can revisit this guide anytime in Settings.",
            "All your farm records stay saved locally on your device.",
          ],
        },
      ],
    },
    weather: {
      moduleTitle: "Coop Weather",
      compactLabel: "Compact",
      expandedLabel: "Expanded",
      formatSectionTitle: "Home weather format",
      formatOptions: {
        auto: "Match layout",
        compact: "Compact",
        expanded: "Expanded",
      },
      setupTitle: "Set your weather area",
      setupBody:
        "Use approximate location or pick a town manually to view daily coop forecasts.",
      useAutoLocationCta: "Use my location",
      chooseManualCityCta: "Search town",
      changeLocationCta: "Change area",
      refreshCta: "Refresh",
      refreshingLabel: "Refreshing...",
      maxTempLabel: "High",
      minTempLabel: "Low",
      rainProbLabel: "Rain",
      windLabel: "Wind",
      upcomingDaysTitle: "Upcoming days",
      lastUpdatedLabel: (timeText) => `Last updated: ${timeText}`,
      offlineUsingCache: "Offline · Showing latest saved forecast",
      offlineNoCache: "Offline and no saved forecast yet for this area.",
      staleWarning: "Forecast is outdated · Reconnect to refresh.",
      fetchErrorTitle: "Could not refresh forecast",
      fetchErrorFallback: "Please check your connection and try again shortly.",
      missingKeyNotice:
        "Set your free OpenWeatherMap API key (VITE_OPENWEATHER_API_KEY) in .env to enable web forecasts and town search.",
      retryCta: "Retry",
      attributionLabel: (provider) => `Forecast: ${provider}`,
      conditions: {
        clear: "Clear sky",
        partly_cloudy: "Partly cloudy",
        cloudy: "Cloudy",
        rain: "Rain",
        heavy_rain: "Heavy rain",
        storm: "Thunderstorm",
        snow: "Snow",
        fog: "Fog",
      },
      locationModal: {
        title: "Weather location",
        autoSectionTitle: "Automatic approximate location",
        autoExplanation:
          "OILOAK only checks your approximate area when you tap here so we can fetch your local forecast. You can always select a town manually instead.",
        requestAutoCta: "Detect my area now",
        locatingLabel: "Detecting approximate location...",
        permissionDeniedNotice:
          "Location permission was not granted. Search or enter your town manually below instead.",
        manualSectionTitle: "Search locality manually",
        searchPlaceholder: "e.g., Seville, Lyon, Cork...",
        searchButton: "Search",
        searchingLabel: "Searching places...",
        noResults: "No matching places found. Try a nearby town name.",
        searchRequiresKeyNote:
          "City search uses OpenWeather Geocoding (VITE_OPENWEATHER_API_KEY). You can also enter coordinates manually below.",
        manualCoordsToggle: "Enter locality coordinates manually",
        manualCoordsTitle: "Manual locality (latitude & longitude)",
        manualLocalityLabel: "Town or area name",
        manualLatLabel: "Latitude",
        manualLonLabel: "Longitude",
        saveManualCoordsCta: "Save location",
        invalidCoordsError: "Enter a name and valid coordinates (latitude -90..90, longitude -180..180).",
        activeLocationLabel: "Selected area",
        autoTag: "Auto",
        manualTag: "Manual",
        doneCta: "Done",
      },
    },
  },
  fr: {
    welcome: {
      skipCta: "Passer",
      prevCta: "Précédent",
      nextCta: "Suivant",
      startCta: "Commencer avec OILOAK",
      closeReplayCta: "Revenir à OILOAK",
      stepOf: (step, total) => `Étape ${step} sur ${total}`,
      settingsCardTitle: "Guide de bienvenue",
      settingsCardSubtitle: "Revoir les écrans de présentation sans modifier vos données.",
      settingsOpenButton: "Voir le guide de bienvenue",
      slides: [
        {
          id: "welcome",
          badge: "Bienvenue dans OILOAK",
          title: "Bienvenue dans OILOAK !",
          description:
            "Tout ce qu'il faut pour prendre soin de votre poulailler et organiser votre production d'œufs au même endroit.",
          bullets: [
            "Conçu pour les petits élevages et le suivi quotidien.",
            "Fonctionne hors ligne à tout moment au poulailler.",
            "Personnalisez votre accueil selon vos besoins.",
          ],
        },
        {
          id: "eggs",
          badge: "Suivez vos œufs",
          title: "Chaque œuf compte",
          description: "Gardez une vision claire de la ponte et du stock disponible.",
          bullets: [
            "Enregistrer les récoltes quotidiennes rapidement.",
            "Consulter l'historique par semaine et calendrier.",
            "Suivre les stocks, l'autoconsommation et la casse.",
            "Ajouter des récoltes passées à la bonne date.",
          ],
        },
        {
          id: "hens",
          badge: "Prenez soin des poules",
          title: "Votre poulailler sous contrôle",
          description: "Centralisez vos poules, lots, soins et rations quotidiennes.",
          bullets: [
            "Gérer poules et lots par poulailler.",
            "Noter les soins, la santé et la pharmacie.",
            "Suivre l'alimentation et le renouvellement d'eau.",
            "Consulter l'état du poulailler en un coup d'œil.",
          ],
        },
        {
          id: "sales",
          badge: "Organisez vos ventes",
          title: "Vos œufs, vos clients",
          description: "Suivez commandes, tournées et règlements simplement.",
          bullets: [
            "Enregistrer vos clients habituels et acheteurs.",
            "Noter les commandes en quelques gestes.",
            "Contrôler livraisons et paiements en attente.",
            "Consulter revenus, dépenses et statistiques.",
          ],
        },
        {
          id: "weather",
          badge: "Consultez la météo",
          title: "Préparez chaque journée",
          description: "Anticipez pluie, vent et températures directement sur l'accueil.",
          bullets: [
            "Consulter la météo locale actuelle.",
            "Voir les températures et le risque de pluie.",
            "Connaître la tendance des prochains jours.",
            "Mieux planifier les tâches du poulailler.",
          ],
        },
        {
          id: "modules",
          badge: "Menu modulaire",
          title: "Votre accueil sur mesure",
          description:
            "Activez, masquez et réorganisez les modules de l'application selon vos besoins.",
          bullets: [
            "Accédez à toutes les sections via le bouton Modules de la barre inférieure.",
            "Choisissez les cartes visibles ou masquées sur l'écran d'accueil.",
            "Réordonnez les modules ou passez de la vue simple à la vue complète.",
            "Gardez le défi hebdomadaire et la collection toujours accessibles.",
          ],
        },
        {
          id: "display_size",
          badge: "Taille de l'app",
          title: "Choisissez votre taille idéale",
          description:
            "Adaptez textes, boutons, icônes et cartes avec quatre tailles : S, M, L et XL.",
          bullets: [
            "Essayez ici : le changement est immédiat et enregistré sur votre appareil.",
            "Modifiable à tout moment dans Paramètres → Taille de l'interface.",
          ],
        },
        {
          id: "collection",
          badge: "Découvrez les poules",
          title: "Collectionnez vos poules !",
          description: "Explorez l'album illustré d'OILOAK à votre rythme.",
          bullets: [
            "Découvrir des races de poules à collectionner.",
            "Débloquer des cartes et badges de progression.",
            "Obtenir des crédits grâce aux vidéos récompensées.",
            "Compléter votre collection semaine après semaine.",
          ],
        },
        {
          id: "start",
          badge: "Prêt à démarrer",
          title: "Tout est prêt",
          description:
            "Inutile de tout configurer maintenant. Enregistrez vos premières récoltes et découvrez OILOAK pas à pas.",
          bullets: [
            "Ce guide reste accessible à tout moment dans Paramètres.",
            "Vos données restent stockées localement sur votre appareil.",
          ],
        },
      ],
    },
    weather: {
      moduleTitle: "Météo du poulailler",
      compactLabel: "Compact",
      expandedLabel: "Détaillé",
      formatSectionTitle: "Format météo sur l'accueil",
      formatOptions: {
        auto: "Suivre le panneau",
        compact: "Compact",
        expanded: "Détaillé",
      },
      setupTitle: "Choisir votre zone",
      setupBody:
        "Activez la localisation approximative ou recherchez votre commune pour consulter la météo locale.",
      useAutoLocationCta: "Utiliser ma position",
      chooseManualCityCta: "Choisir une ville",
      changeLocationCta: "Changer de zone",
      refreshCta: "Actualiser",
      refreshingLabel: "Actualisation...",
      maxTempLabel: "Max",
      minTempLabel: "Min",
      rainProbLabel: "Pluie",
      windLabel: "Vent",
      upcomingDaysTitle: "Prochains jours",
      lastUpdatedLabel: (timeText) => `Mise à jour : ${timeText}`,
      offlineUsingCache: "Hors ligne · Dernières prévisions enregistrées",
      offlineNoCache: "Hors ligne et aucune prévision enregistrée.",
      staleWarning: "Prévisions anciennes · Reconnectez-vous pour actualiser.",
      fetchErrorTitle: "Actualisation météo impossible",
      fetchErrorFallback: "Vérifiez votre connexion et réessayez plus tard.",
      missingKeyNotice:
        "Configurez VITE_OPENWEATHER_API_KEY dans .env pour activer les prévisions web et la recherche de ville.",
      retryCta: "Réessayer",
      attributionLabel: (provider) => `Données : ${provider}`,
      conditions: {
        clear: "Ensoleillé",
        partly_cloudy: "Peu nuageux",
        cloudy: "Nuageux",
        rain: "Pluie",
        heavy_rain: "Forte pluie",
        storm: "Orage",
        snow: "Neige",
        fog: "Brouillard",
      },
      locationModal: {
        title: "Localisation météo",
        autoSectionTitle: "Position approximative automatique",
        autoExplanation:
          "OILOAK utilise uniquement une position approximative lorsque vous le demandez ici pour afficher la météo locale.",
        requestAutoCta: "Détecter ma zone",
        locatingLabel: "Recherche de position...",
        permissionDeniedNotice:
          "Autorisation refusée. Recherchez ou saisissez votre ville manuellement ci-dessous.",
        manualSectionTitle: "Rechercher une commune",
        searchPlaceholder: "Ex. : Toulouse, Lyon, Nantes...",
        searchButton: "Rechercher",
        searchingLabel: "Recherche en cours...",
        noResults: "Aucune commune trouvée avec ce nom.",
        searchRequiresKeyNote:
          "La recherche par nom utilise OpenWeather Geocoding (VITE_OPENWEATHER_API_KEY).",
        manualCoordsToggle: "Saisir des coordonnées manuellement",
        manualCoordsTitle: "Localité manuelle",
        manualLocalityLabel: "Nom de la ville ou zone",
        manualLatLabel: "Latitude",
        manualLonLabel: "Longitude",
        saveManualCoordsCta: "Enregistrer",
        invalidCoordsError: "Veuillez saisir un nom et des coordonnées valides.",
        activeLocationLabel: "Zone active",
        autoTag: "Auto",
        manualTag: "Manuelle",
        doneCta: "Terminé",
      },
    },
  },
  eu: {
    welcome: {
      skipCta: "Saltatu",
      prevCta: "Aurrekoa",
      nextCta: "Hurrengoa",
      startCta: "OILOAK erabiltzen hasi",
      closeReplayCta: "OILOAK-era itzuli",
      stepOf: (step, total) => `${step} / ${total}. urratsa`,
      settingsCardTitle: "Ongi etorri gida",
      settingsCardSubtitle: "Berrikusi hasierako gida zure datuak edo ezarpenak aldatu gabe.",
      settingsOpenButton: "Ongi etorri gida ikusi",
      slides: [
        {
          id: "welcome",
          badge: "Ongi etorri OILOAK-era",
          title: "Ongi etorri OILOAK-era!",
          description:
            "Zure oilategia zaintzeko eta arrautza-ekoizpena antolatzeko behar duzun guztia, toki bakarrean.",
          bullets: [
            "Oilategi txikietarako eta eguneroko lanetarako sortua.",
            "Konexiorik gabe ere primeran dabil.",
            "Egokitu hasierako pantaila zure erara.",
          ],
        },
        {
          id: "eggs",
          badge: "Arrautzak kontrolatu",
          title: "Arrautza bakoitzak balio du",
          description: "Eraman eguneroko bilketen eta stockaren jarraipen argia.",
          bullets: [
            "Eguneroko bilketak segundotan gorde.",
            "Asteko historia eta egutegia kontsultatu.",
            "Stocka, etxeko kontsumoa eta hausturak kontrolatu.",
            "Aurreko egunetako bilketak benetako datarekin gehitu.",
          ],
        },
        {
          id: "hens",
          badge: "Zaindu oiloak",
          title: "Zure oilategia kontrolpean",
          description: "Antolatu oiloak, taldeak, osasuna eta elikadura.",
          bullets: [
            "Oiloak eta taldeak oilategika kudeatu.",
            "Osasun oharrak, tratamenduak eta botikina gorde.",
            "Elikadura, pentsu stocka eta ura kontrolatu.",
            "Oilategiaren informazio guztia berehala ikusi.",
          ],
        },
        {
          id: "sales",
          badge: "Salmentak antolatu",
          title: "Zure arrautzak, zure bezeroak",
          description: "Eskaerak, entregak eta kobrantzak txukun eraman.",
          bullets: [
            "Bezeroak eta ohiko erosleak gorde.",
            "Eskaerak azkar apuntatu.",
            "Entregak eta ordainketak kontrolatu.",
            "Diru-sarrerak, gastuak eta estatistikak ikusi.",
          ],
        },
        {
          id: "weather",
          badge: "Eguraldia ikusi",
          title: "Prestatu egun bakoitzerako",
          description: "Ikusi zure inguruko eguraldia zuzenean hasieran.",
          bullets: [
            "Zure inguruko uneko eguraldia kontsultatu.",
            "Tenperaturak eta euri-probabilitatea berrikusi.",
            "Datozen egunetako iragarpena ezagutu.",
            "Oilategiko zereginak hobeto antolatu.",
          ],
        },
        {
          id: "modules",
          badge: "Menu modularra",
          title: "Zure hasiera, zure neurrira",
          description:
            "Aktibatu, ezkutatu eta berrantolatu moduluak zure eguneroko lanen arabera.",
          bullets: [
            "Sartu atal guztietara beheko barrako Moduluak botoitik.",
            "Aukeratu hasierako pantailan zein txartel erakutsi edo ezkutatu.",
            "Berrantolatu moduluak edo aldatu ikuspegi sinple eta osoaren artean.",
            "Izan beti eskura asteko erronka eta oiloen bilduma.",
          ],
        },
        {
          id: "display_size",
          badge: "App-aren tamaina",
          title: "Aukeratu tamaina egokiena",
          description:
            "Egokitu testuak, botoiak, ikonoak eta txartelak lau tamainarekin: S, M, L eta XL.",
          bullets: [
            "Probatu hemen bertan: aldaketa berehala aplikatu eta gailuan gordetzen da.",
            "Edonoiz alda dezakezu Ezarpenak → Interfazearen tamaina atalean.",
          ],
        },
        {
          id: "collection",
          badge: "Oiloak ezagutu",
          title: "Bildu zure oiloak!",
          description: "Ezagutu OILOAKeko oilo bilduma berezia.",
          bullets: [
            "Oilo arraza ilustratu bildumagarriak aurkitu.",
            "Txartelak eta sariak desblokeatu.",
            "Borondatezko iragarkiekin kredituak lortu.",
            "Bilduma eta asteko erronkak osatu.",
          ],
        },
        {
          id: "start",
          badge: "Hasteko prest",
          title: "Dena prest hasteko",
          description:
            "Ez duzu dena orain konfiguratu behar. Hasi lehen bilketak gordetzen eta ezagutu OILOAK pixkanaka.",
          bullets: [
            "Gida hau edonoiz ikus dezakezu Ezarpenetan.",
            "Zure datuak gailuan bertan gordetzen dira.",
          ],
        },
      ],
    },
    weather: {
      moduleTitle: "Oilategiko eguraldia",
      compactLabel: "Trinkoa",
      expandedLabel: "Zabaldua",
      formatSectionTitle: "Hasierako eguraldi itxura",
      formatOptions: {
        auto: "Panela jarraitu",
        compact: "Trinkoa",
        expanded: "Zabaldua",
      },
      setupTitle: "Kokapena konfiguratu",
      setupBody: "Aukeratu kokapen automatikoa edo bilatu herria eskuz iragarpena ikusteko.",
      useAutoLocationCta: "Nire kokapena erabili",
      chooseManualCityCta: "Herria bilatu",
      changeLocationCta: "Aldatu herria",
      refreshCta: "Eguneratu",
      refreshingLabel: "Eguneratzen...",
      maxTempLabel: "Max",
      minTempLabel: "Min",
      rainProbLabel: "Euria",
      windLabel: "Haizea",
      upcomingDaysTitle: "Datozen egunak",
      lastUpdatedLabel: (timeText) => `Azken eguneratzea: ${timeText}`,
      offlineUsingCache: "Konexiorik gabe · Gordetako azken iragarpena",
      offlineNoCache: "Konexiorik gabe eta gordetako daturik gabe.",
      staleWarning: "Iragarpen zaharkitua · Eguneratu konexioarekin.",
      fetchErrorTitle: "Ezin izan da eguraldia eguneratu",
      fetchErrorFallback: "Egiaztatu konexioa eta saiatu berriro.",
      missingKeyNotice:
        "Gehitu VITE_OPENWEATHER_API_KEY .env fitxategian web iragarpenak eta herri bilaketa aktibatzeko.",
      retryCta: "Saiatu berriro",
      attributionLabel: (provider) => `Iragarpena: ${provider}`,
      conditions: {
        clear: "Oskarbi",
        partly_cloudy: "Hodei gutxi",
        cloudy: "Hodeitsu",
        rain: "Euria",
        heavy_rain: "Euri zaparrada",
        storm: "Ekaitza",
        snow: "Elurra",
        fog: "Lainoa",
      },
      locationModal: {
        title: "Eguraldiaren kokapena",
        autoSectionTitle: "Gutxi gorabeherako kokapen automatikoa",
        autoExplanation:
          "OILOAKek zure gutxi gorabeherako kokapena hemen eskatzean bakarrik kontsultatzen du.",
        requestAutoCta: "Detektatu nire zona",
        locatingLabel: "Kokapena lortzen...",
        permissionDeniedNotice:
          "Kokapen baimena ukatuta. Bilatu edo sartu herria eskuz behean.",
        manualSectionTitle: "Bilatu herria eskuz",
        searchPlaceholder: "Adib.: Donostia, Gasteiz, Bilbo...",
        searchButton: "Bilatu",
        searchingLabel: "Bilatzen...",
        noResults: "Ez da herririk aurkitu izen horrekin.",
        searchRequiresKeyNote:
          "Herri bilaketak OpenWeather Geocoding (VITE_OPENWEATHER_API_KEY) erabiltzen du.",
        manualCoordsToggle: "Sartu koordenatuak eskuz",
        manualCoordsTitle: "Eskuzko kokapena",
        manualLocalityLabel: "Herriaren izena",
        manualLatLabel: "Latitudea",
        manualLonLabel: "Longitudea",
        saveManualCoordsCta: "Gorde kokapena",
        invalidCoordsError: "Sartu izen bat eta baliozko koordenatuak.",
        activeLocationLabel: "Aukeratutako zona",
        autoTag: "Automatikoa",
        manualTag: "Eskuzkoa",
        doneCta: "Prest",
      },
    },
  },
  pt: {
    welcome: {
      skipCta: "Saltar",
      prevCta: "Anterior",
      nextCta: "Seguinte",
      startCta: "Começar a usar o OILOAK",
      closeReplayCta: "Voltar ao OILOAK",
      stepOf: (step, total) => `Passo ${step} de ${total}`,
      settingsCardTitle: "Guia de boas-vindas",
      settingsCardSubtitle: "Reveja o guia inicial do OILOAK sem alterar os seus dados.",
      settingsOpenButton: "Ver guia de boas-vindas",
      slides: [
        {
          id: "welcome",
          badge: "Bem-vindo ao OILOAK",
          title: "Bem-vindo ao OILOAK!",
          description:
            "Tudo o que precisa para cuidar do seu galinheiro e organizar a produção de ovos num só lugar.",
          bullets: [
            "Criado para quintas familiares e acompanhamento diário.",
            "Funciona sem ligação sempre que precisar.",
            "Personalize o ecrã inicial ao seu ritmo.",
          ],
        },
        {
          id: "eggs",
          badge: "Controle os seus ovos",
          title: "Cada ovo conta",
          description: "Registe a postura diária e mantenha as existências em ordem.",
          bullets: [
            "Registar as recolhas diárias rapidamente.",
            "Consultar o histórico semanal e por calendário.",
            "Controlar existências, autoconsumo e quebras.",
            "Registar recolhas de dias anteriores com data real.",
          ],
        },
        {
          id: "hens",
          badge: "Cuide das galinhas",
          title: "O seu galinheiro sob controlo",
          description: "Organize galinheiros, lotes, saúde e alimentação.",
          bullets: [
            "Gerir galinhas e grupos por galinheiro.",
            "Registar ocorrências de saúde, tratamentos e estojo.",
            "Controlar ração, consumo e cuidados da água.",
            "Consultar todos os dados do galinheiro.",
          ],
        },
        {
          id: "sales",
          badge: "Organize as vendas",
          title: "Os seus ovos, os seus clientes",
          description: "Mantenha encomendas, entregas e pagamentos sempre claros.",
          bullets: [
            "Registar clientes habituais e compradores.",
            "Apontar pedidos em segundos.",
            "Controlar entregas e pagamentos pendentes.",
            "Consultar receitas, despesas e estatísticas.",
          ],
        },
        {
          id: "weather",
          badge: "Consulte o tempo",
          title: "Prepare-se para cada dia",
          description: "Veja a previsão da sua zona diretamente no início.",
          bullets: [
            "Consultar o tempo atual na sua zona.",
            "Ver temperaturas máxima/mínima e chuva.",
            "Conhecer a previsão dos próximos dias.",
            "Planear melhor as tarefas do galinheiro.",
          ],
        },
        {
          id: "modules",
          badge: "Menu modular",
          title: "O seu início, à sua medida",
          description:
            "Ative, oculte e reorganize os módulos da aplicação conforme o seu dia a dia.",
          bullets: [
            "Aceda a todas as secções pelo botão Módulos na barra inferior.",
            "Escolha que cartões mostrar ou ocultar no ecrã inicial.",
            "Reordene os módulos ou alterne entre vista simples e completa.",
            "Mantenha sempre à mão o desafio semanal e a coleção de galinhas.",
          ],
        },
        {
          id: "display_size",
          badge: "Tamanho da app",
          title: "Escolha o tamanho ideal",
          description:
            "Adapte textos, botões, ícones e cartões com quatro tamanhos: S, M, L e XL.",
          bullets: [
            "Experimente aqui mesmo: a alteração é imediata e fica guardada no dispositivo.",
            "Pode mudar sempre que quiser em Definições → Tamanho da interface.",
          ],
        },
        {
          id: "collection",
          badge: "Descubra as galinhas",
          title: "Colecione as suas galinhas!",
          description: "Complete o álbum ilustrado do OILOAK ao seu ritmo.",
          bullets: [
            "Descobrir 50 raças de galinhas colecionáveis.",
            "Desbloquear cartas e insígnias.",
            "Obter créditos com anúncios premiados opcionais.",
            "Completar a coleção e desafios semanais.",
          ],
        },
        {
          id: "start",
          badge: "Pronto a começar",
          title: "Tudo pronto para começar",
          description:
            "Não precisa de configurar tudo agora. Comece por registar as primeiras recolhas e descubra o OILOAK aos poucos.",
          bullets: [
            "Pode rever este guia a qualquer momento em Definições.",
            "Os seus dados permanecem guardados localmente.",
          ],
        },
      ],
    },
    weather: {
      moduleTitle: "Tempo no galinheiro",
      compactLabel: "Compacto",
      expandedLabel: "Ampliado",
      formatSectionTitle: "Formato do tempo no início",
      formatOptions: {
        auto: "Seguir painel",
        compact: "Compacto",
        expanded: "Ampliado",
      },
      setupTitle: "Defina a sua localização",
      setupBody:
        "Use a localização aproximada ou pesquise a localidade manualmente para ver a previsão.",
      useAutoLocationCta: "Usar localização",
      chooseManualCityCta: "Procurar localidade",
      changeLocationCta: "Mudar zona",
      refreshCta: "Atualizar",
      refreshingLabel: "A atualizar...",
      maxTempLabel: "Máx",
      minTempLabel: "Mín",
      rainProbLabel: "Chuva",
      windLabel: "Vento",
      upcomingDaysTitle: "Próximos dias",
      lastUpdatedLabel: (timeText) => `Última atualização: ${timeText}`,
      offlineUsingCache: "Sem ligação · A mostrar última previsão guardada",
      offlineNoCache: "Sem ligação e sem previsão guardada.",
      staleWarning: "Previsão antiga · Ligue-se para atualizar.",
      fetchErrorTitle: "Não foi possível atualizar o tempo",
      fetchErrorFallback: "Verifique a ligação e tente novamente.",
      missingKeyNotice:
        "Adicione VITE_OPENWEATHER_API_KEY em .env para ativar a previsão web e pesquisa de localidades.",
      retryCta: "Tentar novamente",
      attributionLabel: (provider) => `Previsão: ${provider}`,
      conditions: {
        clear: "Céu limpo",
        partly_cloudy: "Pouco nublado",
        cloudy: "Nublado",
        rain: "Chuva",
        heavy_rain: "Chuva forte",
        storm: "Trovoada",
        snow: "Neve",
        fog: "Nevoeiro",
      },
      locationModal: {
        title: "Localização meteorológica",
        autoSectionTitle: "Localização aproximada automática",
        autoExplanation:
          "O OILOAK apenas consulta a localização aproximada quando pede aqui para mostrar o tempo local.",
        requestAutoCta: "Detetar a minha zona",
        locatingLabel: "A obter localização aproximada...",
        permissionDeniedNotice:
          "Permissão recusada. Procure ou introduza a sua localidade abaixo.",
        manualSectionTitle: "Procurar localidade",
        searchPlaceholder: "Ex.: Braga, Coimbra, Évora...",
        searchButton: "Procurar",
        searchingLabel: "A procurar...",
        noResults: "Nenhuma localidade encontrada.",
        searchRequiresKeyNote:
          "A pesquisa usa OpenWeather Geocoding (VITE_OPENWEATHER_API_KEY).",
        manualCoordsToggle: "Introduzir coordenadas manualmente",
        manualCoordsTitle: "Localidade manual",
        manualLocalityLabel: "Nome da localidade",
        manualLatLabel: "Latitude",
        manualLonLabel: "Longitude",
        saveManualCoordsCta: "Guardar localização",
        invalidCoordsError: "Introduza um nome e coordenadas válidas.",
        activeLocationLabel: "Zona ativa",
        autoTag: "Automática",
        manualTag: "Manual",
        doneCta: "Concluído",
      },
    },
  },
};

export function getOnboardingAndWeatherCopy(locale: SupportedLocale): OnboardingAndWeatherCopy {
  return ONBOARDING_AND_WEATHER_COPY[locale] ?? ONBOARDING_AND_WEATHER_COPY.es;
}
