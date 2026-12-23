package com.diya.backend.service;

import com.diya.backend.dto.invoice.InvoiceFinalizeResponse;
import com.diya.backend.dto.invoice.InvoicePreviewDTO;
import com.diya.backend.entity.*;
import com.diya.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InvoiceService {

    private static final int SCALE = 2;
    private static final RoundingMode ROUNDING = RoundingMode.HALF_UP;

    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final LedgerEntryRepository ledgerEntryRepository;
    private final WholesalerRepository wholesalerRepository;

    /**
     * Finalize invoice for an order: create invoice record and items with GST,
     * update order status to INVOICED. Stock and ledger are handled at order acceptance time.
     */
    @Transactional
    public InvoiceFinalizeResponse finalizeInvoice(String identifier, UUID orderId) {
        Wholesaler wholesaler = identifier.contains("@")
                ? wholesalerRepository.findByUserEmail(identifier)
                .orElseThrow(() -> new RuntimeException("Wholesaler not found"))
                : wholesalerRepository.findByUserPhone(identifier)
                .orElseThrow(() -> new RuntimeException("Wholesaler not found"));

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found"));

        if (!order.getWholesaler().getId().equals(wholesaler.getId())) {
            throw new RuntimeException("Access denied: Order not linked to this wholesaler");
        }

        if (order.getOrderItems() == null || order.getOrderItems().isEmpty()) {
            throw new RuntimeException("Order has no items");
        }

        if (invoiceRepository.existsByOrderId(orderId)) {
            throw new RuntimeException("Invoice already exists for this order");
        }

        if (order.getStatus() == Order.Status.CANCELLED || order.getStatus() == Order.Status.REJECTED) {
            throw new RuntimeException("Cannot finalize invoice for cancelled or rejected order");
        }

        if (order.getStatus() != Order.Status.ACCEPTED
                && order.getStatus() != Order.Status.DISPATCHED
                && order.getStatus() != Order.Status.DELIVERED) {
            throw new RuntimeException("Invoice can only be generated for ACCEPTED, DISPATCHED or DELIVERED orders");
        }

        boolean interState = isInterState(wholesaler.getState(), order.getRetailer().getState());

        BigDecimal totalTaxable = BigDecimal.ZERO;
        BigDecimal totalCgst = BigDecimal.ZERO;
        BigDecimal totalSgst = BigDecimal.ZERO;
        BigDecimal totalIgst = BigDecimal.ZERO;
        List<InvoiceItem> itemsToSave = new ArrayList<>();

        for (OrderItem oi : order.getOrderItems()) {
            UUID productId = oi.getProductIdSnapshot() != null
                    ? oi.getProductIdSnapshot()
                    : (oi.getProduct() != null ? oi.getProduct().getId() : null);
            if (productId == null) continue;
            Product product = productRepository.findById(productId).orElse(null);
            if (product == null) continue;

            int qty = oi.getQty() != null ? oi.getQty() : 0;
            if (qty <= 0) continue;

            BigDecimal qtySelling = BigDecimal.valueOf(qty);
            int unitsPerSelling = (product.getUnitsPerSelling() != null && product.getUnitsPerSelling() > 0)
                    ? product.getUnitsPerSelling() : 1;
            BigDecimal qtyBase = qtySelling.multiply(BigDecimal.valueOf(unitsPerSelling));

            // Stock was already decremented at order acceptance time; skip re-check here.

            BigDecimal rate = oi.getUnitPriceSnapshot() != null ? oi.getUnitPriceSnapshot() : BigDecimal.ZERO;
            BigDecimal taxableValue = qtySelling.multiply(rate).setScale(SCALE, ROUNDING);

            BigDecimal gstRatePct = product.getGstRate() != null ? product.getGstRate() : BigDecimal.ZERO;
            BigDecimal totalGst = taxableValue.multiply(gstRatePct).divide(BigDecimal.valueOf(100), SCALE, ROUNDING);

            BigDecimal cgst, sgst, igst;
            if (interState) {
                igst = totalGst;
                cgst = BigDecimal.ZERO;
                sgst = BigDecimal.ZERO;
            } else {
                cgst = totalGst.divide(BigDecimal.valueOf(2), SCALE, ROUNDING);
                sgst = totalGst.subtract(cgst);
                igst = BigDecimal.ZERO;
            }
            BigDecimal lineTotal = taxableValue.add(totalGst).setScale(SCALE, ROUNDING);

            totalTaxable = totalTaxable.add(taxableValue);
            totalCgst = totalCgst.add(cgst);
            totalSgst = totalSgst.add(sgst);
            totalIgst = totalIgst.add(igst);

            String resolvedUnit = product.getSellingUnit() != null && !product.getSellingUnit().isBlank()
                    ? product.getSellingUnit()
                    : (product.getUnit() != null ? product.getUnit() : "");

            InvoiceItem item = InvoiceItem.builder()
                    .quantitySellingUnit(qtySelling)
                    .quantityBaseUnit(qtyBase)
                    .rate(rate)
                    .taxableValue(taxableValue)
                    .cgst(cgst)
                    .sgst(sgst)
                    .igst(igst)
                    .lineTotal(lineTotal)
                    .product(product)
                    .productNameSnapshot(product.getName())
                    .hsnCodeSnapshot(product.getHsnCode())
                    .gstRateSnapshot(product.getGstRate())
                    .sellingUnitSnapshot(resolvedUnit)
                    .build();
            itemsToSave.add(item);
        }

        BigDecimal grandTotal = totalTaxable.add(totalCgst).add(totalSgst).add(totalIgst).setScale(SCALE, ROUNDING);

        String invoiceNumber = nextInvoiceNumber();
        LocalDateTime now = LocalDateTime.now();

        Invoice invoice = Invoice.builder()
                .invoiceNumber(invoiceNumber)
                .order(order)
                .retailer(order.getRetailer())
                .invoiceDate(now)
                .status(Invoice.InvoiceStatus.FINALIZED)
                .totalTaxable(totalTaxable)
                .totalCgst(totalCgst)
                .totalSgst(totalSgst)
                .totalIgst(totalIgst)
                .isInterState(interState)
                .grandTotal(grandTotal)
                .build();
        invoice = invoiceRepository.save(invoice);

        for (InvoiceItem item : itemsToSave) {
            item.setInvoice(invoice);
            invoiceItemRepository.save(item);
        }

        order.setStatus(Order.Status.INVOICED);
        orderRepository.save(order);

        return InvoiceFinalizeResponse.builder()
                .invoiceId(invoice.getId())
                .invoiceNumber(invoice.getInvoiceNumber())
                .grandTotal(invoice.getGrandTotal())
                .build();
    }

    /**
     * Ensures the current user (wholesaler) has access to the invoice. Throws if not found or not owner.
     */
    @Transactional(readOnly = true)
    public void ensureInvoiceAccess(String identifier, UUID invoiceId) {
        Wholesaler wholesaler = identifier.contains("@")
                ? wholesalerRepository.findByUserEmail(identifier)
                .orElseThrow(() -> new RuntimeException("Wholesaler not found"))
                : wholesalerRepository.findByUserPhone(identifier)
                .orElseThrow(() -> new RuntimeException("Wholesaler not found"));

        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new RuntimeException("Invoice not found"));

        if (!invoice.getOrder().getWholesaler().getId().equals(wholesaler.getId())) {
            throw new RuntimeException("Invoice not found");
        }
    }

    /**
     * Read-only invoice preview. Only the wholesaler who owns the order can access.
     * Returns stored values only; no recalculation.
     */
    @Transactional(readOnly = true)
    public InvoicePreviewDTO getInvoicePreview(String identifier, UUID invoiceId) {
        ensureInvoiceAccess(identifier, invoiceId);
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new RuntimeException("Invoice not found"));

        // Wholesaler (seller)
        Wholesaler wholesaler = invoice.getOrder().getWholesaler();
        String wholesalerName = wholesaler != null ? wholesaler.getBusinessName() : "";
        String wholesalerGstin = wholesaler != null ? wholesaler.getGstin() : null;
        String wholesalerAddress = wholesaler != null ? wholesaler.getAddress() : null;
        String wholesalerState = wholesaler != null ? wholesaler.getState() : null;
        boolean gstinMissing = wholesalerGstin == null || wholesalerGstin.isBlank();

        // Retailer (buyer)
        Retailer retailer = invoice.getRetailer();
        String retailerName = "Unknown";
        String retailerGstin = null;
        String retailerAddress = null;
        String retailerState = null;
        String retailerPhone = null;
        if (retailer != null) {
            if (retailer.getUser() != null && retailer.getUser().getName() != null) {
                retailerName = retailer.getUser().getName();
            } else if (retailer.getShopName() != null) {
                retailerName = retailer.getShopName();
            }
            retailerGstin = retailer.getGstNumber();
            retailerAddress = retailer.getAddress();
            retailerState = retailer.getState();
            retailerPhone = retailer.getPhoneContact() != null ? retailer.getPhoneContact()
                    : (retailer.getUser() != null ? retailer.getUser().getPhone() : null);
        }

        List<InvoiceItem> invoiceItems = invoiceItemRepository.findByInvoiceId(invoiceId);
        List<InvoicePreviewDTO.InvoicePreviewItemDTO> itemDtos = new ArrayList<>();
        for (InvoiceItem item : invoiceItems) {
            Product p = item.getProduct();
            // Prefer snapshots (frozen at invoice time). Fall back to live product for old invoices.
            String productName = item.getProductNameSnapshot() != null
                    ? item.getProductNameSnapshot()
                    : (p != null ? p.getName() : "Product");
            String hsnCode = item.getHsnCodeSnapshot() != null
                    ? item.getHsnCodeSnapshot()
                    : (p != null && p.getHsnCode() != null ? p.getHsnCode() : "");
            String unit = item.getSellingUnitSnapshot() != null
                    ? item.getSellingUnitSnapshot()
                    : (p != null
                        ? (p.getSellingUnit() != null && !p.getSellingUnit().isBlank()
                            ? p.getSellingUnit()
                            : (p.getUnit() != null ? p.getUnit() : ""))
                        : "");

            itemDtos.add(InvoicePreviewDTO.InvoicePreviewItemDTO.builder()
                    .productName(productName)
                    .hsnCode(hsnCode)
                    .quantitySellingUnit(item.getQuantitySellingUnit())
                    .sellingUnit(unit)
                    .rate(item.getRate())
                    .taxableValue(item.getTaxableValue())
                    .cgst(item.getCgst())
                    .sgst(item.getSgst())
                    .igst(item.getIgst())
                    .lineTotal(item.getLineTotal())
                    .build());
        }

        return InvoicePreviewDTO.builder()
                .invoiceNumber(invoice.getInvoiceNumber())
                .invoiceDate(invoice.getInvoiceDate())
                .wholesalerName(wholesalerName)
                .wholesalerGstin(wholesalerGstin)
                .wholesalerAddress(wholesalerAddress)
                .wholesalerState(wholesalerState)
                .retailerName(retailerName)
                .retailerGstin(retailerGstin)
                .retailerAddress(retailerAddress)
                .retailerState(retailerState)
                .retailerPhone(retailerPhone)
                .gstinMissing(gstinMissing)
                .items(itemDtos)
                .totalTaxable(invoice.getTotalTaxable())
                .totalCgst(invoice.getTotalCgst())
                .totalSgst(invoice.getTotalSgst())
                .totalIgst(invoice.getTotalIgst())
                .isInterState(invoice.getIsInterState())
                .grandTotal(invoice.getGrandTotal())
                .tallyExported(invoice.getTallyExported())
                .build();
    }

    private boolean isInterState(String sellerState, String buyerState) {
        if (sellerState == null || sellerState.isBlank()) return false;
        if (buyerState == null || buyerState.isBlank()) return false;
        return !sellerState.trim().equalsIgnoreCase(buyerState.trim());
    }

    private String nextInvoiceNumber() {
        // Financial year runs April–March. INV-2026-27-00001 means FY 2026-2027.
        java.time.LocalDate today = java.time.LocalDate.now();
        int fyStart = today.getMonthValue() >= 4 ? today.getYear() : today.getYear() - 1;
        int fyEnd = fyStart + 1;
        String prefix = "INV-" + fyStart + "-" + String.valueOf(fyEnd).substring(2) + "-";

        List<Invoice> existing = invoiceRepository.findByInvoiceNumberStartingWithOrderByInvoiceNumberDesc(prefix);
        int nextSeq = 1;
        if (!existing.isEmpty()) {
            String last = existing.get(0).getInvoiceNumber();
            if (last != null && last.startsWith(prefix)) {
                try {
                    String numPart = last.substring(prefix.length());
                    nextSeq = Integer.parseInt(numPart) + 1;
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return prefix + String.format("%05d", nextSeq);
    }
}
