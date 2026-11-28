export class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

export function daysBetween(startIso, endIso = new Date().toISOString()) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const utcStart = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const utcEnd = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  return Math.max(0, Math.floor((utcEnd - utcStart) / (1000 * 60 * 60 * 24)));
}
