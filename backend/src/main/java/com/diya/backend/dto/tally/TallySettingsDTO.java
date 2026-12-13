package com.diya.backend.dto.tally;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TallySettingsDTO {

    private String salesLedgerName;
    private String cashLedgerName;
    private String upiLedgerName;
    private String neftLedgerName;
    private String sundryDebtorsGroup;
}
