package com.diya.backend.dto.tally;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TallyImportPreviewDTO {

    private int totalFound;
    private int newProducts;
    private int skippedProducts;
    private int newCategories;
    private int existingCategories;
    private List<CategoryPreview> byCategory;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CategoryPreview {
        private String categoryName;
        private boolean isNew;
        private int newCount;
        private int skippedCount;
        private List<ProductPreview> products;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProductPreview {
        private String name;
        private String unit;
        private String hsnCode;
        private BigDecimal gstRate;
        private BigDecimal price;
        private Integer stock;
        private boolean alreadyExists;
    }
}
