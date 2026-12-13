package com.diya.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "retailer_tally_mappings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RetailerTallyMapping {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "wholesaler_id", nullable = false)
    private Wholesaler wholesaler;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "retailer_id", nullable = false, unique = true)
    private Retailer retailer;

    @Column(nullable = false)
    private String tallyPartyName;

    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();
}
