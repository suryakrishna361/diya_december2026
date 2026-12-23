package com.diya.backend.service;

import com.diya.backend.dto.tally.TallySettingsDTO;
import com.diya.backend.entity.TallySettings;
import com.diya.backend.entity.Wholesaler;
import com.diya.backend.repository.TallySettingsRepository;
import com.diya.backend.repository.WholesalerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TallySettingsService {

    private final TallySettingsRepository tallySettingsRepository;
    private final WholesalerRepository wholesalerRepository;

    @Value("${app.base-url:http://localhost:8081}")
    private String appBaseUrl;

    private Wholesaler resolveWholesaler(String identifier) {
        if (identifier.contains("@")) {
            return wholesalerRepository.findByUserEmail(identifier)
                    .orElseThrow(() -> new RuntimeException("Wholesaler not found"));
        }
        return wholesalerRepository.findByUserPhone(identifier)
                .orElseThrow(() -> new RuntimeException("Wholesaler not found"));
    }

    @Transactional(readOnly = true)
    public TallySettingsDTO getSettings(String identifier) {
        Wholesaler w = resolveWholesaler(identifier);
        TallySettings ts = tallySettingsRepository.findByWholesalerId(w.getId())
                .orElseGet(() -> TallySettings.builder().wholesaler(w).build());
        return toDTO(ts);
    }

    @Transactional
    public TallySettingsDTO saveSettings(String identifier, TallySettingsDTO dto) {
        Wholesaler w = resolveWholesaler(identifier);
        TallySettings ts = tallySettingsRepository.findByWholesalerId(w.getId())
                .orElseGet(() -> TallySettings.builder().wholesaler(w).build());

        if (dto.getSalesLedgerName() != null && !dto.getSalesLedgerName().isBlank()) {
            ts.setSalesLedgerName(dto.getSalesLedgerName().trim());
        }
        if (dto.getCashLedgerName() != null && !dto.getCashLedgerName().isBlank()) {
            ts.setCashLedgerName(dto.getCashLedgerName().trim());
        }
        if (dto.getUpiLedgerName() != null && !dto.getUpiLedgerName().isBlank()) {
            ts.setUpiLedgerName(dto.getUpiLedgerName().trim());
        }
        if (dto.getNeftLedgerName() != null) {
            ts.setNeftLedgerName(dto.getNeftLedgerName().isBlank() ? null : dto.getNeftLedgerName().trim());
        }
        if (dto.getSundryDebtorsGroup() != null && !dto.getSundryDebtorsGroup().isBlank()) {
            ts.setSundryDebtorsGroup(dto.getSundryDebtorsGroup().trim());
        }
        // Allow clearing tallyUrl by passing empty string
        if (dto.getTallyUrl() != null) {
            ts.setTallyUrl(dto.getTallyUrl().isBlank() ? null : dto.getTallyUrl().trim());
        }

        tallySettingsRepository.save(ts);
        return toDTO(ts);
    }

    /** Resolve the effective Tally URL for a wholesaler identified by phone/email. */
    @Transactional(readOnly = true)
    public String getTallyUrl(String identifier) {
        Wholesaler w = resolveWholesaler(identifier);
        return resolveUrl(tallySettingsRepository.findByWholesalerId(w.getId())
                .map(TallySettings::getTallyUrl).orElse(null));
    }

    /** Resolve the effective Tally URL for a wholesaler by their UUID. */
    @Transactional(readOnly = true)
    public String getTallyUrlByWholesalerId(UUID wholesalerId) {
        return resolveUrl(tallySettingsRepository.findByWholesalerId(wholesalerId)
                .map(TallySettings::getTallyUrl).orElse(null));
    }

    @Transactional
    public Map<String, Object> getBridgeSetup(String identifier) {
        Wholesaler w = resolveWholesaler(identifier);
        TallySettings ts = tallySettingsRepository.findByWholesalerId(w.getId())
                .orElseGet(() -> TallySettings.builder().wholesaler(w).build());
        if (ts.getBridgeToken() == null) {
            ts.setBridgeToken(UUID.randomUUID());
            tallySettingsRepository.save(ts);
        }
        Map<String, Object> config = new LinkedHashMap<>();
        config.put("api_url", appBaseUrl);
        config.put("bridge_token", ts.getBridgeToken().toString());
        config.put("tally_url", ts.getTallyUrl() != null ? ts.getTallyUrl() : "http://localhost:9000");
        config.put("poll_interval", 10);
        config.put("version", "1.0.0");
        return config;
    }

    private String resolveUrl(String configured) {
        return (configured != null && !configured.isBlank()) ? configured : "http://localhost:9000";
    }

    private TallySettingsDTO toDTO(TallySettings ts) {
        return TallySettingsDTO.builder()
                .salesLedgerName(ts.getSalesLedgerName())
                .cashLedgerName(ts.getCashLedgerName())
                .upiLedgerName(ts.getUpiLedgerName())
                .neftLedgerName(ts.getNeftLedgerName())
                .sundryDebtorsGroup(ts.getSundryDebtorsGroup())
                .tallyUrl(ts.getTallyUrl())
                .build();
    }
}
