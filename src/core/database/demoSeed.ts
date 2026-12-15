import type {
  Buyer,
  Coop,
  EggCollection,
  Expense,
  FlockGroup,
  Hen,
  Order,
  Reminder,
  Sale,
} from "../models";

export interface DemoDataset {
  coops: Coop[];
  groups: FlockGroup[];
  hens: Hen[];
  eggCollections: EggCollection[];
  buyers: Buyer[];
  orders: Order[];
  sales: Sale[];
  expenses: Expense[];
  reminders: Reminder[];
}

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function isoDateDaysAhead(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export function createDemoDataset(): DemoDataset {
  const now = new Date().toISOString();
  const today = isoDateDaysAgo(0);
  const yesterday = isoDateDaysAgo(1);
  const twoDaysAgo = isoDateDaysAgo(2);

  const coops: Coop[] = [
    {
      id: "demo-coop-1",
      name: "Gallinero Norte (Demo)",
      capacity: 20,
      locationNote: "Zona huerto",
      managementMode: "hybrid",
      isActive: true,
      notes: "Datos de demostración",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-coop-2",
      name: "Gallinero Móvil (Demo)",
      capacity: 12,
      locationNote: "Pradera sur",
      managementMode: "group",
      isActive: true,
      notes: "Datos de demostración",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const groups: FlockGroup[] = [
    {
      id: "demo-group-1",
      coopId: "demo-coop-1",
      name: "Ponedoras Rojas",
      breed: "Isa Brown",
      birdCount: 14,
      purpose: "laying",
      acquiredAt: isoDateDaysAgo(120),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-group-2",
      coopId: "demo-coop-2",
      name: "Euskal Oiloa",
      breed: "Euskal Oiloa Gorria",
      birdCount: 8,
      purpose: "dual",
      acquiredAt: isoDateDaysAgo(90),
      createdAt: now,
      updatedAt: now,
    },
  ];

  const hens: Hen[] = [
    {
      id: "demo-hen-1",
      coopId: "demo-coop-1",
      groupId: "demo-group-1",
      name: "Clara",
      ringCode: "FL-01",
      breed: "Isa Brown",
      sex: "female",
      approxAgeMonths: 8,
      acquiredAt: isoDateDaysAgo(120),
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-hen-2",
      coopId: "demo-coop-1",
      groupId: "demo-group-1",
      name: "Canela",
      ringCode: "FL-02",
      breed: "Sussex",
      sex: "female",
      approxAgeMonths: 10,
      acquiredAt: isoDateDaysAgo(90),
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const eggCollections: EggCollection[] = [
    {
      id: "demo-egg-1",
      coopId: "demo-coop-1",
      groupId: "demo-group-1",
      collectedAt: today,
      quantity: 12,
      brokenCount: 0,
      dirtyCount: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-egg-2",
      coopId: "demo-coop-2",
      groupId: "demo-group-2",
      collectedAt: today,
      quantity: 6,
      brokenCount: 0,
      dirtyCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-egg-3",
      coopId: "demo-coop-1",
      groupId: "demo-group-1",
      collectedAt: yesterday,
      quantity: 17,
      brokenCount: 1,
      dirtyCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-egg-4",
      coopId: "demo-coop-1",
      groupId: "demo-group-1",
      collectedAt: twoDaysAgo,
      quantity: 16,
      brokenCount: 0,
      dirtyCount: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const buyers: Buyer[] = [
    {
      id: "demo-buyer-1",
      name: "Panadería El Trigo (Demo)",
      phone: "+34 600 123 456",
      preferredPackSize: 24,
      isRegular: true,
      customerStatus: "active",
      needState: "needs",
      usualQuantity: 2,
      quantityUnit: "dozen",
      usualEggCount: 24,
      recurrenceFrequency: "weekly",
      preferredDayOfWeek: 5,
      agreedPackSize: 12,
      agreedPackPriceCents: 250,
      nextDeliveryDate: isoDateDaysAhead(2),
      lastPurchaseAt: yesterday,
      registeredAt: isoDateDaysAgo(30),
      createdAt: now,
      updatedAt: now,
    },
  ];

  const orders: Order[] = [
    {
      id: "demo-order-1",
      buyerId: "demo-buyer-1",
      orderDate: yesterday,
      dueDate: today,
      dueTime: "18:00",
      eggQuantity: 12,
      agreedTotalCents: 250,
      status: "prepared",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-order-2",
      buyerId: "demo-buyer-1",
      orderDate: today,
      dueDate: isoDateDaysAhead(1),
      dueTime: "10:00",
      eggQuantity: 24,
      agreedTotalCents: 500,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const sales: Sale[] = [
    {
      id: "demo-sale-1",
      buyerId: "demo-buyer-1",
      soldAt: yesterday,
      eggQuantity: 24,
      unitPackSize: 12,
      unitPackPriceCents: 250,
      totalCents: 500,
      paidCents: 250,
      paymentStatus: "partial",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const expenses: Expense[] = [
    {
      id: "demo-exp-1",
      category: "feed",
      title: "Saco pienso ponedoras 25kg (Demo)",
      amountCents: 1450,
      incurredAt: twoDaysAgo,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const reminders: Reminder[] = [
    {
      id: "demo-rem-1",
      title: "Limpieza de ponederos (Demo)",
      category: "cleaning",
      dueAt: isoDateDaysAhead(1),
      frequency: "weekly",
      isCompleted: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-rem-2",
      title: "Entrega pedido 24 huevos (Demo)",
      category: "order",
      dueAt: isoDateDaysAhead(2),
      frequency: "once",
      isCompleted: false,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    coops,
    groups,
    hens,
    eggCollections,
    buyers,
    orders,
    sales,
    expenses,
    reminders,
  };
}
