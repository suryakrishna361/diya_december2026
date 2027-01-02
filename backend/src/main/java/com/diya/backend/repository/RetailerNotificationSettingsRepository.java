package com.diya.backend.repository;

import com.diya.backend.entity.RetailerNotificationSettings;
import com.diya.backend.entity.Retailer;
import com.diya.backend.entity.Wholesaler;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface RetailerNotificationSettingsRepository extends JpaRepository<RetailerNotificationSettings, UUID> {
    Optional<RetailerNotificationSettings> findByWholesalerAndRetailer(Wholesaler wholesaler, Retailer retailer);
}
