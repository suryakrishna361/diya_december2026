package com.diya.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;

@Entity
@Table(name = "retailer_notification_settings",
        uniqueConstraints = @UniqueConstraint(columnNames = {"wholesaler_id", "retailer_id"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class RetailerNotificationSettings {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "wholesaler_id", nullable = false)
    private Wholesaler wholesaler;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "retailer_id", nullable = false)
    private Retailer retailer;

    @Builder.Default
    @Column(nullable = false)
    private boolean paymentReminderEnabled = true;

    /** Send reminder this many days before credit due date. Default 3. */
    @Builder.Default
    @Column(nullable = false)
    private int paymentReminderDaysBefore = 3;

    @Builder.Default
    @Column(nullable = false)
    private boolean overdueAlertEnabled = true;

    /** Send overdue alert this many days after credit due date. Default 1. */
    @Builder.Default
    @Column(nullable = false)
    private int overdueAlertDaysAfter = 1;
}
