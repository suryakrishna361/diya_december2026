package com.diya.backend.controller;

import com.diya.backend.entity.TallyJob;
import com.diya.backend.entity.TallySettings;
import com.diya.backend.repository.TallySettingsRepository;
import com.diya.backend.service.TallyJobService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Endpoints consumed exclusively by the local Tally Bridge exe.
 * Authenticated via per-wholesaler bridge token (not JWT).
 */
@RestController
@RequestMapping("/api/bridge")
@RequiredArgsConstructor
public class TallyBridgeController {

    private final TallySettingsRepository tallySettingsRepository;
    private final TallyJobService tallyJobService;

    // Bridge uses X-Bridge-Token header (not Authorization) to avoid JWT filter interference
    private Optional<TallySettings> authenticate(String bridgeToken) {
        if (bridgeToken == null || bridgeToken.isBlank()) return Optional.empty();
        try {
            return tallySettingsRepository.findByBridgeToken(UUID.fromString(bridgeToken.trim()));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    @GetMapping("/jobs/next")
    public ResponseEntity<?> getNextJob(
            @RequestHeader(value = "X-Bridge-Token", required = false) String token) {
        Optional<TallySettings> settings = authenticate(token);
        if (settings.isEmpty()) return ResponseEntity.status(401).build();

        Optional<TallyJob> job = tallyJobService.getNextPendingJob(
                settings.get().getWholesaler().getId());
        if (job.isEmpty()) return ResponseEntity.noContent().build();

        TallyJob j = job.get();
        return ResponseEntity.ok(Map.of("id", j.getId(), "jobType", j.getJobType()));
    }

    @PutMapping("/jobs/{jobId}/start")
    public ResponseEntity<?> startJob(
            @PathVariable UUID jobId,
            @RequestHeader(value = "X-Bridge-Token", required = false) String token) {
        if (authenticate(token).isEmpty()) return ResponseEntity.status(401).build();
        tallyJobService.startJob(jobId);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/jobs/{jobId}/complete")
    public ResponseEntity<?> completeJob(
            @PathVariable UUID jobId,
            @RequestHeader(value = "X-Bridge-Token", required = false) String token,
            @RequestBody Map<String, String> body) {
        Optional<TallySettings> settings = authenticate(token);
        if (settings.isEmpty()) return ResponseEntity.status(401).build();
        tallyJobService.completeJob(jobId, settings.get().getWholesaler().getId(), body.get("xmlData"));
        return ResponseEntity.ok().build();
    }

    @PutMapping("/jobs/{jobId}/fail")
    public ResponseEntity<?> failJob(
            @PathVariable UUID jobId,
            @RequestHeader(value = "X-Bridge-Token", required = false) String token,
            @RequestBody Map<String, String> body) {
        Optional<TallySettings> settings = authenticate(token);
        if (settings.isEmpty()) return ResponseEntity.status(401).build();
        tallyJobService.failJob(jobId, settings.get().getWholesaler().getId(), body.get("error"));
        return ResponseEntity.ok().build();
    }
}
