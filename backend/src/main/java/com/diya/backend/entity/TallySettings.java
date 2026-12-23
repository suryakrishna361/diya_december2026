package com.diya.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "tally_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TallySettings {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "wholesaler_id", nullable = false, unique = true)
    private Wholesaler wholesaler;

    @Builder.Default
    @Column(nullable = false, length = 100)
    private String salesLedgerName = "Sales";

    @Builder.Default
    @Column(nullable = false, length = 100)
    private String cashLedgerName = "Cash";

    @Builder.Default
    @Column(nullable = false, length = 100)
    private String upiLedgerName = "UPI";

    @Column(length = 100)
    private String neftLedgerName;

    @Builder.Default
    @Column(nullable = false, length = 100)
    private String sundryDebtorsGroup = "Sundry Debtors";

    // Production Tally URL (e.g. https://abc.ngrok.io). Null = use localhost:9000.
    @Column(length = 200)
    private String tallyUrl;

    // Unique token for the local Tally Bridge exe to authenticate with the backend.
    @Column
    private UUID bridgeToken;

    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @Builder.Default
    private LocalDateTime updatedAt = LocalDateTime.now();

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
