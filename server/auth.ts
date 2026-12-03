import type { Request, Response, NextFunction } from "express";
import { getSessionUser, sessionGateOk, type User } from "./db.js";
import { SESSION_COOKIE } from "./config.js";

export type AuthedRequest = Request & { user?: User; gateOk?: boolean };

export function readSession(req: Request): string | undefined {
  const raw = req.cookies?.[SESSION_COOKIE];
  return typeof raw === "string" ? raw : undefined;
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const user = await getSessionUser(readSession(req));
    if (!user) {
      res.status(401).json({ error: "Sign in first" });
      return;
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireGate(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    if (!(await sessionGateOk(readSession(req)))) {
      res.status(403).json({ error: "Enter the school gate password" });
      return;
    }
    req.gateOk = true;
    next();
  } catch (err) {
    next(err);
  }
}
