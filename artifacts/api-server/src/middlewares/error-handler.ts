import type { Request, Response, NextFunction } from "express";

export class AppError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(404, message);
  }
}

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  // Zod validation errors
  if (err.name === "ZodError" && Array.isArray(err.issues)) {
    res.status(400).json({
      error: "Validation error",
      details: err.issues.map((i: any) => ({
        path: i.path.join("."),
        message: i.message,
      })),
    });
    return;
  }

  // Application errors
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  // Postgres unique constraint violation
  if (err.code === "23505") {
    res.status(409).json({ error: "Duplicate entry" });
    return;
  }

  // Postgres foreign key violation
  if (err.code === "23503") {
    res.status(400).json({ error: "Referenced record not found" });
    return;
  }

  // Everything else — log and return generic error
  console.error("[API Error]", err);
  res.status(500).json({ error: "Internal server error" });
}
