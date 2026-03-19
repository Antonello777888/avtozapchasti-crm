import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { db } from "@workspace/db";
import { clientsTable, clientPhonesTable, clientEmailsTable, clientVehiclesTable, trashItemsTable, customerOrdersTable } from "@workspace/db/schema";
import { eq, ilike, sql, and, or, isNull, inArray } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

router.get("/clients", requireAuth, async (req, res) => {
  const { search, type, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  try {
    const conds: any[] = [isNull(clientsTable.deletedAt)];
    if (type) conds.push(eq(clientsTable.type, type as any));
    if (search) {
      const digits = search.replace(/\D/g, "");
      const orConds: any[] = [
        ilike(clientsTable.name, `%${search}%`),
        ilike(clientsTable.comment, `%${search}%`),
      ];
      if (digits.length >= 2) {
        orConds.push(sql`EXISTS (
          SELECT 1 FROM client_phones
          WHERE client_phones.client_id = ${clientsTable.id}
          AND REGEXP_REPLACE(client_phones.phone, '[^0-9]', '', 'g') LIKE ${'%' + digits + '%'}
        )`);
      }
      conds.push(or(...orConds));
    }
    const where = and(...conds);
    const [total] = await db.select({ count: sql<number>`count(*)` }).from(clientsTable).where(where);
    const clients = await db.select().from(clientsTable).where(where)
      .orderBy(clientsTable.name).limit(limitNum).offset(offset);
    const ids = clients.map(c => c.id);
    if (ids.length === 0) return res.json({ data: [], total: Number(total.count), page: pageNum, limit: limitNum });
    const allPhones = await db.select().from(clientPhonesTable).where(inArray(clientPhonesTable.clientId, ids));
    const allVehicles = await db.select().from(clientVehiclesTable).where(inArray(clientVehiclesTable.clientId, ids));
    const allEmails = await db.select().from(clientEmailsTable).where(inArray(clientEmailsTable.clientId, ids));
    const enriched = clients.map(c => ({
      ...c,
      phones: allPhones.filter(p => p.clientId === c.id),
      emails: allEmails.filter(e => e.clientId === c.id),
      vehicles: allVehicles.filter(v => v.clientId === c.id),
    }));
    res.json({ data: enriched, total: Number(total.count), page: pageNum, limit: limitNum });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/clients/template", requireAuth, (_req, res) => {
  const ws = XLSX.utils.aoa_to_sheet([
    ["Имя/Название *", "Тип (retail/wholesale/online)", "Телефон", "Email", "Комментарий"],
    ["Иванов Иван Иванович", "retail", "+7 (999) 123-45-67", "ivan@example.com", "VIP клиент"],
    ["ООО Автодеталь", "wholesale", "+7 (495) 000-00-00", "", "Оптовый покупатель"],
  ]);
  ws["!cols"] = [{ wch: 30 }, { wch: 22 }, { wch: 22 }, { wch: 25 }, { wch: 30 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Клиенты");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Disposition", 'attachment; filename="clients_template.xlsx"');
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.send(buf);
});

router.get("/clients/export", requireAuth, async (_req, res) => {
  try {
    const clients = await db.select().from(clientsTable).where(isNull(clientsTable.deletedAt)).orderBy(clientsTable.name);
    const ids = clients.map(c => c.id);
    const allPhones = ids.length ? await db.select().from(clientPhonesTable).where(inArray(clientPhonesTable.clientId, ids)) : [];
    const allEmails = ids.length ? await db.select().from(clientEmailsTable).where(inArray(clientEmailsTable.clientId, ids)) : [];
    const TYPE_LABEL: Record<string, string> = { retail: "Розница", wholesale: "Опт", online: "Интернет" };
    const rows = clients.map(c => {
      const phones = allPhones.filter(p => p.clientId === c.id).map(p => p.phone).join("; ");
      const emails = allEmails.filter(e => e.clientId === c.id).map(e => e.email).join("; ");
      return [c.name, TYPE_LABEL[c.type] || c.type, phones, emails, c.comment || "", c.importedAt ? "Да" : "Нет", c.createdAt?.toLocaleDateString("ru-RU") || ""];
    });
    const ws = XLSX.utils.aoa_to_sheet([
      ["Имя/Название", "Тип", "Телефоны", "Email", "Комментарий", "Импортирован", "Дата создания"],
      ...rows,
    ]);
    ws["!cols"] = [{ wch: 30 }, { wch: 12 }, { wch: 22 }, { wch: 25 }, { wch: 30 }, { wch: 14 }, { wch: 15 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Клиенты");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Disposition", 'attachment; filename="clients_export.xlsx"');
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.send(buf);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/clients/import", requireAuth, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Файл не загружен" });
  try {
    const wb = XLSX.read(req.file.buffer, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });
    if (rows.length < 2) return res.status(400).json({ error: "Файл пустой или не содержит данных" });
    const user = (req as any).currentUser;
    const now = new Date();
    let created = 0, skipped = 0;
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const name = String(row[0] || "").trim();
      if (!name) { skipped++; continue; }
      const rawType = String(row[1] || "retail").trim().toLowerCase();
      const typeMap: Record<string, string> = { розница: "retail", retail: "retail", опт: "wholesale", wholesale: "wholesale", интернет: "online", online: "online" };
      const type = (typeMap[rawType] || "retail") as "retail" | "wholesale" | "online";
      const phone = String(row[2] || "").trim();
      const email = String(row[3] || "").trim();
      const comment = String(row[4] || "").trim();
      const [client] = await db.insert(clientsTable).values({
        name, type, comment: comment || null, noOrder: false, prepaymentOnly: false, createdBy: user.id, importedAt: now,
      }).returning();
      if (phone) await db.insert(clientPhonesTable).values({ clientId: client.id, phone, label: "Основной" });
      if (email) await db.insert(clientEmailsTable).values({ clientId: client.id, email, label: "Основной" });
      created++;
    }
    res.json({ success: true, created, skipped });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/clients", requireAuth, async (req, res) => {
  const user = (req as any).currentUser;
  const { name, type, comment, noOrder, prepaymentOnly, phones = [], emails = [], vehicles = [] } = req.body;
  try {
    const [client] = await db.insert(clientsTable).values({
      name, type, comment, noOrder: !!noOrder, prepaymentOnly: !!prepaymentOnly, createdBy: user.id,
    }).returning();
    if (phones.length) await db.insert(clientPhonesTable).values(phones.map((p: any) => ({ clientId: client.id, phone: p.phone, label: p.label })));
    if (emails.length) await db.insert(clientEmailsTable).values(emails.map((e: any) => ({ clientId: client.id, email: e.email, label: e.label })));
    if (vehicles.length) await db.insert(clientVehiclesTable).values(vehicles.map((v: any) => ({ clientId: client.id, ...v })));
    const full = await getClientFull(client.id);
    res.status(201).json(full);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/clients/bulk", requireAuth, requireRole("admin"), async (req, res) => {
  const { ids } = req.body as { ids: number[] };
  const user = (req as any).currentUser;
  if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ error: "ids required" });
  try {
    const clients = await db.select().from(clientsTable).where(inArray(clientsTable.id, ids));
    if (clients.length) {
      await db.insert(trashItemsTable).values(clients.map(c => ({
        entityType: "client" as const,
        entityId: c.id,
        entityNumber: String(c.id),
        entityName: c.name,
        entityData: c as any,
        deletedBy: user?.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      })));
    }
    await db.update(clientsTable).set({ deletedAt: new Date() }).where(inArray(clientsTable.id, ids));
    res.json({ success: true, deleted: ids.length });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/clients/:id", requireAuth, async (req, res) => {
  try {
    const full = await getClientFull(parseInt(req.params.id));
    if (!full) return res.status(404).json({ error: "Not found" });
    res.json(full);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/clients/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, type, comment, noOrder, prepaymentOnly, phones, emails, vehicles } = req.body;
  try {
    await db.update(clientsTable).set({ name, type, comment, noOrder: !!noOrder, prepaymentOnly: !!prepaymentOnly, updatedAt: new Date() }).where(eq(clientsTable.id, id));
    if (phones !== undefined) {
      await db.delete(clientPhonesTable).where(eq(clientPhonesTable.clientId, id));
      if (phones.length) await db.insert(clientPhonesTable).values(phones.map((p: any) => ({ clientId: id, phone: p.phone, label: p.label })));
    }
    if (emails !== undefined) {
      await db.delete(clientEmailsTable).where(eq(clientEmailsTable.clientId, id));
      if (emails.length) await db.insert(clientEmailsTable).values(emails.map((e: any) => ({ clientId: id, email: e.email, label: e.label })));
    }
    if (vehicles !== undefined) {
      await db.delete(clientVehiclesTable).where(eq(clientVehiclesTable.clientId, id));
      if (vehicles.length) await db.insert(clientVehiclesTable).values(vehicles.map((v: any) => ({ clientId: id, ...v })));
    }
    res.json(await getClientFull(id));
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.get("/clients/:id/linked-documents", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const orders = await db.select({ id: customerOrdersTable.id, number: customerOrdersTable.number, status: customerOrdersTable.status, createdAt: customerOrdersTable.createdAt })
      .from(customerOrdersTable).where(and(eq(customerOrdersTable.clientId, id), isNull(customerOrdersTable.deletedAt)));
    res.json({ orders });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.delete("/clients/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const user = (req as any).currentUser;
  const cascade = req.query.cascade === "true";
  try {
    const id = parseInt(req.params.id);
    const client = await getClientFull(id);
    if (client) {
      await db.insert(trashItemsTable).values({
        entityType: "client",
        entityId: id,
        entityNumber: String(id),
        entityName: client.name || "Клиент",
        entityData: client as any,
        deletedBy: user?.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
    }
    if (cascade) {
      await db.update(customerOrdersTable).set({ deletedAt: new Date() })
        .where(and(eq(customerOrdersTable.clientId, id), isNull(customerOrdersTable.deletedAt)));
    }
    await db.update(clientsTable).set({ deletedAt: new Date() }).where(eq(clientsTable.id, id));
    res.json({ success: true });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

async function getClientFull(id: number) {
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
  if (!client) return null;
  const phones = await db.select().from(clientPhonesTable).where(eq(clientPhonesTable.clientId, id));
  const emails = await db.select().from(clientEmailsTable).where(eq(clientEmailsTable.clientId, id));
  const vehicles = await db.select().from(clientVehiclesTable).where(eq(clientVehiclesTable.clientId, id));
  return { ...client, phones, emails, vehicles };
}

export default router;
