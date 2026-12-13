package com.diya.backend.controller;

import com.diya.backend.dto.tally.TallyImportPreviewDTO;
import com.diya.backend.dto.tally.TallyImportResultDTO;
import com.diya.backend.dto.tally.TallyPartyDTO;
import com.diya.backend.dto.tally.TallyPingResponse;
import com.diya.backend.dto.tally.TallySettingsDTO;
import com.diya.backend.dto.tally.TallyStockItemDTO;
import com.diya.backend.service.TallyGatewayService;
import com.diya.backend.service.TallyImportService;
import com.diya.backend.service.TallySettingsService;
import com.diya.backend.service.TallyVoucherExportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/tally")
@RequiredArgsConstructor
public class TallyController {

    private final TallyGatewayService tallyGatewayService;
    private final TallyVoucherExportService tallyVoucherExportService;
    private final TallySettingsService tallySettingsService;
    private final TallyImportService tallyImportService;

    @GetMapping("/ping")
    public ResponseEntity<TallyPingResponse> ping() {
        TallyPingResponse response = tallyGatewayService.ping();
        return ResponseEntity.ok(response);
    }

    @GetMapping("/export/{invoiceId}")
    public ResponseEntity<String> exportVoucher(@PathVariable UUID invoiceId) {
        tallyVoucherExportService.exportSalesVoucher(invoiceId);
        return ResponseEntity.ok("Exported");
    }

    @GetMapping("/settings")
    public ResponseEntity<TallySettingsDTO> getSettings() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return ResponseEntity.ok(tallySettingsService.getSettings(auth.getName()));
    }

    @PutMapping("/settings")
    public ResponseEntity<TallySettingsDTO> saveSettings(@RequestBody TallySettingsDTO dto) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return ResponseEntity.ok(tallySettingsService.saveSettings(auth.getName(), dto));
    }

    @GetMapping("/stock-items")
    public ResponseEntity<List<TallyStockItemDTO>> getStockItems() {
        List<TallyStockItemDTO> items = tallyGatewayService.fetchStockItems();
        return ResponseEntity.ok(items);
    }

    @GetMapping("/parties")
    public ResponseEntity<List<TallyPartyDTO>> getParties() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        TallySettingsDTO settings = tallySettingsService.getSettings(auth.getName());
        List<TallyPartyDTO> parties = tallyGatewayService.fetchParties(settings.getSundryDebtorsGroup());
        return ResponseEntity.ok(parties);
    }

    @GetMapping("/debug/raw-stock")
    public ResponseEntity<String> debugRawStock() {
        String raw = tallyGatewayService.fetchRawStockXml();
        return ResponseEntity.ok(raw);
    }

    @GetMapping("/import/preview")
    public ResponseEntity<TallyImportPreviewDTO> previewImport() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return ResponseEntity.ok(tallyImportService.preview(auth.getName()));
    }

    @PostMapping("/import/products")
    public ResponseEntity<TallyImportResultDTO> importProducts() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return ResponseEntity.ok(tallyImportService.importProducts(auth.getName()));
    }
}
