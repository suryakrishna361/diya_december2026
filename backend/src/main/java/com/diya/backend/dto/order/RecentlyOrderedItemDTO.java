package com.diya.backend.dto.order;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecentlyOrderedItemDTO {
    private UUID productId;
    private String productName;
    private String productSku;
    private String categoryName;
    private String subcategoryName;
    private BigDecimal unitPrice;
    private String unit;
    private Integer stock;
    private Integer reservedStock;
    private Integer lastOrderedQuantity;
    private String lastOrderedDate;
    private Integer totalOrderCount;
}
