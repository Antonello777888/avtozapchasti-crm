import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { clientsTable, dealsTable, tasksTable, usersTable } from "@workspace/db/schema";
import { eq, ilike, sql, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router: IRouter = Router();

router.get("/crm/clients", requireAuth, async (req, res) => {
  const { search, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;

  try {
    const conditions = search ? [ilike(clientsTable.name, `%${search}%`)] : [];

    const [totalResult] = await db.select({ count: sql<number>`count(*)` })
      .from(clientsTable)
      .where(conditions.length ? and(...conditions) : undefined);

    const clients = await db.select().from(clientsTable)
      .where(conditions.length ? and(...conditions) : undefined)
      .limit(limitNum)
      .offset(offset)
      .orderBy(clientsTable.createdAt);

    res.json({
      data: clients,
      total: Number(totalResult.count),
      page: pageNum,
      limit: limitNum,
    });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/crm/clients", requireAuth, async (req, res) => {
  const { name, email, phone, company, address, notes } = req.body;
  try {
    const [client] = await db.insert(clientsTable).values({ name, email, phone, company, address, notes }).returning();
    res.status(201).json(client);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/crm/clients/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
    if (!client) return res.status(404).json({ error: "Not found" });
    res.json(client);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/crm/clients/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, email, phone, company, address, notes } = req.body;
  try {
    const [updated] = await db.update(clientsTable)
      .set({ name, email, phone, company, address, notes, updatedAt: new Date() })
      .where(eq(clientsTable.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/crm/clients/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await db.delete(clientsTable).where(eq(clientsTable.id, id));
    res.json({ success: true, message: "Deleted" });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/crm/deals", requireAuth, async (req, res) => {
  const { status, clientId } = req.query as Record<string, string>;
  try {
    const conditions = [];
    if (status) conditions.push(eq(dealsTable.status, status as any));
    if (clientId) conditions.push(eq(dealsTable.clientId, parseInt(clientId)));

    const rows = await db
      .select({
        deal: dealsTable,
        clientName: clientsTable.name,
        assignedToName: usersTable.name,
      })
      .from(dealsTable)
      .leftJoin(clientsTable, eq(dealsTable.clientId, clientsTable.id))
      .leftJoin(usersTable, eq(dealsTable.assignedTo, usersTable.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(dealsTable.createdAt);

    const deals = rows.map(r => ({
      ...r.deal,
      clientName: r.clientName,
      assignedToName: r.assignedToName,
    }));
    res.json(deals);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/crm/deals", requireAuth, async (req, res) => {
  const { title, clientId, amount, status, assignedTo, notes } = req.body;
  try {
    const [deal] = await db.insert(dealsTable).values({ title, clientId, amount, status, assignedTo, notes }).returning();
    res.status(201).json(deal);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/crm/deals/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { title, clientId, amount, status, assignedTo, notes } = req.body;
  try {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (title !== undefined) updateData.title = title;
    if (clientId !== undefined) updateData.clientId = clientId;
    if (amount !== undefined) updateData.amount = amount;
    if (status !== undefined) updateData.status = status;
    if (assignedTo !== undefined) updateData.assignedTo = assignedTo;
    if (notes !== undefined) updateData.notes = notes;

    const [updated] = await db.update(dealsTable).set(updateData).where(eq(dealsTable.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/crm/deals/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await db.delete(dealsTable).where(eq(dealsTable.id, id));
    res.json({ success: true, message: "Deleted" });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/crm/tasks", requireAuth, async (req, res) => {
  const { assignedTo, status } = req.query as Record<string, string>;
  try {
    const conditions = [];
    if (assignedTo) conditions.push(eq(tasksTable.assignedTo, parseInt(assignedTo)));
    if (status) conditions.push(eq(tasksTable.status, status as any));

    const rows = await db
      .select({
        task: tasksTable,
        assignedToName: usersTable.name,
      })
      .from(tasksTable)
      .leftJoin(usersTable, eq(tasksTable.assignedTo, usersTable.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(tasksTable.createdAt);

    const tasks = rows.map(r => ({
      ...r.task,
      assignedToName: r.assignedToName,
    }));
    res.json(tasks);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/crm/tasks", requireAuth, async (req, res) => {
  const { title, description, status, priority, assignedTo, clientId, dueDate } = req.body;
  try {
    const [task] = await db.insert(tasksTable).values({
      title, description, status, priority, assignedTo, clientId,
      dueDate: dueDate ? new Date(dueDate) : null,
    }).returning();
    res.status(201).json(task);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/crm/tasks/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const { title, description, status, priority, assignedTo, dueDate } = req.body;
  try {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (status !== undefined) updateData.status = status;
    if (priority !== undefined) updateData.priority = priority;
    if (assignedTo !== undefined) updateData.assignedTo = assignedTo;
    if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null;

    const [updated] = await db.update(tasksTable).set(updateData).where(eq(tasksTable.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/crm/tasks/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await db.delete(tasksTable).where(eq(tasksTable.id, id));
    res.json({ success: true, message: "Deleted" });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
