package com.diya.backend.service;

import com.diya.backend.dto.tally.TallyJobDTO;
import com.diya.backend.dto.tally.TallyPingResponse;
import com.diya.backend.dto.tally.TallyStockItemDTO;
import com.diya.backend.entity.TallyJob;
import com.diya.backend.entity.Wholesaler;
import com.diya.backend.repository.TallyJobRepository;
import com.diya.backend.repository.WholesalerRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class TallyJobService {

    private static final String PENDING     = "PENDING";
    private static final String IN_PROGRESS = "IN_PROGRESS";
    private static final String COMPLETED   = "COMPLETED";
    private static final String FAILED      = "FAILED";
    private static final String EXPIRED     = "EXPIRED";

    private final TallyJobRepository tallyJobRepository;
    private final WholesalerRepository wholesalerRepository;
    private final TallyGatewayService tallyGatewayService;
    private final TallyImportService tallyImportService;
    private final ObjectMapper objectMapper;

    @Transactional
    public TallyJobDTO createJob(String identifier, String jobType) {
        Wholesaler wholesaler = resolveWholesaler(identifier);

        // Expire any stale jobs so the new one is immediately picked up
        List<TallyJob> stale = tallyJobRepository
                .findByWholesalerIdAndStatusIn(wholesaler.getId(), List.of(PENDING, IN_PROGRESS));
        stale.forEach(j -> j.setStatus(EXPIRED));
        tallyJobRepository.saveAll(stale);

        TallyJob job = TallyJob.builder()
                .wholesaler(wholesaler)
                .jobType(jobType)
                .status(PENDING)
                .expiresAt(LocalDateTime.now().plusMinutes(2))
                .build();
        return toDTO(tallyJobRepository.save(job));
    }

    @Transactional
    public TallyJobDTO getJob(String identifier, UUID jobId) {
        Wholesaler wholesaler = resolveWholesaler(identifier);
        TallyJob job = tallyJobRepository.findById(jobId)
                .orElseThrow(() -> new RuntimeException("Job not found"));
        if (!job.getWholesaler().getId().equals(wholesaler.getId())) {
            throw new RuntimeException("Job not found");
        }
        // Auto-expire if still pending/in-progress past the deadline
        if ((PENDING.equals(job.getStatus()) || IN_PROGRESS.equals(job.getStatus()))
                && LocalDateTime.now().isAfter(job.getExpiresAt())) {
            job.setStatus(EXPIRED);
            tallyJobRepository.save(job);
        }
        return toDTO(job);
    }

    @Transactional(readOnly = true)
    public Optional<TallyJob> getNextPendingJob(UUID wholesalerId) {
        return tallyJobRepository
                .findFirstByWholesalerIdAndStatusOrderByCreatedAtAsc(wholesalerId, PENDING);
    }

    @Transactional
    public void startJob(UUID jobId) {
        TallyJob job = tallyJobRepository.findById(jobId)
                .orElseThrow(() -> new RuntimeException("Job not found"));
        job.setStatus(IN_PROGRESS);
        tallyJobRepository.save(job);
    }

    @Transactional
    public void completeJob(UUID jobId, UUID wholesalerId, String xmlData) {
        TallyJob job = tallyJobRepository.findById(jobId)
                .orElseThrow(() -> new RuntimeException("Job not found"));
        if (!job.getWholesaler().getId().equals(wholesalerId)) {
            throw new RuntimeException("Access denied");
        }
        try {
            Wholesaler wholesaler = job.getWholesaler();
            List<TallyStockItemDTO> items = tallyGatewayService.parseStockItems(xmlData);

            Object result;
            if ("TALLY_PREVIEW".equals(job.getJobType())) {
                result = tallyImportService.previewFromItems(wholesaler, items);
            } else if ("TALLY_IMPORT".equals(job.getJobType())) {
                result = tallyImportService.importFromItems(wholesaler, items);
            } else if ("TALLY_PING".equals(job.getJobType())) {
                String companyName = tallyGatewayService.parseFirstCompanyName(xmlData).orElse(null);
                result = TallyPingResponse.builder()
                        .connected(true)
                        .companyName(companyName)
                        .build();
            } else {
                throw new IllegalArgumentException("Unknown job type: " + job.getJobType());
            }
            job.setResultData(objectMapper.writeValueAsString(result));
            job.setStatus(COMPLETED);
            log.info("Tally job {} ({}) completed successfully", jobId, job.getJobType());
        } catch (Exception e) {
            log.error("Tally job {} failed during processing: {}", jobId, e.getMessage());
            job.setStatus(FAILED);
            job.setErrorMessage(e.getMessage());
        }
        tallyJobRepository.save(job);
    }

    @Transactional
    public void failJob(UUID jobId, UUID wholesalerId, String error) {
        TallyJob job = tallyJobRepository.findById(jobId)
                .orElseThrow(() -> new RuntimeException("Job not found"));
        if (!job.getWholesaler().getId().equals(wholesalerId)) {
            throw new RuntimeException("Access denied");
        }
        job.setStatus(FAILED);
        job.setErrorMessage(error);
        tallyJobRepository.save(job);
        log.info("Tally job {} marked FAILED: {}", jobId, error);
    }

    private TallyJobDTO toDTO(TallyJob job) {
        Object resultData = null;
        if (job.getResultData() != null) {
            try {
                resultData = objectMapper.readValue(job.getResultData(), Object.class);
            } catch (Exception ignored) {
                resultData = job.getResultData();
            }
        }
        return TallyJobDTO.builder()
                .id(job.getId())
                .jobType(job.getJobType())
                .status(job.getStatus())
                .resultData(resultData)
                .errorMessage(job.getErrorMessage())
                .createdAt(job.getCreatedAt())
                .expiresAt(job.getExpiresAt())
                .build();
    }

    private Wholesaler resolveWholesaler(String identifier) {
        if (identifier.contains("@")) {
            return wholesalerRepository.findByUserEmail(identifier)
                    .orElseThrow(() -> new RuntimeException("Wholesaler not found"));
        }
        return wholesalerRepository.findByUserPhone(identifier)
                .orElseThrow(() -> new RuntimeException("Wholesaler not found"));
    }
}
