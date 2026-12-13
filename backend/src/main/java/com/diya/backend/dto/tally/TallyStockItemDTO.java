package com.diya.backend.dto.tally;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TallyStockItemDTO {

    private String name;
    private String parent;
    private String baseUnit;
    private String hsnCode;
    private BigDecimal gstRate;
    private BigDecimal rate;
    private String closingBalance;
}
