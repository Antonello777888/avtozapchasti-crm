import { db } from "@workspace/db";
import {
  organizationsTable, warehousesTable, unitsTable,
  usersTable, clientsTable, clientPhonesTable,
  suppliersTable, productsTable, stockLevelsTable,
  financeAccountsTable, modulesTable
} from "@workspace/db/schema";
import crypto from "crypto";

function hash(p: string) {
  return crypto.createHash("sha256").update(p + "bizru_salt").digest("hex");
}

async function seed() {
  console.log("Seeding database...");

  // Organization
  const [org] = await db.insert(organizationsTable).values({
    name: "ИП Автозапчасти Плюс",
    inn: "501234567890",
    address: "г. Москва, ул. Автомобильная, д. 1",
    phone: "+7 (495) 123-45-67",
    email: "info@avtozap.ru",
    director: "Иванов Иван Иванович",
    contractTemplate: "Настоящий договор заключен между {organization} и {client}. Товар считается принятым с момента подписания накладной.",
    isActive: true,
  }).returning();
  console.log("✓ Organization created:", org.name);

  // Warehouse
  const [wh] = await db.insert(warehousesTable).values({
    organizationId: org.id,
    name: "Основной склад",
    address: "г. Москва, ул. Автомобильная, д. 1, склад",
    isActive: true,
  }).returning();
  console.log("✓ Warehouse created:", wh.name);

  // Units
  const unitRows = await db.insert(unitsTable).values([
    { name: "Штука", shortName: "шт" },
    { name: "Литр", shortName: "л" },
    { name: "Килограмм", shortName: "кг" },
    { name: "Метр", shortName: "м" },
    { name: "Комплект", shortName: "компл" },
  ]).returning();
  const shtUnit = unitRows[0];
  console.log("✓ Units created:", unitRows.length);

  // Admin user
  const [admin] = await db.insert(usersTable).values({
    organizationId: org.id,
    email: "admin@business.ru",
    name: "Администратор",
    passwordHash: hash("admin123"),
    role: "admin",
    salaryPercent: "0",
    isActive: true,
  }).returning();

  // Manager
  const [manager] = await db.insert(usersTable).values({
    organizationId: org.id,
    email: "manager@business.ru",
    name: "Менеджер Петров",
    passwordHash: hash("manager123"),
    role: "manager",
    salaryPercent: "10",
    isActive: true,
  }).returning();
  console.log("✓ Users created: admin, manager");

  // Finance accounts
  await db.insert(financeAccountsTable).values([
    { organizationId: org.id, name: "Касса", type: "cash", balance: "50000" },
    { organizationId: org.id, name: "Терминал", type: "terminal", balance: "0" },
    { organizationId: org.id, name: "Расчетный счет", type: "bank", balance: "150000" },
  ]);
  console.log("✓ Finance accounts created");

  // Suppliers
  const [sup1] = await db.insert(suppliersTable).values({
    name: "Автодеталь Оптом",
    contactPerson: "Сидоров Сергей",
    phone: "+7 (495) 987-65-43",
    email: "opt@avtodet.ru",
    terms: "Отсрочка 14 дней",
    deliveryDays: 3,
    createdBy: admin.id,
  }).returning();

  const [sup2] = await db.insert(suppliersTable).values({
    name: "ЗапчастиГарант",
    contactPerson: "Козлов Андрей",
    phone: "+7 (800) 555-12-34",
    email: "info@zapgaran.ru",
    terms: "Предоплата 100%",
    deliveryDays: 1,
    createdBy: admin.id,
  }).returning();
  console.log("✓ Suppliers created");

  // Products
  const products = await db.insert(productsTable).values([
    { article: "FI-001-045", brand: "Filtron", name: "Фильтр масляный", unitId: shtUnit.id, description: "Масляный фильтр", createdBy: admin.id },
    { article: "BR-205-012", brand: "Brembo", name: "Колодки тормозные передние", unitId: shtUnit.id, description: "Передние тормозные колодки", createdBy: admin.id },
    { article: "TH-102-890", brand: "Thermotec", name: "Термостат", unitId: shtUnit.id, description: "Термостат охлаждения", createdBy: admin.id },
    { article: "SP-300-555", brand: "SKF", name: "Подшипник ступичный передний", unitId: shtUnit.id, description: "Передний ступичный подшипник", createdBy: admin.id },
    { article: "OI-0W30-4L", brand: "Castrol", name: "Масло моторное 0W-30 4л", unitId: unitRows[1].id, description: "Синтетическое моторное масло", createdBy: admin.id },
    { article: "BE-100-002", brand: "Bosch", name: "Свеча зажигания", unitId: shtUnit.id, description: "Иридиевая свеча зажигания", createdBy: admin.id },
  ]).returning();

  // Stock levels
  for (const p of products) {
    await db.insert(stockLevelsTable).values({
      productId: p.id,
      warehouseId: wh.id,
      quantity: String(Math.floor(Math.random() * 20) + 5),
      reserved: "0",
    });
  }
  console.log("✓ Products and stock created:", products.length);

  // Clients
  const [c1] = await db.insert(clientsTable).values({
    name: "Петров Алексей Владимирович",
    type: "retail",
    comment: "Постоянный клиент",
    createdBy: admin.id,
  }).returning();
  await db.insert(clientPhonesTable).values({ clientId: c1.id, phone: "+7 (903) 123-45-67", label: "Основной" });

  const [c2] = await db.insert(clientsTable).values({
    name: "ООО Автосервис Плюс",
    type: "wholesale",
    comment: "Оптовый покупатель",
    prepaymentOnly: false,
    createdBy: admin.id,
  }).returning();
  await db.insert(clientPhonesTable).values({ clientId: c2.id, phone: "+7 (495) 777-88-99", label: "Основной" });

  const [c3] = await db.insert(clientsTable).values({
    name: "Сидорова Наталья Игоревна",
    type: "retail",
    noOrder: false,
    prepaymentOnly: true,
    comment: "Только по предоплате",
    createdBy: admin.id,
  }).returning();
  await db.insert(clientPhonesTable).values({ clientId: c3.id, phone: "+7 (926) 456-78-90", label: "Основной" });
  console.log("✓ Clients created");

  // Modules
  await db.insert(modulesTable).values([
    { id: "orders", name: "Заказы покупателей", description: "Управление заказами", isEnabled: true, icon: "shopping-cart", order: 1 },
    { id: "warehouse", name: "Склад", description: "Складской учёт", isEnabled: true, icon: "package", order: 2 },
    { id: "finance", name: "Финансы", description: "Финансовый учёт", isEnabled: true, icon: "banknote", order: 3 },
    { id: "clients", name: "Клиенты", description: "База клиентов", isEnabled: true, icon: "users", order: 4 },
    { id: "suppliers", name: "Поставщики", description: "Справочник поставщиков", isEnabled: true, icon: "truck", order: 5 },
    { id: "reports", name: "Отчёты", description: "Отчёты и аналитика", isEnabled: true, icon: "bar-chart", order: 6 },
    { id: "admin", name: "Администрирование", description: "Настройки системы", isEnabled: true, icon: "settings", order: 7 },
  ]);
  console.log("✓ Modules created");

  console.log("\n✅ Database seeded successfully!");
  console.log("   Login: admin@business.ru / admin123");
  console.log("   Login: manager@business.ru / manager123");
}

seed().catch(console.error);
