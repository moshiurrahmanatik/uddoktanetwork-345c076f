// Cascading Bangladesh administrative divisions loader.
// Source: bangladesh-geocode (nuhil) — compacted at build time into a single JSON.
// Lazy-loaded so the ~360KB payload only ships when a user opens the picker.

export type BdLoc = { id: number; name: string; bn: string };
export type BdDistrict = BdLoc & { div: number };
export type BdUpazila = BdLoc & { dist: number };
export type BdUnion = BdLoc & { up: number };

export type BdData = {
  divisions: BdLoc[];
  districts: BdDistrict[];
  upazilas: BdUpazila[];
  unions: BdUnion[];
};

let cache: Promise<BdData> | null = null;

export function loadBdLocations(): Promise<BdData> {
  if (!cache) {
    cache = import("@/data/bd-locations.json").then((m) => m.default as BdData);
  }
  return cache;
}

// Resolve by Bangla name (case-/space-tolerant) — used for legacy free-text values.
export function findByBn<T extends BdLoc>(list: T[], bn: string | null | undefined): T | undefined {
  if (!bn) return undefined;
  const norm = bn.trim();
  return list.find((x) => x.bn === norm) ?? list.find((x) => x.bn.includes(norm) || norm.includes(x.bn));
}
