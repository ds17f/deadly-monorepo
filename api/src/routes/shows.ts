import type { FastifyInstance } from "fastify";
import { getNextShow, getShowMeta, getShowsOnDay } from "../showCatalog.js";

// Days in each month. February has 29: the query has no year.
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// Minimal show-catalog read endpoints. The web client has no catalog of its own
// (shows are static SSG; the browser only has a search index without recording
// ids), so it asks the API — which holds the catalog in memory — for the next
// show to play. Backs web auto-advance (ADR-0010 chunk 2).
export async function showRoutes(app: FastifyInstance): Promise<void> {
  // Public: the shows of one calendar day, best first. Fastify matches this
  // static path before /api/shows/:id.
  app.get<{ Querystring: { month: number; day: number } }>("/api/shows/on-this-day", {
    schema: {
      tags: ["shows"],
      summary: "Shows on a calendar day",
      description:
        "Returns all shows played on the given month and day, in any year. " +
        "Shows with a recording come first, then by rating, review count and date.",
      querystring: {
        type: "object",
        properties: {
          month: { type: "integer", minimum: 1, maximum: 12 },
          day: { type: "integer", minimum: 1, maximum: 31 },
        },
        required: ["month", "day"],
      },
    },
  }, async (request, reply) => {
    const { month, day } = request.query;
    if (day > DAYS_IN_MONTH[month - 1]) {
      return reply.code(400).send({ error: "invalid date" });
    }
    // The catalog changes only on deploy, and is the same for everyone.
    reply.header("Cache-Control", "public, max-age=3600");
    return reply.send({ month, day, shows: getShowsOnDay(month, day) });
  });

  app.get<{ Params: { id: string } }>("/api/shows/:id/next", {
    schema: {
      tags: ["shows"],
      summary: "Next chronological show",
      description: "Returns the show immediately after the given show id by date, for auto-advance.",
      params: {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
      },
    },
  }, async (request, reply) => {
    const next = getNextShow(request.params.id);
    if (!next) return reply.code(404).send({ error: "no next show" });
    return reply.send({ showId: next.showId, ...next.meta });
  });

  // Resolve a single show's display metadata by id — used by remotes to render
  // the cross-device countdown (the broadcast note carries only showId).
  app.get<{ Params: { id: string } }>("/api/shows/:id", {
    schema: {
      tags: ["shows"],
      summary: "Show metadata by id",
      params: {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
      },
    },
  }, async (request, reply) => {
    const meta = getShowMeta(request.params.id);
    if (!meta) return reply.code(404).send({ error: "show not found" });
    return reply.send({ showId: request.params.id, ...meta });
  });
}
