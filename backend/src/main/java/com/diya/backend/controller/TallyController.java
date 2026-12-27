package com.diya.backend.controller;

import com.diya.backend.dto.tally.TallyImportPreviewDTO;
import com.diya.backend.dto.tally.TallyImportResultDTO;
import com.diya.backend.dto.tally.TallyJobDTO;
import com.diya.backend.dto.tally.TallyPartyDTO;
import com.diya.backend.dto.tally.TallyPingResponse;
import com.diya.backend.dto.tally.TallySettingsDTO;
import com.diya.backend.dto.tally.TallyStockItemDTO;
import com.diya.backend.service.TallyGatewayService;
import com.diya.backend.service.TallyImportService;
import com.diya.backend.service.TallyJobService;
import com.diya.backend.service.TallySettingsService;
import com.diya.backend.service.TallyVoucherExportService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@RestController
@RequestMapping("/api/tally")
@RequiredArgsConstructor
public class TallyController {

    private final TallyGatewayService tallyGatewayService;
    private final TallyVoucherExportService tallyVoucherExportService;
    private final TallySettingsService tallySettingsService;
    private final TallyImportService tallyImportService;
    private final TallyJobService tallyJobService;
    private final TallyBridgeDownloadService tallyBridgeDownloadService;
    private final ObjectMapper objectMapper;

    @Value("${bridge.exe.path:}")
    private String bridgeExePath;

    @GetMapping("/ping")
    public ResponseEntity<TallyPingResponse> ping() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String tallyUrl = tallySettingsService.getTallyUrl(auth.getName());
        TallyPingResponse response = tallyGatewayService.ping(tallyUrl);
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
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String tallyUrl = tallySettingsService.getTallyUrl(auth.getName());
        List<TallyStockItemDTO> items = tallyGatewayService.fetchStockItems(tallyUrl);
        return ResponseEntity.ok(items);
    }

    @GetMapping("/parties")
    public ResponseEntity<List<TallyPartyDTO>> getParties() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        TallySettingsDTO settings = tallySettingsService.getSettings(auth.getName());
        String tallyUrl = tallySettingsService.getTallyUrl(auth.getName());
        List<TallyPartyDTO> parties = tallyGatewayService.fetchParties(tallyUrl, settings.getSundryDebtorsGroup());
        return ResponseEntity.ok(parties);
    }

    @GetMapping("/debug/raw-stock")
    public ResponseEntity<String> debugRawStock() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String tallyUrl = tallySettingsService.getTallyUrl(auth.getName());
        String raw = tallyGatewayService.fetchRawStockXml(tallyUrl);
        return ResponseEntity.ok(raw);
    }

    // ── Job-based API (used by dashboard with bridge) ──────────────────────────

    @PostMapping("/jobs")
    public ResponseEntity<?> createJob(@RequestBody Map<String, String> body) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String jobType = body.get("jobType");
        if (jobType == null || jobType.isBlank())
            return ResponseEntity.badRequest().body(Map.of("message", "jobType required"));
        TallyJobDTO job = tallyJobService.createJob(auth.getName(), jobType);
        return ResponseEntity.ok(job);
    }

    @GetMapping("/jobs/{jobId}")
    public ResponseEntity<TallyJobDTO> getJob(@PathVariable UUID jobId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return ResponseEntity.ok(tallyJobService.getJob(auth.getName(), jobId));
    }

    @GetMapping("/bridge/setup")
    public ResponseEntity<Map<String, Object>> getBridgeSetup() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return ResponseEntity.ok(tallySettingsService.getBridgeSetup(auth.getName()));
    }

    @GetMapping("/bridge/version")
    public ResponseEntity<Map<String, String>> getBridgeVersion() {
        String latestVersion = tallyBridgeDownloadService.getLatestVersion();
        return ResponseEntity.ok(Map.of(
            "latest_version", latestVersion != null ? latestVersion : "1.0.0",
            "source", latestVersion != null ? "github" : "default"
        ));
    }

    /**
     * Returns a zip containing diya_bridge.json (pre-filled with this wholesaler's token)
     * and DIYATallyBridge.exe (if bridge.exe.path is configured on the server).
     * Wholesaler downloads this once, extracts anywhere, double-clicks the exe — done.
     */
    @GetMapping("/bridge/download")
    public ResponseEntity<byte[]> downloadBridgeSetup() throws Exception {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Map<String, Object> config = tallySettingsService.getBridgeSetup(auth.getName());

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos)) {

            // 1. diya_bridge.json — unique per wholesaler
            byte[] configBytes = objectMapper.writerWithDefaultPrettyPrinter()
                    .writeValueAsBytes(config);
            zos.putNextEntry(new ZipEntry("diya_bridge.json"));
            zos.write(configBytes);
            zos.closeEntry();

            // 2. DIYATallyBridge.exe — downloaded from GitHub (if enabled) OR local file
            boolean exeIncluded = false;
            byte[] exeBytes = null;

            // Priority 1: Try GitHub first (always gets latest when enabled!)
            exeBytes = tallyBridgeDownloadService.downloadLatestBridgeExe();

            // Priority 2: Fallback to local file (for development or if GitHub disabled/failed)
            if (exeBytes == null && bridgeExePath != null && !bridgeExePath.isBlank()) {
                Path exe = Paths.get(bridgeExePath);
                if (Files.exists(exe)) {
                    exeBytes = Files.readAllBytes(exe);
                }
            }

            // Include .exe if we got it from either source
            if (exeBytes != null && exeBytes.length > 0) {
                zos.putNextEntry(new ZipEntry("DIYATallyBridge.exe"));
                zos.write(exeBytes);
                zos.closeEntry();
                exeIncluded = true;
            }

            // 3. README.txt — always included
            String readme = buildReadme(exeIncluded);
            zos.putNextEntry(new ZipEntry("README.txt"));
            zos.write(readme.getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
        }

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"DIYATallyBridge_setup.zip\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(baos.toByteArray());
    }

    private String buildReadme(boolean exeIncluded) {
        if (exeIncluded) {
            return """
                    DIYA Tally Bridge — Setup Instructions
                    =======================================

                    1. Extract this zip to any folder (e.g. Desktop or C:\\DIYA)
                    2. Double-click DIYATallyBridge.exe
                    3. A green dot appears in your system tray (bottom-right corner)
                       — that means the bridge is running and Tally sync is active
                    4. Done! The bridge starts automatically every time you turn on your computer

                    HOW IT WORKS
                    ------------
                    The bridge runs silently in the background.
                    When you click "Import Products" in DIYA, it automatically fetches
                    your stock from Tally and syncs it — no manual steps needed.

                    TRAY ICON
                    ---------
                    Green dot = connected and working
                    Red dot   = problem (right-click → Open Log File to see details)
                    Right-click → Exit to stop the bridge

                    SUPPORT
                    -------
                    If Tally is not detected, make sure Tally is open and the HTTP Server
                    is enabled on port 9000 (Tally: F12 > Advanced Configuration > Enable HTTP Server).
                    """;
        } else {
            return """
                    DIYA Tally Bridge — Setup Instructions
                    =======================================

                    This zip contains your config file (diya_bridge.json).
                    You also need the DIYATallyBridge.exe — download it separately from
                    the DIYA Settings → Tally page.

                    1. Put diya_bridge.json in the same folder as DIYATallyBridge.exe
                    2. Double-click DIYATallyBridge.exe
                    3. A green dot appears in your system tray — bridge is running
                    """;
        }
    }

    // ── Direct import API (dev / legacy) ──────────────────────────────────────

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
