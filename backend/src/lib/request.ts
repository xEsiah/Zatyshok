import { Request } from "express";

/**
 * Identifiant client stable pour le throttling : IP Cloudflare en priorité,
 * puis IP Express, puis socket (dev/test).
 */
export const clientKey = (req: Request): string =>
  (req.headers["cf-connecting-ip"] as string) ||
  req.ip ||
  req.socket.remoteAddress ||
  "unknown";
