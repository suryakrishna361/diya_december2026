package com.diya.backend.controller;

import com.diya.backend.dto.invoice.InvoiceFinalizeResponse;
import com.diya.backend.dto.invoice.InvoicePreviewDTO;
import com.diya.backend.service.Gstr1Service;
import com.diya.backend.service.InvoiceService;
import com.diya.backend.service.TallyVoucherExportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/invoices")
@RequiredArgsConstructor
public class InvoiceController {

    private final InvoiceService invoiceService;
    private final TallyVoucherExportService tallyVoucherExportService;
    private final Gstr1Service gstr1Service;

    @PostMapping("/{orderId}/finalize")
    public ResponseEntity<?> finalize(@PathVariable UUID orderId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        try {
            InvoiceFinalizeResponse response = invoiceService.finalizeInvoice(identifier, orderId);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                    .body(java.util.Map.of("message", e.getMessage() != null ? e.getMessage() : "Failed to generate invoice"));
        }
    }

    @GetMapping("/{invoiceId}")
    public ResponseEntity<InvoicePreviewDTO> getInvoice(@PathVariable UUID invoiceId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        try {
            InvoicePreviewDTO dto = invoiceService.getInvoicePreview(identifier, invoiceId);
            return ResponseEntity.ok(dto);
        } catch (RuntimeException e) {
            if ("Invoice not found".equals(e.getMessage())) {
                return ResponseEntity.notFound().build();
            }
            throw e;
        }
    }

    @GetMapping("/gstr1/download")
    public ResponseEntity<byte[]> downloadGstr1(
            @RequestParam int month,
            @RequestParam int year) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        try {
            byte[] excel = gstr1Service.generateGstr1Excel(identifier, month, year);
            String filename = String.format("GSTR1-%d-%02d.xlsx", year, month);
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(excel);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PostMapping("/{invoiceId}/export-tally")
    public ResponseEntity<Void> exportToTally(@PathVariable UUID invoiceId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        invoiceService.ensureInvoiceAccess(identifier, invoiceId);
        tallyVoucherExportService.exportSalesVoucher(invoiceId);
        return ResponseEntity.ok().build();
    }
}
