import { Router } from "express";
import { db } from "@workspace/db";
import { clientsTable, clientPhonesTable, clientEmailsTable, clientVehiclesTable, trashItemsTable, customerOrdersTable } from "@workspace/db/schema";
import { eq, ilike, sql, and, or, isNull, inArray } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();

router.get("/clients", requireAuth, async (req, res) => {
  const { search, type, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page), limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  try {
    const conds: any[] = [isNull(clientsTable.deletedAt)];
    if (type) conds.push(eq(clientsTable.type, type as any));
    if (search) conds.push(or(
      ilike(clientsTable.name, `%${search}%`),
      ilike(clientsTable.comment, `%${search}%`),
    ));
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
