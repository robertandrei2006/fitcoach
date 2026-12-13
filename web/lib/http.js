import { NextResponse } from "next/server";

// An error with an HTTP status code, thrown by API code (401, 403, 404, 400 ...)
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const json = (data, status = 200) => NextResponse.json(data, { status });

// Turns PostgreSQL errors into readable messages. The database constraints
// (CHECK, UNIQUE, FOREIGN KEY) are the final validation layer.
function fromPgError(err) {
  const detail = err.constraint ? ` (${err.constraint})` : "";
  switch (err.code) {
    case "23505":
      return new HttpError(409, `This value already exists${detail}.`);
    case "23503":
      // "update or delete on table X violates foreign key constraint" = rows still point to it
      return err.message.startsWith("update or delete")
        ? new HttpError(409, `It is still used by other records${detail}. Deactivate it instead of deleting it.`)
        : new HttpError(400, `Referenced record does not exist${detail}.`);
    case "23514":
      return new HttpError(400, err.message.startsWith("Client") ? err.message : `Invalid value${detail}.`);
    case "23502":
      return new HttpError(400, `Missing required field: ${err.column}.`);
    case "22P02":
    case "22007":
    case "22008":
    case "22003":
      return new HttpError(400, "Invalid value format.");
    default:
      return null;
  }
}

// Wraps a route handler: converts thrown errors to JSON responses.
// Usage: export const GET = route(async (request, ctx) => json(...));
export function route(handler) {
  return async (request, ctx) => {
    try {
      return await handler(request, ctx);
    } catch (err) {
      const httpErr = err instanceof HttpError ? err : fromPgError(err);
      if (httpErr) return json({ error: httpErr.message }, httpErr.status);
      console.error(err);
      return json({ error: "Unexpected server error." }, 500);
    }
  };
}

// Reads a JSON body (or {} if missing/invalid)
export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}
