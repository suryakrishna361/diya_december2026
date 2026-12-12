import api from "@/lib/axios";

function _fmtDateDDMMYYYY(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    return `${day}/${month}/${d.getFullYear()}`;
  } catch {
    return dateStr;
  }
}

export async function fetchKhatabookSummary() {
  const res = await api.get("/ledger/wholesaler/summary");
  return res.data;
}

export async function fetchKhatabookRetailers() {
  const res = await api.get("/ledger/wholesaler/retailers");
  return res.data.map((r: any) => {
    const retailerName = typeof r.retailerName === "string" ? r.retailerName.trim() : "";
    const shopName = typeof r.shopName === "string" ? r.shopName.trim() : "";
    const city = typeof r.city === "string" ? r.city.trim() : "";
    const phone = typeof r.phone === "string" ? r.phone.trim() : "";
    const name = shopName || retailerName || "Retailer";

    const initials = name
      .split(" ")
      .map((w: string) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();

    const outstanding = Number(r.totalDue ?? 0);
    const overdueDays = Number(r.overdueDays ?? 0);

    let status: string;
    if (outstanding < 0) {
      status = "Advance";
    } else if (outstanding === 0) {
      status = r.lastPaymentDate ? "Settled" : "No transactions yet";
    } else if (overdueDays > 7) {
      status = "Critical";
    } else if (overdueDays > 0) {
      status = "Pending";
    } else {
      status = "Due";
    }

    return {
      id: r.retailerId,
      name,
      retailerName,
      shopName,
      city,
      phone,
      outstanding,
      due: outstanding < 0
        ? `Credit ₹${Math.abs(outstanding).toLocaleString("en-IN")}`
        : `₹${outstanding.toLocaleString("en-IN")}`,
      overdue: `₹${Number(r.overdueAmount || 0).toLocaleString("en-IN")}`,
      lastPayment: r.lastPaymentDate
        ? _fmtDateDDMMYYYY(r.lastPaymentDate)
        : "No payment",
      status,
      initials: initials || "?",
    };
  });
}

export async function fetchRetailerStatement(retailerId: string) {
  const res = await api.get(`/ledger/wholesaler/retailer/${retailerId}/statement`);
  return res.data;
}
