package com.diya.backend.repository;

import com.diya.backend.entity.Invoice;
import com.diya.backend.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {

    Optional<Invoice> findByOrderId(UUID orderId);

    boolean existsByOrderId(UUID orderId);

    List<Invoice> findByOrder(Order order);

    @Query("SELECT i FROM Invoice i WHERE i.invoiceNumber LIKE CONCAT(:prefix, '%') ORDER BY i.invoiceNumber DESC")
    List<Invoice> findByInvoiceNumberStartingWithOrderByInvoiceNumberDesc(@Param("prefix") String prefix);

    @Query("SELECT i FROM Invoice i WHERE i.order.wholesaler.id = :wholesalerId " +
           "AND i.invoiceDate >= :start AND i.invoiceDate < :end " +
           "AND i.status = 'FINALIZED' ORDER BY i.invoiceDate ASC")
    List<Invoice> findByWholesalerAndPeriod(@Param("wholesalerId") UUID wholesalerId,
                                             @Param("start") LocalDateTime start,
                                             @Param("end") LocalDateTime end);
}
