package com.diya.backend.repository;

import com.diya.backend.entity.ProductTallyMapping;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProductTallyMappingRepository extends JpaRepository<ProductTallyMapping, UUID> {
    List<ProductTallyMapping> findByWholesalerId(UUID wholesalerId);
    Optional<ProductTallyMapping> findByProductId(UUID productId);
    boolean existsByProductId(UUID productId);
}
