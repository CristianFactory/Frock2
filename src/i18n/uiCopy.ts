import type {
  BuyerHistoryEventType,
  CustomerNeedState,
  CustomerStatus,
  DeliveryPrepStatus,
  EggQuantityUnit,
  RecurrenceFrequency,
  SupportedLocale,
} from "../core/models";

export interface FlockUiCopy {
  dashboard: {
    allGoodTitle: string;
    allGoodSub: string;
    alertsTitle: (count: number) => string;
    alertsSub: string;
    thisMonth: string;
    eggChartTitle: string;
    last7Days: string;
    upcomingTasks: string;
    seeAll: string;
    noTasks: string;
    dueToday: string;
    dueTomorrow: string;
    dueInDays: (days: number) => string;
    overdueDays: (days: number) => string;
    quickAddTask: string;
    ordersSection: {
      title: string;
      today: string;
      tomorrow: string;
      overdue: string;
      eggsToPrep: string;
      newOrderCta: string;
      viewDeliveries: string;
      pendingCollections: string;
    };
    todayProduction: {
      title: string;
      registerCta: string;
      statusRecorded: string;
      statusZero: string;
      statusPending: string;
      lastCollectionLabel: string;
      noCollectionYet: string;
    };
    yesterdayPrompt: {
      title: string;
      action: string;
    };
    dailyReminder: {
      title: string;
      subtitle: string;
      registerNow: string;
      remindLater: string;
      alreadyLogged: string;
    };
    quickActions: {
      title: string;
      registerEggs: string;
      newOrder: string;
      registerAutoconsumo: string;
    };
    customization: {
      customizeButton: string;
      modalTitle: string;
      modalSubtitle: string;
      modeLabel: string;
      modes: {
        simple: { title: string; hint: string };
        full: { title: string; hint: string };
        custom: { title: string; hint: string };
      };
      cardSizeLabel: string;
      cardSizes: {
        compact: { title: string; hint: string };
        large: { title: string; hint: string };
      };
      modulesSectionTitle: string;
      reorderHint: string;
      moveUp: string;
      moveDown: string;
      restoreDefaults: string;
      done: string;
      minOneWarning: string;
      hiddenNote: string;
      activeCountLabel: (visible: number, total: number) => string;
      quickActionsSectionTitle: string;
      quickActionsHint: string;
      quickActionsCountLabel: (visible: number, total: number) => string;
      restoreQuickActions: string;
      quickActionsHiddenNote: string;
      quickActionsMoveUp: string;
      quickActionsMoveDown: string;
      quickActionsItems: Record<
        "register_eggs" | "new_order" | "register_autoconsumo",
        { title: string; description: string }
      >;
      modules: Record<
        | "egg_collection"
        | "available_eggs"
        | "weather"
        | "orders_customers"
        | "autoconsumo"
        | "my_hens"
        | "health"
        | "feed"
        | "economy"
        | "stats"
        | "reminders",
        { title: string; description: string }
      >;
    };
    moduleCards: {
      autoconsumo: {
        title: string;
        consumedLabel: string;
        availableLabel: string;
        lastEntryLabel: string;
        emptyEntry: string;
        quickCta: string;
        viewAll: string;
      };
      myHens: {
        title: string;
        coopsLabel: string;
        birdsLabel: string;
        groupsLabel: string;
        emptyHens: string;
        manageCta: string;
      };
      health: {
        title: string;
        activeIssuesLabel: string;
        treatmentsLabel: string;
        preventionsLabel: string;
        kitAlertsLabel: string;
        allClear: string;
        openCta: string;
      };
      feed: {
        title: string;
        suppliesLabel: string;
        lowStockLabel: string;
        waterCareLabel: string;
        noWaterLogs: string;
        openCta: string;
      };
      economy: {
        title: string;
        incomeLabel: string;
        expensesLabel: string;
        netLabel: string;
        receivablesLabel: string;
        openCta: string;
      };
      stats: {
        title: string;
        total7dLabel: string;
        avgLabel: string;
        openCta: string;
      };
    };
  };
  flock: {
    healthy: string;
    observation: string;
    weeksUnit: string;
    monthsUnit: string;
    addHensFlow: {
      addHensCta: string;
      chooserTitle: string;
      chooserSubtitle: string;
      createGroupTitle: string;
      createGroupHint: string;
      individualModeTitle: string;
      individualModeHint: string;
      breedOptionalLabel: string;
      ageMonthsOptionalLabel: string;
      hatchDateOptionalLabel: string;
      approxAgeShort: (months: number) => string;
      coopOptionalLabel: string;
    };
  };
  eggs: {
    headerTitle: string;
    periods: {
      week: string;
      month: string;
      quarter: string;
      year: string;
    };
    eggsWord: string;
    vsPrevPeriod: string;
    dailyAvg: string;
    dailyAvgDaysHint: (days: number) => string;
    bestDay: string;
    insightGoodTitle: string;
    insightGoodBody: string;
    insightNeutralTitle: string;
    insightNeutralBody: string;
    insightEmptyTitle: string;
    insightEmptyBody: string;
    allocationTitle: string;
    requestedRecurringLabel: string;
    requestedRecurringHint: string;
    reservedOrdersLabel: string;
    deliveredEggsLabel: string;
    quickEntry: {
      cta: string;
      today: string;
      yesterday: string;
      otherDate: string;
      prevMonth: string;
      nextMonth: string;
      consecutiveDaysHint: string;
      zeroToggle: string;
      zeroBanner: string;
      detailsToggle: string;
      hideDetails: string;
      saveCta: string;
      saveZeroCta: string;
      savedToast: (qty: number, dateText: string) => string;
      savedZeroToast: (dateText: string) => string;
    };
    dayStates: {
      recorded: string;
      zeroConfirmed: string;
      unlogged: string;
      addForDayCta: string;
      confirmZeroDayCta: string;
      zeroRecordLabel: string;
      zeroRecordHint: string;
      unloggedHint: string;
    };
    dailyReminderSettings: {
      sectionTitle: string;
      enableLabel: string;
      enableHint: string;
      timeLabel: string;
      weekdaysLabel: string;
      weekdayLetters: string[];
    };
    collectionReminders: {
      todayTitle: string;
      yesterdayTitle: string;
      actionCta: string;
    };
    destinationSummary: {
      title: string;
      periods: {
        day: string;
        week: string;
        month: string;
      };
      collected: string;
      sold: string;
      consumed: string;
      available: string;
    };
    autoconsumo: {
      cta: string;
      modalTitle: string;
      editModalTitle: string;
      subtitle: string;
      presetsLabel: string;
      quantityLabel: string;
      sourceGroupLabel: string;
      allGroupsOption: string;
      availableBadge: (available: number) => string;
      saveCta: string;
      savedToast: (qty: number, dateText: string) => string;
      updatedToast: (qty: number) => string;
      annulCta: string;
      annulConfirmTitle: string;
      annulConfirmMessage: (qty: number, dateText: string) => string;
      annulledToast: (qty: number) => string;
      historyTitle: string;
      historyEmpty: string;
      editAction: string;
      insufficientStock: (available: number) => string;
    };
  };
  economy: {
    thisMonth: string;
    allTime: string;
    salesShort: string;
    expensesShort: string;
    recentOps: string;
    seeAll: string;
    eggSaleTitle: string;
    noOps: string;
    segments: {
      regulars: string;
      deliveries: string;
    };
    regulars: {
      panelTitle: string;
      activeCustomers: string;
      needingEggs: string;
      scheduledDeliveries: string;
      pendingDeliveries: string;
      customersWithDebt: string;
      committedDozens: string;
      dozensUnit: string;
      filters: {
        all: string;
        needs: string;
        upcoming: string;
        debt: string;
        paused: string;
      };
      sortLabel: string;
      sorts: {
        nextDelivery: string;
        name: string;
        debt: string;
      };
      empty: string;
      regularBadge: string;
      convertToRegular: string;
      needStates: Record<CustomerNeedState, string>;
      customerStatuses: Record<CustomerStatus, string>;
      units: Record<EggQuantityUnit, string>;
      frequencies: Record<RecurrenceFrequency, string>;
      weekdays: string[];
      lastPurchaseLabel: string;
      nextDeliveryLabel: string;
      usualOrderLabel: string;
      agreedPriceLabel: string;
      registeredSinceLabel: string;
      noDateYet: string;
    };
    form: {
      isRegularLabel: string;
      isRegularHint: string;
      customerStatusLabel: string;
      needStateLabel: string;
      usualQuantityLabel: string;
      quantityUnitLabel: string;
      customUnitSizeLabel: string;
      frequencyLabel: string;
      customIntervalDaysLabel: string;
      preferredDayLabel: string;
      noPreferredDay: string;
      nextDeliveryDateLabel: string;
      agreedPackSizeLabel: string;
      agreedPackPriceLabel: string;
      registeredAtLabel: string;
    };
    delivery: {
      modalTitle: string;
      correctModalTitle: string;
      registerButton: string;
      editDeliveryButton: string;
      stockWarning: (needed: number, available: number) => string;
      usualSuggestion: string;
      deliveredQtyLabel: string;
      pricePerUnitLabel: string;
      advanceNextDateLabel: string;
      collectMultiTitle: string;
      collectMultiButton: string;
      selectDeliveriesLabel: string;
      selectedDebtLabel: string;
      totalDebtLabel: string;
      markPaidAction: string;
    };
    planner: {
      title: string;
      prevWeek: string;
      nextWeek: string;
      currentWeek: string;
      totalNeededWeek: string;
      availableStock: string;
      shortageBanner: (shortage: number, needed: number, available: number) => string;
      stockReadyNote: string;
      noDeliveriesWeek: string;
      daySummaryTotal: string;
      overdueBadge: string;
      prepStatuses: Record<DeliveryPrepStatus, string>;
      deliveryStatuses: {
        pending: string;
        partial: string;
        delivered: string;
        skipped: string;
      };
      unbilledBadge: string;
      togglePrepared: string;
      togglePending: string;
      skipDelivery: string;
    };
    detail: {
      title: string;
      financialTitle: string;
      totalBought: string;
      totalPaid: string;
      pendingDebt: string;
      lastPayment: string;
      pendingDeliveriesTitle: string;
      noPendingDeliveries: string;
      historyTitle: string;
      historyEmpty: string;
      cumulativeEggs: string;
      cumulativeAmount: string;
      periodFilters: {
        all: string;
        month: string;
        year: string;
        custom: string;
      };
      fromLabel: string;
      toLabel: string;
      eventLabels: Record<BuyerHistoryEventType, string>;
      orderLabel: string;
      deliveryLabel: string;
      paymentLabel: string;
      editCustomer: string;
      newOrderBtn: string;
      registerDeliveryBtn: string;
      recordCollectionBtn: string;
      defaultPaymentMethodLabel: string;
      noPaymentPreference: string;
    };
    quickOrder: {
      title: string;
      searchPlaceholder: string;
      recentHeader: string;
      newCustomerToggle: string;
      newCustomerName: string;
      newCustomerPhone: string;
      createAndSelect: string;
      occasionalChip: string;
      quantityLabel: string;
      unitEggs: string;
      unitDozens: string;
      conversionEggsToDozens: (eggs: number, dozensText: string) => string;
      conversionDozensToEggs: (dozensText: string, eggs: number) => string;
      deliveryDateLabel: string;
      today: string;
      tomorrow: string;
      dueTimeLabel: string;
      totalLabel: string;
      priceBuyerRate: string;
      priceGlobalRate: string;
      addNoteToggle: string;
      notesPlaceholder: string;
      saveOrderCta: string;
      saveAndAnother: string;
      savedToast: (qty: number, client: string) => string;
      stockUntouchedNote: string;
      reservedBreakdown: (reserved: number, free: number) => string;
      reservedShortfall: (reserved: number, shortfall: number) => string;
      stockLeftAfterOrder: (remaining: number) => string;
      stockExceededWarning: (missing: number, available: number) => string;
      stockReservedExceededWarning: (reserved: number, missing: number) => string;
      stockZeroWarning: string;
    };
    ordersView: {
      newOrderCta: string;
      summaryPending: string;
      summaryEggs: string;
      summaryDozens: string;
      summaryExpected: string;
      filters: {
        all: string;
        pending: string;
        prepared: string;
        delivered: string;
        unpaid: string;
      };
      groups: {
        overdue: string;
        today: string;
        tomorrow: string;
        upcoming: string;
        delivered: string;
      };
      deliverCta: string;
      collectCta: string;
      markPreparedCta: string;
      cancelCta: string;
      cancelConfirm: string;
      emptyAll: string;
      unpaidBadge: string;
      paidBadge: string;
      partialBadge: string;
      deliveredOnLabel: string;
    };
    orderDelivery: {
      title: string;
      confirmCta: string;
      deliveredQtyLabel: string;
      requestedQtyHint: (qty: number) => string;
      deliveryDateLabel: string;
      totalLabel: string;
      stockAvailableOk: (available: number) => string;
      stockInsufficient: (needed: number, available: number) => string;
      howPaidTitle: string;
      paidFullCta: string;
      unpaidDebtCta: string;
      partialPayToggle: string;
      partialAmountLabel: string;
      confirmPartialCta: string;
      paymentMethodLabel: string;
      deliveredSummary: (qty: number, totalFormatted: string) => string;
    };
  };
  modules: {
    healthCare: string;
    feedWater: string;
    inventory: string;
    stats: string;
    reminders: string;
    settings: string;
    backups: string;
    motto: string;
    coreTitle: string;
  };
  brand: {
    defaultTagline: string;
    crestLabel: string;
    farmTagLabel: string;
    taglineSettingLabel: string;
    taglineSettingPlaceholder: string;
    taglineSettingHint: string;
    productionHighlight: string;
    quickActionsLabel: string;
  };
  moduleSubtitles: {
    hens: string;
    eggs: string;
    health: string;
    feed: string;
    economy: string;
    stats: string;
    reminders: string;
    settings: string;
    modules: string;
  };
  emptyStates: {
    hensTitle: string;
    hensBody: string;
    coopsTitle: string;
    coopsBody: string;
    groupsTitle: string;
    groupsBody: string;
    eggsTitle: string;
    eggsBody: string;
    movementsTitle: string;
    movementsBody: string;
    healthTitle: string;
    healthBody: string;
    kitTitle: string;
    kitBody: string;
    feedTitle: string;
    feedBody: string;
    waterTitle: string;
    waterBody: string;
    ordersTitle: string;
    ordersBody: string;
    buyersTitle: string;
    buyersBody: string;
    expensesTitle: string;
    expensesBody: string;
    remindersTitle: string;
    remindersBody: string;
    statsTitle: string;
    statsBody: string;
  };
}

export const FLOCK_UI_COPY: Record<SupportedLocale, FlockUiCopy> = {
  es: {
    dashboard: {
      allGoodTitle: "Todo en orden",
      allGoodSub: "Sin alertas importantes",
      alertsTitle: (n) => `${n} ${n === 1 ? "aviso pendiente" : "avisos pendientes"}`,
      alertsSub: "Revisa salud, stock o tareas próximas",
      thisMonth: "Este mes",
      eggChartTitle: "Producción de huevos",
      last7Days: "Últimos 7 días",
      upcomingTasks: "Próximas tareas",
      seeAll: "Ver todas",
      noTasks: "Sin tareas pendientes",
      dueToday: "Hoy",
      dueTomorrow: "Mañana",
      dueInDays: (d) => `Dentro de ${d} días`,
      overdueDays: (d) => `Hace ${d} días`,
      quickAddTask: "Añadir tarea",
      ordersSection: {
        title: "PEDIDOS",
        today: "Entregas hoy",
        tomorrow: "Para mañana",
        overdue: "Atrasados",
        eggsToPrep: "Huevos a preparar",
        newOrderCta: "+ Nuevo pedido",
        viewDeliveries: "Ver entregas",
        pendingCollections: "Cobros pendientes",
      },
      todayProduction: {
        title: "Producción de hoy",
        registerCta: "+ Registrar huevos",
        statusRecorded: "Registrado",
        statusZero: "Sin recogida (0)",
        statusPending: "Pendiente",
        lastCollectionLabel: "Última recogida",
        noCollectionYet: "Todavía sin recogida hoy",
      },
      yesterdayPrompt: {
        title: "¿Olvidaste registrar los huevos de ayer?",
        action: "Registrar ayer",
      },
      dailyReminder: {
        title: "¿Has registrado los huevos de hoy?",
        subtitle: "Apunta la recogida o confirma si hoy no hubo puesta.",
        registerNow: "Registrar ahora",
        remindLater: "Recordármelo más tarde",
        alreadyLogged: "Ya está registrado",
      },
      quickActions: {
        title: "Acciones principales",
        registerEggs: "Registrar huevos",
        newOrder: "Apuntar un pedido",
        registerAutoconsumo: "Registrar autoconsumo",
      },
      customization: {
        customizeButton: "Personalizar inicio",
        modalTitle: "Personalizar inicio",
        modalSubtitle: "Elige qué módulos ves en la pantalla principal, su tamaño y su orden.",
        modeLabel: "Modo del panel",
        modes: {
          simple: {
            title: "Sencillo",
            hint: "Solo lo esencial diario: recogida, tiempo, pedidos, autoconsumo y tus gallinas.",
          },
          full: {
            title: "Completo",
            hint: "Muestra los 10 módulos disponibles directamente en tu inicio.",
          },
          custom: {
            title: "Personalizado",
            hint: "Activa o desactiva exactamente los módulos que prefieras.",
          },
        },
        cardSizeLabel: "Tamaño de tarjetas",
        cardSizes: {
          compact: {
            title: "Compacto",
            hint: "Resumen breve y vista más densa.",
          },
          large: {
            title: "Grande",
            hint: "Más métricas, gráficos y detalles.",
          },
        },
        modulesSectionTitle: "Módulos y orden",
        reorderHint: "Arrastra o usa las flechas para ordenar tus tarjetas.",
        moveUp: "Subir módulo",
        moveDown: "Bajar módulo",
        restoreDefaults: "Restaurar valores predeterminados",
        done: "Listo",
        minOneWarning: "El inicio debe mantener al menos 1 módulo visible.",
        hiddenNote: "Ocultar un módulo no borra sus datos; sigue accesible desde el menú.",
        activeCountLabel: (visible, total) => `${visible} de ${total} activos`,
        quickActionsSectionTitle: "Accesos directos",
        quickActionsHint: "Botones compactos arriba del inicio. Independientes de los módulos.",
        quickActionsCountLabel: (visible, total) => `${visible} de ${total} visibles`,
        restoreQuickActions: "Restaurar accesos",
        quickActionsHiddenNote: "Ocultar un acceso directo mantiene esa función disponible en su sección.",
        quickActionsMoveUp: "Subir acceso directo",
        quickActionsMoveDown: "Bajar acceso directo",
        quickActionsItems: {
          register_eggs: {
            title: "Registrar huevos",
            description: "Acceso rápido para anotar la puesta diaria.",
          },
          new_order: {
            title: "Apuntar un pedido",
            description: "Añadir un nuevo pedido de cliente al instante.",
          },
          register_autoconsumo: {
            title: "Registrar autoconsumo",
            description: "Anotar huevos consumidos en casa.",
          },
        },
        modules: {
          egg_collection: {
            title: "Recogida de huevos",
            description: "Puesta de hoy, última recogida y acceso rápido.",
          },
          available_eggs: {
            title: "Huevos disponibles",
            description: "Stock disponible en unidades y docenas.",
          },
          weather: {
            title: "Previsión del tiempo",
            description: "Temperatura actual, lluvia y previsión de los próximos días.",
          },
          orders_customers: {
            title: "Pedidos y clientes",
            description: "Entregas pendientes, huevos a preparar y cobros.",
          },
          autoconsumo: {
            title: "Autoconsumo",
            description: "Huevos consumidos en casa y registro rápido.",
          },
          my_hens: {
            title: "Mis gallinas",
            description: "Gallineros, grupos y aves activas.",
          },
          health: {
            title: "Salud",
            description: "Incidencias activas, tratamientos y botiquín.",
          },
          feed: {
            title: "Alimentación",
            description: "Despensa de pienso, stock bajo y agua.",
          },
          economy: {
            title: "Economía",
            description: "Ingresos, gastos, balance del mes y cobros.",
          },
          stats: {
            title: "Estadísticas",
            description: "Tendencia de puesta de los últimos 7 días.",
          },
          reminders: {
            title: "Tareas y recordatorios",
            description: "Próximas tareas del corral pendientes.",
          },
        },
      },
      moduleCards: {
        autoconsumo: {
          title: "Autoconsumo",
          consumedLabel: "Consumidos en casa",
          availableLabel: "Disponibles ahora",
          lastEntryLabel: "Último consumo",
          emptyEntry: "Sin consumos en casa registrados todavía.",
          quickCta: "+ Registrar autoconsumo",
          viewAll: "Ver historial",
        },
        myHens: {
          title: "Mis gallinas",
          coopsLabel: "Gallineros",
          birdsLabel: "Aves",
          groupsLabel: "Grupos",
          emptyHens: "Aún no hay gallinas ni grupos registrados.",
          manageCta: "Gestionar corral",
        },
        health: {
          title: "Salud",
          activeIssuesLabel: "Incidencias",
          treatmentsLabel: "Tratamientos",
          preventionsLabel: "Próximas",
          kitAlertsLabel: "Botiquín",
          allClear: "Todo el bando sin alertas activas.",
          openCta: "Abrir Salud",
        },
        feed: {
          title: "Alimentación",
          suppliesLabel: "Productos",
          lowStockLabel: "Stock bajo",
          waterCareLabel: "Último agua/limpieza",
          noWaterLogs: "Sin registros de agua recientes.",
          openCta: "Abrir Alimentación",
        },
        economy: {
          title: "Economía",
          incomeLabel: "Ingresos mes",
          expensesLabel: "Gastos mes",
          netLabel: "Balance mes",
          receivablesLabel: "Por cobrar",
          openCta: "Abrir Economía",
        },
        stats: {
          title: "Estadísticas",
          total7dLabel: "Últimos 7 días",
          avgLabel: "Media diaria",
          openCta: "Ver estadísticas",
        },
      },
    },
    flock: {
      healthy: "Sana",
      observation: "En observación",
      weeksUnit: "semanas",
      monthsUnit: "meses",
      addHensFlow: {
        addHensCta: "Añadir gallinas",
        chooserTitle: "Añadir gallinas",
        chooserSubtitle: "Elige la forma más rápida para tu corral.",
        createGroupTitle: "Crear grupo",
        createGroupHint: "Solo nombre y cantidad de aves. Recomendado para empezar rápido.",
        individualModeTitle: "Gestión individual (modo avanzado)",
        individualModeHint: "Ficha y seguimiento sanitario por cada gallina.",
        breedOptionalLabel: "Raza (opcional)",
        ageMonthsOptionalLabel: "Edad aproximada (meses, opcional)",
        hatchDateOptionalLabel: "Fecha de nacimiento (opcional)",
        approxAgeShort: (months) => `~${months} ${months === 1 ? "mes" : "meses"}`,
        coopOptionalLabel: "Gallinero",
      },
    },
    eggs: {
      headerTitle: "Producción",
      periods: {
        week: "Semana",
        month: "Mes",
        quarter: "Trimestre",
        year: "Año",
      },
      eggsWord: "Huevos",
      vsPrevPeriod: "vs. periodo anterior",
      dailyAvg: "Media diaria",
      dailyAvgDaysHint: (days) => `Sobre ${days} ${days === 1 ? "día registrado" : "días registrados"}`,
      bestDay: "Mejor día",
      insightGoodTitle: "¡Muy bien!",
      insightGoodBody: "Has mantenido una buena producción en este periodo.",
      insightNeutralTitle: "Producción constante",
      insightNeutralBody: "Controla la puesta diaria para detectar cambios pronto.",
      insightEmptyTitle: "Sin puestas en este periodo",
      insightEmptyBody: "Pulsa «+ Registrar huevos» para anotar la recogida diaria.",
      allocationTitle: "Balance de inventario y compromisos",
      requestedRecurringLabel: "Solicitados (habituales)",
      requestedRecurringHint: "Previsión semanal sin descontar del stock",
      reservedOrdersLabel: "Reservados (pedidos)",
      deliveredEggsLabel: "Entregados / vendidos",
      quickEntry: {
        cta: "+ Registrar huevos",
        today: "Hoy",
        yesterday: "Ayer",
        otherDate: "Otra fecha",
        prevMonth: "Mes anterior",
        nextMonth: "Mes siguiente",
        consecutiveDaysHint: "Desliza para elegir cualquier día consecutivo del mes.",
        zeroToggle: "Sin recogida (0 huevos)",
        zeroBanner: "Se guardará como día confirmado sin producción (0 huevos) sin modificar existencias ni medias como día olvidado.",
        detailsToggle: "+ Hora, rotos u observaciones",
        hideDetails: "Ocultar detalles",
        saveCta: "GUARDAR RECOGIDA",
        saveZeroCta: "CONFIRMAR 0 HUEVOS",
        savedToast: (qty, dateText) => `Guardados ${qty} huevos (${dateText})`,
        savedZeroToast: (dateText) => `Día confirmado sin recogida (${dateText})`,
      },
      dayStates: {
        recorded: "Con registro",
        zeroConfirmed: "Sin recogida (0)",
        unlogged: "Sin registro",
        addForDayCta: "+ Añadir recogida",
        confirmZeroDayCta: "Marcar 0 huevos",
        zeroRecordLabel: "Sin recogida (0 huevos)",
        zeroRecordHint: "Día confirmado sin producción. No suma al inventario.",
        unloggedHint: "Día sin registro. No se contabiliza como 0 huevos.",
      },
      dailyReminderSettings: {
        sectionTitle: "Recordatorio diario de huevos",
        enableLabel: "Recordar recogida diaria",
        enableHint: "Muestra un aviso a la hora elegida si aún no has registrado los huevos de hoy.",
        timeLabel: "Hora del aviso",
        weekdaysLabel: "Días activos",
        weekdayLetters: ["D", "L", "M", "X", "J", "V", "S"],
      },
      collectionReminders: {
        todayTitle: "¿Has recogido los huevos de hoy?",
        yesterdayTitle: "¿Olvidaste registrar los huevos de ayer?",
        actionCta: "Registrar huevos",
      },
      destinationSummary: {
        title: "Resumen de producción",
        periods: {
          day: "Día",
          week: "Semana",
          month: "Mes",
        },
        collected: "Huevos recogidos",
        sold: "Huevos vendidos",
        consumed: "Huevos consumidos en casa",
        available: "Huevos disponibles",
      },
      autoconsumo: {
        cta: "Registrar autoconsumo",
        modalTitle: "Registrar autoconsumo",
        editModalTitle: "Editar autoconsumo",
        subtitle: "Descuenta huevos para consumo de casa sin contarlos como venta ni pérdida.",
        presetsLabel: "Cantidades rápidas",
        quantityLabel: "Cantidad de huevos",
        sourceGroupLabel: "Grupo o gallinero (opcional)",
        allGroupsOption: "General / todo el corral",
        availableBadge: (available) => `Disponibles: ${available} huevos`,
        saveCta: "GUARDAR AUTOCONSUMO",
        savedToast: (qty, dateText) => `Autoconsumo guardado: ${qty} huevos (${dateText})`,
        updatedToast: (qty) => `Autoconsumo actualizado a ${qty} huevos`,
        annulCta: "Anular",
        annulConfirmTitle: "Anular autoconsumo",
        annulConfirmMessage: (qty, dateText) => `¿Devolver ${qty} huevos del ${dateText} al inventario disponible?`,
        annulledToast: (qty) => `Autoconsumo anulado (+${qty} huevos devueltos al inventario)`,
        historyTitle: "Autoconsumo en casa",
        historyEmpty: "Sin consumos en casa registrados todavía.",
        editAction: "Editar",
        insufficientStock: (available) => `No hay suficientes huevos disponibles (máximo ${available}).`,
      },
    },
    economy: {
      thisMonth: "Este mes",
      allTime: "Todo",
      salesShort: "Ventas",
      expensesShort: "Gastos",
      recentOps: "Últimas operaciones",
      seeAll: "Ver todas",
      eggSaleTitle: "Venta de huevos",
      noOps: "Sin operaciones en este periodo",
      segments: {
        regulars: "Habituales",
        deliveries: "Entregas",
      },
      regulars: {
        panelTitle: "Clientes habituales",
        activeCustomers: "Clientes activos",
        needingEggs: "Necesitan huevos",
        scheduledDeliveries: "Entregas previstas",
        pendingDeliveries: "Pendientes de entrega",
        customersWithDebt: "Con saldo pendiente",
        committedDozens: "Docenas comprometidas",
        dozensUnit: "doc.",
        filters: {
          all: "Todos",
          needs: "Necesitan huevos",
          upcoming: "Próximas entregas",
          debt: "Pendientes de pago",
          paused: "Pausados",
        },
        sortLabel: "Ordenar",
        sorts: {
          nextDelivery: "Próxima entrega",
          name: "Nombre",
          debt: "Deuda pendiente",
        },
        empty: "Sin clientes habituales en este filtro. Pulsa + para configurar uno.",
        regularBadge: "Habitual",
        convertToRegular: "Configurar como habitual",
        needStates: {
          needs: "Necesita huevos",
          not_now: "No por ahora",
          paused: "Pausado",
        },
        customerStatuses: {
          active: "Activo",
          inactive: "Inactivo",
        },
        units: {
          eggs: "Huevos",
          half_dozen: "Medias docenas",
          dozen: "Docenas",
          custom: "Unidades propias",
        },
        frequencies: {
          weekly: "Semanal",
          biweekly: "Quincenal",
          monthly: "Mensual",
          custom: "Personalizada",
        },
        weekdays: ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"],
        lastPurchaseLabel: "Última compra",
        nextDeliveryLabel: "Próxima entrega",
        usualOrderLabel: "Pedido habitual",
        agreedPriceLabel: "Precio acordado",
        registeredSinceLabel: "Alta",
        noDateYet: "Sin fecha",
      },
      form: {
        isRegularLabel: "Cliente habitual / venta recurrente",
        isRegularHint: "Activa el seguimiento semanal, entregas rápidas y control de necesidades.",
        customerStatusLabel: "Estado de la ficha",
        needStateLabel: "Necesidad actual",
        usualQuantityLabel: "Cantidad habitual",
        quantityUnitLabel: "Unidad",
        customUnitSizeLabel: "Huevos por unidad",
        frequencyLabel: "Frecuencia",
        customIntervalDaysLabel: "Cada cuántos días",
        preferredDayLabel: "Día habitual de entrega",
        noPreferredDay: "Cualquier día",
        nextDeliveryDateLabel: "Próxima entrega prevista",
        agreedPackSizeLabel: "Lote precio (huevos)",
        agreedPackPriceLabel: "Precio acordado lote (€)",
        registeredAtLabel: "Fecha de alta",
      },
      delivery: {
        modalTitle: "Registrar entrega",
        correctModalTitle: "Corregir entrega",
        registerButton: "Registrar entrega",
        editDeliveryButton: "Editar entrega",
        stockWarning: (needed, available) =>
          `Faltan ${needed - available} huevos en inventario (disponibles: ${available}).`,
        usualSuggestion: "Configuración habitual aplicada",
        deliveredQtyLabel: "Huevos entregados",
        pricePerUnitLabel: "Precio lote esta entrega (€)",
        advanceNextDateLabel: "Calcular automáticamente la próxima entrega prevista",
        collectMultiTitle: "Cobro de deuda / entregas",
        collectMultiButton: "Cobrar deuda",
        selectDeliveriesLabel: "Entregas pendientes a cubrir",
        selectedDebtLabel: "Deuda seleccionada",
        totalDebtLabel: "Deuda total pendiente",
        markPaidAction: "Marcar pagada",
      },
      planner: {
        title: "Planificación semanal de entregas",
        prevWeek: "Semana anterior",
        nextWeek: "Siguiente semana",
        currentWeek: "Esta semana",
        totalNeededWeek: "Necesarios semana",
        availableStock: "Stock disponible",
        shortageBanner: (shortage, needed, available) =>
          `Faltan ${shortage} huevos para cubrir la ruta (${needed} necesarios, ${available} disponibles).`,
        stockReadyNote: "Stock suficiente. La previsión no descuenta huevos hasta entregar.",
        noDeliveriesWeek: "No hay entregas recurrentes previstas esta semana.",
        daySummaryTotal: "Total del día",
        overdueBadge: "Atrasada",
        prepStatuses: {
          pending: "Por preparar",
          prepared: "Preparado",
          delivered: "Entregado",
          skipped: "Omitido",
        },
        deliveryStatuses: {
          pending: "Pendiente",
          partial: "Entrega parcial",
          delivered: "Entregada",
          skipped: "Omitida",
        },
        unbilledBadge: "Sin entregar",
        togglePrepared: "Preparado",
        togglePending: "Pendiente",
        skipDelivery: "Omitir",
      },
      detail: {
        title: "Ficha del cliente",
        financialTitle: "Estado económico",
        totalBought: "Total comprado",
        totalPaid: "Total pagado",
        pendingDebt: "Deuda pendiente",
        lastPayment: "Último pago",
        pendingDeliveriesTitle: "Entregas pendientes de cobro",
        noPendingDeliveries: "Sin entregas pendientes de cobro.",
        historyTitle: "Historial cronológico",
        historyEmpty: "Sin movimientos en este periodo.",
        cumulativeEggs: "Huevos acumulados",
        cumulativeAmount: "Importe generado",
        periodFilters: {
          all: "Todo",
          month: "Mes",
          year: "Año",
          custom: "Periodo",
        },
        fromLabel: "Desde",
        toLabel: "Hasta",
        eventLabels: {
          registered: "Alta como cliente habitual",
          quantity_changed: "Cambio de cantidad habitual",
          paused: "Suscripción pausada",
          resumed: "Reactivación de necesidad",
          need_changed: "Cambio de necesidad",
          frequency_changed: "Cambio de frecuencia",
          status_changed: "Cambio de estado",
          delivery: "Entrega registrada",
          delivery_updated: "Entrega corregida",
          delivery_cancelled: "Entrega anulada",
          payment: "Pago registrado",
        },
        orderLabel: "Pedido",
        deliveryLabel: "Entrega",
        paymentLabel: "Pago",
        editCustomer: "Editar ficha",
        newOrderBtn: "NUEVO PEDIDO",
        registerDeliveryBtn: "REGISTRAR ENTREGA",
        recordCollectionBtn: "REGISTRAR COBRO",
        defaultPaymentMethodLabel: "Forma de pago habitual",
        noPaymentPreference: "Sin preferencia",
      },
      quickOrder: {
        title: "Nuevo pedido",
        searchPlaceholder: "Buscar cliente...",
        recentHeader: "Habituales y recientes",
        newCustomerToggle: "+ Nuevo cliente",
        newCustomerName: "Nombre del cliente",
        newCustomerPhone: "Teléfono (opcional)",
        createAndSelect: "Crear y usar",
        occasionalChip: "Cliente ocasional",
        quantityLabel: "Cantidad",
        unitEggs: "Huevos",
        unitDozens: "Docenas",
        conversionEggsToDozens: (eggs, dozensText) => `${eggs} huevos · ${dozensText} doc.`,
        conversionDozensToEggs: (dozensText, eggs) => `${dozensText} doc. = ${eggs} huevos`,
        deliveryDateLabel: "Entrega prevista",
        today: "Hoy",
        tomorrow: "Mañana",
        dueTimeLabel: "Hora (opc.)",
        totalLabel: "Importe total (€)",
        priceBuyerRate: "Tarifa habitual del cliente",
        priceGlobalRate: "Tarifa general",
        addNoteToggle: "+ Añadir nota",
        notesPlaceholder: "Observaciones opcionales...",
        saveOrderCta: "GUARDAR PEDIDO",
        saveAndAnother: "Guardar y apuntar otro",
        savedToast: (qty, client) => `Pedido guardado: ${qty} huevos para ${client}`,
        stockUntouchedNote: "El pedido no descuenta huevos ni registra venta hasta la entrega.",
        reservedBreakdown: (reserved, free) =>
          `Ya pedidos: ${reserved} · Libres para vender: ${free}`,
        reservedShortfall: (reserved, shortfall) =>
          `Ya pedidos: ${reserved} · Faltan ${shortfall} huevos para cubrirlos`,
        stockLeftAfterOrder: (remaining) =>
          remaining === 1
            ? "Quedaría 1 huevo libre para vender."
            : `Quedarían ${remaining} huevos libres para vender.`,
        stockExceededWarning: (missing, available) =>
          missing === 1
            ? `Supera tu stock actual por 1 huevo (${available} disp.).`
            : `Supera tu stock actual por ${missing} huevos (${available} disp.).`,
        stockReservedExceededWarning: (reserved, missing) =>
          missing === 1
            ? `Con los ya pedidos (${reserved}) faltaría 1 huevo.`
            : `Con los ya pedidos (${reserved}) faltarían ${missing} huevos.`,
        stockZeroWarning: "Sin huevos disponibles ahora mismo (puedes apuntar el pedido igual).",
      },
      ordersView: {
        newOrderCta: "+ Nuevo pedido",
        summaryPending: "Pedidos pendientes",
        summaryEggs: "Huevos solicitados",
        summaryDozens: "Total docenas",
        summaryExpected: "Importe previsto",
        filters: {
          all: "Todos",
          pending: "Pendientes de preparar",
          prepared: "Preparados",
          delivered: "Entregados",
          unpaid: "Pendientes de cobro",
        },
        groups: {
          overdue: "Atrasados",
          today: "Hoy",
          tomorrow: "Mañana",
          upcoming: "Próximos días",
          delivered: "Entregados",
        },
        deliverCta: "ENTREGAR",
        collectCta: "COBRAR",
        markPreparedCta: "Preparado",
        cancelCta: "Cancelar",
        cancelConfirm: "¿Cancelar este pedido pendiente? No afectará al inventario ni a la caja.",
        emptyAll: "No hay pedidos en esta vista. Pulsa «+ Nuevo pedido» para apuntar uno en segundos.",
        unpaidBadge: "Pendiente de cobro",
        paidBadge: "Cobrado",
        partialBadge: "Cobro parcial",
        deliveredOnLabel: "Entregado",
      },
      orderDelivery: {
        title: "Entregar pedido",
        confirmCta: "CONFIRMAR ENTREGA",
        deliveredQtyLabel: "Huevos entregados",
        requestedQtyHint: (qty) => `Pedidos originalmente: ${qty} huevos`,
        deliveryDateLabel: "Fecha de entrega",
        totalLabel: "Importe entrega (€)",
        stockAvailableOk: (available) => `Stock disponible: ${available} huevos`,
        stockInsufficient: (needed, available) =>
          `Stock insuficiente: necesitas ${needed} huevos y hay ${available} disponibles.`,
        howPaidTitle: "¿Cómo queda el cobro?",
        paidFullCta: "COBRADO",
        unpaidDebtCta: "PENDIENTE DE PAGO",
        partialPayToggle: "Registrar cobro parcial",
        partialAmountLabel: "Importe cobrado ahora (€)",
        confirmPartialCta: "Guardar cobro parcial",
        paymentMethodLabel: "Método de pago",
        deliveredSummary: (qty, totalFormatted) =>
          `Entrega registrada: ${qty} huevos (${totalFormatted}). Stock descontado.`,
      },
    },
    modules: {
      healthCare: "Salud y cuidados",
      feedWater: "Alimentación y agua",
      inventory: "Inventario",
      stats: "Estadísticas",
      reminders: "Recordatorios",
      settings: "Ajustes",
      backups: "Copias de seguridad",
      motto: "Cuidado natural, vida saludable",
      coreTitle: "Herramientas de la granja",
    },
    brand: {
      defaultTagline: "Vida rural · Cuidado cercano y orden diario",
      crestLabel: "Espacio reservado para logotipo",
      farmTagLabel: "Mi corral",
      taglineSettingLabel: "Frase de marca",
      taglineSettingPlaceholder: "Vida rural · Cuidado cercano y orden diario",
      taglineSettingHint: "Se muestra en la cabecera de OILOAK y en el menú principal.",
      productionHighlight: "Recogida de hoy",
      quickActionsLabel: "Accesos directos",
    },
    moduleSubtitles: {
      hens: "Censo vivo, gallineros y lotes",
      eggs: "Recogida diaria, calendario y existencias",
      health: "Seguimiento sanitario, tratamientos y botiquín",
      feed: "Suministros, consumo y cuidado del agua",
      economy: "Pedidos, clientes habituales, ventas y gastos",
      stats: "Evolución real y rentabilidad del corral",
      reminders: "Rutinas diarias y alertas preventivas",
      settings: "Identidad de la granja, idioma, tema y copias",
      modules: "Todas las áreas de tu granja en orden",
    },
    emptyStates: {
      hensTitle: "Aún no hay gallinas registradas",
      hensBody: "Añade tu primer gallinero o registra tus aves para llevar el control por lote o anilla.",
      coopsTitle: "Sin gallineros todavía",
      coopsBody: "Crea tu primer gallinero para organizar capacidad, grupos y recogidas diarias.",
      groupsTitle: "Sin lotes activos",
      groupsBody: "Entra en un gallinero para crear lotes por raza, edad o finalidad.",
      eggsTitle: "Sin recogidas registradas",
      eggsBody: "Anota los huevos de hoy o recupera días anteriores en un par de toques.",
      movementsTitle: "Sin salidas de inventario",
      movementsBody: "Las ventas entregadas y los consumos propios aparecerán aquí automáticamente.",
      healthTitle: "Tu manada está tranquila",
      healthBody: "Aquí aparecerán observaciones, tratamientos, vacunas y revisiones preventivas.",
      kitTitle: "Botiquín sin artículos",
      kitBody: "Registra medicamentos, vitaminas o material básico para controlar existencias y caducidad.",
      feedTitle: "Despensa de alimento vacía",
      feedBody: "Añade sacos de pienso, grano o suplementos para seguir el consumo y avisos de stock.",
      waterTitle: "Sin registros de agua y limpieza",
      waterBody: "Anota cambios de agua, limpieza de bebederos o desinfecciones del gallinero.",
      ordersTitle: "Sin pedidos en curso",
      ordersBody: "Apunta un pedido en segundos cuando te encarguen huevos para hoy o mañana.",
      buyersTitle: "Sin clientes anotados",
      buyersBody: "Guarda tus vecinos o compradores habituales para agilizar entregas y cobros.",
      expensesTitle: "Sin gastos registrados",
      expensesBody: "Anota pienso, material o veterinario para calcular el beneficio neto real.",
      remindersTitle: "Sin tareas pendientes",
      remindersBody: "Crea recordatorios de limpieza, vacunas o revisión para mantener la rutina al día.",
      statsTitle: "Aún faltan datos para analizar",
      statsBody: "Registra recogidas, ventas o gastos para ver tendencias y medias reales de tu corral.",
    },
  },
  en: {
    dashboard: {
      allGoodTitle: "Everything in order",
      allGoodSub: "No critical alerts",
      alertsTitle: (n) => `${n} ${n === 1 ? "pending alert" : "pending alerts"}`,
      alertsSub: "Check health, stock, or upcoming tasks",
      thisMonth: "This month",
      eggChartTitle: "Egg production",
      last7Days: "Last 7 days",
      upcomingTasks: "Upcoming tasks",
      seeAll: "See all",
      noTasks: "No upcoming tasks",
      dueToday: "Today",
      dueTomorrow: "Tomorrow",
      dueInDays: (d) => `In ${d} days`,
      overdueDays: (d) => `${d} days ago`,
      quickAddTask: "Add task",
      ordersSection: {
        title: "ORDERS",
        today: "Due today",
        tomorrow: "For tomorrow",
        overdue: "Overdue",
        eggsToPrep: "Eggs to prep",
        newOrderCta: "+ New order",
        viewDeliveries: "View deliveries",
        pendingCollections: "Pending collections",
      },
      todayProduction: {
        title: "Today's production",
        registerCta: "+ Log eggs",
        statusRecorded: "Logged",
        statusZero: "No collection (0)",
        statusPending: "Pending",
        lastCollectionLabel: "Last collection",
        noCollectionYet: "No eggs logged today yet",
      },
      yesterdayPrompt: {
        title: "Forgot to log yesterday's eggs?",
        action: "Log yesterday",
      },
      dailyReminder: {
        title: "Have you logged today's eggs?",
        subtitle: "Log a collection or confirm zero eggs for today.",
        registerNow: "Log now",
        remindLater: "Remind me later",
        alreadyLogged: "Already logged",
      },
      quickActions: {
        title: "Quick actions",
        registerEggs: "Log eggs",
        newOrder: "Add an order",
        registerAutoconsumo: "Log home use",
      },
      customization: {
        customizeButton: "Customize home",
        modalTitle: "Customize home",
        modalSubtitle: "Choose which modules appear on your home screen, their size, and order.",
        modeLabel: "Dashboard mode",
        modes: {
          simple: {
            title: "Simple",
            hint: "Daily essentials only: egg collection, weather, orders, home use, and your hens.",
          },
          full: {
            title: "Full",
            hint: "Shows all 10 available modules right on your home screen.",
          },
          custom: {
            title: "Custom",
            hint: "Turn individual modules on or off as you like.",
          },
        },
        cardSizeLabel: "Card size",
        cardSizes: {
          compact: {
            title: "Compact",
            hint: "Tighter summary and denser view.",
          },
          large: {
            title: "Large",
            hint: "Richer metrics, charts, and details.",
          },
        },
        modulesSectionTitle: "Modules & order",
        reorderHint: "Drag or use arrows to reorder your cards.",
        moveUp: "Move module up",
        moveDown: "Move module down",
        restoreDefaults: "Restore defaults",
        done: "Done",
        minOneWarning: "Home must keep at least 1 module visible.",
        hiddenNote: "Hiding a module never deletes its data; it remains in the menu.",
        activeCountLabel: (visible, total) => `${visible} of ${total} active`,
        quickActionsSectionTitle: "Quick shortcuts",
        quickActionsHint: "Compact buttons at the top of Home. Independent from dashboard modules.",
        quickActionsCountLabel: (visible, total) => `${visible} of ${total} visible`,
        restoreQuickActions: "Restore shortcuts",
        quickActionsHiddenNote: "Hiding a shortcut keeps the action available in its own section.",
        quickActionsMoveUp: "Move shortcut up",
        quickActionsMoveDown: "Move shortcut down",
        quickActionsItems: {
          register_eggs: {
            title: "Log eggs",
            description: "Quick entry button for daily egg collection.",
          },
          new_order: {
            title: "Add an order",
            description: "Quickly record a new customer egg order.",
          },
          register_autoconsumo: {
            title: "Log home use",
            description: "Record eggs consumed at home.",
          },
        },
        modules: {
          egg_collection: {
            title: "Egg collection",
            description: "Today's laying, latest log, and quick entry.",
          },
          available_eggs: {
            title: "Available eggs",
            description: "Current egg stock in units and dozens.",
          },
          weather: {
            title: "Weather forecast",
            description: "Local conditions, rain probability, and multi-day outlook.",
          },
          orders_customers: {
            title: "Orders & customers",
            description: "Pending deliveries, eggs to prep, and collections.",
          },
          autoconsumo: {
            title: "Home use",
            description: "Eggs consumed at home and quick entry.",
          },
          my_hens: {
            title: "My hens",
            description: "Coops, groups, and active birds.",
          },
          health: {
            title: "Health",
            description: "Active issues, treatments, and medicine kit.",
          },
          feed: {
            title: "Feed & water",
            description: "Feed pantry, low stock alerts, and water care.",
          },
          economy: {
            title: "Economy",
            description: "Monthly income, expenses, net balance, and unpaid.",
          },
          stats: {
            title: "Statistics",
            description: "7-day laying trend and daily average.",
          },
          reminders: {
            title: "Tasks & reminders",
            description: "Upcoming coop chores and schedules.",
          },
        },
      },
      moduleCards: {
        autoconsumo: {
          title: "Home use",
          consumedLabel: "Used at home",
          availableLabel: "Available now",
          lastEntryLabel: "Latest entry",
          emptyEntry: "No home consumption logged yet.",
          quickCta: "+ Log home use",
          viewAll: "View history",
        },
        myHens: {
          title: "My hens",
          coopsLabel: "Coops",
          birdsLabel: "Birds",
          groupsLabel: "Groups",
          emptyHens: "No hens or groups added yet.",
          manageCta: "Manage flock",
        },
        health: {
          title: "Health",
          activeIssuesLabel: "Issues",
          treatmentsLabel: "Treatments",
          preventionsLabel: "Upcoming",
          kitAlertsLabel: "Kit alerts",
          allClear: "Flock is clear with no active alerts.",
          openCta: "Open Health",
        },
        feed: {
          title: "Feed & water",
          suppliesLabel: "Supplies",
          lowStockLabel: "Low stock",
          waterCareLabel: "Latest water/care",
          noWaterLogs: "No recent water care logs.",
          openCta: "Open Feed",
        },
        economy: {
          title: "Economy",
          incomeLabel: "Month income",
          expensesLabel: "Month expenses",
          netLabel: "Month net",
          receivablesLabel: "Receivables",
          openCta: "Open Economy",
        },
        stats: {
          title: "Statistics",
          total7dLabel: "Last 7 days",
          avgLabel: "Daily average",
          openCta: "Open stats",
        },
      },
    },
    flock: {
      healthy: "Healthy",
      observation: "Monitoring",
      weeksUnit: "weeks",
      monthsUnit: "months",
      addHensFlow: {
        addHensCta: "Add hens",
        chooserTitle: "Add hens",
        chooserSubtitle: "Pick the fastest setup for your flock.",
        createGroupTitle: "Create group",
        createGroupHint: "Just a name and bird count. Best for fast setup.",
        individualModeTitle: "Individual management (advanced mode)",
        individualModeHint: "Detailed card and health log per hen.",
        breedOptionalLabel: "Breed (optional)",
        ageMonthsOptionalLabel: "Approx. age (months, optional)",
        hatchDateOptionalLabel: "Hatch date (optional)",
        approxAgeShort: (months) => `~${months} ${months === 1 ? "mo" : "mos"}`,
        coopOptionalLabel: "Coop",
      },
    },
    eggs: {
      headerTitle: "Production",
      periods: {
        week: "Week",
        month: "Month",
        quarter: "Quarter",
        year: "Year",
      },
      eggsWord: "Eggs",
      vsPrevPeriod: "vs. previous period",
      dailyAvg: "Daily avg",
      dailyAvgDaysHint: (days) => `Across ${days} logged ${days === 1 ? "day" : "days"}`,
      bestDay: "Best day",
      insightGoodTitle: "Great job!",
      insightGoodBody: "You maintained strong egg production in this period.",
      insightNeutralTitle: "Steady laying",
      insightNeutralBody: "Keep logging daily collections to spot trends early.",
      insightEmptyTitle: "No collections yet",
      insightEmptyBody: "Tap \"+ Log eggs\" to record your daily collection.",
      allocationTitle: "Inventory & commitments breakdown",
      requestedRecurringLabel: "Requested (regulars)",
      requestedRecurringHint: "Weekly forecast; not deducted from stock",
      reservedOrdersLabel: "Reserved (orders)",
      deliveredEggsLabel: "Delivered / sold",
      quickEntry: {
        cta: "+ Log eggs",
        today: "Today",
        yesterday: "Yesterday",
        otherDate: "Pick date",
        prevMonth: "Previous month",
        nextMonth: "Next month",
        consecutiveDaysHint: "Swipe to pick any consecutive day of the month.",
        zeroToggle: "No collection (0 eggs)",
        zeroBanner: "Saves this day as confirmed zero production without modifying stock.",
        detailsToggle: "+ Time, broken, or notes",
        hideDetails: "Hide details",
        saveCta: "SAVE COLLECTION",
        saveZeroCta: "CONFIRM 0 EGGS",
        savedToast: (qty, dateText) => `Saved ${qty} eggs (${dateText})`,
        savedZeroToast: (dateText) => `Confirmed zero eggs (${dateText})`,
      },
      dayStates: {
        recorded: "Logged",
        zeroConfirmed: "Zero (0)",
        unlogged: "Unlogged",
        addForDayCta: "+ Add collection",
        confirmZeroDayCta: "Mark 0 eggs",
        zeroRecordLabel: "No collection (0 eggs)",
        zeroRecordHint: "Confirmed zero-production day. Does not change inventory.",
        unloggedHint: "No entry for this day. Not counted as 0 eggs.",
      },
      dailyReminderSettings: {
        sectionTitle: "Daily egg reminder",
        enableLabel: "Daily collection reminder",
        enableHint: "Shows a prompt at your chosen time if today's eggs are not logged yet.",
        timeLabel: "Reminder time",
        weekdaysLabel: "Active days",
        weekdayLetters: ["S", "M", "T", "W", "T", "F", "S"],
      },
      collectionReminders: {
        todayTitle: "Have you collected today's eggs?",
        yesterdayTitle: "Forgot to log yesterday's eggs?",
        actionCta: "Log eggs",
      },
      destinationSummary: {
        title: "Production summary",
        periods: {
          day: "Day",
          week: "Week",
          month: "Month",
        },
        collected: "Eggs collected",
        sold: "Eggs sold",
        consumed: "Home consumption",
        available: "Eggs available",
      },
      autoconsumo: {
        cta: "Log home use",
        modalTitle: "Log home consumption",
        editModalTitle: "Edit home consumption",
        subtitle: "Deduct eggs used at home without counting them as sales or breakage.",
        presetsLabel: "Quick amounts",
        quantityLabel: "Egg quantity",
        sourceGroupLabel: "Group or coop (optional)",
        allGroupsOption: "General / whole flock",
        availableBadge: (available) => `Available: ${available} eggs`,
        saveCta: "SAVE HOME USE",
        savedToast: (qty, dateText) => `Home consumption saved: ${qty} eggs (${dateText})`,
        updatedToast: (qty) => `Home consumption updated to ${qty} eggs`,
        annulCta: "Cancel entry",
        annulConfirmTitle: "Cancel home consumption",
        annulConfirmMessage: (qty, dateText) => `Return ${qty} eggs from ${dateText} back to available inventory?`,
        annulledToast: (qty) => `Home consumption cancelled (+${qty} eggs returned to stock)`,
        historyTitle: "Home consumption",
        historyEmpty: "No home consumption logged yet.",
        editAction: "Edit",
        insufficientStock: (available) => `Not enough eggs available (max ${available}).`,
      },
    },
    economy: {
      thisMonth: "This month",
      allTime: "All time",
      salesShort: "Sales",
      expensesShort: "Expenses",
      recentOps: "Recent transactions",
      seeAll: "See all",
      eggSaleTitle: "Egg sale",
      noOps: "No transactions in this period",
      segments: {
        regulars: "Regulars",
        deliveries: "Deliveries",
      },
      regulars: {
        panelTitle: "Regular customers",
        activeCustomers: "Active customers",
        needingEggs: "Need eggs",
        scheduledDeliveries: "Scheduled deliveries",
        pendingDeliveries: "Pending deliveries",
        customersWithDebt: "With unpaid balance",
        committedDozens: "Committed dozens",
        dozensUnit: "doz.",
        filters: {
          all: "All",
          needs: "Need eggs",
          upcoming: "Upcoming",
          debt: "Unpaid debt",
          paused: "Paused",
        },
        sortLabel: "Sort",
        sorts: {
          nextDelivery: "Next delivery",
          name: "Name",
          debt: "Pending debt",
        },
        empty: "No regular customers match this filter. Tap + to set one up.",
        regularBadge: "Regular",
        convertToRegular: "Set as regular customer",
        needStates: {
          needs: "Needs eggs",
          not_now: "Not right now",
          paused: "Paused",
        },
        customerStatuses: {
          active: "Active",
          inactive: "Inactive",
        },
        units: {
          eggs: "Eggs",
          half_dozen: "Half dozens",
          dozen: "Dozens",
          custom: "Custom pack",
        },
        frequencies: {
          weekly: "Weekly",
          biweekly: "Biweekly",
          monthly: "Monthly",
          custom: "Custom",
        },
        weekdays: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        lastPurchaseLabel: "Last purchase",
        nextDeliveryLabel: "Next delivery",
        usualOrderLabel: "Usual order",
        agreedPriceLabel: "Agreed price",
        registeredSinceLabel: "Joined",
        noDateYet: "No date",
      },
      form: {
        isRegularLabel: "Regular customer / recurring sales",
        isRegularHint: "Enables weekly route planning, fast deliveries, and need tracking.",
        customerStatusLabel: "Customer status",
        needStateLabel: "Current need",
        usualQuantityLabel: "Usual quantity",
        quantityUnitLabel: "Unit",
        customUnitSizeLabel: "Eggs per unit",
        frequencyLabel: "Frequency",
        customIntervalDaysLabel: "Every N days",
        preferredDayLabel: "Preferred delivery day",
        noPreferredDay: "Any day",
        nextDeliveryDateLabel: "Next expected delivery",
        agreedPackSizeLabel: "Pricing pack (eggs)",
        agreedPackPriceLabel: "Agreed pack price (€)",
        registeredAtLabel: "Registration date",
      },
      delivery: {
        modalTitle: "Record delivery",
        correctModalTitle: "Edit delivery",
        registerButton: "Record delivery",
        editDeliveryButton: "Edit delivery",
        stockWarning: (needed, available) =>
          `Short by ${needed - available} eggs in inventory (available: ${available}).`,
        usualSuggestion: "Usual configuration applied",
        deliveredQtyLabel: "Delivered eggs",
        pricePerUnitLabel: "Pack price for delivery (€)",
        advanceNextDateLabel: "Automatically schedule next expected delivery",
        collectMultiTitle: "Collect debt / deliveries",
        collectMultiButton: "Collect payment",
        selectDeliveriesLabel: "Unpaid deliveries to cover",
        selectedDebtLabel: "Selected debt",
        totalDebtLabel: "Total pending debt",
        markPaidAction: "Mark paid",
      },
      planner: {
        title: "Weekly delivery plan",
        prevWeek: "Previous week",
        nextWeek: "Next week",
        currentWeek: "This week",
        totalNeededWeek: "Needed this week",
        availableStock: "Available stock",
        shortageBanner: (shortage, needed, available) =>
          `Short by ${shortage} eggs for this week's route (${needed} needed, ${available} available).`,
        stockReadyNote: "Stock is sufficient. Planning never deducts stock until delivered.",
        noDeliveriesWeek: "No recurring deliveries scheduled for this week.",
        daySummaryTotal: "Day total",
        overdueBadge: "Overdue",
        prepStatuses: {
          pending: "To prepare",
          prepared: "Prepared",
          delivered: "Delivered",
          skipped: "Skipped",
        },
        deliveryStatuses: {
          pending: "Pending",
          partial: "Partial",
          delivered: "Delivered",
          skipped: "Skipped",
        },
        unbilledBadge: "Not delivered",
        togglePrepared: "Prepared",
        togglePending: "Pending",
        skipDelivery: "Skip",
      },
      detail: {
        title: "Customer profile",
        financialTitle: "Financial summary",
        totalBought: "Total purchased",
        totalPaid: "Total paid",
        pendingDebt: "Pending debt",
        lastPayment: "Last payment",
        pendingDeliveriesTitle: "Unpaid deliveries",
        noPendingDeliveries: "No unpaid deliveries.",
        historyTitle: "Chronological history",
        historyEmpty: "No activity in this period.",
        cumulativeEggs: "Total eggs bought",
        cumulativeAmount: "Total billed",
        periodFilters: {
          all: "All",
          month: "Month",
          year: "Year",
          custom: "Range",
        },
        fromLabel: "From",
        toLabel: "To",
        eventLabels: {
          registered: "Registered as regular customer",
          quantity_changed: "Usual quantity updated",
          paused: "Subscription paused",
          resumed: "Customer reactivated",
          need_changed: "Need state updated",
          frequency_changed: "Frequency updated",
          status_changed: "Status changed",
          delivery: "Delivery recorded",
          delivery_updated: "Delivery edited",
          delivery_cancelled: "Delivery cancelled",
          payment: "Payment recorded",
        },
        orderLabel: "Order",
        deliveryLabel: "Delivery",
        paymentLabel: "Payment",
        editCustomer: "Edit profile",
        newOrderBtn: "NEW ORDER",
        registerDeliveryBtn: "RECORD DELIVERY",
        recordCollectionBtn: "COLLECT PAYMENT",
        defaultPaymentMethodLabel: "Default payment method",
        noPaymentPreference: "No preference",
      },
      quickOrder: {
        title: "New order",
        searchPlaceholder: "Search customer...",
        recentHeader: "Regulars & recent",
        newCustomerToggle: "+ New customer",
        newCustomerName: "Customer name",
        newCustomerPhone: "Phone (optional)",
        createAndSelect: "Create & select",
        occasionalChip: "Occasional buyer",
        quantityLabel: "Quantity",
        unitEggs: "Eggs",
        unitDozens: "Dozens",
        conversionEggsToDozens: (eggs, dozensText) => `${eggs} eggs · ${dozensText} doz.`,
        conversionDozensToEggs: (dozensText, eggs) => `${dozensText} doz. = ${eggs} eggs`,
        deliveryDateLabel: "Delivery date",
        today: "Today",
        tomorrow: "Tomorrow",
        dueTimeLabel: "Time (opt.)",
        totalLabel: "Total amount (€)",
        priceBuyerRate: "Customer's agreed rate",
        priceGlobalRate: "Default farm rate",
        addNoteToggle: "+ Add note",
        notesPlaceholder: "Optional notes...",
        saveOrderCta: "SAVE ORDER",
        saveAndAnother: "Save & add another",
        savedToast: (qty, client) => `Order saved: ${qty} eggs for ${client}`,
        stockUntouchedNote: "Orders never deduct inventory or log revenue until delivered.",
        reservedBreakdown: (reserved, free) =>
          `Already ordered: ${reserved} · Free to sell: ${free}`,
        reservedShortfall: (reserved, shortfall) =>
          `Already ordered: ${reserved} · Short by ${shortfall} eggs`,
        stockLeftAfterOrder: (remaining) =>
          remaining === 1
            ? "1 egg would remain free to sell."
            : `${remaining} eggs would remain free to sell.`,
        stockExceededWarning: (missing, available) =>
          missing === 1
            ? `Exceeds current stock by 1 egg (${available} avail.).`
            : `Exceeds current stock by ${missing} eggs (${available} avail.).`,
        stockReservedExceededWarning: (reserved, missing) =>
          missing === 1
            ? `Including pending orders (${reserved}), you'd be short 1 egg.`
            : `Including pending orders (${reserved}), you'd be short ${missing} eggs.`,
        stockZeroWarning: "No eggs available right now (you can still save this order).",
      },
      ordersView: {
        newOrderCta: "+ New order",
        summaryPending: "Pending orders",
        summaryEggs: "Requested eggs",
        summaryDozens: "Total dozens",
        summaryExpected: "Expected total",
        filters: {
          all: "All",
          pending: "To prepare",
          prepared: "Prepared",
          delivered: "Delivered",
          unpaid: "Unpaid",
        },
        groups: {
          overdue: "Overdue",
          today: "Today",
          tomorrow: "Tomorrow",
          upcoming: "Upcoming days",
          delivered: "Delivered",
        },
        deliverCta: "DELIVER",
        collectCta: "COLLECT",
        markPreparedCta: "Prepared",
        cancelCta: "Cancel",
        cancelConfirm: "Cancel this pending order? Stock and accounting remain untouched.",
        emptyAll: "No orders in this filter. Tap \"+ New order\" to jot one down in seconds.",
        unpaidBadge: "Unpaid",
        paidBadge: "Paid",
        partialBadge: "Partial",
        deliveredOnLabel: "Delivered",
      },
      orderDelivery: {
        title: "Deliver order",
        confirmCta: "CONFIRM DELIVERY",
        deliveredQtyLabel: "Delivered eggs",
        requestedQtyHint: (qty) => `Originally requested: ${qty} eggs`,
        deliveryDateLabel: "Delivery date",
        totalLabel: "Delivery amount (€)",
        stockAvailableOk: (available) => `Available stock: ${available} eggs`,
        stockInsufficient: (needed, available) =>
          `Insufficient stock: need ${needed} eggs, only ${available} available.`,
        howPaidTitle: "Payment status?",
        paidFullCta: "PAID",
        unpaidDebtCta: "PENDING PAYMENT",
        partialPayToggle: "Record partial payment",
        partialAmountLabel: "Amount paid now (€)",
        confirmPartialCta: "Save partial payment",
        paymentMethodLabel: "Payment method",
        deliveredSummary: (qty, totalFormatted) =>
          `Delivery saved: ${qty} eggs (${totalFormatted}). Stock deducted.`,
      },
    },
    modules: {
      healthCare: "Health & Care",
      feedWater: "Feed & Water",
      inventory: "Inventory",
      stats: "Statistics",
      reminders: "Reminders",
      settings: "Settings",
      backups: "Backups",
      motto: "Natural care, healthy flock",
      coreTitle: "Farm tools",
    },
    brand: {
      defaultTagline: "Rural rhythm · Calm, natural flock care",
      crestLabel: "Reserved brand mark space",
      farmTagLabel: "My homestead",
      taglineSettingLabel: "Brand tagline",
      taglineSettingPlaceholder: "Rural rhythm · Calm, natural flock care",
      taglineSettingHint: "Displayed in the OILOAK brand header and main navigation.",
      productionHighlight: "Today's harvest",
      quickActionsLabel: "Quick access",
    },
    moduleSubtitles: {
      hens: "Flock census, coops, and groups",
      eggs: "Daily collection, calendar, and egg stock",
      health: "Health tracking, treatments, and medicine kit",
      feed: "Feed pantry, intake, and water care",
      economy: "Orders, regular buyers, sales, and expenses",
      stats: "Real production trends and farm margins",
      reminders: "Daily routines and preventive alerts",
      settings: "Farm identity, language, theme, and backups",
      modules: "Every part of your farm, organized",
    },
    emptyStates: {
      hensTitle: "No hens logged yet",
      hensBody: "Add your first coop or individual hens to track them by flock or ring code.",
      coopsTitle: "No coops created yet",
      coopsBody: "Create your first coop to organize capacity, groups, and daily egg logs.",
      groupsTitle: "No active groups yet",
      groupsBody: "Open a coop to organize hens into groups by breed, age, or purpose.",
      eggsTitle: "No collections recorded yet",
      eggsBody: "Log today's eggs or catch up on previous days in just two taps.",
      movementsTitle: "No inventory movements yet",
      movementsBody: "Delivered orders, direct sales, and home use appear here automatically.",
      healthTitle: "Everything looks calm",
      healthBody: "Log observations, treatments, vaccinations, or preventive checks here.",
      kitTitle: "Medicine kit is empty",
      kitBody: "Add treatments, vitamins, or essentials to monitor stock and expiration dates.",
      feedTitle: "No feed supplies added",
      feedBody: "Register feed bags, grain, or grit to monitor intake and low-stock alerts.",
      waterTitle: "No water or hygiene logs",
      waterBody: "Record fresh water refills, drinker cleaning, and coop sanitation.",
      ordersTitle: "No active orders",
      ordersBody: "Jot down a quick order whenever someone asks for fresh eggs.",
      buyersTitle: "No buyers saved yet",
      buyersBody: "Save neighbors and regular customers for faster deliveries and payments.",
      expensesTitle: "No expenses recorded",
      expensesBody: "Track feed, bedding, and vet costs to see your real net margin.",
      remindersTitle: "All caught up",
      remindersBody: "Add cleaning, vaccination, or care reminders to keep your routine steady.",
      statsTitle: "Not enough data yet",
      statsBody: "Log egg collections, sales, or expenses to unlock real farm insights.",
    },
  },
  fr: {
    dashboard: {
      allGoodTitle: "Tout est en ordre",
      allGoodSub: "Aucune alerte importante",
      alertsTitle: (n) => `${n} ${n === 1 ? "alerte en attente" : "alertes en attente"}`,
      alertsSub: "Vérifiez santé, stocks ou tâches à venir",
      thisMonth: "Ce mois-ci",
      eggChartTitle: "Production d'œufs",
      last7Days: "7 derniers jours",
      upcomingTasks: "Prochaines tâches",
      seeAll: "Voir tout",
      noTasks: "Aucune tâche à venir",
      dueToday: "Aujourd'hui",
      dueTomorrow: "Demain",
      dueInDays: (d) => `Dans ${d} jours`,
      overdueDays: (d) => `Il y a ${d} jours`,
      quickAddTask: "Ajouter",
      ordersSection: {
        title: "COMMANDES",
        today: "Livraisons du jour",
        tomorrow: "Pour demain",
        overdue: "En retard",
        eggsToPrep: "Œufs à préparer",
        newOrderCta: "+ Nouvelle commande",
        viewDeliveries: "Voir livraisons",
        pendingCollections: "Encaissements dus",
      },
      todayProduction: {
        title: "Production du jour",
        registerCta: "+ Enregistrer œufs",
        statusRecorded: "Enregistré",
        statusZero: "Aucune récolte (0)",
        statusPending: "En attente",
        lastCollectionLabel: "Dernière récolte",
        noCollectionYet: "Pas encore de récolte aujourd'hui",
      },
      yesterdayPrompt: {
        title: "Avez-vous oublié les œufs d'hier ?",
        action: "Saisir hier",
      },
      dailyReminder: {
        title: "Avez-vous enregistré les œufs du jour ?",
        subtitle: "Ajoutez la récolte ou confirmez 0 œuf aujourd'hui.",
        registerNow: "Enregistrer",
        remindLater: "Plus tard",
        alreadyLogged: "Déjà fait",
      },
      quickActions: {
        title: "Actions principales",
        registerEggs: "Enregistrer œufs",
        newOrder: "Noter une commande",
        registerAutoconsumo: "Consommation maison",
      },
      customization: {
        customizeButton: "Personnaliser l'accueil",
        modalTitle: "Personnaliser l'accueil",
        modalSubtitle: "Choisissez les modules visibles à l'accueil, leur taille et leur ordre.",
        modeLabel: "Mode du tableau de bord",
        modes: {
          simple: {
            title: "Simple",
            hint: "L'essentiel du quotidien : ponte, météo, commandes, autoconsommation et poules.",
          },
          full: {
            title: "Complet",
            hint: "Affiche les 10 modules disponibles sur l'écran d'accueil.",
          },
          custom: {
            title: "Personnalisé",
            hint: "Activez ou masquez précisément les modules souhaités.",
          },
        },
        cardSizeLabel: "Taille des cartes",
        cardSizes: {
          compact: {
            title: "Compact",
            hint: "Résumé concis et vue plus dense.",
          },
          large: {
            title: "Grand",
            hint: "Plus d'indicateurs, graphiques et détails.",
          },
        },
        modulesSectionTitle: "Modules et ordre",
        reorderHint: "Glissez ou utilisez les flèches pour réorganiser.",
        moveUp: "Monter le module",
        moveDown: "Descendre le module",
        restoreDefaults: "Rétablir les réglages par défaut",
        done: "Terminé",
        minOneWarning: "L'accueil doit conserver au moins 1 module visible.",
        hiddenNote: "Masquer un module ne supprime aucune donnée ; il reste dans le menu.",
        activeCountLabel: (visible, total) => `${visible} sur ${total} actifs`,
        quickActionsSectionTitle: "Raccourcis rapides",
        quickActionsHint: "Boutons compacts en haut de l'accueil, indépendants des modules.",
        quickActionsCountLabel: (visible, total) => `${visible} sur ${total} visibles`,
        restoreQuickActions: "Rétablir les raccourcis",
        quickActionsHiddenNote: "Masquer un raccourci laisse la fonction disponible dans sa section.",
        quickActionsMoveUp: "Monter le raccourci",
        quickActionsMoveDown: "Descendre le raccourci",
        quickActionsItems: {
          register_eggs: {
            title: "Enregistrer œufs",
            description: "Accès rapide pour noter la ponte du jour.",
          },
          new_order: {
            title: "Noter une commande",
            description: "Ajouter rapidement une commande client.",
          },
          register_autoconsumo: {
            title: "Consommation maison",
            description: "Noter les œufs consommés à la maison.",
          },
        },
        modules: {
          egg_collection: {
            title: "Récolte d'œufs",
            description: "Ponte du jour, dernière récolte et saisie rapide.",
          },
          available_eggs: {
            title: "Œufs disponibles",
            description: "Stock disponible en unités et douzaines.",
          },
          weather: {
            title: "Météo locale",
            description: "Température actuelle, pluie et prévisions sur plusieurs jours.",
          },
          orders_customers: {
            title: "Commandes et clients",
            description: "Livraisons en attente, œufs à préparer et paiements.",
          },
          autoconsumo: {
            title: "Autoconsommation",
            description: "Œufs consommés à la maison et ajout rapide.",
          },
          my_hens: {
            title: "Mes poules",
            description: "Poulaillers, lots et volailles actives.",
          },
          health: {
            title: "Santé",
            description: "Incidents actifs, traitements et pharmacie.",
          },
          feed: {
            title: "Alimentation",
            description: "Stock d'aliments, alertes et suivi de l'eau.",
          },
          economy: {
            title: "Économie",
            description: "Revenus, dépenses, solde du mois et impayés.",
          },
          stats: {
            title: "Statistiques",
            description: "Tendance de ponte des 7 derniers jours.",
          },
          reminders: {
            title: "Tâches et rappels",
            description: "Prochaines tâches du poulailler à faire.",
          },
        },
      },
      moduleCards: {
        autoconsumo: {
          title: "Autoconsommation",
          consumedLabel: "Consommés maison",
          availableLabel: "Disponibles",
          lastEntryLabel: "Dernier relevé",
          emptyEntry: "Aucune consommation maison enregistrée.",
          quickCta: "+ Consommation maison",
          viewAll: "Voir l'historique",
        },
        myHens: {
          title: "Mes poules",
          coopsLabel: "Poulaillers",
          birdsLabel: "Volailles",
          groupsLabel: "Lots",
          emptyHens: "Aucune poule ni lot enregistré.",
          manageCta: "Gérer le cheptel",
        },
        health: {
          title: "Santé",
          activeIssuesLabel: "Incidents",
          treatmentsLabel: "Traitements",
          preventionsLabel: "À venir",
          kitAlertsLabel: "Pharmacie",
          allClear: "Aucune alerte sanitaire active.",
          openCta: "Ouvrir Santé",
        },
        feed: {
          title: "Alimentation",
          suppliesLabel: "Produits",
          lowStockLabel: "Stock bas",
          waterCareLabel: "Dernier soin eau",
          noWaterLogs: "Aucun relevé d'eau récent.",
          openCta: "Ouvrir Alimentation",
        },
        economy: {
          title: "Économie",
          incomeLabel: "Revenus mois",
          expensesLabel: "Dépenses mois",
          netLabel: "Solde mois",
          receivablesLabel: "À encaisser",
          openCta: "Ouvrir Économie",
        },
        stats: {
          title: "Statistiques",
          total7dLabel: "7 derniers jours",
          avgLabel: "Moyenne / jour",
          openCta: "Voir les stats",
        },
      },
    },
    flock: {
      healthy: "Saine",
      observation: "En observation",
      weeksUnit: "semaines",
      monthsUnit: "mois",
      addHensFlow: {
        addHensCta: "Ajouter des poules",
        chooserTitle: "Ajouter des poules",
        chooserSubtitle: "Choisissez le mode le plus simple.",
        createGroupTitle: "Créer un groupe",
        createGroupHint: "Juste un nom et un effectif. Rapide au quotidien.",
        individualModeTitle: "Gestion individuelle (mode avancé)",
        individualModeHint: "Fiche et suivi sanitaire par poule.",
        breedOptionalLabel: "Race (optionnel)",
        ageMonthsOptionalLabel: "Âge approx. (mois, optionnel)",
        hatchDateOptionalLabel: "Date de naissance (optionnel)",
        approxAgeShort: (months) => `~${months} mois`,
        coopOptionalLabel: "Poulailler",
      },
    },
    eggs: {
      headerTitle: "Production",
      periods: {
        week: "Semaine",
        month: "Mois",
        quarter: "Trimestre",
        year: "Année",
      },
      eggsWord: "Œufs",
      vsPrevPeriod: "vs. période préc.",
      dailyAvg: "Moyenne / jour",
      dailyAvgDaysHint: (days) => `Sur ${days} ${days === 1 ? "jour saisi" : "jours saisis"}`,
      bestDay: "Meilleur jour",
      insightGoodTitle: "Très bien !",
      insightGoodBody: "Vous avez maintenu une bonne ponte sur cette période.",
      insightNeutralTitle: "Ponte régulière",
      insightNeutralBody: "Continuez à noter vos récoltes quotidiennes.",
      insightEmptyTitle: "Aucune récolte",
      insightEmptyBody: "Appuyez sur «+ Enregistrer œufs» pour noter les œufs du jour.",
      allocationTitle: "Bilan du stock et engagements",
      requestedRecurringLabel: "Demandés (habituels)",
      requestedRecurringHint: "Prévision hebdomadaire sans déduire du stock",
      reservedOrdersLabel: "Réservés (commandes)",
      deliveredEggsLabel: "Livrés / vendus",
      quickEntry: {
        cta: "+ Enregistrer œufs",
        today: "Aujourd'hui",
        yesterday: "Hier",
        otherDate: "Autre date",
        prevMonth: "Mois précédent",
        nextMonth: "Mois suivant",
        consecutiveDaysHint: "Faites défiler pour choisir n'importe quel jour du mois.",
        zeroToggle: "Aucune récolte (0 œuf)",
        zeroBanner: "Confirme 0 œuf sans modifier le stock ni confondre avec un jour oublié.",
        detailsToggle: "+ Heure, cassés ou notes",
        hideDetails: "Masquer détails",
        saveCta: "ENREGISTRER",
        saveZeroCta: "CONFIRMER 0 ŒUF",
        savedToast: (qty, dateText) => `${qty} œufs enregistrés (${dateText})`,
        savedZeroToast: (dateText) => `Journée confirmée à 0 œuf (${dateText})`,
      },
      dayStates: {
        recorded: "Enregistré",
        zeroConfirmed: "0 œuf",
        unlogged: "Non saisi",
        addForDayCta: "+ Ajouter récolte",
        confirmZeroDayCta: "Confirmer 0 œuf",
        zeroRecordLabel: "Aucune récolte (0 œuf)",
        zeroRecordHint: "Journée confirmée sans ponte. N'affecte pas le stock.",
        unloggedHint: "Aucune saisie ce jour. Non compté comme 0 œuf.",
      },
      dailyReminderSettings: {
        sectionTitle: "Rappel quotidien des œufs",
        enableLabel: "Rappel quotidien",
        enableHint: "Affiche un rappel à l'heure choisie si les œufs du jour ne sont pas saisis.",
        timeLabel: "Heure du rappel",
        weekdaysLabel: "Jours actifs",
        weekdayLetters: ["D", "L", "M", "M", "J", "V", "S"],
      },
      collectionReminders: {
        todayTitle: "Avez-vous ramassé les œufs d'aujourd'hui ?",
        yesterdayTitle: "Avez-vous oublié d'enregistrer les œufs d'hier ?",
        actionCta: "Enregistrer œufs",
      },
      destinationSummary: {
        title: "Résumé de production",
        periods: {
          day: "Jour",
          week: "Semaine",
          month: "Mois",
        },
        collected: "Œufs ramassés",
        sold: "Œufs vendus",
        consumed: "Œufs consommés à la maison",
        available: "Œufs disponibles",
      },
      autoconsumo: {
        cta: "Consommation maison",
        modalTitle: "Consommation à la maison",
        editModalTitle: "Modifier autoconsommation",
        subtitle: "Déduit du stock pour la maison sans compter comme vente ni perte.",
        presetsLabel: "Quantités rapides",
        quantityLabel: "Nombre d'œufs",
        sourceGroupLabel: "Groupe ou poulailler (optionnel)",
        allGroupsOption: "Général / tout l'élevage",
        availableBadge: (available) => `Disponibles : ${available} œufs`,
        saveCta: "ENREGISTRER",
        savedToast: (qty, dateText) => `Autoconsommation enregistrée : ${qty} œufs (${dateText})`,
        updatedToast: (qty) => `Autoconsommation mise à jour (${qty} œufs)`,
        annulCta: "Annuler",
        annulConfirmTitle: "Annuler l'autoconsommation",
        annulConfirmMessage: (qty, dateText) => `Rendre ${qty} œufs du ${dateText} au stock disponible ?`,
        annulledToast: (qty) => `Autoconsommation annulée (+${qty} œufs rendus au stock)`,
        historyTitle: "Consommation maison",
        historyEmpty: "Aucune consommation maison enregistrée.",
        editAction: "Modifier",
        insufficientStock: (available) => `Stock insuffisant (max ${available}).`,
      },
    },
    economy: {
      thisMonth: "Ce mois-ci",
      allTime: "Tout",
      salesShort: "Ventes",
      expensesShort: "Dépenses",
      recentOps: "Dernières opérations",
      seeAll: "Voir tout",
      eggSaleTitle: "Vente d'œufs",
      noOps: "Aucune opération sur cette période",
      segments: {
        regulars: "Habituels",
        deliveries: "Livraisons",
      },
      regulars: {
        panelTitle: "Clients habituels",
        activeCustomers: "Clients actifs",
        needingEggs: "Besoin d'œufs",
        scheduledDeliveries: "Livraisons prévues",
        pendingDeliveries: "En attente",
        customersWithDebt: "Avec solde dû",
        committedDozens: "Douzaines engagées",
        dozensUnit: "douz.",
        filters: {
          all: "Tous",
          needs: "Besoin d'œufs",
          upcoming: "À venir",
          debt: "Impayés",
          paused: "En pause",
        },
        sortLabel: "Trier",
        sorts: {
          nextDelivery: "Prochaine livraison",
          name: "Nom",
          debt: "Dette",
        },
        empty: "Aucun client habituel dans ce filtre.",
        regularBadge: "Habituel",
        convertToRegular: "Définir comme habituel",
        needStates: {
          needs: "Besoin d'œufs",
          not_now: "Pas maintenant",
          paused: "En pause",
        },
        customerStatuses: {
          active: "Actif",
          inactive: "Inactif",
        },
        units: {
          eggs: "Œufs",
          half_dozen: "Demi-douzaines",
          dozen: "Douzaines",
          custom: "Lot personnalisé",
        },
        frequencies: {
          weekly: "Hebdomadaire",
          biweekly: "Bimensuelle",
          monthly: "Mensuelle",
          custom: "Personnalisée",
        },
        weekdays: ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"],
        lastPurchaseLabel: "Dernier achat",
        nextDeliveryLabel: "Prochaine livraison",
        usualOrderLabel: "Commande habituelle",
        agreedPriceLabel: "Tarif convenu",
        registeredSinceLabel: "Inscription",
        noDateYet: "Sans date",
      },
      form: {
        isRegularLabel: "Client habituel / vente récurrente",
        isRegularHint: "Active la planification hebdomadaire et le suivi des besoins.",
        customerStatusLabel: "Statut du client",
        needStateLabel: "Besoin actuel",
        usualQuantityLabel: "Quantité habituelle",
        quantityUnitLabel: "Unité",
        customUnitSizeLabel: "Œufs par unité",
        frequencyLabel: "Fréquence",
        customIntervalDaysLabel: "Tous les N jours",
        preferredDayLabel: "Jour de livraison préféré",
        noPreferredDay: "N'importe quel jour",
        nextDeliveryDateLabel: "Prochaine livraison prévue",
        agreedPackSizeLabel: "Lot tarif (œufs)",
        agreedPackPriceLabel: "Tarif convenu du lot (€)",
        registeredAtLabel: "Date d'inscription",
      },
      delivery: {
        modalTitle: "Enregistrer une livraison",
        correctModalTitle: "Modifier la livraison",
        registerButton: "Enregistrer livraison",
        editDeliveryButton: "Modifier livraison",
        stockWarning: (needed, available) =>
          `Il manque ${needed - available} œufs en stock (disponibles : ${available}).`,
        usualSuggestion: "Configuration habituelle appliquée",
        deliveredQtyLabel: "Œufs livrés",
        pricePerUnitLabel: "Tarif du lot pour cette livraison (€)",
        advanceNextDateLabel: "Planifier automatiquement la prochaine livraison",
        collectMultiTitle: "Encaisser des livraisons",
        collectMultiButton: "Encaisser la dette",
        selectDeliveriesLabel: "Livraisons impayées à couvrir",
        selectedDebtLabel: "Dette sélectionnée",
        totalDebtLabel: "Dette totale",
        markPaidAction: "Marquer payé",
      },
      planner: {
        title: "Planification hebdomadaire",
        prevWeek: "Semaine préc.",
        nextWeek: "Semaine suiv.",
        currentWeek: "Cette semaine",
        totalNeededWeek: "Besoins semaine",
        availableStock: "Stock disponible",
        shortageBanner: (shortage, needed, available) =>
          `Il manque ${shortage} œufs pour la tournée (${needed} requis, ${available} disponibles).`,
        stockReadyNote: "Stock suffisant. Le stock n'est déduit qu'à la livraison réelle.",
        noDeliveriesWeek: "Aucune livraison récurrente prévue cette semaine.",
        daySummaryTotal: "Total du jour",
        overdueBadge: "En retard",
        prepStatuses: {
          pending: "À préparer",
          prepared: "Préparé",
          delivered: "Livré",
          skipped: "Ignoré",
        },
        deliveryStatuses: {
          pending: "En attente",
          partial: "Partielle",
          delivered: "Livrée",
          skipped: "Ignorée",
        },
        unbilledBadge: "Non livré",
        togglePrepared: "Préparé",
        togglePending: "En attente",
        skipDelivery: "Ignorer",
      },
      detail: {
        title: "Fiche client",
        financialTitle: "Situation financière",
        totalBought: "Total acheté",
        totalPaid: "Total payé",
        pendingDebt: "Reste dû",
        lastPayment: "Dernier paiement",
        pendingDeliveriesTitle: "Livraisons impayées",
        noPendingDeliveries: "Aucune livraison impayée.",
        historyTitle: "Historique chronologique",
        historyEmpty: "Aucune opération sur cette période.",
        cumulativeEggs: "Œufs cumulés",
        cumulativeAmount: "Montant cumulé",
        periodFilters: {
          all: "Tout",
          month: "Mois",
          year: "Année",
          custom: "Période",
        },
        fromLabel: "Du",
        toLabel: "Au",
        eventLabels: {
          registered: "Ajouté aux clients habituels",
          quantity_changed: "Quantité habituelle modifiée",
          paused: "Abonnement en pause",
          resumed: "Besoin réactivé",
          need_changed: "Besoin modifié",
          frequency_changed: "Fréquence modifiée",
          status_changed: "Statut modifié",
          delivery: "Livraison enregistrée",
          delivery_updated: "Livraison modifiée",
          delivery_cancelled: "Livraison annulée",
          payment: "Paiement enregistré",
        },
        orderLabel: "Commande",
        deliveryLabel: "Livraison",
        paymentLabel: "Paiement",
        editCustomer: "Modifier la fiche",
        newOrderBtn: "NOUVELLE COMMANDE",
        registerDeliveryBtn: "ENREGISTRER LIVRAISON",
        recordCollectionBtn: "ENREGISTRER PAIEMENT",
        defaultPaymentMethodLabel: "Mode de paiement habituel",
        noPaymentPreference: "Aucune préférence",
      },
      quickOrder: {
        title: "Nouvelle commande",
        searchPlaceholder: "Rechercher client...",
        recentHeader: "Habituels et récents",
        newCustomerToggle: "+ Nouveau client",
        newCustomerName: "Nom du client",
        newCustomerPhone: "Téléphone (optionnel)",
        createAndSelect: "Créer et utiliser",
        occasionalChip: "Client occasionnel",
        quantityLabel: "Quantité",
        unitEggs: "Œufs",
        unitDozens: "Douzaines",
        conversionEggsToDozens: (eggs, dozensText) => `${eggs} œufs · ${dozensText} douz.`,
        conversionDozensToEggs: (dozensText, eggs) => `${dozensText} douz. = ${eggs} œufs`,
        deliveryDateLabel: "Livraison prévue",
        today: "Aujourd'hui",
        tomorrow: "Demain",
        dueTimeLabel: "Heure (opt.)",
        totalLabel: "Montant total (€)",
        priceBuyerRate: "Tarif convenu du client",
        priceGlobalRate: "Tarif général",
        addNoteToggle: "+ Ajouter une note",
        notesPlaceholder: "Remarques optionnelles...",
        saveOrderCta: "ENREGISTRER COMMANDE",
        saveAndAnother: "Enregistrer et suivante",
        savedToast: (qty, client) => `Commande enregistrée : ${qty} œufs pour ${client}`,
        stockUntouchedNote: "La commande ne modifie ni le stock ni le chiffre avant la livraison.",
        reservedBreakdown: (reserved, free) =>
          `Déjà commandés : ${reserved} · Libres à vendre : ${free}`,
        reservedShortfall: (reserved, shortfall) =>
          `Déjà commandés : ${reserved} · Il manque ${shortfall} œufs`,
        stockLeftAfterOrder: (remaining) =>
          remaining === 1
            ? "Il resterait 1 œuf libre à vendre."
            : `Il resterait ${remaining} œufs libres à vendre.`,
        stockExceededWarning: (missing, available) =>
          missing === 1
            ? `Dépasse le stock actuel d'1 œuf (${available} disp.).`
            : `Dépasse le stock actuel de ${missing} œufs (${available} disp.).`,
        stockReservedExceededWarning: (reserved, missing) =>
          missing === 1
            ? `Avec les commandes en cours (${reserved}), il manquerait 1 œuf.`
            : `Avec les commandes en cours (${reserved}), il manquerait ${missing} œufs.`,
        stockZeroWarning: "Aucun œuf disponible pour l'instant (vous pouvez noter la commande).",
      },
      ordersView: {
        newOrderCta: "+ Nouvelle commande",
        summaryPending: "Commandes en attente",
        summaryEggs: "Œufs demandés",
        summaryDozens: "Total douzaines",
        summaryExpected: "Montant prévu",
        filters: {
          all: "Toutes",
          pending: "À préparer",
          prepared: "Préparées",
          delivered: "Livrées",
          unpaid: "À encaisser",
        },
        groups: {
          overdue: "En retard",
          today: "Aujourd'hui",
          tomorrow: "Demain",
          upcoming: "Prochains jours",
          delivered: "Livrées",
        },
        deliverCta: "LIVRER",
        collectCta: "ENCAISSER",
        markPreparedCta: "Préparée",
        cancelCta: "Annuler",
        cancelConfirm: "Annuler cette commande ? Ni le stock ni la caisse ne seront touchés.",
        emptyAll: "Aucune commande dans ce filtre.",
        unpaidBadge: "À encaisser",
        paidBadge: "Encaissé",
        partialBadge: "Partiel",
        deliveredOnLabel: "Livrée",
      },
      orderDelivery: {
        title: "Livrer la commande",
        confirmCta: "CONFIRMER LIVRAISON",
        deliveredQtyLabel: "Œufs livrés",
        requestedQtyHint: (qty) => `Demandés initialement : ${qty} œufs`,
        deliveryDateLabel: "Date de livraison",
        totalLabel: "Montant livraison (€)",
        stockAvailableOk: (available) => `Stock disponible : ${available} œufs`,
        stockInsufficient: (needed, available) =>
          `Stock insuffisant : ${needed} requis, ${available} disponibles.`,
        howPaidTitle: "Statut du paiement ?",
        paidFullCta: "PAYÉ",
        unpaidDebtCta: "PAIEMENT EN ATTENTE",
        partialPayToggle: "Paiement partiel",
        partialAmountLabel: "Montant payé (€)",
        confirmPartialCta: "Enregistrer paiement partiel",
        paymentMethodLabel: "Méthode",
        deliveredSummary: (qty, totalFormatted) =>
          `Livraison enregistrée : ${qty} œufs (${totalFormatted}). Stock déduit.`,
      },
    },
    modules: {
      healthCare: "Santé et soins",
      feedWater: "Alimentation et eau",
      inventory: "Inventaire",
      stats: "Statistiques",
      reminders: "Rappels",
      settings: "Paramètres",
      backups: "Sauvegardes",
      motto: "Soins naturels, vie saine",
      coreTitle: "Outils de la ferme",
    },
    brand: {
      defaultTagline: "Vie rurale · Soins naturels et sérénité",
      crestLabel: "Emplacement réservé au logo",
      farmTagLabel: "Mon poulailler",
      taglineSettingLabel: "Phrase de marque",
      taglineSettingPlaceholder: "Vie rurale · Soins naturels et sérénité",
      taglineSettingHint: "Affichée dans l'en-tête OILOAK et le menu principal.",
      productionHighlight: "Récolte du jour",
      quickActionsLabel: "Accès directs",
    },
    moduleSubtitles: {
      hens: "Cheptel, poulaillers et lots",
      eggs: "Récolte quotidienne, calendrier et stocks",
      health: "Suivi sanitaire, traitements et pharmacie",
      feed: "Aliments, consommation et soin de l'eau",
      economy: "Commandes, clients réguliers, ventes et dépenses",
      stats: "Tendances réelles et rentabilité de l'élevage",
      reminders: "Routines quotidiennes et alertes préventives",
      settings: "Identité de la ferme, langue, thème et sauvegardes",
      modules: "Tous les espaces de votre élevage",
    },
    emptyStates: {
      hensTitle: "Aucune poule enregistrée",
      hensBody: "Créez votre premier poulailler ou ajoutez vos poules par lot ou bague.",
      coopsTitle: "Aucun poulailler créé",
      coopsBody: "Ajoutez un poulailler pour suivre sa capacité, ses lots et la ponte.",
      groupsTitle: "Aucun lot actif",
      groupsBody: "Ouvrez un poulailler pour organiser vos poules par race ou âge.",
      eggsTitle: "Aucune récolte enregistrée",
      eggsBody: "Notez les œufs d'aujourd'hui ou rattrapez un jour passé en deux gestes.",
      movementsTitle: "Aucun mouvement de stock",
      movementsBody: "Les commandes livrées et la consommation familiale s'afficheront ici.",
      healthTitle: "Le cheptel est serein",
      healthBody: "Enregistrez ici observations, traitements, vaccins et soins préventifs.",
      kitTitle: "Pharmacie vide",
      kitBody: "Ajoutez soins, vitamines ou matériel pour suivre les stocks et dates limites.",
      feedTitle: "Aucun aliment en réserve",
      feedBody: "Enregistrez grains, granulés ou compléments pour suivre les alertes de stock.",
      waterTitle: "Aucun soin d'eau enregistré",
      waterBody: "Notez les renouvellements d'eau, nettoyages et désinfections.",
      ordersTitle: "Aucune commande en cours",
      ordersBody: "Notez une commande en quelques secondes lorsqu'on vous réserve des œufs.",
      buyersTitle: "Aucun client enregistré",
      buyersBody: "Ajoutez vos voisins ou clients habituels pour faciliter livraisons et paiements.",
      expensesTitle: "Aucune dépense enregistrée",
      expensesBody: "Notez aliments et frais courants pour connaître votre bénéfice réel.",
      remindersTitle: "Aucune tâche en attente",
      remindersBody: "Ajoutez des rappels de nettoyage ou de soins pour garder le rythme.",
      statsTitle: "Pas encore assez de données",
      statsBody: "Enregistrez vos récoltes, ventes ou dépenses pour afficher les graphiques réels.",
    },
  },
  eu: {
    dashboard: {
      allGoodTitle: "Dena ondo",
      allGoodSub: "Alerta garrantzitsurik gabe",
      alertsTitle: (n) => `${n} ${n === 1 ? "abisu zain" : "abisu zain"}`,
      alertsSub: "Berrikusi osasuna, stocka edo zereginak",
      thisMonth: "Hilabete hau",
      eggChartTitle: "Arrautza ekoizpena",
      last7Days: "Azken 7 egunak",
      upcomingTasks: "Hurrengo zereginak",
      seeAll: "Ikusi denak",
      noTasks: "Zereginik gabe",
      dueToday: "Gaur",
      dueTomorrow: "Bihar",
      dueInDays: (d) => `${d} egun barru`,
      overdueDays: (d) => `Duela ${d} egun`,
      quickAddTask: "Gehitu zeregina",
      ordersSection: {
        title: "ESKAERAK",
        today: "Gaurko entregak",
        tomorrow: "Biharko",
        overdue: "Atzeratuak",
        eggsToPrep: "Prestatzeko arrautzak",
        newOrderCta: "+ Eskaera berria",
        viewDeliveries: "Ikusi entregak",
        pendingCollections: "Kobratzeko daudenak",
      },
      todayProduction: {
        title: "Gaurko ekoizpena",
        registerCta: "+ Arrautzak erregistratu",
        statusRecorded: "Erregistratuta",
        statusZero: "Bilketa gabe (0)",
        statusPending: "Zain",
        lastCollectionLabel: "Azken bilketa",
        noCollectionYet: "Oraindik bilketarik gabe gaur",
      },
      yesterdayPrompt: {
        title: "Ahaztu al zaizu atzoko arrautzak erregistratzea?",
        action: "Atzokoa sartu",
      },
      dailyReminder: {
        title: "Gaurko arrautzak erregistratu al dituzu?",
        subtitle: "Sartu gaurko bilketa edo baieztatu 0 arrautza.",
        registerNow: "Orain erregistratu",
        remindLater: "Geroago gogorarazi",
        alreadyLogged: "Dagoeneko sartuta",
      },
      quickActions: {
        title: "Ekintza nagusiak",
        registerEggs: "Arrautzak erregistratu",
        newOrder: "Eskaera apuntatu",
        registerAutoconsumo: "Etxeko kontsumoa",
      },
      customization: {
        customizeButton: "Hasiera pertsonalizatu",
        modalTitle: "Hasiera pertsonalizatu",
        modalSubtitle: "Aukeratu hasieran ikusiko dituzun moduluak, haien tamaina eta ordena.",
        modeLabel: "Panelaren modua",
        modes: {
          simple: {
            title: "Modu sinplea",
            hint: "Eguneroko funtsezkoena: bilketa, eguraldia, eskaerak, etxeko kontsumoa eta oiloak.",
          },
          full: {
            title: "Modu osoa",
            hint: "Eskuragarri dauden 10 moduluak zuzenean hasieran erakusten ditu.",
          },
          custom: {
            title: "Pertsonalizatua",
            hint: "Aktibatu edo desaktibatu nahi dituzun moduluak banaka.",
          },
        },
        cardSizeLabel: "Txartelen tamaina",
        cardSizes: {
          compact: {
            title: "Trinkoa",
            hint: "Laburpen laburra eta ikuspegi trinkoagoa.",
          },
          large: {
            title: "Handia",
            hint: "Metrika, grafiko eta xehetasun gehiago.",
          },
        },
        modulesSectionTitle: "Moduluak eta ordena",
        reorderHint: "Arrastatu edo erabili geziak txartelak ordenatzeko.",
        moveUp: "Modulua igo",
        moveDown: "Modulua jaitsi",
        restoreDefaults: "Lehenetsitakoak berrezarri",
        done: "Eginda",
        minOneWarning: "Hasierak gutxienez modulu 1 mantendu behar du ikusgai.",
        hiddenNote: "Modulu bat ezkutatzeak ez ditu bere datuak ezabatzen; menuan eskuragarri jarraitzen du.",
        activeCountLabel: (visible, total) => `${visible}/${total} aktibo`,
        quickActionsSectionTitle: "Lasterbideak",
        quickActionsHint: "Hasierako goiko botoi trinkoak. Moduluetatik independenteak dira.",
        quickActionsCountLabel: (visible, total) => `${visible}/${total} ikusgai`,
        restoreQuickActions: "Lasterbideak berrezarri",
        quickActionsHiddenNote: "Lasterbide bat ezkutatzeak funtzioa bere atalean erabilgarri uzten du.",
        quickActionsMoveUp: "Lasterbidea igo",
        quickActionsMoveDown: "Lasterbidea jaitsi",
        quickActionsItems: {
          register_eggs: {
            title: "Arrautzak erregistratu",
            description: "Eguneko errutea azkar anotatzeko sarbidea.",
          },
          new_order: {
            title: "Eskaera apuntatu",
            description: "Bezeroaren eskaera berri bat azkar gehitu.",
          },
          register_autoconsumo: {
            title: "Etxeko kontsumoa",
            description: "Etxean kontsumitutako arrautzak erregistratu.",
          },
        },
        modules: {
          egg_collection: {
            title: "Arrautza bilketa",
            description: "Gaurko errutea, azken bilketa eta sarrera azkarra.",
          },
          available_eggs: {
            title: "Arrautza erabilgarriak",
            description: "Eskuragarri dauden arrautzak unitate eta dozenatan.",
          },
          weather: {
            title: "Eguraldi iragarpena",
            description: "Uneko tenperatura, euria eta datozen egunetako iragarpena.",
          },
          orders_customers: {
            title: "Eskaerak eta bezeroak",
            description: "Egiteko dauden entregak, prestatzeko arrautzak eta kobrantzak.",
          },
          autoconsumo: {
            title: "Etxeko kontsumoa",
            description: "Etxean kontsumitutako arrautzak eta erregistro azkarra.",
          },
          my_hens: {
            title: "Nire oiloak",
            description: "Oilo-etxeak, taldeak eta hegazti aktiboak.",
          },
          health: {
            title: "Osasuna",
            description: "Gorabehera aktiboak, tratamenduak eta botikina.",
          },
          feed: {
            title: "Elikadura",
            description: "Pentsu biltegia, stock baxua eta ura.",
          },
          economy: {
            title: "Ekonomia",
            description: "Hileko sarrerak, gastuak, saldoa eta kobrantzak.",
          },
          stats: {
            title: "Estatistikak",
            description: "Azken 7 egunetako errute joera.",
          },
          reminders: {
            title: "Zereginak eta abisuak",
            description: "Datozen oilategiko zereginak.",
          },
        },
      },
      moduleCards: {
        autoconsumo: {
          title: "Etxeko kontsumoa",
          consumedLabel: "Etxean kontsumituak",
          availableLabel: "Eskuragarri orain",
          lastEntryLabel: "Azken erregistroa",
          emptyEntry: "Oraindik ez dago etxeko kontsumorik.",
          quickCta: "+ Etxeko kontsumoa",
          viewAll: "Historikoa ikusi",
        },
        myHens: {
          title: "Nire oiloak",
          coopsLabel: "Oilo-etxeak",
          birdsLabel: "Hegaztiak",
          groupsLabel: "Taldeak",
          emptyHens: "Ez dago oilorik edo talderik oraindik.",
          manageCta: "Oiloak kudeatu",
        },
        health: {
          title: "Osasuna",
          activeIssuesLabel: "Gorabeherak",
          treatmentsLabel: "Tratamenduak",
          preventionsLabel: "Hurrengoak",
          kitAlertsLabel: "Botikina",
          allClear: "Taldea alerta aktiborik gabe dago.",
          openCta: "Osasuna ireki",
        },
        feed: {
          title: "Elikadura",
          suppliesLabel: "Produktuak",
          lowStockLabel: "Stock baxua",
          waterCareLabel: "Azken ura/garbiketa",
          noWaterLogs: "Uraren erregistro berririk ez.",
          openCta: "Elikadura ireki",
        },
        economy: {
          title: "Ekonomia",
          incomeLabel: "Hileko sarrerak",
          expensesLabel: "Hileko gastuak",
          netLabel: "Hileko saldoa",
          receivablesLabel: "Kobratzeke",
          openCta: "Ekonomia ireki",
        },
        stats: {
          title: "Estatistikak",
          total7dLabel: "Azken 7 egunak",
          avgLabel: "Eguneko batezbestekoa",
          openCta: "Estatistikak ikusi",
        },
      },
    },
    flock: {
      healthy: "Osasuntsu",
      observation: "Behaketan",
      weeksUnit: "aste",
      monthsUnit: "hilabete",
      addHensFlow: {
        addHensCta: "Oiloak gehitu",
        chooserTitle: "Oiloak gehitu",
        chooserSubtitle: "Aukeratu modurik azkarrena.",
        createGroupTitle: "Taldea sortu",
        createGroupHint: "Izena eta hegazti kopurua bakarrik. Azkar hasteko.",
        individualModeTitle: "Banakako kudeaketa (modu aurreratua)",
        individualModeHint: "Fitxa eta osasun jarraipena oilo bakoitzeko.",
        breedOptionalLabel: "Arraza (aukerakoa)",
        ageMonthsOptionalLabel: "Gutxi gorabeherako adina (hilabete, aukerakoa)",
        hatchDateOptionalLabel: "Jaiotze data (aukerakoa)",
        approxAgeShort: (months) => `~${months} hil.`,
        coopOptionalLabel: "Oiloategia",
      },
    },
    eggs: {
      headerTitle: "Ekoizpena",
      periods: {
        week: "Astea",
        month: "Hilabetea",
        quarter: "Hiruhilekoa",
        year: "Urtea",
      },
      eggsWord: "Arrautzak",
      vsPrevPeriod: "aurreko aldiarekin",
      dailyAvg: "Eguneko batezb.",
      dailyAvgDaysHint: (days) => `Erregistratutako ${days} egunetan`,
      bestDay: "Egun onena",
      insightGoodTitle: "Oso ondo!",
      insightGoodBody: "Ekoizpen ona mantendu duzu aldi honetan.",
      insightNeutralTitle: "Ekoizpen egonkorra",
      insightNeutralBody: "Jarraitu eguneroko bilketak erregistratzen.",
      insightEmptyTitle: "Bilketa gabe",
      insightEmptyBody: "Sakatu «+ Arrautzak erregistratu» gaurkoa gehitzeko.",
      allocationTitle: "Stockaren eta konpromisoen balantzea",
      requestedRecurringLabel: "Eskatutakoak (ohikoak)",
      requestedRecurringHint: "Asteko aurreikuspena stocka kendu gabe",
      reservedOrdersLabel: "Erreserbatuak (eskaerak)",
      deliveredEggsLabel: "Entregatuak / salduak",
      quickEntry: {
        cta: "+ Arrautzak erregistratu",
        today: "Gaur",
        yesterday: "Atzo",
        otherDate: "Beste data",
        prevMonth: "Aurreko hilabetea",
        nextMonth: "Hurrengo hilabetea",
        consecutiveDaysHint: "Irristatu hilabeteko edozein egun jarraian aukeratzeko.",
        zeroToggle: "Bilketa gabe (0 arrautza)",
        zeroBanner: "Ekoizpenik gabeko egun gisa gordetzen da stocka aldatu gabe.",
        detailsToggle: "+ Ordua, hautsiak edo oharrak",
        hideDetails: "Xehetasunak ezkutatu",
        saveCta: "BILKETA GORDE",
        saveZeroCta: "0 ARRAUTZA BAIEZTATU",
        savedToast: (qty, dateText) => `${qty} arrautza gordeta (${dateText})`,
        savedZeroToast: (dateText) => `0 arrautzako eguna baieztatua (${dateText})`,
      },
      dayStates: {
        recorded: "Erregistratuta",
        zeroConfirmed: "0 arrautza",
        unlogged: "Erregistrorik gabe",
        addForDayCta: "+ Bilketa gehitu",
        confirmZeroDayCta: "0 arrautza markatu",
        zeroRecordLabel: "Bilketa gabe (0 arrautza)",
        zeroRecordHint: "Ekoizpenik gabe baieztatutako eguna. Ez du stocka aldatzen.",
        unloggedHint: "Erregistrorik gabeko eguna. Ez da 0 gisa zenbatzen.",
      },
      dailyReminderSettings: {
        sectionTitle: "Arrautza bilketaren abisua",
        enableLabel: "Eguneroko abisua",
        enableHint: "Gaurko arrautzak sartu gabe badaude abisua erakusten du aukeratutako orduan.",
        timeLabel: "Abisu ordua",
        weekdaysLabel: "Egun aktiboak",
        weekdayLetters: ["I", "A", "A", "A", "O", "O", "L"],
      },
      collectionReminders: {
        todayTitle: "Bildu al dituzu gaurko arrautzak?",
        yesterdayTitle: "Ahaztu al zaizu atzoko arrautzak erregistratzea?",
        actionCta: "Arrautzak erregistratu",
      },
      destinationSummary: {
        title: "Ekoizpenaren laburpena",
        periods: {
          day: "Eguna",
          week: "Astea",
          month: "Hilabetea",
        },
        collected: "Bildutako arrautzak",
        sold: "Saldutako arrautzak",
        consumed: "Etxean kontsumituak",
        available: "Arrautza erabilgarriak",
      },
      autoconsumo: {
        cta: "Etxeko kontsumoa",
        modalTitle: "Etxeko kontsumoa erregistratu",
        editModalTitle: "Etxeko kontsumoa editatu",
        subtitle: "Etxerako erabilitako arrautzak deskontatzen ditu salmenta edo galera gisa kontatu gabe.",
        presetsLabel: "Kopuru azkarrak",
        quantityLabel: "Arrautza kopurua",
        sourceGroupLabel: "Taldea edo oilategia (aukerakoa)",
        allGroupsOption: "Orokorra / oilategi osoa",
        availableBadge: (available) => `Erabilgarri: ${available} arrautza`,
        saveCta: "KONTSUMOA GORDE",
        savedToast: (qty, dateText) => `Etxeko kontsumoa gordeta: ${qty} arrautza (${dateText})`,
        updatedToast: (qty) => `Etxeko kontsumoa eguneratua (${qty} arrautza)`,
        annulCta: "Baliogabetu",
        annulConfirmTitle: "Kontsumoa baliogabetu",
        annulConfirmMessage: (qty, dateText) => `${dateText}(e)ko ${qty} arrautza stockera itzuli?`,
        annulledToast: (qty) => `Kontsumoa baliogabetua (+${qty} arrautza stockera itzulita)`,
        historyTitle: "Etxeko kontsumoa",
        historyEmpty: "Oraindik ez dago etxeko kontsumorik.",
        editAction: "Editatu",
        insufficientStock: (available) => `Ez dago nahikoa arrautza erabilgarri (gehienez ${available}).`,
      },
    },
    economy: {
      thisMonth: "Hilabete hau",
      allTime: "Guztia",
      salesShort: "Salmentak",
      expensesShort: "Gastuak",
      recentOps: "Azken eragiketak",
      seeAll: "Ikusi denak",
      eggSaleTitle: "Arrautza salmenta",
      noOps: "Eragiketarik gabe aldi honetan",
      segments: {
        regulars: "Ohikoak",
        deliveries: "Entregak",
      },
      regulars: {
        panelTitle: "Ohiko bezeroak",
        activeCustomers: "Bezero aktiboak",
        needingEggs: "Arrautzak behar",
        scheduledDeliveries: "Aurreikusitako entregak",
        pendingDeliveries: "Entregatzeke",
        customersWithDebt: "Zorrarekin",
        committedDozens: "Konprometitutako dozenak",
        dozensUnit: "doz.",
        filters: {
          all: "Denak",
          needs: "Behar dute",
          upcoming: "Hurrengoak",
          debt: "Ordaintzeke",
          paused: "Pausatuak",
        },
        sortLabel: "Ordenatu",
        sorts: {
          nextDelivery: "Hurrengo entrega",
          name: "Izena",
          debt: "Zorra",
        },
        empty: "Ez dago ohiko bezerorik iragazki honetan.",
        regularBadge: "Ohikoa",
        convertToRegular: "Ohiko bezero bihurtu",
        needStates: {
          needs: "Arrautzak behar ditu",
          not_now: "Oraingoz ez",
          paused: "Pausatua",
        },
        customerStatuses: {
          active: "Aktiboa",
          inactive: "Inaktiboa",
        },
        units: {
          eggs: "Arrautzak",
          half_dozen: "Dozena erdiak",
          dozen: "Dozenak",
          custom: "Unitate pertsonalizatua",
        },
        frequencies: {
          weekly: "Astero",
          biweekly: "Hamabostero",
          monthly: "Hilero",
          custom: "Pertsonalizatua",
        },
        weekdays: ["Igandea", "Astelehena", "Asteartea", "Asteazkena", "Osteguna", "Ostirala", "Larunbata"],
        lastPurchaseLabel: "Azken erosketa",
        nextDeliveryLabel: "Hurrengo entrega",
        usualOrderLabel: "Ohiko eskaera",
        agreedPriceLabel: "Adostutako prezioa",
        registeredSinceLabel: "Alta",
        noDateYet: "Datarik gabe",
      },
      form: {
        isRegularLabel: "Ohiko bezeroa / salmenta errepikakorra",
        isRegularHint: "Asteko plangintza eta entrega azkarrak aktibatzen ditu.",
        customerStatusLabel: "Fitxaren egoera",
        needStateLabel: "Uneko beharra",
        usualQuantityLabel: "Ohiko kopurua",
        quantityUnitLabel: "Unitatea",
        customUnitSizeLabel: "Arrautzak unitateko",
        frequencyLabel: "Maiztasuna",
        customIntervalDaysLabel: "Zenbat egunero",
        preferredDayLabel: "Ohiko entrega eguna",
        noPreferredDay: "Edozein egun",
        nextDeliveryDateLabel: "Hurrengo entrega data",
        agreedPackSizeLabel: "Sorta prezioa (arrautzak)",
        agreedPackPriceLabel: "Adostutako prezioa (€)",
        registeredAtLabel: "Alta data",
      },
      delivery: {
        modalTitle: "Entrega erregistratu",
        correctModalTitle: "Entrega zuzendu",
        registerButton: "Entrega erregistratu",
        editDeliveryButton: "Entrega editatu",
        stockWarning: (needed, available) =>
          `${needed - available} arrautza falta dira stockean (eskuragarri: ${available}).`,
        usualSuggestion: "Ohiko konfigurazioa aplikatua",
        deliveredQtyLabel: "Entregatutako arrautzak",
        pricePerUnitLabel: "Entrega honetako sortaren prezioa (€)",
        advanceNextDateLabel: "Hurrengo entrega data automatikoki kalkulatu",
        collectMultiTitle: "Zorra / entregak kobratu",
        collectMultiButton: "Zorra kobratu",
        selectDeliveriesLabel: "Estaltzeko entregak",
        selectedDebtLabel: "Hautatutako zorra",
        totalDebtLabel: "Zor osoa",
        markPaidAction: "Ordaindutzat jo",
      },
      planner: {
        title: "Asteko entrega plangintza",
        prevWeek: "Aurreko astea",
        nextWeek: "Hurrengo astea",
        currentWeek: "Aste hau",
        totalNeededWeek: "Asteko beharra",
        availableStock: "Stock eskuragarria",
        shortageBanner: (shortage, needed, available) =>
          `${shortage} arrautza falta dira asteko ibilbiderako (${needed} behar, ${available} eskuragarri).`,
        stockReadyNote: "Stock nahikoa. Ez da stockik kentzen entregatu arte.",
        noDeliveriesWeek: "Ez dago entrega errepikakorrik aste honetarako.",
        daySummaryTotal: "Eguneko guztira",
        overdueBadge: "Atzeratua",
        prepStatuses: {
          pending: "Prestatzeko",
          prepared: "Prestatua",
          delivered: "Entregatua",
          skipped: "Baztertua",
        },
        deliveryStatuses: {
          pending: "Zain",
          partial: "Partziala",
          delivered: "Entregatua",
          skipped: "Baztertua",
        },
        unbilledBadge: "Entregatu gabe",
        togglePrepared: "Prestatua",
        togglePending: "Zain",
        skipDelivery: "Baztertu",
      },
      detail: {
        title: "Bezeroaren fitxa",
        financialTitle: "Egoera ekonomikoa",
        totalBought: "Erositakoa guztira",
        totalPaid: "Ordaindutakoa",
        pendingDebt: "Ordaintzeke",
        lastPayment: "Azken ordainketa",
        pendingDeliveriesTitle: "Kobratzeko entregak",
        noPendingDeliveries: "Ez dago kobratzeko entregatik.",
        historyTitle: "Historia kronologikoa",
        historyEmpty: "Ez dago mugimendurik aldi honetan.",
        cumulativeEggs: "Arrautza metatuak",
        cumulativeAmount: "Sortutako zenbatekoa",
        periodFilters: {
          all: "Dena",
          month: "Hilabetea",
          year: "Urtea",
          custom: "Epea",
        },
        fromLabel: "Noiztik",
        toLabel: "Noiz arte",
        eventLabels: {
          registered: "Ohiko bezero gisa alta",
          quantity_changed: "Ohiko kopurua aldatua",
          paused: "Harpidetza pausatua",
          resumed: "Beharra berraktibatua",
          need_changed: "Beharra aldatua",
          frequency_changed: "Maiztasuna aldatua",
          status_changed: "Egoera aldatua",
          delivery: "Entrega erregistratua",
          delivery_updated: "Entrega zuzendua",
          delivery_cancelled: "Entrega baliogabetua",
          payment: "Ordainketa erregistratua",
        },
        orderLabel: "Eskaera",
        deliveryLabel: "Entrega",
        paymentLabel: "Ordainketa",
        editCustomer: "Fitxa editatu",
        newOrderBtn: "ESKAERA BERRIA",
        registerDeliveryBtn: "ENTREGA ERREGISTRATU",
        recordCollectionBtn: "KOBRUA ERREGISTRATU",
        defaultPaymentMethodLabel: "Ohiko ordainketa metodoa",
        noPaymentPreference: "Hobespenik gabe",
      },
      quickOrder: {
        title: "Eskaera berria",
        searchPlaceholder: "Bilatu bezeroa...",
        recentHeader: "Ohikoak eta azkenak",
        newCustomerToggle: "+ Bezero berria",
        newCustomerName: "Bezeroaren izena",
        newCustomerPhone: "Telefonoa (aukerakoa)",
        createAndSelect: "Sortu eta erabili",
        occasionalChip: "Aldizkako bezeroa",
        quantityLabel: "Kopurua",
        unitEggs: "Arrautzak",
        unitDozens: "Dozenak",
        conversionEggsToDozens: (eggs, dozensText) => `${eggs} arrautza · ${dozensText} doz.`,
        conversionDozensToEggs: (dozensText, eggs) => `${dozensText} doz. = ${eggs} arrautza`,
        deliveryDateLabel: "Entrega eguna",
        today: "Gaur",
        tomorrow: "Bihar",
        dueTimeLabel: "Ordua (auk.)",
        totalLabel: "Zenbatekoa guztira (€)",
        priceBuyerRate: "Bezeroaren ohiko tarifa",
        priceGlobalRate: "Tarifa orokorra",
        addNoteToggle: "+ Gehitu oharra",
        notesPlaceholder: "Aukerako oharrak...",
        saveOrderCta: "GORDE ESKAERA",
        saveAndAnother: "Gorde eta beste bat",
        savedToast: (qty, client) => `Eskaera gordeta: ${qty} arrautza (${client})`,
        stockUntouchedNote: "Eskaerak ez du stocka edo diru-sarrerarik aldatzen entregatu arte.",
        reservedBreakdown: (reserved, free) =>
          `Eskatuta: ${reserved} · Saltzeko libre: ${free}`,
        reservedShortfall: (reserved, shortfall) =>
          `Eskatuta: ${reserved} · ${shortfall} arrautza falta dira`,
        stockLeftAfterOrder: (remaining) =>
          `${remaining} arrautza libre geratuko lirateke saltzeko.`,
        stockExceededWarning: (missing, available) =>
          `Uneko stocka ${missing} arrautzatan gainditzen du (${available} disp.).`,
        stockReservedExceededWarning: (reserved, missing) =>
          `Aurreko eskaerekin (${reserved}) ${missing} arrautza faltako lirateke.`,
        stockZeroWarning: "Orain ez dago arrautza erabilgarririk (eskaera gorde dezakezu berdin).",
      },
      ordersView: {
        newOrderCta: "+ Eskaera berria",
        summaryPending: "Zain dauden eskaerak",
        summaryEggs: "Eskatutako arrautzak",
        summaryDozens: "Dozenak guztira",
        summaryExpected: "Aurreikusitako zenb.",
        filters: {
          all: "Denak",
          pending: "Prestatzeke",
          prepared: "Prestatuak",
          delivered: "Entregatuak",
          unpaid: "Kobratzeke",
        },
        groups: {
          overdue: "Atzeratuak",
          today: "Gaur",
          tomorrow: "Bihar",
          upcoming: "Hurrengo egunak",
          delivered: "Entregatuak",
        },
        deliverCta: "ENTREGATU",
        collectCta: "KOBRATU",
        markPreparedCta: "Prestatua",
        cancelCta: "Utzi",
        cancelConfirm: "Zain dagoen eskaera hau bertan behera utzi?",
        emptyAll: "Ez dago eskaerarik iragazki honetan.",
        unpaidBadge: "Kobratzeke",
        paidBadge: "Kobratua",
        partialBadge: "Partziala",
        deliveredOnLabel: "Entregatua",
      },
      orderDelivery: {
        title: "Eskaera entregatu",
        confirmCta: "ENTREGA BAIEZTATU",
        deliveredQtyLabel: "Entregatutako arrautzak",
        requestedQtyHint: (qty) => `Hasieran eskatuta: ${qty} arrautza`,
        deliveryDateLabel: "Entrega data",
        totalLabel: "Entrega zenbatekoa (€)",
        stockAvailableOk: (available) => `Stock eskuragarria: ${available} arrautza`,
        stockInsufficient: (needed, available) =>
          `Stock eskasa: ${needed} behar dira eta ${available} daude.`,
        howPaidTitle: "Nola geratzen da kobrua?",
        paidFullCta: "KOBRATUA",
        unpaidDebtCta: "ORDAINTZEKE",
        partialPayToggle: "Kobru partziala gorde",
        partialAmountLabel: "Orain kobratutakoa (€)",
        confirmPartialCta: "Gorde kobru partziala",
        paymentMethodLabel: "Ordainketa modua",
        deliveredSummary: (qty, totalFormatted) =>
          `Entrega gordeta: ${qty} arrautza (${totalFormatted}). Stocka kenduta.`,
      },
    },
    modules: {
      healthCare: "Osasuna eta zaintza",
      feedWater: "Elikadura eta ura",
      inventory: "Inbentarioa",
      stats: "Estatistikak",
      reminders: "Abisuak",
      settings: "Ezarpenak",
      backups: "Segurtasun kopiak",
      motto: "Zainketa naturala, bizitza osasuntsua",
      coreTitle: "Baserriko tresnak",
    },
    brand: {
      defaultTagline: "Baserri bizitza · Zainketa hurbila eta ordena",
      crestLabel: "Logotipoarentzat gordetako lekua",
      farmTagLabel: "Nire oilategia",
      taglineSettingLabel: "Markaren esaldia",
      taglineSettingPlaceholder: "Baserri bizitza · Zainketa hurbila eta ordena",
      taglineSettingHint: "OILOAK goiburuan eta menu nagusian erakusten da.",
      productionHighlight: "Gaurko bilketa",
      quickActionsLabel: "Sarbide zuzenak",
    },
    moduleSubtitles: {
      hens: "Oiloen errolda, oilategiak eta taldeak",
      eggs: "Eguneroko bilketa, egutegia eta stocka",
      health: "Osasun jarraipena, tratamenduak eta botikina",
      feed: "Pentsua, kontsumoa eta uraren zainketa",
      economy: "Eskaerak, ohiko bezeroak, salmentak eta gastuak",
      stats: "Benetako bilakaera eta baserriko errentagarritasuna",
      reminders: "Eguneroko errutinak eta prebentzio abisuak",
      settings: "Baserriaren nortasuna, hizkuntza, gaia eta kopiak",
      modules: "Zure baserriko atal guztiak ordenatuta",
    },
    emptyStates: {
      hensTitle: "Oraindik ez dago oilorik",
      hensBody: "Sortu zure lehen oilategia edo gehitu oiloak taldeka edo eraztunaren bidez.",
      coopsTitle: "Oraindik oilategirik ez",
      coopsBody: "Sortu oilategi bat edukiera, taldeak eta eguneroko bilketak antolatzeko.",
      groupsTitle: "Talde aktiborik ez",
      groupsBody: "Sartu oilategi batean arraza edo adinaren araberako taldeak sortzeko.",
      eggsTitle: "Ez dago bilketarik erregistratuta",
      eggsBody: "Idatzi gaurko arrautzak edo berreskuratu aurreko egunenak bi ukitutan.",
      movementsTitle: "Stock mugimendurik ez",
      movementsBody: "Emandako eskaerak eta etxeko kontsumoa hemen agertuko dira.",
      healthTitle: "Taldea lasai dago",
      healthBody: "Gorde hemen behaketak, tratamenduak, txertoak eta prebentzio zaintzak.",
      kitTitle: "Botikina hutsik dago",
      kitBody: "Gehitu botikak edo bitaminak stocka eta iraungipena kontrolatzeko.",
      feedTitle: "Elikagai biltegia hutsik",
      feedBody: "Gehitu pentsu zakuak edo aleak kontsumoa eta stock abisuak jarraitzeko.",
      waterTitle: "Uraren eta garbiketaren erregistrorik ez",
      waterBody: "Idatzi ur aldaketak, edontzien garbiketa edo desinfekzioak.",
      ordersTitle: "Ez dago eskaerarik martxan",
      ordersBody: "Apuntatu eskaera bat segundotan arrautzak eskatzen dizkizutenean.",
      buyersTitle: "Bezerorik ez oraindik",
      buyersBody: "Gorde bizilagun edo ohiko bezeroak entregak eta kobruak errazteko.",
      expensesTitle: "Ez dago gasturik erregistratuta",
      expensesBody: "Apuntatu pentsua edo materiala benetako irabazi garbia kalkulatzeko.",
      remindersTitle: "Zereginik gabe",
      remindersBody: "Sortu garbiketa edo zaintza abisuak errutina eguneratuta izateko.",
      statsTitle: "Datu gehiago behar dira",
      statsBody: "Erregistratu bilketak, salmentak edo gastuak benetako joerak ikusteko.",
    },
  },
  pt: {
    dashboard: {
      allGoodTitle: "Tudo em ordem",
      allGoodSub: "Sem alertas críticos",
      alertsTitle: (n) => `${n} ${n === 1 ? "alerta pendente" : "alertas pendentes"}`,
      alertsSub: "Verifique saúde, stock ou tarefas próximas",
      thisMonth: "Este mês",
      eggChartTitle: "Produção de ovos",
      last7Days: "Últimos 7 dias",
      upcomingTasks: "Próximas tarefas",
      seeAll: "Ver todas",
      noTasks: "Sem tarefas pendentes",
      dueToday: "Hoje",
      dueTomorrow: "Amanhã",
      dueInDays: (d) => `Dentro de ${d} dias`,
      overdueDays: (d) => `Há ${d} dias`,
      quickAddTask: "Adicionar tarefa",
      ordersSection: {
        title: "PEDIDOS",
        today: "Entregas hoje",
        tomorrow: "Para amanhã",
        overdue: "Em atraso",
        eggsToPrep: "Ovos a preparar",
        newOrderCta: "+ Novo pedido",
        viewDeliveries: "Ver entregas",
        pendingCollections: "Cobranças pendentes",
      },
      todayProduction: {
        title: "Produção de hoje",
        registerCta: "+ Registar ovos",
        statusRecorded: "Registado",
        statusZero: "Sem recolha (0)",
        statusPending: "Pendente",
        lastCollectionLabel: "Última recolha",
        noCollectionYet: "Ainda sem recolha hoje",
      },
      yesterdayPrompt: {
        title: "Esqueceu-se de registar os ovos de ontem?",
        action: "Registar ontem",
      },
      dailyReminder: {
        title: "Já registou os ovos de hoje?",
        subtitle: "Registe a recolha ou confirme 0 ovos para hoje.",
        registerNow: "Registar agora",
        remindLater: "Lembrar mais tarde",
        alreadyLogged: "Já registado",
      },
      quickActions: {
        title: "Ações principais",
        registerEggs: "Registar ovos",
        newOrder: "Apontar pedido",
        registerAutoconsumo: "Autoconsumo",
      },
      customization: {
        customizeButton: "Personalizar início",
        modalTitle: "Personalizar início",
        modalSubtitle: "Escolha quais módulos aparecem no início, o tamanho e a ordem.",
        modeLabel: "Modo do painel",
        modes: {
          simple: {
            title: "Simples",
            hint: "Apenas o essencial diário: recolha, tempo, pedidos, autoconsumo e galinhas.",
          },
          full: {
            title: "Completo",
            hint: "Mostra todos os 10 módulos disponíveis no ecrã inicial.",
          },
          custom: {
            title: "Personalizado",
            hint: "Ative ou desative exatamente os módulos que preferir.",
          },
        },
        cardSizeLabel: "Tamanho dos cartões",
        cardSizes: {
          compact: {
            title: "Compacto",
            hint: "Resumo breve e vista mais densa.",
          },
          large: {
            title: "Grande",
            hint: "Mais métricas, gráficos e detalhes.",
          },
        },
        modulesSectionTitle: "Módulos e ordem",
        reorderHint: "Arraste ou use as setas para ordenar os cartões.",
        moveUp: "Subir módulo",
        moveDown: "Descer módulo",
        restoreDefaults: "Restaurar predefinições",
        done: "Concluído",
        minOneWarning: "O início deve manter pelo menos 1 módulo visível.",
        hiddenNote: "Ocultar um módulo não apaga os seus dados; continua acessível no menu.",
        activeCountLabel: (visible, total) => `${visible} de ${total} ativos`,
        quickActionsSectionTitle: "Atalhos rápidos",
        quickActionsHint: "Botões compactos no topo do início. Independentes dos módulos.",
        quickActionsCountLabel: (visible, total) => `${visible} de ${total} visíveis`,
        restoreQuickActions: "Restaurar atalhos",
        quickActionsHiddenNote: "Ocultar um atalho mantém a função disponível na sua secção.",
        quickActionsMoveUp: "Subir atalho",
        quickActionsMoveDown: "Descer atalho",
        quickActionsItems: {
          register_eggs: {
            title: "Registar ovos",
            description: "Atalho rápido para registar a postura diária.",
          },
          new_order: {
            title: "Apontar pedido",
            description: "Registar rapidamente um novo pedido de cliente.",
          },
          register_autoconsumo: {
            title: "Autoconsumo",
            description: "Registar ovos consumidos em casa.",
          },
        },
        modules: {
          egg_collection: {
            title: "Recolha de ovos",
            description: "Postura de hoje, última recolha e registo rápido.",
          },
          available_eggs: {
            title: "Ovos disponíveis",
            description: "Stock disponível em unidades e dúzias.",
          },
          weather: {
            title: "Previsão do tempo",
            description: "Temperatura atual, chuva e previsão dos próximos dias.",
          },
          orders_customers: {
            title: "Pedidos e clientes",
            description: "Entregas pendentes, ovos a preparar e cobranças.",
          },
          autoconsumo: {
            title: "Autoconsumo",
            description: "Ovos consumidos em casa e registo rápido.",
          },
          my_hens: {
            title: "Minhas galinhas",
            description: "Galinheiros, grupos e aves ativas.",
          },
          health: {
            title: "Saúde",
            description: "Ocorrências ativas, tratamentos e estojo médico.",
          },
          feed: {
            title: "Alimentação",
            description: "Despensa de ração, stock baixo e água.",
          },
          economy: {
            title: "Economia",
            description: "Receitas, despesas, saldo do mês e pendentes.",
          },
          stats: {
            title: "Estatísticas",
            description: "Tendência de postura dos últimos 7 dias.",
          },
          reminders: {
            title: "Tarefas e lembretes",
            description: "Próximas tarefas pendentes do galinheiro.",
          },
        },
      },
      moduleCards: {
        autoconsumo: {
          title: "Autoconsumo",
          consumedLabel: "Consumidos em casa",
          availableLabel: "Disponíveis agora",
          lastEntryLabel: "Último consumo",
          emptyEntry: "Sem consumos em casa registados.",
          quickCta: "+ Registar autoconsumo",
          viewAll: "Ver histórico",
        },
        myHens: {
          title: "Minhas galinhas",
          coopsLabel: "Galinheiros",
          birdsLabel: "Aves",
          groupsLabel: "Grupos",
          emptyHens: "Ainda sem galinhas ou grupos registados.",
          manageCta: "Gerir bando",
        },
        health: {
          title: "Saúde",
          activeIssuesLabel: "Ocorrências",
          treatmentsLabel: "Tratamentos",
          preventionsLabel: "Próximas",
          kitAlertsLabel: "Estojo",
          allClear: "Bando sem alertas de saúde ativos.",
          openCta: "Abrir Saúde",
        },
        feed: {
          title: "Alimentação",
          suppliesLabel: "Produtos",
          lowStockLabel: "Stock baixo",
          waterCareLabel: "Último água/limpeza",
          noWaterLogs: "Sem registos recentes de água.",
          openCta: "Abrir Alimentação",
        },
        economy: {
          title: "Economia",
          incomeLabel: "Receitas mês",
          expensesLabel: "Despesas mês",
          netLabel: "Saldo mês",
          receivablesLabel: "Por receber",
          openCta: "Abrir Economia",
        },
        stats: {
          title: "Estatísticas",
          total7dLabel: "Últimos 7 dias",
          avgLabel: "Média diária",
          openCta: "Ver estatísticas",
        },
      },
    },
    flock: {
      healthy: "Saudável",
      observation: "Em observação",
      weeksUnit: "semanas",
      monthsUnit: "meses",
      addHensFlow: {
        addHensCta: "Adicionar galinhas",
        chooserTitle: "Adicionar galinhas",
        chooserSubtitle: "Escolha a forma mais rápida.",
        createGroupTitle: "Criar grupo",
        createGroupHint: "Apenas nome e número de aves.",
        individualModeTitle: "Gestão individual (modo avançado)",
        individualModeHint: "Ficha e histórico clínico por galinha.",
        breedOptionalLabel: "Raça (opcional)",
        ageMonthsOptionalLabel: "Idade aprox. (meses, opcional)",
        hatchDateOptionalLabel: "Data de nascimento (opcional)",
        approxAgeShort: (months) => `~${months} ${months === 1 ? "mês" : "meses"}`,
        coopOptionalLabel: "Galinheiro",
      },
    },
    eggs: {
      headerTitle: "Produção",
      periods: {
        week: "Semana",
        month: "Mês",
        quarter: "Trimestre",
        year: "Ano",
      },
      eggsWord: "Ovos",
      vsPrevPeriod: "vs. período anterior",
      dailyAvg: "Média diária",
      dailyAvgDaysHint: (days) => `Em ${days} ${days === 1 ? "dia registado" : "dias registados"}`,
      bestDay: "Melhor dia",
      insightGoodTitle: "Muito bem!",
      insightGoodBody: "Manteve uma boa produção neste período.",
      insightNeutralTitle: "Produção constante",
      insightNeutralBody: "Acompanhe a postura diária para detetar variações cedo.",
      insightEmptyTitle: "Sem recolhas neste período",
      insightEmptyBody: "Toque em «+ Registar ovos» para anotar a recolha diária.",
      allocationTitle: "Balanço de inventário e compromissos",
      requestedRecurringLabel: "Solicitados (habituais)",
      requestedRecurringHint: "Previsão semanal sem descontar do stock",
      reservedOrdersLabel: "Reservados (pedidos)",
      deliveredEggsLabel: "Entregues / vendidos",
      quickEntry: {
        cta: "+ Registar ovos",
        today: "Hoje",
        yesterday: "Ontem",
        otherDate: "Outra data",
        prevMonth: "Mês anterior",
        nextMonth: "Mês seguinte",
        consecutiveDaysHint: "Deslize para escolher qualquer dia consecutivo do mês.",
        zeroToggle: "Sem recolha (0 ovos)",
        zeroBanner: "Guarda o dia como 0 ovos confirmados sem alterar existências.",
        detailsToggle: "+ Hora, partidos ou notas",
        hideDetails: "Ocultar detalhes",
        saveCta: "GUARDAR RECOLHA",
        saveZeroCta: "CONFIRMAR 0 OVOS",
        savedToast: (qty, dateText) => `Guardados ${qty} ovos (${dateText})`,
        savedZeroToast: (dateText) => `Dia confirmado sem recolha (${dateText})`,
      },
      dayStates: {
        recorded: "Registado",
        zeroConfirmed: "Sem recolha (0)",
        unlogged: "Sem registo",
        addForDayCta: "+ Adicionar recolha",
        confirmZeroDayCta: "Marcar 0 ovos",
        zeroRecordLabel: "Sem recolha (0 ovos)",
        zeroRecordHint: "Dia confirmado sem produção. Não altera o stock.",
        unloggedHint: "Dia sem registo. Não conta como 0 ovos.",
      },
      dailyReminderSettings: {
        sectionTitle: "Lembrete diário de ovos",
        enableLabel: "Lembrar recolha diária",
        enableHint: "Mostra um aviso à hora escolhida se ainda não registou hoje.",
        timeLabel: "Hora do aviso",
        weekdaysLabel: "Dias ativos",
        weekdayLetters: ["D", "S", "T", "Q", "Q", "S", "S"],
      },
      collectionReminders: {
        todayTitle: "Já recolheu os ovos de hoje?",
        yesterdayTitle: "Esqueceu-se de registar os ovos de ontem?",
        actionCta: "Registar ovos",
      },
      destinationSummary: {
        title: "Resumo de produção",
        periods: {
          day: "Dia",
          week: "Semana",
          month: "Mês",
        },
        collected: "Ovos recolhidos",
        sold: "Ovos vendidos",
        consumed: "Consumidos em casa",
        available: "Ovos disponíveis",
      },
      autoconsumo: {
        cta: "Registar autoconsumo",
        modalTitle: "Registar autoconsumo",
        editModalTitle: "Editar autoconsumo",
        subtitle: "Desconta ovos para casa sem contar como venda nem perda.",
        presetsLabel: "Quantidades rápidas",
        quantityLabel: "Quantidade de ovos",
        sourceGroupLabel: "Grupo ou galinheiro (opcional)",
        allGroupsOption: "Geral / todo o galinheiro",
        availableBadge: (available) => `Disponíveis: ${available} ovos`,
        saveCta: "GUARDAR AUTOCONSUMO",
        savedToast: (qty, dateText) => `Autoconsumo guardado: ${qty} ovos (${dateText})`,
        updatedToast: (qty) => `Autoconsumo atualizado para ${qty} ovos`,
        annulCta: "Anular",
        annulConfirmTitle: "Anular autoconsumo",
        annulConfirmMessage: (qty, dateText) => `Devolver ${qty} ovos de ${dateText} ao stock disponível?`,
        annulledToast: (qty) => `Autoconsumo anulado (+${qty} ovos devolvidos)`,
        historyTitle: "Autoconsumo em casa",
        historyEmpty: "Sem consumos em casa registados.",
        editAction: "Editar",
        insufficientStock: (available) => `Não há ovos suficientes disponíveis (máx. ${available}).`,
      },
    },
    economy: {
      thisMonth: "Este mês",
      allTime: "Tudo",
      salesShort: "Vendas",
      expensesShort: "Despesas",
      recentOps: "Últimas operações",
      seeAll: "Ver todas",
      eggSaleTitle: "Venda de ovos",
      noOps: "Sem operações neste período",
      segments: {
        regulars: "Habituais",
        deliveries: "Entregas",
      },
      regulars: {
        panelTitle: "Clientes habituais",
        activeCustomers: "Clientes ativos",
        needingEggs: "Precisam de ovos",
        scheduledDeliveries: "Entregas previstas",
        pendingDeliveries: "Pendentes de entrega",
        customersWithDebt: "Com saldo pendente",
        committedDozens: "Dúzias comprometidas",
        dozensUnit: "dúz.",
        filters: {
          all: "Todos",
          needs: "Precisam",
          upcoming: "Próximas",
          debt: "Em dívida",
          paused: "Pausados",
        },
        sortLabel: "Ordenar",
        sorts: {
          nextDelivery: "Próxima entrega",
          name: "Nome",
          debt: "Dívida pendente",
        },
        empty: "Sem clientes habituais neste filtro. Toque em + para adicionar.",
        regularBadge: "Habitual",
        convertToRegular: "Definir como habitual",
        needStates: {
          needs: "Precisa de ovos",
          not_now: "Agora não",
          paused: "Pausado",
        },
        customerStatuses: {
          active: "Ativo",
          inactive: "Inativo",
        },
        units: {
          eggs: "Ovos",
          half_dozen: "Meias dúzias",
          dozen: "Dúzias",
          custom: "Unidade própria",
        },
        frequencies: {
          weekly: "Semanal",
          biweekly: "Quinzenal",
          monthly: "Mensal",
          custom: "Personalizada",
        },
        weekdays: ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"],
        lastPurchaseLabel: "Última compra",
        nextDeliveryLabel: "Próxima entrega",
        usualOrderLabel: "Pedido habitual",
        agreedPriceLabel: "Preço acordado",
        registeredSinceLabel: "Registo",
        noDateYet: "Sem data",
      },
      form: {
        isRegularLabel: "Cliente habitual / venda recorrente",
        isRegularHint: "Ativa planeamento semanal, entregas rápidas e controlo de necessidades.",
        customerStatusLabel: "Estado da ficha",
        needStateLabel: "Necessidade atual",
        usualQuantityLabel: "Quantidade habitual",
        quantityUnitLabel: "Unidade",
        customUnitSizeLabel: "Ovos por unidade",
        frequencyLabel: "Frequência",
        customIntervalDaysLabel: "A cada quantos dias",
        preferredDayLabel: "Dia habitual de entrega",
        noPreferredDay: "Qualquer dia",
        nextDeliveryDateLabel: "Próxima entrega prevista",
        agreedPackSizeLabel: "Lote preço (ovos)",
        agreedPackPriceLabel: "Preço acordado lote (€)",
        registeredAtLabel: "Data de registo",
      },
      delivery: {
        modalTitle: "Registar entrega",
        correctModalTitle: "Corrigir entrega",
        registerButton: "Registar entrega",
        editDeliveryButton: "Editar entrega",
        stockWarning: (needed, available) =>
          `Faltam ${needed - available} ovos em inventário (disponíveis: ${available}).`,
        usualSuggestion: "Configuração habitual aplicada",
        deliveredQtyLabel: "Ovos entregues",
        pricePerUnitLabel: "Preço lote esta entrega (€)",
        advanceNextDateLabel: "Calcular automaticamente a próxima entrega",
        collectMultiTitle: "Cobrança de dívida / entregas",
        collectMultiButton: "Cobrar dívida",
        selectDeliveriesLabel: "Entregas pendentes a cobrir",
        selectedDebtLabel: "Dívida selecionada",
        totalDebtLabel: "Dívida total pendente",
        markPaidAction: "Marcar paga",
      },
      planner: {
        title: "Planeamento semanal de entregas",
        prevWeek: "Semana anterior",
        nextWeek: "Próxima semana",
        currentWeek: "Esta semana",
        totalNeededWeek: "Necessários na semana",
        availableStock: "Stock disponível",
        shortageBanner: (shortage, needed, available) =>
          `Faltam ${shortage} ovos para a rota (${needed} necessários, ${available} disponíveis).`,
        stockReadyNote: "Stock suficiente. A previsão não desconta ovos até entregar.",
        noDeliveriesWeek: "Sem entregas recorrentes previstas esta semana.",
        daySummaryTotal: "Total do dia",
        overdueBadge: "Em atraso",
        prepStatuses: {
          pending: "Por preparar",
          prepared: "Preparado",
          delivered: "Entregue",
          skipped: "Ignorado",
        },
        deliveryStatuses: {
          pending: "Pendente",
          partial: "Entrega parcial",
          delivered: "Entregue",
          skipped: "Ignorada",
        },
        unbilledBadge: "Por entregar",
        togglePrepared: "Preparado",
        togglePending: "Pendente",
        skipDelivery: "Ignorar",
      },
      detail: {
        title: "Ficha do cliente",
        financialTitle: "Estado financeiro",
        totalBought: "Total comprado",
        totalPaid: "Total pago",
        pendingDebt: "Dívida pendente",
        lastPayment: "Último pagamento",
        pendingDeliveriesTitle: "Entregas por cobrar",
        noPendingDeliveries: "Sem entregas por cobrar.",
        historyTitle: "Histórico cronológico",
        historyEmpty: "Sem movimentos neste período.",
        cumulativeEggs: "Ovos acumulados",
        cumulativeAmount: "Valor gerado",
        periodFilters: {
          all: "Tudo",
          month: "Mês",
          year: "Ano",
          custom: "Período",
        },
        fromLabel: "Desde",
        toLabel: "Até",
        eventLabels: {
          registered: "Registo como cliente habitual",
          quantity_changed: "Alteração de quantidade habitual",
          paused: "Subscrição pausada",
          resumed: "Reativação de necessidade",
          need_changed: "Alteração de necessidade",
          frequency_changed: "Alteração de frequência",
          status_changed: "Alteração de estado",
          delivery: "Entrega registada",
          delivery_updated: "Entrega corrigida",
          delivery_cancelled: "Entrega anulada",
          payment: "Pagamento registado",
        },
        orderLabel: "Pedido",
        deliveryLabel: "Entrega",
        paymentLabel: "Pagamento",
        editCustomer: "Editar ficha",
        newOrderBtn: "NOVO PEDIDO",
        registerDeliveryBtn: "REGISTAR ENTREGA",
        recordCollectionBtn: "REGISTAR COBRANÇA",
        defaultPaymentMethodLabel: "Forma de pagamento habitual",
        noPaymentPreference: "Sem preferência",
      },
      quickOrder: {
        title: "Novo pedido",
        searchPlaceholder: "Pesquisar cliente...",
        recentHeader: "Habituais e recentes",
        newCustomerToggle: "+ Novo cliente",
        newCustomerName: "Nome do cliente",
        newCustomerPhone: "Telefone (opcional)",
        createAndSelect: "Criar e usar",
        occasionalChip: "Cliente ocasional",
        quantityLabel: "Quantidade",
        unitEggs: "Ovos",
        unitDozens: "Dúzias",
        conversionEggsToDozens: (eggs, dozensText) => `${eggs} ovos · ${dozensText} dúz.`,
        conversionDozensToEggs: (dozensText, eggs) => `${dozensText} dúz. = ${eggs} ovos`,
        deliveryDateLabel: "Entrega prevista",
        today: "Hoje",
        tomorrow: "Amanhã",
        dueTimeLabel: "Hora (opc.)",
        totalLabel: "Valor total (€)",
        priceBuyerRate: "Tarifa habitual do cliente",
        priceGlobalRate: "Tarifa geral",
        addNoteToggle: "+ Adicionar nota",
        notesPlaceholder: "Observações opcionais...",
        saveOrderCta: "GUARDAR PEDIDO",
        saveAndAnother: "Guardar e apontar outro",
        savedToast: (qty, client) => `Pedido guardado: ${qty} ovos para ${client}`,
        stockUntouchedNote: "O pedido não desconta ovos nem regista venda até à entrega.",
        reservedBreakdown: (reserved, free) =>
          `Já pedidos: ${reserved} · Livres para vender: ${free}`,
        reservedShortfall: (reserved, shortfall) =>
          `Já pedidos: ${reserved} · Faltam ${shortfall} ovos para cobrir`,
        stockLeftAfterOrder: (remaining) =>
          remaining === 1
            ? "Ficaria 1 ovo livre para vender."
            : `Ficariam ${remaining} ovos livres para vender.`,
        stockExceededWarning: (missing, available) =>
          missing === 1
            ? `Excede o stock atual em 1 ovo (${available} disp.).`
            : `Excede o stock atual em ${missing} ovos (${available} disp.).`,
        stockReservedExceededWarning: (reserved, missing) =>
          missing === 1
            ? `Com os pedidos pendentes (${reserved}) faltaria 1 ovo.`
            : `Com os pedidos pendentes (${reserved}) faltariam ${missing} ovos.`,
        stockZeroWarning: "Sem ovos disponíveis neste momento (pode registar o pedido na mesma).",
      },
      ordersView: {
        newOrderCta: "+ Novo pedido",
        summaryPending: "Pedidos pendentes",
        summaryEggs: "Ovos pedidos",
        summaryDozens: "Total dúzias",
        summaryExpected: "Valor previsto",
        filters: {
          all: "Todos",
          pending: "Por preparar",
          prepared: "Preparados",
          delivered: "Entregues",
          unpaid: "Por cobrar",
        },
        groups: {
          overdue: "Em atraso",
          today: "Hoje",
          tomorrow: "Amanhã",
          upcoming: "Próximos dias",
          delivered: "Entregues",
        },
        deliverCta: "ENTREGAR",
        collectCta: "COBRAR",
        markPreparedCta: "Preparado",
        cancelCta: "Cancelar",
        cancelConfirm: "Cancelar este pedido pendente? Não afetará o inventário.",
        emptyAll: "Sem pedidos neste filtro. Toque em «+ Novo pedido» para registar.",
        unpaidBadge: "Por cobrar",
        paidBadge: "Cobrado",
        partialBadge: "Parcial",
        deliveredOnLabel: "Entregue",
      },
      orderDelivery: {
        title: "Entregar pedido",
        confirmCta: "CONFIRMAR ENTREGA",
        deliveredQtyLabel: "Ovos entregues",
        requestedQtyHint: (qty) => `Pedidos originalmente: ${qty} ovos`,
        deliveryDateLabel: "Data de entrega",
        totalLabel: "Valor entrega (€)",
        stockAvailableOk: (available) => `Stock disponível: ${available} ovos`,
        stockInsufficient: (needed, available) =>
          `Stock insuficiente: precisa de ${needed} ovos e há ${available} disponíveis.`,
        howPaidTitle: "Como fica o pagamento?",
        paidFullCta: "PAGO",
        unpaidDebtCta: "PAGAMENTO PENDENTE",
        partialPayToggle: "Registar pagamento parcial",
        partialAmountLabel: "Valor pago agora (€)",
        confirmPartialCta: "Guardar pagamento parcial",
        paymentMethodLabel: "Método de pagamento",
        deliveredSummary: (qty, totalFormatted) =>
          `Entrega registada: ${qty} ovos (${totalFormatted}). Stock descontado.`,
      },
    },
    modules: {
      healthCare: "Saúde e cuidados",
      feedWater: "Alimentação e água",
      inventory: "Inventário",
      stats: "Estatísticas",
      reminders: "Lembretes",
      settings: "Definições",
      backups: "Cópias de segurança",
      motto: "Cuidado natural, vida saudável",
      coreTitle: "Ferramentas da quinta",
    },
    brand: {
      defaultTagline: "Vida rural · Cuidado próximo e ordem diária",
      crestLabel: "Espaço reservado para logótipo",
      farmTagLabel: "O meu galinheiro",
      taglineSettingLabel: "Frase da marca",
      taglineSettingPlaceholder: "Vida rural · Cuidado próximo e ordem diária",
      taglineSettingHint: "Mostrada no cabeçalho do OILOAK e no menu principal.",
      productionHighlight: "Recolha de hoje",
      quickActionsLabel: "Acessos diretos",
    },
    moduleSubtitles: {
      hens: "Censo vivo, galinheiros e lotes",
      eggs: "Recolha diária, calendário e existências",
      health: "Acompanhamento sanitário, tratamentos e estojo",
      feed: "Fornecimentos, consumo e cuidado da água",
      economy: "Pedidos, clientes habituais, vendas e despesas",
      stats: "Evolução real e rentabilidade da quinta",
      reminders: "Rotinas diárias e alertas preventivos",
      settings: "Identidade da quinta, idioma, tema e cópias",
      modules: "Todas as áreas da sua quinta em ordem",
    },
    emptyStates: {
      hensTitle: "Ainda não há galinhas registadas",
      hensBody: "Adicione o seu primeiro galinheiro ou registe as suas aves.",
      coopsTitle: "Sem galinheiros ainda",
      coopsBody: "Crie o seu primeiro galinheiro para organizar lotes e recolhas.",
      groupsTitle: "Sem lotes ativos",
      groupsBody: "Abra um galinheiro para organizar lotes por raça ou idade.",
      eggsTitle: "Sem recolhas registadas",
      eggsBody: "Registe os ovos de hoje ou recupere dias anteriores.",
      movementsTitle: "Sem saídas de inventário",
      movementsBody: "As vendas entregues e consumos aparecem aqui automaticamente.",
      healthTitle: "O bando está tranquilo",
      healthBody: "Aqui aparecerão observações, tratamentos e vacinas.",
      kitTitle: "Estojo sem artigos",
      kitBody: "Registe medicamentos e vitaminas para controlar validades.",
      feedTitle: "Despensa de ração vazia",
      feedBody: "Adicione sacos de ração ou grão para seguir o consumo.",
      waterTitle: "Sem registos de água e limpeza",
      waterBody: "Registe trocas de água, limpeza e desinfeções.",
      ordersTitle: "Sem pedidos em curso",
      ordersBody: "Registe um pedido em segundos quando encomendarem ovos.",
      buyersTitle: "Sem clientes registados",
      buyersBody: "Guarde clientes habituais para agilizar entregas e cobranças.",
      expensesTitle: "Sem despesas registadas",
      expensesBody: "Registe ração ou veterinário para calcular o lucro real.",
      remindersTitle: "Sem tarefas pendentes",
      remindersBody: "Crie lembretes de limpeza ou saúde para manter a rotina.",
      statsTitle: "Ainda faltam dados para analisar",
      statsBody: "Registe recolhas, vendas ou despesas para ver tendências reais.",
    },
  },
};

export function getUiCopy(locale: SupportedLocale): FlockUiCopy {
  return FLOCK_UI_COPY[locale] ?? FLOCK_UI_COPY.es;
}
