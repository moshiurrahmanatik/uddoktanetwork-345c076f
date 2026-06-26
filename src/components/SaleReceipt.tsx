import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { orgStore, NIKOSH_FONT_CSS, PRINT_FONT_FAMILY } from "@/lib/org-store";
import { formatReceiptNo } from "@/lib/utils";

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

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function renderCopy(data: ReceiptData, shopName: string, shopAddress: string, shopPhone: string, qrDataUrl: string) {
  const itemsHtml = data.items.map((it) => `
    <tr>
      <td>${esc(it.product_name)}</td>
      <td class="r">${bn(it.quantity)}</td>
      <td class="r">${bn(it.unit_price)}</td>
      <td class="r">${bn(it.quantity * it.unit_price)}</td>
    </tr>`).join("");
  return `
  <div class="copy">
    <div class="head">
      <h2>${esc(shopName)}</h2>
      ${shopAddress || shopPhone ? `<p class="muted">${esc(shopAddress)}${shopPhone ? ` • ${esc(shopPhone)}` : ""}</p>` : ""}
      <div class="title">বিক্রয় রসিদ</div>
    </div>
    <div class="meta">
      <div><b>তারিখ:</b> ${esc(data.date ?? "")}</div>
      ${data.saleId ? `<div><b>রসিদ #</b> <span style="font-family:monospace">${esc(formatReceiptNo(data.saleId))}</span></div>` : ""}
      ${data.customerName ? `<div><b>গ্রাহক:</b> ${esc(data.customerName)}</div>` : ""}
      ${data.customerPhone ? `<div><b>ফোন:</b> ${esc(data.customerPhone)}</div>` : ""}
    </div>
    <table>
      <thead>
        <tr><th>পণ্য / সেবা</th><th class="r">পরি.</th><th class="r">দাম</th><th class="r">মোট</th></tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <div class="totals">
      <div class="row"><span>সাবটোটাল</span><span>৳${bn(data.subtotal)}</span></div>
      ${data.discount > 0 ? `<div class="row"><span>ছাড়</span><span>-৳${bn(data.discount)}</span></div>` : ""}
      <div class="row total"><span>মোট</span><span>৳${bn(data.total)}</span></div>
      <div class="row"><span>পরিশোধিত (${esc(data.paymentMethod || "cash")})</span><span>৳${bn(data.paid)}</span></div>
      ${data.due > 0 ? `<div class="row due"><span>বাকি</span><span>৳${bn(data.due)}</span></div>` : ""}
    </div>
    ${qrDataUrl ? `<div class="qr-block">
      <img src="${qrDataUrl}" alt="যাচাই QR" class="qr-img"/>
      <div class="qr-cap">স্ক্যান করে রসিদ যাচাই করুন</div>
    </div>` : ""}
    <div class="sig"><div class="sig-line"></div><div class="sig-cap">গ্রাহকের স্বাক্ষর</div></div>
    <div class="foot">ধন্যবাদ! আবার আসবেন।</div>
  </div>`;
}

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

  const org = orgStore.get();
  const shopName = data.shopName || org.name || "";
  const shopAddress = data.shopAddress || [org.union && `${org.union} ইউনিয়ন`, org.upazila, org.district].filter(Boolean).join(", ");
  const shopPhone = data.shopPhone || org.phone || "";


  const handlePrint = async () => {
    let qrDataUrl = "";
    if (data.saleId) {
      try {
        const QRCode = (await import("qrcode")).default;
        qrDataUrl = await QRCode.toDataURL(`${window.location.origin}/verify/${data.saleId}`, {
          width: 256, margin: 2, errorCorrectionLevel: "M",
          color: { dark: "#000000", light: "#FFFFFF" },
        });
      } catch { /* ignore */ }
    }
    const w = window.open("", "_blank", "width=820,height=1100");
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>রসিদ — ${esc(shopName)}</title>
      <meta charset="utf-8"/>
      <style>
        ${NIKOSH_FONT_CSS}
        @page { size: A4 portrait; margin: 0; }
        * { box-sizing: border-box; }
        body { font-family: ${PRINT_FONT_FAMILY}; margin: 0; color: #000; font-size: 12px; }
        .sheet { width: 210mm; height: 297mm; display: flex; flex-direction: column; }
        .copy { width: 210mm; height: 148.5mm; padding: 8mm 10mm; border-bottom: 1.5px dashed #555; position: relative; overflow: hidden; }
        .copy:last-child { border-bottom: none; }
        .head { text-align: center; border-bottom: 1px solid #000; padding-bottom: 4px; margin-bottom: 6px; }
        .head h2 { margin: 0; font-size: 22px; font-weight: 800; }
        .head .muted { margin: 2px 0 0; font-size: 11px; color: #444; }
        .head .title { margin-top: 4px; font-size: 13px; font-weight: 700; background:#111; color:#fff; display:inline-block; padding: 2px 10px; border-radius: 4px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .meta { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 11px; margin-bottom: 6px; }
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th, td { border-bottom: 1px solid #ddd; padding: 3px 5px; text-align: left; }
        th { background: #f3f4f6; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        th.r, td.r { text-align: right; }
        .totals { margin-top: 6px; margin-left: auto; width: 55%; font-size: 12px; }
        .totals .row { display: flex; justify-content: space-between; padding: 2px 4px; }
        .totals .total { font-weight: 800; font-size: 14px; border-top: 1.5px solid #000; border-bottom: 1.5px solid #000; margin: 3px 0; }
        .totals .due { color: #b91c1c; font-weight: 700; }
        .qr-block { margin-top: 6px; display: flex; align-items: center; gap: 10px; justify-content: center; border-top: 1px dashed #999; padding-top: 6px; }
        .qr-img { width: 22mm; height: 22mm; padding: 1.2mm; background: #fff; border: 1px solid #000; -webkit-print-color-adjust: exact; print-color-adjust: exact; image-rendering: pixelated; display: block; }
        .qr-cap { font-size: 9px; color: #333; max-width: 40mm; line-height: 1.3; }
        .sig { margin-top: 8px; width: 45mm; margin-left: auto; text-align: center; }
        .sig-line { border-top: 1px solid #000; height: 0; margin-bottom: 2px; }
        .sig-cap { font-size: 10px; color: #333; }
        .foot { margin-top: 4px; text-align: center; font-size: 10px; color: #555; border-top: 1px dotted #999; padding-top: 4px; }
        .noprint { text-align:center; margin-top: 8px; }
        @media print { .noprint { display: none; } }
      </style></head><body>
      <div class="sheet">
        ${renderCopy(data, shopName, shopAddress, shopPhone, qrDataUrl)}
        <div class="copy" style="border-bottom:none;"></div>
      </div>
      <div class="noprint">
        <button onclick="window.print()" style="padding:10px 20px;background:#111;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700">প্রিন্ট</button>
      </div>
      <script>window.onload=()=>setTimeout(()=>window.print(),400);</script>
      </body></html>`);
    w.document.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>রসিদ প্রিভিউ</DialogTitle>
        </DialogHeader>

        <div className="bg-white text-black p-3 rounded-md border text-xs font-mono">
          <h2 className="text-center font-bold text-base m-0">{shopName}</h2>
          {(shopAddress || shopPhone) && (
            <p className="text-center text-[11px] text-gray-600 mt-0.5">
              {shopAddress} {shopPhone ? `• ${shopPhone}` : ""}
            </p>
          )}
          <hr className="my-2 border-dashed" />
          <div className="flex justify-between"><span>তারিখ:</span><span>{data.date}</span></div>
          {data.saleId && <div className="flex justify-between"><span>রসিদ #</span><span>{formatReceiptNo(data.saleId)}</span></div>}
          {data.customerName && <div className="flex justify-between"><span>গ্রাহক:</span><span>{data.customerName}</span></div>}
          {data.customerPhone && <div className="flex justify-between"><span>ফোন:</span><span>{data.customerPhone}</span></div>}
          <hr className="my-2 border-dashed" />
          <table className="w-full">
            <thead><tr><th className="text-left">পণ্য</th><th className="text-right">পরি.</th><th className="text-right">দাম</th><th className="text-right">মোট</th></tr></thead>
            <tbody>
              {data.items.map((it, i) => (
                <tr key={i}>
                  <td>{it.product_name}</td>
                  <td className="text-right">{bn(it.quantity)}</td>
                  <td className="text-right">{bn(it.unit_price)}</td>
                  <td className="text-right">{bn(it.quantity * it.unit_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <hr className="my-2 border-dashed" />
          <div className="flex justify-between"><span>সাবটোটাল</span><span>৳{bn(data.subtotal)}</span></div>
          {data.discount > 0 && <div className="flex justify-between"><span>ছাড়</span><span>-৳{bn(data.discount)}</span></div>}
          <div className="flex justify-between font-bold text-sm"><span>মোট</span><span>৳{bn(data.total)}</span></div>
          <div className="flex justify-between"><span>পরিশোধিত ({data.paymentMethod || "cash"})</span><span>৳{bn(data.paid)}</span></div>
          {data.due > 0 && <div className="flex justify-between text-red-600 font-bold"><span>বাকি</span><span>৳{bn(data.due)}</span></div>}
        </div>

        <p className="text-[11px] text-muted-foreground text-center">
          A5 সাইজের গ্রাহক কপি — একটি A4 কাগজে দুইজন গ্রাহকের রশিদ প্রিন্ট দিতে পারবেন।
        </p>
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
