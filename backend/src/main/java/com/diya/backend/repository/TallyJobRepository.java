package com.diya.backend.repository;

import com.diya.backend.entity.TallyJob;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TallyJobRepository extends JpaRepository<TallyJob, UUID> {

    Optional<TallyJob> findFirstByWholesalerIdAndStatusOrderByCreatedAtAsc(UUID wholesalerId, String status);

    List<TallyJob> findByWholesalerIdAndStatusIn(UUID wholesalerId, List<String> statuses);
}
