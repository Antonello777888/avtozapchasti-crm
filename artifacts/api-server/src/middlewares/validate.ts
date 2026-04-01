import type { Request, Response, NextFunction } from "express";
import type { ZodType } from "zod/v4";

export function validate(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = (schema as any).safeParse(req.body);
    if (!result.success) {
      throw result.error;
    }
    req.body = result.data;
    next();
  };
}
