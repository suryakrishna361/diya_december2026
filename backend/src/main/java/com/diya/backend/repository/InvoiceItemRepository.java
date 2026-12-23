package com.diya.backend.repository;

import com.diya.backend.entity.InvoiceItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface InvoiceItemRepository extends JpaRepository<InvoiceItem, UUID> {

    List<InvoiceItem> findByInvoiceId(UUID invoiceId);

    @Query("SELECT ii FROM InvoiceItem ii WHERE ii.invoice.id IN :invoiceIds")
    List<InvoiceItem> findByInvoiceIdIn(@Param("invoiceIds") List<UUID> invoiceIds);
}
