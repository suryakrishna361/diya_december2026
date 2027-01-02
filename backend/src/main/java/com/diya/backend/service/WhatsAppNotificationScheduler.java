package com.diya.backend.service;

import com.diya.backend.entity.Order;
import com.diya.backend.entity.Retailer;
import com.diya.backend.entity.RetailerNotificationSettings;
import com.diya.backend.entity.Wholesaler;
import com.diya.backend.repository.OrderRepository;
import com.diya.backend.repository.RetailerNotificationSettingsRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * Runs daily at 9 AM to send WhatsApp payment reminders and overdue alerts to retailers.
 *
 * Payment Due Reminder: fires on the day that is exactly 3 days before the credit due date.
 * Payment Overdue:      fires on the day after the credit due date (1 day overdue).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class WhatsAppNotificationScheduler {

    private final OrderRepository orderRepository;
    private final RetailerNotificationSettingsRepository notificationSettingsRepository;
    private final WhatsAppNotificationService whatsAppNotificationService;

    @Scheduled(cron = "0 0 9 * * *") // 9:00 AM every day
    public void runDailyPaymentNotifications() {
        LocalDate today = LocalDate.now();
        log.info("[WhatsApp Scheduler] Running payment notifications for {}", today);

        // Fetch all unpaid credit orders with due dates in a ±14-day window.
        // Each order's per-retailer settings decide whether and when to actually send.
        LocalDateTime from = today.minusDays(14).atStartOfDay();
        LocalDateTime to   = today.plusDays(14).atStartOfDay();
        List<Order> candidates = orderRepository.findUnpaidCreditOrdersDueBetween(from, to);

        int reminders = 0, overdues = 0;
        for (Order order : candidates) {
            if (order.getCreditDueDate() == null) continue;
            LocalDate dueDate = order.getCreditDueDate().toLocalDate();

            RetailerNotificationSettings settings = resolveSettings(order.getWholesaler(), order.getRetailer());

            String phone  = resolvePhone(order.getRetailer());
            String name   = resolveRetailerName(order.getRetailer());
            String wName  = resolveWholesalerName(order.getWholesaler());
            if (phone == null) continue;

            // Payment reminder: fire when (dueDate - daysBefore) == today
            if (settings.isPaymentReminderEnabled()) {
                LocalDate reminderDate = dueDate.minusDays(settings.getPaymentReminderDaysBefore());
                if (reminderDate.equals(today)) {
                    try {
                        whatsAppNotificationService.sendPaymentDueReminder(
                                phone, name, order.getApprovedCreditAmount(), wName, dueDate);
                        reminders++;
                    } catch (Exception e) {
                        log.error("[WhatsApp Scheduler] Reminder error for order {}: {}", order.getOrderNumber(), e.getMessage());
                    }
                }
            }

            // Overdue alert: fire when (dueDate + daysAfter) == today
            if (settings.isOverdueAlertEnabled()) {
                LocalDate overdueDate = dueDate.plusDays(settings.getOverdueAlertDaysAfter());
                if (overdueDate.equals(today)) {
                    try {
                        whatsAppNotificationService.sendPaymentOverdue(
                                phone, name, order.getApprovedCreditAmount(), wName, dueDate);
                        overdues++;
                    } catch (Exception e) {
                        log.error("[WhatsApp Scheduler] Overdue error for order {}: {}", order.getOrderNumber(), e.getMessage());
                    }
                }
            }
        }
        log.info("[WhatsApp Scheduler] Done — {} reminder(s), {} overdue alert(s)", reminders, overdues);
    }

    /** Load per-retailer settings or return an object with system defaults if none saved yet. */
    private RetailerNotificationSettings resolveSettings(Wholesaler wholesaler, Retailer retailer) {
        if (wholesaler == null || retailer == null)
            return RetailerNotificationSettings.builder().build(); // all defaults
        return notificationSettingsRepository
                .findByWholesalerAndRetailer(wholesaler, retailer)
                .orElse(RetailerNotificationSettings.builder().build());
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private String resolvePhone(Retailer retailer) {
        if (retailer == null) return null;
        if (retailer.getPhoneContact() != null && !retailer.getPhoneContact().isBlank())
            return retailer.getPhoneContact();
        if (retailer.getUser() != null && retailer.getUser().getPhone() != null)
            return retailer.getUser().getPhone();
        return null;
    }

    private String resolveRetailerName(Retailer retailer) {
        if (retailer == null) return "there";
        if (retailer.getShopName() != null && !retailer.getShopName().isBlank())
            return retailer.getShopName();
        if (retailer.getContactName() != null && !retailer.getContactName().isBlank())
            return retailer.getContactName();
        if (retailer.getUser() != null && retailer.getUser().getName() != null)
            return retailer.getUser().getName();
        return "there";
    }

    private String resolveWholesalerName(Wholesaler wholesaler) {
        if (wholesaler == null) return "your wholesaler";
        return wholesaler.getBusinessName() != null ? wholesaler.getBusinessName() : "your wholesaler";
    }
}
