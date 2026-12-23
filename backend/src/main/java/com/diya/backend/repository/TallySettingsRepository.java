package com.diya.backend.repository;

import com.diya.backend.entity.TallySettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TallySettingsRepository extends JpaRepository<TallySettings, UUID> {
    Optional<TallySettings> findByWholesalerId(UUID wholesalerId);

    Optional<TallySettings> findByBridgeToken(UUID bridgeToken);
}
