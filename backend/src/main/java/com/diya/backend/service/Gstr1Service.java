package com.diya.backend.service;

import com.diya.backend.entity.Invoice;
import com.diya.backend.entity.InvoiceItem;
import com.diya.backend.entity.Retailer;
import com.diya.backend.entity.Wholesaler;
import com.diya.backend.repository.InvoiceItemRepository;
import com.diya.backend.repository.InvoiceRepository;
import com.diya.backend.repository.WholesalerRepository;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.Month;
import java.time.format.TextStyle;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class Gstr1Service {

    private final WholesalerRepository wholesalerRepository;
    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;

    private static final Map<String, String> STATE_CODES = new HashMap<>();
    static {
        STATE_CODES.put("andaman and nicobar islands", "35");
        STATE_CODES.put("andhra pradesh", "37");
        STATE_CODES.put("arunachal pradesh", "12");
        STATE_CODES.put("assam", "18");
        STATE_CODES.put("bihar", "10");
        STATE_CODES.put("chandigarh", "04");
        STATE_CODES.put("chhattisgarh", "22");
        STATE_CODES.put("dadra and nagar haveli", "26");
        STATE_CODES.put("daman and diu", "25");
        STATE_CODES.put("delhi", "07");
        STATE_CODES.put("goa", "30");
        STATE_CODES.put("gujarat", "24");
        STATE_CODES.put("haryana", "06");
        STATE_CODES.put("himachal pradesh", "02");
        STATE_CODES.put("jammu and kashmir", "01");
        STATE_CODES.put("jharkhand", "20");
        STATE_CODES.put("karnataka", "29");
        STATE_CODES.put("kerala", "32");
        STATE_CODES.put("ladakh", "38");
        STATE_CODES.put("lakshadweep", "31");
        STATE_CODES.put("madhya pradesh", "23");
        STATE_CODES.put("maharashtra", "27");
        STATE_CODES.put("manipur", "14");
        STATE_CODES.put("meghalaya", "17");
        STATE_CODES.put("mizoram", "15");
        STATE_CODES.put("nagaland", "13");
        STATE_CODES.put("odisha", "21");
        STATE_CODES.put("puducherry", "34");
        STATE_CODES.put("punjab", "03");
        STATE_CODES.put("rajasthan", "08");
        STATE_CODES.put("sikkim", "11");
        STATE_CODES.put("tamil nadu", "33");
        STATE_CODES.put("telangana", "36");
        STATE_CODES.put("tripura", "16");
        STATE_CODES.put("uttar pradesh", "09");
        STATE_CODES.put("uttarakhand", "05");
        STATE_CODES.put("west bengal", "19");
    }

    @Transactional(readOnly = true)
    public byte[] generateGstr1Excel(String identifier, int month, int year) throws IOException {
        Wholesaler wholesaler = identifier.contains("@")
                ? wholesalerRepository.findByUserEmail(identifier).orElseThrow(() -> new RuntimeException("Wholesaler not found"))
                : wholesalerRepository.findByUserPhone(identifier).orElseThrow(() -> new RuntimeException("Wholesaler not found"));

        LocalDateTime start = LocalDateTime.of(year, month, 1, 0, 0);
        LocalDateTime end = start.plusMonths(1);

        List<Invoice> invoices = invoiceRepository.findByWholesalerAndPeriod(wholesaler.getId(), start, end);

        List<UUID> invoiceIds = invoices.stream().map(Invoice::getId).collect(Collectors.toList());
        List<InvoiceItem> allItems = invoiceIds.isEmpty()
                ? Collections.emptyList()
                : invoiceItemRepository.findByInvoiceIdIn(invoiceIds);

        Map<UUID, List<InvoiceItem>> itemsByInvoice = allItems.stream()
                .collect(Collectors.groupingBy(ii -> ii.getInvoice().getId()));

        String periodLabel = Month.of(month).getDisplayName(TextStyle.FULL, Locale.ENGLISH) + " " + year;

        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            buildB2BSheet(wb, invoices, itemsByInvoice, periodLabel);
            buildHsnSummarySheet(wb, allItems, periodLabel);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            wb.write(out);
            return out.toByteArray();
        }
    }

    // ── Sheet 1: B2B Invoices ──────────────────────────────────────────────────

    private void buildB2BSheet(XSSFWorkbook wb, List<Invoice> invoices,
                                Map<UUID, List<InvoiceItem>> itemsByInvoice,
                                String periodLabel) {
        Sheet sheet = wb.createSheet("B2B Invoices");

        CellStyle titleStyle = titleStyle(wb);
        CellStyle subStyle = subStyle(wb);
        CellStyle headerStyle = headerStyle(wb);
        CellStyle numStyle = numStyle(wb);
        CellStyle altNumStyle = altNumStyle(wb);
        CellStyle textStyle = textStyle(wb);
        CellStyle altTextStyle = altTextStyle(wb);

        int r = 0;

        Row title = sheet.createRow(r++);
        Cell tc = title.createCell(0);
        tc.setCellValue("GSTR-1 — B2B Invoices (Table 4)");
        tc.setCellStyle(titleStyle);
        title.setHeightInPoints(22);
        sheet.addMergedRegion(new CellRangeAddress(0, 0, 0, 11));

        Row sub = sheet.createRow(r++);
        Cell sc = sub.createCell(0);
        sc.setCellValue("Period: " + periodLabel + "    |    Total Invoices: " + invoices.size());
        sc.setCellStyle(subStyle);
        sheet.addMergedRegion(new CellRangeAddress(1, 1, 0, 11));

        r++; // blank row

        String[] headers = {
                "Sr.", "Invoice No", "Invoice Date", "Customer Name", "Customer GSTIN",
                "Place of Supply", "Type", "Invoice Value (₹)",
                "Taxable Value (₹)", "CGST (₹)", "SGST (₹)", "IGST (₹)"
        };
        Row hRow = sheet.createRow(r++);
        hRow.setHeightInPoints(18);
        for (int i = 0; i < headers.length; i++) {
            Cell c = hRow.createCell(i);
            c.setCellValue(headers[i]);
            c.setCellStyle(headerStyle);
        }

        int sr = 1;
        for (Invoice inv : invoices) {
            boolean alt = sr % 2 == 0;
            CellStyle ns = alt ? altNumStyle : numStyle;
            CellStyle ts = alt ? altTextStyle : textStyle;

            Row row = sheet.createRow(r++);
            Retailer ret = inv.getRetailer();
            String retName = "";
            if (ret != null) {
                retName = (ret.getUser() != null && ret.getUser().getName() != null)
                        ? ret.getUser().getName() : (ret.getShopName() != null ? ret.getShopName() : "");
            }
            String retGstin = ret != null && ret.getGstNumber() != null ? ret.getGstNumber() : "";
            String retState = ret != null && ret.getState() != null ? ret.getState() : "";

            cell(row, 0, sr++, ns);
            cell(row, 1, inv.getInvoiceNumber(), ts);
            cell(row, 2, inv.getInvoiceDate().toLocalDate().toString(), ts);
            cell(row, 3, retName, ts);
            cell(row, 4, retGstin, ts);
            cell(row, 5, stateWithCode(retState), ts);
            cell(row, 6, Boolean.TRUE.equals(inv.getIsInterState()) ? "Inter-State" : "Intra-State", ts);
            cell(row, 7, inv.getGrandTotal(), ns);
            cell(row, 8, inv.getTotalTaxable(), ns);
            cell(row, 9, inv.getTotalCgst(), ns);
            cell(row, 10, inv.getTotalSgst(), ns);
            cell(row, 11, inv.getTotalIgst(), ns);
        }

        // Totals row
        if (!invoices.isEmpty()) {
            Row totRow = sheet.createRow(r);
            CellStyle totStyle = totalStyle(wb);
            cell(totRow, 0, "", totStyle);
            cell(totRow, 1, "TOTAL", totStyle);
            cell(totRow, 2, "", totStyle);
            cell(totRow, 3, "", totStyle);
            cell(totRow, 4, "", totStyle);
            cell(totRow, 5, "", totStyle);
            cell(totRow, 6, "", totStyle);
            cell(totRow, 7, sum(invoices, Invoice::getGrandTotal), totStyle);
            cell(totRow, 8, sum(invoices, Invoice::getTotalTaxable), totStyle);
            cell(totRow, 9, sum(invoices, Invoice::getTotalCgst), totStyle);
            cell(totRow, 10, sum(invoices, Invoice::getTotalSgst), totStyle);
            cell(totRow, 11, sum(invoices, Invoice::getTotalIgst), totStyle);
        }

        int[] colWidths = {5, 20, 13, 25, 20, 22, 13, 18, 18, 14, 14, 14};
        for (int i = 0; i < colWidths.length; i++) {
            sheet.setColumnWidth(i, colWidths[i] * 256);
        }
    }

    // ── Sheet 2: HSN Summary ──────────────────────────────────────────────────

    private void buildHsnSummarySheet(XSSFWorkbook wb, List<InvoiceItem> allItems, String periodLabel) {
        Sheet sheet = wb.createSheet("HSN Summary");

        CellStyle titleStyle = titleStyle(wb);
        CellStyle subStyle = subStyle(wb);
        CellStyle headerStyle = headerStyle(wb);
        CellStyle numStyle = numStyle(wb);
        CellStyle altNumStyle = altNumStyle(wb);
        CellStyle textStyle = textStyle(wb);
        CellStyle altTextStyle = altTextStyle(wb);

        int r = 0;

        Row title = sheet.createRow(r++);
        Cell tc = title.createCell(0);
        tc.setCellValue("GSTR-1 — HSN Summary (Table 12)");
        tc.setCellStyle(titleStyle);
        title.setHeightInPoints(22);
        sheet.addMergedRegion(new CellRangeAddress(0, 0, 0, 9));

        Row sub = sheet.createRow(r++);
        Cell sc = sub.createCell(0);
        sc.setCellValue("Period: " + periodLabel);
        sc.setCellStyle(subStyle);
        sheet.addMergedRegion(new CellRangeAddress(1, 1, 0, 9));

        r++;

        String[] headers = {
                "Sr.", "HSN Code", "Description", "UOM", "Total Qty",
                "Taxable Value (₹)", "CGST (₹)", "SGST (₹)", "IGST (₹)", "Total Tax (₹)"
        };
        Row hRow = sheet.createRow(r++);
        hRow.setHeightInPoints(18);
        for (int i = 0; i < headers.length; i++) {
            Cell c = hRow.createCell(i);
            c.setCellValue(headers[i]);
            c.setCellStyle(headerStyle);
        }

        // Group by HSN code — items without HSN go under "N/A"
        Map<String, List<InvoiceItem>> byHsn = new LinkedHashMap<>();
        for (InvoiceItem item : allItems) {
            String hsn = item.getHsnCodeSnapshot() != null && !item.getHsnCodeSnapshot().isBlank()
                    ? item.getHsnCodeSnapshot() : "N/A";
            byHsn.computeIfAbsent(hsn, k -> new ArrayList<>()).add(item);
        }

        int sr = 1;
        BigDecimal grandTaxable = BigDecimal.ZERO, grandCgst = BigDecimal.ZERO,
                   grandSgst = BigDecimal.ZERO, grandIgst = BigDecimal.ZERO;

        for (Map.Entry<String, List<InvoiceItem>> entry : byHsn.entrySet()) {
            boolean alt = sr % 2 == 0;
            CellStyle ns = alt ? altNumStyle : numStyle;
            CellStyle ts = alt ? altTextStyle : textStyle;

            String hsn = entry.getKey();
            List<InvoiceItem> items = entry.getValue();

            String desc = items.stream()
                    .map(InvoiceItem::getProductNameSnapshot)
                    .filter(Objects::nonNull)
                    .findFirst().orElse("");
            String uom = items.stream()
                    .map(InvoiceItem::getSellingUnitSnapshot)
                    .filter(s -> s != null && !s.isBlank())
                    .findFirst().orElse("");

            BigDecimal qty = items.stream()
                    .map(i -> i.getQuantitySellingUnit() != null ? i.getQuantitySellingUnit() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal taxable = sumItems(items, InvoiceItem::getTaxableValue);
            BigDecimal cgst = sumItems(items, InvoiceItem::getCgst);
            BigDecimal sgst = sumItems(items, InvoiceItem::getSgst);
            BigDecimal igst = sumItems(items, InvoiceItem::getIgst);
            BigDecimal totalTax = cgst.add(sgst).add(igst);

            grandTaxable = grandTaxable.add(taxable);
            grandCgst = grandCgst.add(cgst);
            grandSgst = grandSgst.add(sgst);
            grandIgst = grandIgst.add(igst);

            Row row = sheet.createRow(r++);
            cell(row, 0, sr++, ns);
            cell(row, 1, hsn, ts);
            cell(row, 2, desc, ts);
            cell(row, 3, uom, ts);
            cell(row, 4, qty, ns);
            cell(row, 5, taxable, ns);
            cell(row, 6, cgst, ns);
            cell(row, 7, sgst, ns);
            cell(row, 8, igst, ns);
            cell(row, 9, totalTax, ns);
        }

        // Totals
        if (!byHsn.isEmpty()) {
            Row totRow = sheet.createRow(r);
            CellStyle totStyle = totalStyle(wb);
            cell(totRow, 0, "", totStyle);
            cell(totRow, 1, "TOTAL", totStyle);
            cell(totRow, 2, "", totStyle);
            cell(totRow, 3, "", totStyle);
            cell(totRow, 4, "", totStyle);
            cell(totRow, 5, grandTaxable, totStyle);
            cell(totRow, 6, grandCgst, totStyle);
            cell(totRow, 7, grandSgst, totStyle);
            cell(totRow, 8, grandIgst, totStyle);
            cell(totRow, 9, grandCgst.add(grandSgst).add(grandIgst), totStyle);
        }

        int[] colWidths = {5, 14, 30, 10, 12, 18, 14, 14, 14, 14};
        for (int i = 0; i < colWidths.length; i++) {
            sheet.setColumnWidth(i, colWidths[i] * 256);
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private String stateWithCode(String state) {
        if (state == null || state.isBlank()) return "";
        String code = STATE_CODES.get(state.trim().toLowerCase());
        return code != null ? code + " - " + state : state;
    }

    private BigDecimal sum(List<Invoice> invoices, java.util.function.Function<Invoice, BigDecimal> fn) {
        return invoices.stream().map(fn).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private BigDecimal sumItems(List<InvoiceItem> items, java.util.function.Function<InvoiceItem, BigDecimal> fn) {
        return items.stream().map(fn).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private void cell(Row row, int col, String value, CellStyle style) {
        Cell c = row.createCell(col);
        c.setCellValue(value != null ? value : "");
        if (style != null) c.setCellStyle(style);
    }

    private void cell(Row row, int col, int value, CellStyle style) {
        Cell c = row.createCell(col);
        c.setCellValue(value);
        if (style != null) c.setCellStyle(style);
    }

    private void cell(Row row, int col, BigDecimal value, CellStyle style) {
        Cell c = row.createCell(col);
        c.setCellValue(value != null ? value.doubleValue() : 0.0);
        if (style != null) c.setCellStyle(style);
    }

    // ── Styles ────────────────────────────────────────────────────────────────

    private CellStyle titleStyle(Workbook wb) {
        CellStyle s = wb.createCellStyle();
        Font f = wb.createFont();
        f.setBold(true);
        f.setFontHeightInPoints((short) 14);
        s.setFont(f);
        s.setAlignment(HorizontalAlignment.LEFT);
        s.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
        s.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        Font wf = wb.createFont();
        wf.setBold(true);
        wf.setFontHeightInPoints((short) 14);
        wf.setColor(IndexedColors.WHITE.getIndex());
        s.setFont(wf);
        return s;
    }

    private CellStyle subStyle(Workbook wb) {
        CellStyle s = wb.createCellStyle();
        Font f = wb.createFont();
        f.setItalic(true);
        f.setFontHeightInPoints((short) 10);
        f.setColor(IndexedColors.GREY_50_PERCENT.getIndex());
        s.setFont(f);
        return s;
    }

    private CellStyle headerStyle(Workbook wb) {
        CellStyle s = wb.createCellStyle();
        Font f = wb.createFont();
        f.setBold(true);
        f.setFontHeightInPoints((short) 10);
        f.setColor(IndexedColors.WHITE.getIndex());
        s.setFont(f);
        s.setFillForegroundColor(IndexedColors.GREY_80_PERCENT.getIndex());
        s.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        s.setAlignment(HorizontalAlignment.CENTER);
        s.setBorderBottom(BorderStyle.THIN);
        s.setBorderTop(BorderStyle.THIN);
        return s;
    }

    private CellStyle numStyle(Workbook wb) {
        CellStyle s = wb.createCellStyle();
        DataFormat fmt = wb.createDataFormat();
        s.setDataFormat(fmt.getFormat("#,##0.00"));
        s.setAlignment(HorizontalAlignment.RIGHT);
        return s;
    }

    private CellStyle altNumStyle(Workbook wb) {
        CellStyle s = wb.createCellStyle();
        DataFormat fmt = wb.createDataFormat();
        s.setDataFormat(fmt.getFormat("#,##0.00"));
        s.setAlignment(HorizontalAlignment.RIGHT);
        s.setFillForegroundColor(IndexedColors.LIGHT_TURQUOISE.getIndex());
        s.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        return s;
    }

    private CellStyle textStyle(Workbook wb) {
        CellStyle s = wb.createCellStyle();
        s.setAlignment(HorizontalAlignment.LEFT);
        return s;
    }

    private CellStyle altTextStyle(Workbook wb) {
        CellStyle s = wb.createCellStyle();
        s.setAlignment(HorizontalAlignment.LEFT);
        s.setFillForegroundColor(IndexedColors.LIGHT_TURQUOISE.getIndex());
        s.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        return s;
    }

    private CellStyle totalStyle(Workbook wb) {
        CellStyle s = wb.createCellStyle();
        Font f = wb.createFont();
        f.setBold(true);
        s.setFont(f);
        DataFormat fmt = wb.createDataFormat();
        s.setDataFormat(fmt.getFormat("#,##0.00"));
        s.setAlignment(HorizontalAlignment.RIGHT);
        s.setFillForegroundColor(IndexedColors.LIGHT_YELLOW.getIndex());
        s.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        s.setBorderTop(BorderStyle.MEDIUM);
        return s;
    }
}
