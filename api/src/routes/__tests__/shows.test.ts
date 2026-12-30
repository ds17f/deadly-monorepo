import { afterAll, beforeAll, describe, it, expect } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadShowCatalog, type ShowMeta } from "../../showCatalog.js";
import { showRoutes } from "../shows.js";

function show(date: string | null, rating = 0, reviews: number[] | null = [], best: string | null = "rec"): ShowMeta {
  return {
    date,
    venue: "Venue",
    city: "City",
    state: null,
    country: "USA",
    rating,
    recordingCount: reviews?.length ?? 0,
    image: "https://example.com/ticket.jpg",
    bestRecordingId: best,
    // null = an older index without the recordings list.
    recordings: reviews?.map((review_count, i) => ({
      identifier: `rec-${i}`,
      source_type: "SBD",
      rating: 0,
      review_count,
      runtime: "",
    })),
  };
}

// Listed out of order on purpose.
const index: Record<string, ShowMeta> = {
  "unplayable": show("1970-12-30", 5, [100], null),
  "low-rating": show("1971-12-30", 1, [500]),
  "few-reviews": show("1972-12-30", 4, [1]),
  "many-reviews": show("1980-12-30", 4, [2, 3]),
  "tie-later": show("1979-12-30", 3, null),
  "tie-b": show("1978-12-30", 3),
  "tie-a": show("1978-12-30", 3),
  "other-day": show("1977-12-31", 5),
  "other-month": show("1977-11-30", 5),
  "leap": show("1968-02-29", 2),
  "no-date": show(null, 5),
  "partial-date": show("1970-12", 5),
};

describe("show routes", () => {
  let dir: string;
  let app: FastifyInstance;

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "shows-test-"));
    const file = path.join(dir, "show-index.json");
    fs.writeFileSync(file, JSON.stringify(index));
    loadShowCatalog(file);
    app = Fastify();
    await app.register(showRoutes);
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const get = (url: string) => app.inject({ method: "GET", url });

  describe("GET /api/shows/on-this-day", () => {
    it("returns the day's shows from all years, best first", async () => {
      const res = await get("/api/shows/on-this-day?month=12&day=30");
      expect(res.statusCode).toBe(200);
      expect(res.headers["cache-control"]).toBe("public, max-age=3600");
      const body = res.json();
      expect(body).toMatchObject({ month: 12, day: 30 });
      expect(body.shows.map((s: { showId: string }) => s.showId)).toEqual([
        "many-reviews",
        "few-reviews",
        "tie-a",
        "tie-b",
        "tie-later",
        "low-rating",
        "unplayable",
      ]);
    });

    it("returns only the contract fields", async () => {
      const res = await get("/api/shows/on-this-day?month=12&day=30");
      expect(res.json().shows[0]).toStrictEqual({
        showId: "many-reviews",
        date: "1980-12-30",
        venue: "Venue",
        city: "City",
        state: null,
        country: "USA",
        rating: 4,
        reviewCount: 5,
        recordingCount: 2,
        bestRecordingId: "rec",
      });
    });

    it("accepts Feb 29", async () => {
      const res = await get("/api/shows/on-this-day?month=2&day=29");
      expect(res.statusCode).toBe(200);
      expect(res.json().shows.map((s: { showId: string }) => s.showId)).toEqual(["leap"]);
    });

    it("returns an empty list for a day with no shows", async () => {
      const res = await get("/api/shows/on-this-day?month=12&day=25");
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ month: 12, day: 25, shows: [] });
    });

    it.each([
      "",
      "?month=12",
      "?day=30",
      "?month=&day=30",
      "?month=0&day=1",
      "?month=13&day=1",
      "?month=1&day=0",
      "?month=1&day=32",
      "?month=2&day=30",
      "?month=4&day=31",
      "?month=12.5&day=1",
      "?month=dec&day=30",
      "?month=12&month=1&day=30",
    ])("rejects %j with 400", async (query) => {
      const res = await get(`/api/shows/on-this-day${query}`);
      expect(res.statusCode).toBe(400);
    });
  });

  describe("GET /api/shows/:id", () => {
    it("still resolves a show by id", async () => {
      const res = await get("/api/shows/leap");
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ showId: "leap", date: "1968-02-29" });
    });

    it("still returns 404 for an unknown id", async () => {
      expect((await get("/api/shows/nope")).statusCode).toBe(404);
    });
  });
});
