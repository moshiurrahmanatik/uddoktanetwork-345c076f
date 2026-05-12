import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

export type ReceiptItem = {
  product_name: string;
  quantity: number;
  unit_price: number;
};

export type ReceiptData = {
  shopName?: string;
  shopPhone?: string;
  shopAddress?: string;
  saleId?: string;
  date?: string;
  customerName?: string | null;
  customerPhone?: string | null;
  items: ReceiptItem[];
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  due: number;
  paymentMethod?: string | null;
};

const bn = (n: number) => Number(n || 0).toLocaleString("bn-BD");

export function SaleReceiptDialog({
  open,
  onOpenChange,
  data,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  data: ReceiptData | null;
}) {
  if (!data) return null;

  const handlePrint = () => {
    const node = document.getElementById("printable-receipt");
    if (!node) return;
    const w = window.open("", "_blank", "width=380,height=640");
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>রসিদ</title>
      <meta charset="utf-8"/>
      <style>
        @page { size: 80mm auto; margin: 0; }
        * { box-sizing: border-box; }
        body { font-family: -apple-system, "Segoe UI", Tahoma, sans-serif; margin: 0; padding: 6mm; color: #000; font-size: 12px; width: 80mm; }
        h2 { margin: 0; font-size: 16px; text-align: center; }
        .center { text-align: center; }
        .row { display: flex; justify-content: space-between; gap: 6px; }
        .muted { color: #444; font-size: 11px; }
        hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { text-align: left; padding: 2px 0; }
        th.r, td.r { text-align: right; }
        .total { font-weight: 700; font-size: 13px; }
      </style></head><body>${node.innerHTML}
      <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),300);}</script>
      </body></html>`);
    w.document.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>রসিদ প্রিভিউ</DialogTitle>
        </DialogHeader>

        <div id="printable-receipt" className="bg-white text-black p-3 rounded-md border text-xs font-mono">
          <h2 style={{ margin: 0, textAlign: "center", fontSize: 16 }}>
            {data.shopName || "আমার দোকান"}
          </h2>
          {(data.shopPhone || data.shopAddress) && (
            <p className="center muted" style={{ textAlign: "center", margin: "2px 0" }}>
              {data.shopAddress} {data.shopPhone ? `• ${data.shopPhone}` : ""}
            </p>
          )}
          <hr />
          <div className="row" style={{ display: "flex", justifyContent: "space-between" }}>
            <span>তারিখ:</span><span>{data.date}</span>
          </div>
          {data.saleId && (
            <div className="row muted" style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
              <span>রসিদ #:</span><span>{data.saleId.slice(0, 8)}</span>
            </div>
          )}
          {data.customerName && (
            <div className="row" style={{ display: "flex", justifyContent: "space-between" }}>
              <span>গ্রাহক:</span><span>{data.customerName}</span>
            </div>
          )}
          {data.customerPhone && (
            <div className="row" style={{ display: "flex", justifyContent: "space-between" }}>
              <span>ফোন:</span><span>{data.customerPhone}</span>
            </div>
          )}
          <hr />
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left" }}>পণ্য</th>
                <th className="r" style={{ textAlign: "right" }}>পরি.</th>
                <th className="r" style={{ textAlign: "right" }}>দাম</th>
                <th className="r" style={{ textAlign: "right" }}>মোট</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((it, i) => (
                <tr key={i}>
                  <td style={{ textAlign: "left" }}>{it.product_name}</td>
                  <td className="r" style={{ textAlign: "right" }}>{bn(it.quantity)}</td>
                  <td className="r" style={{ textAlign: "right" }}>{bn(it.unit_price)}</td>
                  <td className="r" style={{ textAlign: "right" }}>{bn(it.quantity * it.unit_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <hr />
          <div className="row" style={{ display: "flex", justifyContent: "space-between" }}>
            <span>সাবটোটাল</span><span>৳{bn(data.subtotal)}</span>
          </div>
          {data.discount > 0 && (
            <div className="row" style={{ display: "flex", justifyContent: "space-between" }}>
              <span>ছাড়</span><span>-৳{bn(data.discount)}</span>
            </div>
          )}
          <div className="row total" style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 13 }}>
            <span>মোট</span><span>৳{bn(data.total)}</span>
          </div>
          <div className="row" style={{ display: "flex", justifyContent: "space-between" }}>
            <span>পরিশোধিত ({data.paymentMethod || "cash"})</span><span>৳{bn(data.paid)}</span>
          </div>
          {data.due > 0 && (
            <div className="row" style={{ display: "flex", justifyContent: "space-between" }}>
              <span>বাকি</span><span>৳{bn(data.due)}</span>
            </div>
          )}
          <hr />
          <p className="center muted" style={{ textAlign: "center", margin: 0, fontSize: 11 }}>
            ধন্যবাদ! আবার আসবেন।
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>বন্ধ</Button>
          <Button className="flex-1" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-1" /> প্রিন্ট
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
