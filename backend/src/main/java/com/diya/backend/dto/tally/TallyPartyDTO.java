package com.diya.backend.dto.tally;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TallyPartyDTO {

    private String name;
    private String mailingName;
    private String address;
    private String phone;
    private String gstin;
    private String closingBalance;
}
