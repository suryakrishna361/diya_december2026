package com.diya.backend.dto.tally;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TallyJobDTO {
    private UUID id;
    private String jobType;
    private String status;
    private Object resultData;
    private String errorMessage;
    private LocalDateTime createdAt;
    private LocalDateTime expiresAt;
}
