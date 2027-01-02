
package com.diya.backend.controller;

import com.diya.backend.service.WhatsAppNotificationScheduler;
import com.diya.backend.service.WhatsAppNotificationService;
import com.diya.backend.service.WhatsAppService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/whatsapp")
@RequiredArgsConstructor
public class WhatsAppController {

    private final WhatsAppService whatsappService;
    private final WhatsAppNotificationService whatsAppNotificationService;
    private final WhatsAppNotificationScheduler whatsAppNotificationScheduler;

    /** Generic send — kept for manual testing */
    @PostMapping("/send")
    public String sendMessage(
            @RequestParam String recipient,
            @RequestParam String message) {
        return whatsappService.sendTextMessage(recipient, message);
    }

    /**
     * Test each notification type directly without going through the full business flow.
     * POST /api/whatsapp/test  body: { "type": "otp|order_accepted|order_dispatched|payment_reminder|payment_overdue", "phone": "9xxxxxxxxx" }
     */
    /**
     * Test endpoint — returns the actual Meta API response or error so you can diagnose issues.
     * Errors are NOT swallowed here, unlike the normal notification methods.
     */
    @PostMapping("/test")
    public ResponseEntity<Map<String, Object>> testNotification(@RequestBody Map<String, String> req) {
        String type  = req.getOrDefault("type", "");
        String phone = req.getOrDefault("phone", "");

        if (phone.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "phone is required"));
        }

        // Build message text directly — bypass the silent-catch wrapper so errors bubble up
        String message = switch (type) {
            case "otp" -> "Your Diya OTP is *123456*.\nValid for 5 minutes. Do not share this code with anyone.";
            case "order_accepted" ->
                "*Sri Sai Traders* accepted your order *#TEST-0001* 🎉\n\nTotal: ₹2,350\nPaid: ₹1,000 (CASH)\nCredit: ₹1,350 — due by " + LocalDate.now().plusDays(10);
            case "order_dispatched" ->
                "Your order is on the way 🚚\n\nOrder *#TEST-0001* from *Sri Sai Traders* has been dispatched. Expect delivery today or tomorrow.";
            case "payment_reminder" ->
                "Hi *Ramesh Stores*, a reminder —\n\n₹1,350 is due to *Sri Sai Traders* in 3 days (" + LocalDate.now().plusDays(3) + ").\n\nPay on time to keep your credit in good standing.";
            case "payment_overdue" ->
                "Payment overdue ⚠️\n\n₹1,350 to Sri Sai Traders was due on " + LocalDate.now().minusDays(1) + ". Please pay immediately to avoid disruption to your orders.";
            default -> null;
        };

        if (message == null) {
            return ResponseEntity.badRequest().body(Map.of("success", false,
                    "message", "type must be: otp | order_accepted | order_dispatched | payment_reminder | payment_overdue"));
        }

        // Map type to template name + variables
        String digits = phone.replaceAll("[^0-9]", "");
        if (digits.length() == 10) digits = "91" + digits;

        try {
            String templateName = switch (type) {
                case "otp"               -> "diya_otp";
                case "order_accepted"    -> "diya_order_accepted";
                case "order_dispatched"  -> "diya_order_dispatched";
                case "payment_reminder"  -> "diya_payment_reminder";
                case "payment_overdue"   -> "diya_payment_overdue";
                default -> null;
            };

            List<String> vars = switch (type) {
                case "otp"               -> List.of("123456");
                case "order_accepted"    -> List.of("Sri Sai Traders", "TEST-0001", "2,350", "1,000", "CASH", "1,350", LocalDate.now().plusDays(10).toString());
                case "order_dispatched"  -> List.of("TEST-0001", "Sri Sai Traders");
                case "payment_reminder"  -> List.of("Ramesh Stores", "1,350", "Sri Sai Traders", LocalDate.now().plusDays(3).toString());
                case "payment_overdue"   -> List.of("1,350", "Sri Sai Traders", LocalDate.now().minusDays(1).toString());
                default -> List.of();
            };

            String apiResponse = whatsappService.sendTemplateMessage(digits, templateName, "en", vars);
            return ResponseEntity.ok(Map.of("success", true, "metaResponse", apiResponse));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "error", e.getMessage()));
        }
    }

    /** Manually trigger the daily payment scheduler — useful for testing without waiting for 9 AM. */
    @PostMapping("/trigger-scheduler")
    public ResponseEntity<Map<String, Object>> triggerScheduler() {
        whatsAppNotificationScheduler.runDailyPaymentNotifications();
        return ResponseEntity.ok(Map.of("success", true, "message", "Scheduler ran — check backend logs for results"));
    }
}
