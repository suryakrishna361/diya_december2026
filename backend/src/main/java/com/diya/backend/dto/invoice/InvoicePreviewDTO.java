package com.diya.backend.dto.invoice;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InvoicePreviewDTO {

    private String invoiceNumber;
    private LocalDateTime invoiceDate;

    // Seller (wholesaler)
    private String wholesalerName;
    private String wholesalerGstin;
    private String wholesalerAddress;
    private String wholesalerState;

    // Buyer (retailer)
    private String retailerName;
    private String retailerGstin;
    private String retailerAddress;
    private String retailerState;
    private String retailerPhone;

    /** True if wholesaler GSTIN is missing — block printing until filled. */
    private Boolean gstinMissing;

    private List<InvoicePreviewItemDTO> items;

    private BigDecimal totalTaxable;
    private BigDecimal totalCgst;
    private BigDecimal totalSgst;
    private BigDecimal totalIgst;
    private BigDecimal grandTotal;

    /** True when buyer and seller are in different states — IGST applies instead of CGST+SGST. */
    private Boolean isInterState;

    /** Whether this invoice has been exported to Tally. */
    private Boolean tallyExported;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InvoicePreviewItemDTO {
        private String productName;
        private String hsnCode;
        private BigDecimal quantitySellingUnit;
        private String sellingUnit;
        private BigDecimal rate;
        private BigDecimal taxableValue;
        private BigDecimal cgst;
        private BigDecimal sgst;
        private BigDecimal igst;
        private BigDecimal lineTotal;
    }
}
