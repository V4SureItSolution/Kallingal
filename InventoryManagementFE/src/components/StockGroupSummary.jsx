import React, { useEffect, useState, useCallback } from "react";
import {
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  RefreshCw,
} from "lucide-react";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { API_BASE_URL } from "../utils/api";
import { formatDate } from "../utils/dateUtils";

const SUMMARY_API = `${API_BASE_URL}/stock-groups/summary`;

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
  const num = Number(value || 0);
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

export default function StockGroupSummary({ stockGroups = [] }) {
  const defaults = getDefaultDates();
  const [selectedGroupId, setSelectedGroupId] = useState("all");
  const [fromDate, setFromDate] = useState(defaults.fromDate);
  const [toDate, setToDate] = useState(defaults.toDate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reportData, setReportData] = useState(null);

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

  const handleExportExcel = () => {
    if (!reportData) return;
    const { company, report, items, totals } = reportData;

    const rows = [
      [company?.name || "Company Name"],
      [company?.address || ""],
      [company?.email ? `Email: ${company.email}` : ""],
      [],
      [report?.reportName || "Stock Group Summary"],
      [`Stock Group: ${report?.stockGroupName || "All Stock Groups"}`],
      [
        `Period: ${formatDisplayDate(report?.fromDate)} to ${formatDisplayDate(
          report?.toDate
        )}`,
      ],
      [],
      ["Particulars", "Quantity", "Rate", "Value"],
      ...items.map((item) => [
        item.particulars,
        item.quantityDisplay,
        Number(item.rate || 0).toFixed(2),
        Number(item.value || 0).toFixed(2),
      ]),
      [
        "Grand Total",
        `${totals?.totalQuantity ?? 0}`,
        "",
        Number(totals?.totalValue || 0).toFixed(2),
      ],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet["!cols"] = [
      { wch: 42 },
      { wch: 16 },
      { wch: 16 },
      { wch: 18 },
    ];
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
    const { company, report, items, totals } = reportData;

    const doc = new jsPDF();
    doc.setFontSize(15);
    doc.setFont(undefined, "bold");
    doc.text(company?.name || "Company Name", 105, 16, { align: "center" });

    doc.setFontSize(9.5);
    doc.setFont(undefined, "normal");
    let currentY = 22;
    if (company?.address) {
      const addressLines = doc.splitTextToSize(company.address, 170);
      doc.text(addressLines, 105, currentY, { align: "center" });
      currentY += addressLines.length * 4.5;
    }
    if (company?.email) {
      doc.text(`E-Mail : ${company.email}`, 105, currentY, { align: "center" });
      currentY += 6;
    }

    currentY += 2;
    doc.setFontSize(12);
    doc.setFont(undefined, "bold");
    doc.text(report?.reportName || "Stock Group Summary", 105, currentY, {
      align: "center",
    });
    currentY += 6;

    doc.setFontSize(10);
    doc.text(report?.stockGroupName || "All Stock Groups", 105, currentY, {
      align: "center",
    });
    currentY += 5;

    doc.setFontSize(9.5);
    doc.setFont(undefined, "normal");
    doc.text(
      `${formatDisplayDate(report?.fromDate)} to ${formatDisplayDate(
        report?.toDate
      )}`,
      105,
      currentY,
      { align: "center" }
    );
    currentY += 6;

    const head = [["Particulars", "Quantity", "Rate", "Value"]];
    const body = items.map((item) => [
      item.particulars,
      item.quantityDisplay,
      Number(item.rate || 0).toFixed(2),
      Number(item.value || 0).toFixed(2),
    ]);
    body.push([
      "Total",
      `${totals?.totalQuantity ?? 0}`,
      "",
      Number(totals?.totalValue || 0).toFixed(2),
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
      styles: { fontSize: 9.5, cellPadding: 3 },
      headStyles: { fillColor: [31, 41, 55], textColor: [255, 255, 255] },
      columnStyles: {
        0: { halign: "left" },
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
      },
      didParseCell: (data) => {
        if (data.row.index === body.length - 1) {
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.fillColor = [243, 244, 246];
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
    const { company, report, items, totals } = reportData;
    const printWin = window.open("", "_blank", "width=900,height=700");
    if (!printWin) {
      window.print();
      return;
    }

    const rowsHtml =
      items.length === 0
        ? `<tr><td colspan="4" style="text-align:center;padding:20px;color:#6b7280;">No products found for the selected criteria.</td></tr>`
        : items
            .map(
              (item) => `
          <tr>
            <td>${escapeHtml(item.particulars)}</td>
            <td style="text-align:right;">${escapeHtml(item.quantityDisplay)}</td>
            <td style="text-align:right;">${Number(item.rate || 0).toFixed(2)}</td>
            <td style="text-align:right;">${Number(item.value || 0).toFixed(2)}</td>
          </tr>`
            )
            .join("");

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Stock Group Summary - ${escapeHtml(
            report?.stockGroupName || "All Stock Groups"
          )}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #111827; padding: 28px; }
            .center { text-align: center; }
            h1 { font-size: 20px; margin: 0 0 4px; }
            .sub { font-size: 12px; color: #374151; margin: 2px 0; }
            .report-title { font-size: 16px; font-weight: 700; margin-top: 16px; }
            .group-name { font-size: 14px; font-weight: 700; margin-top: 4px; }
            .period { font-size: 12px; color: #374151; margin: 4px 0 14px; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; }
            th, td { border: 1px solid #9ca3af; padding: 8px 10px; font-size: 13px; }
            th { background: #f3f4f6; text-align: left; }
            th.num { text-align: right; }
            tfoot td { font-weight: 700; background: #f9fafb; }
          </style>
        </head>
        <body>
          <div class="center">
            <h1>${escapeHtml(company?.name || "Company Name")}</h1>
            ${company?.address ? `<div class="sub">${escapeHtml(company.address)}</div>` : ""}
            ${company?.email ? `<div class="sub">E-Mail : ${escapeHtml(company.email)}</div>` : ""}
            <div class="report-title">${escapeHtml(report?.reportName || "Stock Group Summary")}</div>
            <div class="group-name">${escapeHtml(report?.stockGroupName || "All Stock Groups")}</div>
            <div class="period">${escapeHtml(formatDisplayDate(report?.fromDate))} to ${escapeHtml(
              formatDisplayDate(report?.toDate)
            )}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Particulars</th>
                <th class="num">Quantity</th>
                <th class="num">Rate</th>
                <th class="num">Value</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td style="text-align:right;">${totals?.totalQuantity ?? 0}</td>
                <td></td>
                <td style="text-align:right;">${Number(totals?.totalValue || 0).toFixed(2)}</td>
              </tr>
            </tfoot>
          </table>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  const styles = {
    filterCard: {
      backgroundColor: "#1f2937",
      border: "1px solid #374151",
      borderRadius: "8px",
      padding: "18px 20px",
      marginBottom: "20px",
    },
    filterGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
      gap: "14px",
      alignItems: "end",
    },
    label: {
      display: "block",
      fontSize: "12px",
      color: "#9ca3af",
      marginBottom: "5px",
      fontWeight: "500",
    },
    input: {
      width: "100%",
      height: "40px",
      boxSizing: "border-box",
      padding: "8px 11px",
      backgroundColor: "#111827",
      border: "1px solid #374151",
      borderRadius: "6px",
      color: "#f9fafb",
      fontSize: "14px",
    },
    actionsRow: {
      display: "flex",
      flexWrap: "wrap",
      gap: "10px",
      marginTop: "14px",
    },
    btn: {
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      padding: "9px 14px",
      borderRadius: "6px",
      border: "1px solid #374151",
      backgroundColor: "#111827",
      color: "#f9fafb",
      cursor: "pointer",
      fontSize: "13px",
      fontWeight: "500",
    },
    primaryBtn: {
      backgroundColor: "#6366f1",
      borderColor: "#6366f1",
      color: "#fff",
    },
    excelBtn: {
      backgroundColor: "#15803d",
      borderColor: "#15803d",
      color: "#fff",
    },
    pdfBtn: {
      backgroundColor: "#b91c1c",
      borderColor: "#b91c1c",
      color: "#fff",
    },
    sheet: {
      backgroundColor: "#ffffff",
      color: "#111827",
      borderRadius: "8px",
      padding: "28px 32px",
      boxShadow: "0 10px 25px rgba(0,0,0,0.35)",
    },
    sheetHeader: {
      textAlign: "center",
      borderBottom: "2px solid #111827",
      paddingBottom: "14px",
      marginBottom: "18px",
    },
    companyName: {
      fontSize: "20px",
      fontWeight: "700",
      margin: "0 0 4px",
      color: "#111827",
    },
    companySub: {
      fontSize: "13px",
      color: "#374151",
      margin: "2px 0",
    },
    reportMeta: {
      textAlign: "center",
      marginBottom: "16px",
    },
    reportTitle: {
      fontSize: "16px",
      fontWeight: "700",
      margin: "0 0 4px",
      textTransform: "uppercase",
      letterSpacing: "0.4px",
    },
    groupHeading: {
      fontSize: "15px",
      fontWeight: "700",
      color: "#1e3a8a",
      margin: "2px 0",
    },
    dateRange: {
      fontSize: "13px",
      color: "#4b5563",
      margin: "2px 0",
    },
    tableWrap: {
      overflowX: "auto",
    },
    reportTable: {
      width: "100%",
      borderCollapse: "collapse",
      minWidth: "600px",
    },
    th: {
      border: "1px solid #cbd5e1",
      backgroundColor: "#f1f5f9",
      padding: "10px 12px",
      fontSize: "13px",
      fontWeight: "700",
      color: "#0f172a",
    },
    td: {
      border: "1px solid #cbd5e1",
      padding: "9px 12px",
      fontSize: "13px",
      color: "#111827",
    },
    tfootTd: {
      border: "1px solid #cbd5e1",
      padding: "10px 12px",
      fontSize: "13.5px",
      fontWeight: "700",
      backgroundColor: "#f8fafc",
      color: "#0f172a",
    },
    errorBox: {
      padding: "12px 16px",
      backgroundColor: "rgba(220, 38, 38, 0.2)",
      border: "1px solid #dc2626",
      color: "#f87171",
      borderRadius: "6px",
      marginBottom: "16px",
    },
  };

  return (
    <div>
      <form onSubmit={handleViewReport} style={styles.filterCard}>
        <div style={styles.filterGrid}>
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
        </div>

        <div style={styles.actionsRow}>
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
            onClick={handlePrint}
            disabled={!reportData || loading}
          >
            <Printer size={15} /> Print Report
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
      </form>

      {error && <div style={styles.errorBox}>{error}</div>}

      {reportData && (
        <div style={styles.sheet}>
          <div style={styles.sheetHeader}>
            <div style={styles.companyName}>
              {reportData.company?.name || "Company Not Configured"}
            </div>
            {reportData.company?.address && (
              <div style={styles.companySub}>{reportData.company.address}</div>
            )}
            {reportData.company?.email && (
              <div style={styles.companySub}>
                E-Mail : {reportData.company.email}
              </div>
            )}
          </div>

          <div style={styles.reportMeta}>
            <div style={styles.reportTitle}>
              {reportData.report?.reportName || "Stock Group Summary"}
            </div>
            <div style={styles.groupHeading}>
              {reportData.report?.stockGroupName || "All Stock Groups"}
            </div>
            <div style={styles.dateRange}>
              {formatDisplayDate(reportData.report?.fromDate)} to{" "}
              {formatDisplayDate(reportData.report?.toDate)}
            </div>
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.reportTable}>
              <thead>
                <tr>
                  <th style={{ ...styles.th, textAlign: "left" }}>
                    Particulars
                  </th>
                  <th style={{ ...styles.th, textAlign: "right" }}>Quantity</th>
                  <th style={{ ...styles.th, textAlign: "right" }}>Rate (₹)</th>
                  <th style={{ ...styles.th, textAlign: "right" }}>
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
                        textAlign: "center",
                        color: "#6b7280",
                        padding: "24px",
                      }}
                    >
                      No products found for this Stock Group and date range.
                    </td>
                  </tr>
                ) : (
                  reportData.items.map((item) => (
                    <tr key={item.productId}>
                      <td style={styles.td}>{item.particulars}</td>
                      <td style={{ ...styles.td, textAlign: "right" }}>
                        {item.quantityDisplay}
                      </td>
                      <td style={{ ...styles.td, textAlign: "right" }}>
                        {formatAmount(item.rate)}
                      </td>
                      <td style={{ ...styles.td, textAlign: "right" }}>
                        {formatAmount(item.value)}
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
                  <td style={{ ...styles.tfootTd, textAlign: "right" }}>-</td>
                  <td style={{ ...styles.tfootTd, textAlign: "right" }}>
                    ₹{formatAmount(reportData.totals?.totalValue ?? 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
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
