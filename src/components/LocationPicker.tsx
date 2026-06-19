import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { loadBdLocations, type BdData, findByBn } from "@/lib/bd-locations";

export type LocationValue = {
  division: string;
  district: string;
  upazila: string;
  union: string;
};

type Props = {
  value: LocationValue;
  onChange: (v: LocationValue) => void;
  requireUnion?: boolean;
  compact?: boolean;
};

/**
 * Cascading Division → District → Upazila → Union picker (Bangla labels).
 * Stores Bangla names as strings so display/print works without joins.
 */
export function LocationPicker({ value, onChange, requireUnion = false, compact = false }: Props) {
  const [data, setData] = useState<BdData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    loadBdLocations().then(setData).catch((e) => setErr(e?.message ?? "ডেটা লোড ব্যর্থ"));
  }, []);

  const selDivision = useMemo(() => data && findByBn(data.divisions, value.division), [data, value.division]);
  const districts = useMemo(
    () => (data && selDivision ? data.districts.filter((d) => d.div === selDivision.id) : []),
    [data, selDivision],
  );
  const selDistrict = useMemo(() => findByBn(districts, value.district), [districts, value.district]);
  const upazilas = useMemo(
    () => (data && selDistrict ? data.upazilas.filter((u) => u.dist === selDistrict.id) : []),
    [data, selDistrict],
  );
  const selUpazila = useMemo(() => findByBn(upazilas, value.upazila), [upazilas, value.upazila]);
  const unions = useMemo(
    () => (data && selUpazila ? data.unions.filter((u) => u.up === selUpazila.id) : []),
    [data, selUpazila],
  );

  if (err) {
    return <p className="text-xs text-destructive">ঠিকানার তালিকা লোড করা যায়নি: {err}</p>;
  }

  if (!data) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> ঠিকানার তালিকা লোড হচ্ছে…
      </div>
    );
  }

  const sel = `h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20`;
  const gridCls = compact ? "grid grid-cols-2 gap-2" : "grid grid-cols-1 gap-3 sm:grid-cols-2";

  return (
    <div className={gridCls}>
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">বিভাগ</label>
        <select
          className={sel}
          value={value.division}
          onChange={(e) => onChange({ division: e.target.value, district: "", upazila: "", union: "" })}
        >
          <option value="">— নির্বাচন করুন —</option>
          {data.divisions.map((d) => (
            <option key={d.id} value={d.bn}>{d.bn}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">জেলা</label>
        <select
          className={sel}
          value={value.district}
          disabled={!selDivision}
          onChange={(e) => onChange({ ...value, district: e.target.value, upazila: "", union: "" })}
        >
          <option value="">— নির্বাচন করুন —</option>
          {districts.map((d) => (
            <option key={d.id} value={d.bn}>{d.bn}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">উপজেলা / থানা</label>
        <select
          className={sel}
          value={value.upazila}
          disabled={!selDistrict}
          onChange={(e) => onChange({ ...value, upazila: e.target.value, union: "" })}
        >
          <option value="">— নির্বাচন করুন —</option>
          {upazilas.map((u) => (
            <option key={u.id} value={u.bn}>{u.bn}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          ইউনিয়ন / পৌরসভা {requireUnion ? "" : "(ঐচ্ছিক)"}
        </label>
        {unions.length > 0 ? (
          <select
            className={sel}
            value={value.union}
            onChange={(e) => onChange({ ...value, union: e.target.value })}
          >
            <option value="">— নির্বাচন করুন —</option>
            {unions.map((u) => (
              <option key={u.id} value={u.bn}>{u.bn}</option>
            ))}
            <option value="__other__">অন্যান্য (টাইপ করুন)</option>
          </select>
        ) : (
          <input
            className={sel}
            placeholder="ইউনিয়ন/পৌরসভা/ওয়ার্ড"
            value={value.union}
            disabled={!selUpazila}
            onChange={(e) => onChange({ ...value, union: e.target.value })}
          />
        )}
        {value.union === "__other__" && (
          <input
            autoFocus
            className={`${sel} mt-2`}
            placeholder="হাতে লিখুন"
            value=""
            onChange={(e) => onChange({ ...value, union: e.target.value })}
          />
        )}
      </div>
    </div>
  );
}
