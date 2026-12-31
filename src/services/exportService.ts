import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function exportRowsToExcel<T extends Record<string, unknown>>(
  rows: T[],
  fileName: string,
  sheetName = 'IRMS_Data',
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const safeName = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;
  XLSX.writeFile(wb, safeName);
}

export function exportRowsToCSV<T extends Record<string, unknown>>(
  rows: T[],
  fileName: string,
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function parseSpreadsheetFile(file: File): Promise<{
  headers: string[];
  rows: Record<string, unknown>[];
}> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  const ws = wb.Sheets[firstSheet];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  const headers = rows.length ? Object.keys(rows[0]) : [];
  return { headers, rows };
}

export function exportReportToPDF(opts: {
  title: string;
  subtitle: string;
  fileName: string;
  summaryItems?: { label: string; value: string }[];
  columns: string[];
  rows: (string | number)[][];
  footnote?: string;
}) {
  const doc = new jsPDF({ orientation: opts.columns.length > 6 ? 'landscape' : 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Institutional RMRDC top band
  doc.setFillColor(0, 103, 71);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('RAW MATERIALS RESEARCH AND DEVELOPMENT COUNCIL (RMRDC)', 14, 10);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('National Import Substitution Management System (IRMS) · Demonstration Prototype', 14, 17);

  // Report title
  doc.setTextColor(23, 43, 77);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(opts.title, 14, 36);
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.text(opts.subtitle, 14, 43);
  doc.text(`Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`, pageWidth - 14, 43, {
    align: 'right',
  });

  let startY = 50;
  if (opts.summaryItems && opts.summaryItems.length > 0) {
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(245, 247, 250);
    doc.rect(14, startY, pageWidth - 28, 16, 'FD');
    const colW = (pageWidth - 28) / opts.summaryItems.length;
    opts.summaryItems.forEach((item, idx) => {
      const x = 18 + idx * colW;
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(item.label, x, startY + 6);
      doc.setFontSize(10);
      doc.setTextColor(0, 77, 54);
      doc.setFont('helvetica', 'bold');
      doc.text(item.value, x, startY + 12.5);
      doc.setFont('helvetica', 'normal');
    });
    startY += 22;
  }

  autoTable(doc, {
    startY,
    head: [opts.columns],
    body: opts.rows,
    styles: {
      fontSize: 7.5,
      cellPadding: 2.5,
      textColor: [23, 43, 77],
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [16, 42, 67],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 14, right: 14 },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 180;
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const note =
    opts.footnote ||
    'DEMONSTRATION NOTICE: Supplied 2023–2025 baseline totals are preserved verbatim; additional products, forecasts, and programme figures are synthetic demonstration estimates.';
  doc.text(note, 14, Math.min(doc.internal.pageSize.getHeight() - 10, finalY + 10), {
    maxWidth: pageWidth - 28,
  });

  const safeName = opts.fileName.endsWith('.pdf') ? opts.fileName : `${opts.fileName}.pdf`;
  doc.save(safeName);
}
