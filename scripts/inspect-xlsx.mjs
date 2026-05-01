import XLSX from "xlsx";
const wb = XLSX.readFile("/tmp/nibondhon.xlsx");
for (const name of wb.SheetNames) {
  const ws = wb.Sheets[name];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  console.log("===", name, "rows=", rows.length);
  for (let i = 0; i < Math.min(rows.length, 20); i++) console.log(i, JSON.stringify(rows[i]));
}
