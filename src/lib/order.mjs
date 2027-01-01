// Shared by the pages and by the sharing images.

/** Newest first. On the same day, the lower `order` comes first. */
export const newestFirst = (a, b) =>
  b.data.date.localeCompare(a.data.date) || (a.data.order ?? Number.MAX_SAFE_INTEGER) - (b.data.order ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id);

/** The background of a cover, by its place in the list. They take turns, so two neighbors never share one. */
export const toneAt = (index) => ['tone-2', 'tone-1', 'tone-3'][index % 3];
