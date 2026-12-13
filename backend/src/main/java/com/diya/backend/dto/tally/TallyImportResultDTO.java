package com.diya.backend.dto.tally;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TallyImportResultDTO {

    private int totalFound;
    private int categoriesCreated;
    private int productsCreated;
    private int productsSkipped;
}
