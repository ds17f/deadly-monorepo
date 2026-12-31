import fs from "node:fs";
import path from "node:path";

// In-memory show-metadata catalog. The API has no show data of its own —
// this is loaded once at boot from the compact index built by
// scripts/build-show-index.mjs (make api-show-index) and used to enrich
// user-data responses (recents, favorites) with display fields.
// See PLANS/web-profile.md (show-metadata source).

// The compact per-recording fields the web recording menu renders. The browser
// has no catalog of its own, so the API serves a show's recordings by showId
// (e.g. to populate the picker for a Connect-hydrated / refreshed session).
//
// ⚠️ TECH DEBT — adding fields here grows the in-memory index. See ADR-0012
// (docs/adr/0012-show-index-in-memory-json.md). This whole catalog is a
// boot-loaded JSON blob held in RAM (see loadShowCatalog below); attaching these
// recordings already ~5×'d it (~0.6 → ~3.1 MB), and each new per-recording field
// multiplies across every recording of every show. If you are here to add a
// field, that is the trigger to migrate this to a SQLite table (queried by
// showId) rather than fatten the blob further — read the ADR first.
export interface RecordingMeta {
  identifier: string;
  source_type: string;
  rating: number;
  review_count: number;
  runtime: string;
}

export interface ShowMeta {
  date: string | null;
  venue: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  rating: number;
  recordingCount: number;
  // Card "ticket" image (ticket stub / photo), null when none.
  image: string | null;
  // Archive.org recording id, for the thumbnail fallback when image is null.
  bestRecordingId: string | null;
  // Selectable recordings for this show, in catalog order. May be absent in an
  // older index built before recordings were included.
  recordings?: RecordingMeta[];
}

let catalog = new Map<string, ShowMeta>();
let sortedIds: string[] | null = null;
let loaded = false;

function defaultIndexPath(): string {
  if (process.env.SHOW_INDEX_PATH) return process.env.SHOW_INDEX_PATH;
  // Sits alongside the SQLite DBs in the mounted data dir.
  const dbPath = process.env.USERS_DB_PATH ?? "/app/data/users.db";
  return path.join(path.dirname(dbPath), "show-index.json");
}

/**
 * Load the show index into memory. Returns the number of shows loaded.
 * A missing/unreadable index is non-fatal — user-data endpoints still work,
 * just without enrichment.
 */
export function loadShowCatalog(filePath: string = defaultIndexPath()): number {
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const obj = JSON.parse(raw) as Record<string, ShowMeta>;
    catalog = new Map(Object.entries(obj));
  } catch {
    catalog = new Map();
  }
  sortedIds = null;
  loaded = true;
  return catalog.size;
}

export function getShowMeta(showId: string): ShowMeta | null {
  if (!loaded) loadShowCatalog();
  return catalog.get(showId) ?? null;
}

// Show ids sort chronologically (the "YYYY-MM-DD-…" prefix), matching the
// catalog's own ordering. Cached lazily; invalidated on (re)load.
function getSortedIds(): string[] {
  if (!loaded) loadShowCatalog();
  if (!sortedIds) sortedIds = Array.from(catalog.keys()).sort();
  return sortedIds;
}

/**
 * The next show chronologically after [afterShowId], or null if it's the last
 * (or unknown). Backs web auto-advance (ADR-0010): the browser has no catalog,
 * so it asks the API — which already holds it — for the next show to play.
 */
export function getNextShow(afterShowId: string): { showId: string; meta: ShowMeta } | null {
  const ids = getSortedIds();
  const idx = ids.indexOf(afterShowId);
  if (idx < 0 || idx >= ids.length - 1) return null;
  const showId = ids[idx + 1];
  const meta = catalog.get(showId);
  return meta ? { showId, meta } : null;
}

export interface DayShow {
  showId: string;
  date: string;
  venue: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  rating: number;
  // Sum of review_count over the show's recordings.
  reviewCount: number;
  recordingCount: number;
  bestRecordingId: string | null;
}

/**
 * All shows played on [month]/[day] in any year, best first: playable shows
 * (with a bestRecordingId), then rating, then review count, then date and id.
 * Shows with a null or partial date never match.
 */
export function getShowsOnDay(month: number, day: number): DayShow[] {
  if (!loaded) loadShowCatalog();
  const monthDay = `-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const shows: DayShow[] = [];
  for (const [showId, meta] of catalog) {
    const date = meta.date;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !date.endsWith(monthDay)) continue;
    shows.push({
      showId,
      date,
      venue: meta.venue,
      city: meta.city,
      state: meta.state,
      country: meta.country,
      rating: meta.rating,
      reviewCount: (meta.recordings ?? []).reduce((sum, r) => sum + r.review_count, 0),
      recordingCount: meta.recordingCount,
      bestRecordingId: meta.bestRecordingId,
    });
  }
  return shows.sort(
    (a, b) =>
      Number(b.bestRecordingId !== null) - Number(a.bestRecordingId !== null) ||
      b.rating - a.rating ||
      b.reviewCount - a.reviewCount ||
      a.date.localeCompare(b.date) ||
      a.showId.localeCompare(b.showId),
  );
}
