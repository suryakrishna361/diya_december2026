package com.diya.backend.repository;

import com.diya.backend.entity.OrderTemplate;
import com.diya.backend.entity.Retailer;
import com.diya.backend.entity.Wholesaler;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface OrderTemplateRepository extends JpaRepository<OrderTemplate, UUID> {

    List<OrderTemplate> findByWholesalerAndRetailerOrderByLastUsedDescCreatedAtDesc(
            Wholesaler wholesaler, Retailer retailer);

    List<OrderTemplate> findByWholesalerOrderByLastUsedDescCreatedAtDesc(Wholesaler wholesaler);
}
