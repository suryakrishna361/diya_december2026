package com.diya.backend.service;

import com.diya.backend.dto.tally.TallySettingsDTO;
import com.diya.backend.entity.TallySettings;
import com.diya.backend.entity.Wholesaler;
import com.diya.backend.repository.TallySettingsRepository;
import com.diya.backend.repository.WholesalerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class TallySettingsService {

    private final TallySettingsRepository tallySettingsRepository;
    private final WholesalerRepository wholesalerRepository;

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

        tallySettingsRepository.save(ts);
        return toDTO(ts);
    }

    private TallySettingsDTO toDTO(TallySettings ts) {
        return TallySettingsDTO.builder()
                .salesLedgerName(ts.getSalesLedgerName())
                .cashLedgerName(ts.getCashLedgerName())
                .upiLedgerName(ts.getUpiLedgerName())
                .neftLedgerName(ts.getNeftLedgerName())
                .sundryDebtorsGroup(ts.getSundryDebtorsGroup())
                .build();
    }
}
