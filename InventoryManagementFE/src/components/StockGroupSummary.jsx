import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { API_BASE_URL } from "../utils/api";
import { formatDate } from "../utils/dateUtils";

const SUMMARY_API = `${API_BASE_URL}/stock-groups/summary`;
const STOCK_GROUP_API = `${API_BASE_URL}/stock-groups`;

const DEFAULT_COMPANY = {
  name: "Kallingal Timbers & Furniture",
  address:
    "EP 17/445B, THUVAKKAD, PATHAPPIRIYAM PO, EDAVANNA, MANJERI, MALAPPURAM, KERALA 676123",
  phone: "",
  email: "furniturekallingal@gmail.com",
};

const resolveCompanyInfo = (company) => ({
  name: company?.name || DEFAULT_COMPANY.name,
  address: company?.address || DEFAULT_COMPANY.address,
  phone: company?.phone || DEFAULT_COMPANY.phone,
  email: company?.email || DEFAULT_COMPANY.email,
});

const getDefaultDates = () => {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  return {
    fromDate: `${yyyy}-${mm}-01`,
    toDate: `${yyyy}-${mm}-${dd}`,
  };
};

const formatAmount = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  const num = Number(value);
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatDisplayDate = (isoDate) => {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return formatDate(isoDate);
  return `${d}-${m}-${y}`;
};

const groupReportItems = (items = []) => {
  const map = new Map();
  for (const item of items) {
    const groupName = item.stockGroupName || "Uncategorized";
    if (!map.has(groupName)) {
      map.set(groupName, {
        groupName,
        items: [],
        totalQty: 0,
        totalValue: 0,
        hasValuedItem: false,
      });
    }
    const bucket = map.get(groupName);
    bucket.items.push(item);
    bucket.totalQty += Number(item.quantity || 0);
    if (item.rateAvailable && item.value !== null && item.value !== undefined) {
      bucket.totalValue += Number(item.value);
      bucket.hasValuedItem = true;
    }
  }
  return Array.from(map.values());
};

export default function StockGroupSummary({ stockGroups: stockGroupsProp }) {
  const defaults = useMemo(() => getDefaultDates(), []);
  const [localStockGroups, setLocalStockGroups] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState("all");
  const [fromDate, setFromDate] = useState(defaults.fromDate);
  const [toDate, setToDate] = useState(defaults.toDate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reportData, setReportData] = useState(null);

  const stockGroups = stockGroupsProp ?? localStockGroups;

  useEffect(() => {
    if (stockGroupsProp !== undefined) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(STOCK_GROUP_API);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data.items)) {
          setLocalStockGroups(data.items);
        }
      } catch (err) {
        console.error("Error fetching stock groups:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [stockGroupsProp]);

  const fetchSummary = useCallback(
    async (groupId = selectedGroupId, start = fromDate, end = toDate) => {
      if (start && end && start > end) {
        setError("From Date cannot be after To Date.");
        return;
      }
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          stock_group_id: groupId || "all",
          from_date: start,
          to_date: end,
        });
        const res = await fetch(`${SUMMARY_API}?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load Stock Group Summary");
        }
        setReportData(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [selectedGroupId, fromDate, toDate]
  );

  useEffect(() => {
    fetchSummary("all", defaults.fromDate, defaults.toDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleViewReport = (e) => {
    e.preventDefault();
    fetchSummary(selectedGroupId, fromDate, toDate);
  };

  const handleReset = () => {
    const fresh = getDefaultDates();
    setSelectedGroupId("all");
    setFromDate(fresh.fromDate);
    setToDate(fresh.toDate);
    setError("");
    fetchSummary("all", fresh.fromDate, fresh.toDate);
  };

  const isAllGroups = reportData?.report?.stockGroupId === "all";
  const groupedSections = useMemo(
    () => groupReportItems(reportData?.items || []),
    [reportData]
  );
  const companyInfo = resolveCompanyInfo(reportData?.company);

  const handleExportExcel = () => {
    if (!reportData) return;
    const { report, items, totals } = reportData;

    const rows = [
      [companyInfo.name],
      [companyInfo.address],
      [
        [
          companyInfo.phone ? `Phone: ${companyInfo.phone}` : "",
          companyInfo.email ? `E-Mail: ${companyInfo.email}` : "",
        ]
          .filter(Boolean)
          .join("  |  "),
      ],
      [],
      [report?.reportName || "Stock Group Summary"],
      [`Report Type: ${report?.reportType || "Closing Balance"}`],
      [`Stock Group: ${report?.stockGroupName || "All Stock Groups"}`],
      [
        `Period: ${formatDisplayDate(report?.fromDate)} to ${formatDisplayDate(
          report?.toDate
        )}`,
      ],
      [],
      ["Particulars", "Quantity", "Rate", "Value"],
    ];

    if (isAllGroups && groupedSections.length > 0) {
      for (const group of groupedSections) {
        rows.push([group.groupName, "", "", ""]);
        for (const item of group.items) {
          rows.push([
            item.particulars,
            item.quantityDisplay,
            item.rateAvailable && item.rate !== null ? Number(item.rate) : "—",
            item.rateAvailable && item.value !== null ? Number(item.value) : "—",
          ]);
        }
        rows.push([
          `Subtotal – ${group.groupName}`,
          group.totalQty,
          "",
          group.hasValuedItem ? Number(group.totalValue.toFixed(2)) : "—",
        ]);
      }
    } else {
      for (const item of items) {
        rows.push([
          item.particulars,
          item.quantityDisplay,
          item.rateAvailable && item.rate !== null ? Number(item.rate) : "—",
          item.rateAvailable && item.value !== null ? Number(item.value) : "—",
        ]);
      }
    }

    rows.push([]);
    rows.push([
      `Grand Total (${totals?.totalProducts ?? 0} product${
        (totals?.totalProducts ?? 0) === 1 ? "" : "s"
      })`,
      Number(totals?.totalQuantity ?? 0),
      "",
      Number(totals?.totalValue ?? 0),
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet["!cols"] = [
      { wch: 48 },
      { wch: 16 },
      { wch: 16 },
      { wch: 18 },
    ];

    const range = XLSX.utils.decode_range(worksheet["!ref"] || "A1");
    for (let r = 10; r <= range.e.r; r++) {
      for (const c of [2, 3]) {
        const addr = XLSX.utils.encode_cell({ r, c });
        const cell = worksheet[addr];
        if (cell && typeof cell.v === "number") {
          cell.z = "#,##0.00";
        }
      }
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Stock Group Summary");
    const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const file = new Blob([buffer], { type: "application/octet-stream" });
    const safeGroup = (report?.stockGroupName || "All")
      .replace(/[^a-z0-9]+/gi, "_")
      .replace(/^_|_$/g, "");
    saveAs(
      file,
      `Stock_Group_Summary_${safeGroup}_${report?.toDate || "report"}.xlsx`
    );
  };

  const handleExportPDF = () => {
    if (!reportData) return;
    const { report, items, totals } = reportData;

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    doc.setFontSize(15);
    doc.setFont(undefined, "bold");
    doc.text(companyInfo.name, 105, 16, { align: "center" });

    doc.setFontSize(9);
    doc.setFont(undefined, "normal");
    let currentY = 22;
    if (companyInfo.address) {
      const addressLines = doc.splitTextToSize(companyInfo.address, 170);
      doc.text(addressLines, 105, currentY, { align: "center" });
      currentY += addressLines.length * 4.2;
    }
    const contactLine = [
      companyInfo.phone ? `Phone : ${companyInfo.phone}` : "",
      companyInfo.email ? `E-Mail : ${companyInfo.email}` : "",
    ]
      .filter(Boolean)
      .join("   |   ");
    if (contactLine) {
      doc.text(contactLine, 105, currentY, { align: "center" });
      currentY += 5.5;
    }

    doc.setDrawColor(30, 58, 138);
    doc.setLineWidth(0.5);
    doc.line(14, currentY, 196, currentY);
    currentY += 6;

    doc.setFontSize(12);
    doc.setFont(undefined, "bold");
    doc.text(
      `${report?.reportName || "Stock Group Summary"} — ${
        report?.reportType || "Closing Balance"
      }`,
      105,
      currentY,
      { align: "center" }
    );
    currentY += 5.5;

    doc.setFontSize(10);
    doc.text(report?.stockGroupName || "All Stock Groups", 105, currentY, {
      align: "center",
    });
    currentY += 5;

    doc.setFontSize(9.5);
    doc.setFont(undefined, "normal");
    doc.text(
      `Period: ${formatDisplayDate(report?.fromDate)} to ${formatDisplayDate(
        report?.toDate
      )}`,
      105,
      currentY,
      { align: "center" }
    );
    currentY += 6;

    const head = [["Particulars", "Quantity", "Rate", "Value"]];
    const body = [];
    const groupHeaderRows = new Set();
    const subtotalRows = new Set();

    if (isAllGroups && groupedSections.length > 0) {
      for (const group of groupedSections) {
        groupHeaderRows.add(body.length);
        body.push([group.groupName, "", "", ""]);
        for (const item of group.items) {
          body.push([
            item.particulars,
            item.quantityDisplay,
            item.rateAvailable ? formatAmount(item.rate) : "—",
            item.rateAvailable ? formatAmount(item.value) : "—",
          ]);
        }
        subtotalRows.add(body.length);
        body.push([
          `Subtotal – ${group.groupName}`,
          `${group.totalQty}`,
          "—",
          group.hasValuedItem ? formatAmount(group.totalValue) : "—",
        ]);
      }
    } else {
      for (const item of items) {
        body.push([
          item.particulars,
          item.quantityDisplay,
          item.rateAvailable ? formatAmount(item.rate) : "—",
          item.rateAvailable ? formatAmount(item.value) : "—",
        ]);
      }
    }

    const totalRowIndex = body.length;
    body.push([
      `Grand Total (${totals?.totalProducts ?? 0} Products)`,
      `${totals?.totalQuantity ?? 0}`,
      "—",
      formatAmount(totals?.totalValue ?? 0),
    ]);

    const runAutoTable = (d, opts) => {
      if (typeof autoTable === "function") autoTable(d, opts);
      else if (typeof d.autoTable === "function") d.autoTable(opts);
    };

    runAutoTable(doc, {
      head,
      body,
      startY: currentY,
      theme: "grid",
      showHead: "everyPage",
      styles: { fontSize: 9, cellPadding: 2.8, textColor: [17, 24, 39] },
      headStyles: { fillColor: [30, 41, 55], textColor: [255, 255, 255] },
      columnStyles: {
        0: { halign: "left", cellWidth: 92 },
        1: { halign: "right", cellWidth: 28 },
        2: { halign: "right", cellWidth: 30 },
        3: { halign: "right", cellWidth: 32 },
      },
      didParseCell: (data) => {
        if (data.section !== "body") return;
        if (groupHeaderRows.has(data.row.index)) {
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.fillColor = [239, 246, 255];
          data.cell.styles.textColor = [30, 58, 138];
        } else if (subtotalRows.has(data.row.index)) {
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.fillColor = [248, 250, 252];
        } else if (data.row.index === totalRowIndex) {
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.fillColor = [226, 232, 240];
        }
      },
    });

    const safeGroup = (report?.stockGroupName || "All")
      .replace(/[^a-z0-9]+/gi, "_")
      .replace(/^_|_$/g, "");
    doc.save(
      `Stock_Group_Summary_${safeGroup}_${report?.toDate || "report"}.pdf`
    );
  };

  const handlePrint = () => {
    if (!reportData) return;
    const { report, items, totals } = reportData;
    const printWin = window.open("", "_blank", "width=900,height=700");
    if (!printWin) {
      window.print();
      return;
    }

    let rowsHtml = "";
    if (items.length === 0) {
      rowsHtml = `<tr><td colspan="4" style="text-align:center;padding:20px;color:#6b7280;">No products found for the selected criteria.</td></tr>`;
    } else if (isAllGroups && groupedSections.length > 0) {
      rowsHtml = groupedSections
        .map((group) => {
          const itemRows = group.items
            .map(
              (item) => `
              <tr>
                <td>${escapeHtml(item.particulars)}</td>
                <td class="num">${escapeHtml(item.quantityDisplay)}</td>
                <td class="num">${item.rateAvailable ? escapeHtml(formatAmount(item.rate)) : "—"}</td>
                <td class="num">${item.rateAvailable ? escapeHtml(formatAmount(item.value)) : "—"}</td>
              </tr>`
            )
            .join("");
          return `
            <tr class="group-row">
              <td colspan="4">${escapeHtml(group.groupName)}</td>
            </tr>
            ${itemRows}
            <tr class="subtotal-row">
              <td>Subtotal – ${escapeHtml(group.groupName)} (${group.items.length} item${group.items.length === 1 ? "" : "s"})</td>
              <td class="num">${group.totalQty}</td>
              <td class="num">—</td>
              <td class="num">${group.hasValuedItem ? escapeHtml(formatAmount(group.totalValue)) : "—"}</td>
            </tr>
          `;
        })
        .join("");
    } else {
      rowsHtml = items
        .map(
          (item) => `
          <tr>
            <td>${escapeHtml(item.particulars)}</td>
            <td class="num">${escapeHtml(item.quantityDisplay)}</td>
            <td class="num">${item.rateAvailable ? escapeHtml(formatAmount(item.rate)) : "—"}</td>
            <td class="num">${item.rateAvailable ? escapeHtml(formatAmount(item.value)) : "—"}</td>
          </tr>`
        )
        .join("");
    }

    const contactLine = [
      companyInfo.phone ? `Phone : ${escapeHtml(companyInfo.phone)}` : "",
      companyInfo.email ? `E-Mail : ${escapeHtml(companyInfo.email)}` : "",
    ]
      .filter(Boolean)
      .join(" &nbsp;|&nbsp; ");

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Stock Group Summary - ${escapeHtml(
            report?.stockGroupName || "All Stock Groups"
          )}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 12mm;
            }
            * { box-sizing: border-box; }
            body {
              font-family: Arial, Helvetica, sans-serif;
              color: #111827;
              margin: 0;
              padding: 0;
              font-size: 12px;
            }
            .center { text-align: center; }
            .company-box {
              border-bottom: 2px solid #1e3a8a;
              padding-bottom: 10px;
              margin-bottom: 12px;
            }
            h1 { font-size: 19px; margin: 0 0 4px; color: #0f172a; letter-spacing: 0.3px; }
            .sub { font-size: 11px; color: #374151; margin: 2px 0; }
            .report-title { font-size: 14px; font-weight: 700; margin-top: 8px; text-transform: uppercase; color: #0f172a; }
            .group-name { font-size: 13px; font-weight: 700; margin-top: 3px; color: #1e3a8a; }
            .period { font-size: 11px; color: #475569; margin: 3px 0 12px; }
            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
            thead { display: table-header-group; }
            tr { page-break-inside: avoid; break-inside: avoid; }
            th, td { border: 1px solid #9ca3af; padding: 6px 8px; font-size: 11.5px; }
            th { background: #1e293b; color: #ffffff; text-align: left; font-weight: 700; }
            th.num, td.num { text-align: right; }
            tr.group-row td { background: #eff6ff; color: #1e3a8a; font-weight: 700; }
            tr.subtotal-row td { background: #f8fafc; font-weight: 600; }
            tr.grand-total-row td { background: #e2e8f0; font-weight: 700; border-top: 2px solid #1e293b; }
            .summary-footer {
              margin-top: 10px;
              display: flex;
              justify-content: space-between;
              font-size: 11px;
              color: #374151;
              border-top: 1px solid #d1d5db;
              padding-top: 6px;
            }
          </style>
        </head>
        <body>
          <div class="center company-box">
            <h1>${escapeHtml(companyInfo.name)}</h1>
            ${companyInfo.address ? `<div class="sub">${escapeHtml(companyInfo.address)}</div>` : ""}
            ${contactLine ? `<div class="sub">${contactLine}</div>` : ""}
          </div>
          <div class="center">
            <div class="report-title">${escapeHtml(report?.reportName || "Stock Group Summary")} — ${escapeHtml(report?.reportType || "Closing Balance")}</div>
            <div class="group-name">${escapeHtml(report?.stockGroupName || "All Stock Groups")}</div>
            <div class="period">Period: ${escapeHtml(formatDisplayDate(report?.fromDate))} to ${escapeHtml(
              formatDisplayDate(report?.toDate)
            )}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width:46%;">Particulars</th>
                <th class="num" style="width:16%;">Quantity</th>
                <th class="num" style="width:18%;">Rate (₹)</th>
                <th class="num" style="width:20%;">Value (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
              <tr class="grand-total-row">
                <td>Grand Total (${totals?.totalProducts ?? 0} Products)</td>
                <td class="num">${totals?.totalQuantity ?? 0}</td>
                <td class="num">—</td>
                <td class="num">₹${escapeHtml(formatAmount(totals?.totalValue ?? 0))}</td>
              </tr>
            </tbody>
          </table>
          <div class="summary-footer">
            <span>Total Products: <strong>${totals?.totalProducts ?? 0}</strong></span>
            <span>Total Closing Quantity: <strong>${totals?.totalQuantity ?? 0}</strong></span>
            <span>Total Stock Value: <strong>₹${escapeHtml(formatAmount(totals?.totalValue ?? 0))}</strong></span>
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  const styles = {
    filterCard: {
      background: "linear-gradient(145deg, #1e293b, #111827)",
      border: "1px solid #334155",
      borderRadius: "12px",
      padding: "20px",
      marginBottom: "22px",
      boxShadow: "0 10px 28px rgba(0, 0, 0, 0.28)",
      boxSizing: "border-box",
    },
    filterGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
      gap: "14px",
      alignItems: "end",
    },
    label: {
      display: "block",
      fontSize: "11.5px",
      color: "#94a3b8",
      marginBottom: "6px",
      fontWeight: "600",
      letterSpacing: "0.4px",
      textTransform: "uppercase",
    },
    input: {
      width: "100%",
      height: "40px",
      boxSizing: "border-box",
      padding: "8px 12px",
      backgroundColor: "#0f172a",
      border: "1px solid #334155",
      borderRadius: "8px",
      color: "#f8fafc",
      fontSize: "14px",
      outline: "none",
    },
    readOnlyInput: {
      width: "100%",
      height: "40px",
      boxSizing: "border-box",
      padding: "8px 12px",
      backgroundColor: "#0f172a",
      border: "1px solid #334155",
      borderRadius: "8px",
      color: "#93c5fd",
      fontSize: "14px",
      fontWeight: "600",
      display: "flex",
      alignItems: "center",
    },
    actionsRow: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "10px",
      marginTop: "16px",
      paddingTop: "14px",
      borderTop: "1px solid rgba(148, 163, 184, 0.15)",
    },
    actionGroup: {
      display: "flex",
      flexWrap: "wrap",
      gap: "10px",
    },
    btn: {
      display: "inline-flex",
      alignItems: "center",
      gap: "7px",
      height: "38px",
      boxSizing: "border-box",
      padding: "0 15px",
      borderRadius: "8px",
      border: "1px solid #334155",
      backgroundColor: "#0f172a",
      color: "#f8fafc",
      cursor: "pointer",
      fontSize: "13.5px",
      fontWeight: "600",
      transition: "all 0.15s ease",
    },
    primaryBtn: {
      background: "linear-gradient(135deg, #6366f1, #4f46e5)",
      borderColor: "#4f46e5",
      color: "#fff",
    },
    excelBtn: {
      background: "linear-gradient(135deg, #16a34a, #15803d)",
      borderColor: "#15803d",
      color: "#fff",
    },
    pdfBtn: {
      background: "linear-gradient(135deg, #dc2626, #b91c1c)",
      borderColor: "#b91c1c",
      color: "#fff",
    },
    sheet: {
      backgroundColor: "#ffffff",
      color: "#0f172a",
      borderRadius: "12px",
      borderTop: "5px solid #1e3a8a",
      padding: "30px 34px",
      boxShadow: "0 16px 40px rgba(0, 0, 0, 0.35)",
      boxSizing: "border-box",
    },
    sheetHeader: {
      textAlign: "center",
      borderBottom: "2px solid #cbd5e1",
      paddingBottom: "16px",
      marginBottom: "18px",
    },
    companyName: {
      fontSize: "22px",
      fontWeight: "800",
      margin: "0 0 6px",
      color: "#0f172a",
      letterSpacing: "0.4px",
    },
    companyAddress: {
      fontSize: "12.5px",
      color: "#475569",
      margin: "2px auto",
      maxWidth: "620px",
      lineHeight: "1.45",
    },
    companyEmail: {
      fontSize: "12.5px",
      color: "#1e40af",
      fontWeight: "600",
      marginTop: "4px",
    },
    reportMeta: {
      textAlign: "center",
      marginBottom: "18px",
    },
    reportTitle: {
      fontSize: "15.5px",
      fontWeight: "800",
      margin: "0 0 8px",
      textTransform: "uppercase",
      letterSpacing: "0.8px",
      color: "#0f172a",
    },
    metaPills: {
      display: "flex",
      justifyContent: "center",
      flexWrap: "wrap",
      gap: "10px",
    },
    metaPill: {
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      padding: "5px 12px",
      borderRadius: "9999px",
      backgroundColor: "#f1f5f9",
      border: "1px solid #cbd5e1",
      fontSize: "12.5px",
      color: "#334155",
    },
    metaPillHighlight: {
      backgroundColor: "#eff6ff",
      borderColor: "#bfdbfe",
      color: "#1e3a8a",
      fontWeight: "700",
    },
    tableWrap: {
      overflowX: "auto",
      borderRadius: "8px",
      border: "1px solid #cbd5e1",
    },
    reportTable: {
      width: "100%",
      borderCollapse: "collapse",
      minWidth: "640px",
      tableLayout: "fixed",
    },
    th: {
      borderBottom: "2px solid #334155",
      borderRight: "1px solid #334155",
      backgroundColor: "#1e293b",
      padding: "11px 14px",
      fontSize: "13px",
      fontWeight: "700",
      color: "#ffffff",
    },
    td: {
      borderBottom: "1px solid #e2e8f0",
      borderRight: "1px solid #e2e8f0",
      padding: "10px 14px",
      fontSize: "13px",
      color: "#1e293b",
      backgroundColor: "#ffffff",
    },
    groupRowTd: {
      borderBottom: "1px solid #bfdbfe",
      backgroundColor: "#eff6ff",
      borderLeft: "4px solid #1e3a8a",
      padding: "9px 14px",
      fontSize: "13px",
      fontWeight: "700",
      color: "#1e3a8a",
      letterSpacing: "0.3px",
    },
    subtotalRowTd: {
      borderBottom: "1px solid #cbd5e1",
      borderRight: "1px solid #e2e8f0",
      backgroundColor: "#f8fafc",
      padding: "9px 14px",
      fontSize: "13px",
      fontWeight: "600",
      color: "#0f172a",
    },
    tfootTd: {
      borderTop: "2px solid #1e293b",
      borderRight: "1px solid #cbd5e1",
      padding: "12px 14px",
      fontSize: "14px",
      fontWeight: "700",
      backgroundColor: "#eef2ff",
      color: "#0f172a",
    },
    summaryCards: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
      gap: "14px",
      marginTop: "20px",
    },
    summaryCard: {
      backgroundColor: "#f8fafc",
      border: "1px solid #e2e8f0",
      borderRadius: "8px",
      padding: "12px 16px",
    },
    summaryCardLabel: {
      fontSize: "11px",
      color: "#64748b",
      fontWeight: "700",
      letterSpacing: "0.5px",
      textTransform: "uppercase",
      marginBottom: "4px",
    },
    summaryCardValue: {
      fontSize: "19px",
      color: "#0f172a",
      fontWeight: "800",
    },
    errorBox: {
      padding: "12px 16px",
      backgroundColor: "rgba(220, 38, 38, 0.2)",
      border: "1px solid #dc2626",
      color: "#f87171",
      borderRadius: "8px",
      marginBottom: "16px",
    },
  };

  return (
    <div>
      <form onSubmit={handleViewReport} style={styles.filterCard}>
        <div style={styles.filterGrid}>
          <div>
            <label style={styles.label}>Report Name</label>
            <div style={styles.readOnlyInput}>Stock Group Summary</div>
          </div>

          <div>
            <label style={styles.label}>Stock Group</label>
            <select
              style={styles.input}
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
            >
              <option value="all">All Stock Groups</option>
              <option value="uncategorized">Uncategorized</option>
              {stockGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={styles.label}>From Date</label>
            <input
              type="date"
              style={styles.input}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label style={styles.label}>To Date</label>
            <input
              type="date"
              style={styles.input}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label style={styles.label}>Report Type</label>
            <div style={styles.readOnlyInput}>Closing Balance</div>
          </div>
        </div>

        <div style={styles.actionsRow}>
          <div style={styles.actionGroup}>
            <button
              type="submit"
              style={{ ...styles.btn, ...styles.primaryBtn }}
              disabled={loading}
            >
              {loading ? <RefreshCw size={15} /> : <Search size={15} />}
              {loading ? "Loading..." : "View Report"}
            </button>

            <button
              type="button"
              style={styles.btn}
              onClick={handleReset}
              disabled={loading}
            >
              <RotateCcw size={15} /> Reset
            </button>
          </div>

          <div style={styles.actionGroup}>
            <button
              type="button"
              style={styles.btn}
              onClick={handlePrint}
              disabled={!reportData || loading}
            >
              <Printer size={15} /> Print
            </button>

            <button
              type="button"
              style={{ ...styles.btn, ...styles.excelBtn }}
              onClick={handleExportExcel}
              disabled={!reportData || loading}
            >
              <FileSpreadsheet size={15} /> Export to Excel
            </button>

            <button
              type="button"
              style={{ ...styles.btn, ...styles.pdfBtn }}
              onClick={handleExportPDF}
              disabled={!reportData || loading}
            >
              <FileText size={15} /> Export to PDF
            </button>
          </div>
        </div>
      </form>

      {error && <div style={styles.errorBox}>{error}</div>}

      {reportData && (
        <div style={styles.sheet}>
          <div style={styles.sheetHeader}>
            <div style={styles.companyName}>{companyInfo.name}</div>
            {companyInfo.address && (
              <div style={styles.companyAddress}>{companyInfo.address}</div>
            )}
            <div style={styles.companyEmail}>
              {[
                companyInfo.phone ? `Phone : ${companyInfo.phone}` : "",
                companyInfo.email ? `E-Mail : ${companyInfo.email}` : "",
              ]
                .filter(Boolean)
                .join("  |  ")}
            </div>
          </div>

          <div style={styles.reportMeta}>
            <div style={styles.reportTitle}>
              {reportData.report?.reportName || "Stock Group Summary"} —{" "}
              {reportData.report?.reportType || "Closing Balance"}
            </div>
            <div style={styles.metaPills}>
              <span style={{ ...styles.metaPill, ...styles.metaPillHighlight }}>
                Stock Group: {reportData.report?.stockGroupName || "All Stock Groups"}
              </span>
              <span style={styles.metaPill}>
                Period: {formatDisplayDate(reportData.report?.fromDate)} to{" "}
                {formatDisplayDate(reportData.report?.toDate)}
              </span>
            </div>
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.reportTable}>
              <thead>
                <tr>
                  <th style={{ ...styles.th, textAlign: "left", width: "46%" }}>
                    Particulars
                  </th>
                  <th style={{ ...styles.th, textAlign: "right", width: "16%" }}>
                    Quantity
                  </th>
                  <th style={{ ...styles.th, textAlign: "right", width: "18%" }}>
                    Rate (₹)
                  </th>
                  <th
                    style={{
                      ...styles.th,
                      textAlign: "right",
                      width: "20%",
                      borderRight: "none",
                    }}
                  >
                    Value (₹)
                  </th>
                </tr>
              </thead>
              <tbody>
                {reportData.items?.length === 0 ? (
                  <tr>
                    <td
                      colSpan="4"
                      style={{
                        ...styles.td,
                        borderRight: "none",
                        textAlign: "center",
                        color: "#6b7280",
                        padding: "28px",
                      }}
                    >
                      No products found for this Stock Group and date range.
                    </td>
                  </tr>
                ) : isAllGroups ? (
                  groupedSections.map((group) => (
                    <React.Fragment key={group.groupName}>
                      <tr>
                        <td colSpan="4" style={styles.groupRowTd}>
                          {group.groupName}
                        </td>
                      </tr>
                      {group.items.map((item) => (
                        <tr key={item.productId}>
                          <td style={styles.td}>{item.particulars}</td>
                          <td style={{ ...styles.td, textAlign: "right" }}>
                            {item.quantityDisplay}
                          </td>
                          <td style={{ ...styles.td, textAlign: "right" }}>
                            {item.rateAvailable
                              ? formatAmount(item.rate)
                              : "—"}
                          </td>
                          <td
                            style={{
                              ...styles.td,
                              textAlign: "right",
                              borderRight: "none",
                              fontWeight: item.rateAvailable ? "600" : "400",
                            }}
                          >
                            {item.rateAvailable
                              ? formatAmount(item.value)
                              : "—"}
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td style={styles.subtotalRowTd}>
                          Subtotal – {group.groupName}
                        </td>
                        <td
                          style={{
                            ...styles.subtotalRowTd,
                            textAlign: "right",
                          }}
                        >
                          {group.totalQty}
                        </td>
                        <td
                          style={{
                            ...styles.subtotalRowTd,
                            textAlign: "right",
                          }}
                        >
                          —
                        </td>
                        <td
                          style={{
                            ...styles.subtotalRowTd,
                            textAlign: "right",
                            borderRight: "none",
                          }}
                        >
                          {group.hasValuedItem
                            ? formatAmount(group.totalValue)
                            : "—"}
                        </td>
                      </tr>
                    </React.Fragment>
                  ))
                ) : (
                  reportData.items.map((item) => (
                    <tr key={item.productId}>
                      <td style={styles.td}>{item.particulars}</td>
                      <td style={{ ...styles.td, textAlign: "right" }}>
                        {item.quantityDisplay}
                      </td>
                      <td style={{ ...styles.td, textAlign: "right" }}>
                        {item.rateAvailable ? formatAmount(item.rate) : "—"}
                      </td>
                      <td
                        style={{
                          ...styles.td,
                          textAlign: "right",
                          borderRight: "none",
                          fontWeight: item.rateAvailable ? "600" : "400",
                        }}
                      >
                        {item.rateAvailable ? formatAmount(item.value) : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td style={styles.tfootTd}>
                    Grand Total ({reportData.totals?.totalProducts ?? 0} item
                    {(reportData.totals?.totalProducts ?? 0) === 1 ? "" : "s"})
                  </td>
                  <td style={{ ...styles.tfootTd, textAlign: "right" }}>
                    {reportData.totals?.totalQuantity ?? 0}
                  </td>
                  <td style={{ ...styles.tfootTd, textAlign: "right" }}>—</td>
                  <td
                    style={{
                      ...styles.tfootTd,
                      textAlign: "right",
                      borderRight: "none",
                      color: "#1e3a8a",
                    }}
                  >
                    ₹{formatAmount(reportData.totals?.totalValue ?? 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div style={styles.summaryCards}>
            <div
              style={{
                ...styles.summaryCard,
                borderLeft: "4px solid #6366f1",
              }}
            >
              <div style={styles.summaryCardLabel}>Total Number of Products</div>
              <div style={styles.summaryCardValue}>
                {reportData.totals?.totalProducts ?? 0}
              </div>
            </div>
            <div
              style={{
                ...styles.summaryCard,
                borderLeft: "4px solid #0284c7",
              }}
            >
              <div style={styles.summaryCardLabel}>Total Closing Quantity</div>
              <div style={styles.summaryCardValue}>
                {reportData.totals?.totalQuantity ?? 0}
              </div>
            </div>
            <div
              style={{
                ...styles.summaryCard,
                borderLeft: "4px solid #16a34a",
              }}
            >
              <div style={styles.summaryCardLabel}>Total Stock Value</div>
              <div style={{ ...styles.summaryCardValue, color: "#15803d" }}>
                ₹{formatAmount(reportData.totals?.totalValue ?? 0)}
              </div>
            </div>
          </div>

          {(reportData.totals?.unvaluedProducts ?? 0) > 0 && (
            <div
              style={{
                marginTop: "12px",
                fontSize: "12px",
                color: "#64748b",
                fontStyle: "italic",
              }}
            >
              Note: {reportData.totals.unvaluedProducts} product(s) without an
              assigned Stock Rate display "—" and are excluded from Total Stock
              Value.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
