package com.diya.backend.dto.order;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderTemplateDTO {
    private UUID id;
    private String name;
    private String description;
    private TemplateType type; // AUTO_DETECTED or MANUAL
    private List<TemplateItem> items;
    private Integer usageCount;
    private LocalDateTime lastUsed;
    private LocalDateTime createdAt;

    public enum TemplateType {
        AUTO_DETECTED,  // System-generated based on patterns
        MANUAL          // User-saved template
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TemplateItem {
        private UUID productId;
        private String productName;
        private String productSku;
        private Integer quantity;
        private String categoryName;
        private String subcategoryName;
    }
}
