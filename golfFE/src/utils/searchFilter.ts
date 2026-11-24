const SKIP_KEYS = new Set([
  '_id',
  '__v',
  'password',
  'profileImg',
  'productImage',
  'planImage',
  'profileImage',
  'image',
  'govId',
  'sNo',
]);

function valueMatchesSearch(value: unknown, query: string, depth = 0): boolean {
  if (value == null || depth > 3) return false;

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).toLowerCase().includes(query);
  }

  if (value instanceof Date) {
    return value.toISOString().toLowerCase().includes(query);
  }

  if (Array.isArray(value)) {
    return value.some((item) => valueMatchesSearch(item, query, depth + 1));
  }

  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !SKIP_KEYS.has(key))
      .some(([, nested]) => valueMatchesSearch(nested, query, depth + 1));
  }

  return false;
}

/** Client-side filter: matches query against nested string/number fields on each row. */
export function filterBySearch<T>(items: T[] = [], query: string): T[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return items;
  return items.filter((item) => valueMatchesSearch(item, normalized));
}
