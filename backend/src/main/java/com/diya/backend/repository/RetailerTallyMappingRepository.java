package com.diya.backend.repository;

import com.diya.backend.entity.RetailerTallyMapping;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RetailerTallyMappingRepository extends JpaRepository<RetailerTallyMapping, UUID> {
    List<RetailerTallyMapping> findByWholesalerId(UUID wholesalerId);
    Optional<RetailerTallyMapping> findByRetailerId(UUID retailerId);
    boolean existsByRetailerId(UUID retailerId);
}
