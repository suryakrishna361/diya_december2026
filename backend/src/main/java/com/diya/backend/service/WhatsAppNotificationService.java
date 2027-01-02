package com.diya.backend.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Business-level WhatsApp notifications for retailers.
 * Uses Meta-approved message templates — the only reliable way to send
 * business-initiated messages (not dependent on the 24-hour customer window).
 *
 * Template names are configured in application.properties under whatsapp.template.*
 * Each method catches its own exceptions so a failure never breaks the caller's transaction.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WhatsAppNotificationService {

    private final WhatsAppService whatsAppService;

    @Value("${whatsapp.template.otp:diya_otp}")
    private String tplOtp;

    @Value("${whatsapp.template.order-accepted:diya_order_accepted}")
    private String tplOrderAccepted;

    @Value("${whatsapp.template.order-dispatched:diya_order_dispatched}")
    private String tplOrderDispatched;

    @Value("${whatsapp.template.payment-reminder:diya_payment_reminder}")
    private String tplPaymentReminder;

    @Value("${whatsapp.template.payment-overdue:diya_payment_overdue}")
    private String tplPaymentOverdue;

    @Value("${whatsapp.template.payment-request:diya_payment_request}")
    private String tplPaymentRequest;

    @Value("${whatsapp.template.connection-approved:diya_connection_approved}")
    private String tplConnectionApproved;

    @Value("${whatsapp.template.order-rejected:diya_order_rejected}")
    private String tplOrderRejected;

    @Value("${whatsapp.template.language:en}")
    private String lang;

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("d MMM yyyy");

    // ── 1. OTP ────────────────────────────────────────────────────────────────
    public void sendOtp(String phone, String otp) {
        String text = "Your Diya OTP is *" + otp + "*. Valid for 5 minutes. Do not share with anyone.";
        send(phone, tplOtp, List.of(otp), text, "OTP");
    }

    // ── 2. Order Accepted ─────────────────────────────────────────────────────
    public void sendOrderAccepted(
            String phone, String orderNumber, String wholesalerName,
            BigDecimal total, BigDecimal paidNow, String paymentMode,
            BigDecimal creditAmount, LocalDateTime dueDate) {

        String paid   = paidNow != null && paidNow.compareTo(BigDecimal.ZERO) > 0 ? fmt(paidNow) : "0";
        String mode   = paymentMode != null ? paymentMode : "CASH";
        String credit = creditAmount != null ? fmt(creditAmount) : "0";
        String due    = dueDate != null ? dueDate.format(DATE_FMT) : "-";

        String text = wholesalerName + " accepted your order #" + orderNumber + " 🎉\n\n"
                + "Total: ₹" + fmt(total) + "\n"
                + "Paid: ₹" + paid + " (" + mode + ")\n"
                + "Credit: ₹" + credit + " — due by " + due;

        send(phone, tplOrderAccepted, List.of(wholesalerName, orderNumber, fmt(total), paid, mode, credit, due),
                text, "ORDER_ACCEPTED:" + orderNumber);
    }

    // ── 3. Order Dispatched ───────────────────────────────────────────────────
    public void sendOrderDispatched(String phone, String orderNumber, String wholesalerName) {
        String text = "Your order #" + orderNumber + " from " + wholesalerName
                + " has been dispatched. Expect delivery today or tomorrow 🚚";
        send(phone, tplOrderDispatched, List.of(orderNumber, wholesalerName), text, "ORDER_DISPATCHED:" + orderNumber);
    }

    // ── 4. Payment Due Reminder ───────────────────────────────────────────────
    public void sendPaymentDueReminder(
            String phone, String retailerName, BigDecimal amount,
            String wholesalerName, LocalDate dueDate) {

        String text = "Hi " + retailerName + ", ₹" + fmt(amount) + " is due to " + wholesalerName
                + " on " + dueDate.format(DATE_FMT) + ". Pay on time to keep your credit in good standing.";
        send(phone, tplPaymentReminder, List.of(retailerName, fmt(amount), wholesalerName, dueDate.format(DATE_FMT)),
                text, "PAYMENT_REMINDER:" + phone);
    }

    // ── 5. Payment Overdue ────────────────────────────────────────────────────
    public void sendPaymentOverdue(
            String phone, String retailerName, BigDecimal amount,
            String wholesalerName, LocalDate dueDate) {

        String text = "⚠️ Payment overdue\n\n₹" + fmt(amount) + " to " + wholesalerName
                + " was due on " + dueDate.format(DATE_FMT) + ". Please pay immediately.";
        send(phone, tplPaymentOverdue, List.of(fmt(amount), wholesalerName, dueDate.format(DATE_FMT)),
                text, "PAYMENT_OVERDUE:" + phone);
    }

    // ── 6. Payment Request ────────────────────────────────────────────────────
    public void sendPaymentRequest(
            String phone, String retailerName, BigDecimal amount, String wholesalerName) {

        String text = "Hi " + retailerName + ", " + wholesalerName + " has requested a payment of ₹"
                + fmt(amount) + ". Please arrange payment at the earliest.";
        send(phone, tplPaymentRequest, List.of(retailerName, wholesalerName, fmt(amount)),
                text, "PAYMENT_REQUEST:" + phone);
    }

    // ── 7. Connection Approved ────────────────────────────────────────────────
    public void sendConnectionApproved(String phone, String retailerName, String wholesalerName) {
        String text = "Good news " + retailerName + "! " + wholesalerName
                + " approved your connection. Open Diya to browse their catalog and place your first order.";
        send(phone, tplConnectionApproved, List.of(retailerName, wholesalerName),
                text, "CONNECTION_APPROVED:" + phone);
    }

    // ── 8. Order Rejected ─────────────────────────────────────────────────────
    public void sendOrderRejected(String phone, String orderNumber, String wholesalerName) {
        String text = "Your order #" + orderNumber + " was not accepted by " + wholesalerName
                + ". Please contact them or place a revised order on Diya.";
        send(phone, tplOrderRejected, List.of(orderNumber, wholesalerName),
                text, "ORDER_REJECTED:" + orderNumber);
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    /**
     * Try template first (works without 24h window, proper production approach).
     * If template is not approved yet, fall back to plain text (requires the retailer
     * to have messaged the business number in the last 24h).
     */
    private void send(String rawPhone, String templateName, List<String> variables,
                      String fallbackText, String context) {
        if (rawPhone == null || rawPhone.isBlank()) {
            log.warn("[WhatsApp] Skipping {} — no phone number", context);
            return;
        }
        String phone = normalizePhone(rawPhone);
        try {
            whatsAppService.sendTemplateMessage(phone, templateName, lang, variables);
            log.info("[WhatsApp] ✅ Template '{}' sent for {}", templateName, context);
        } catch (Exception templateEx) {
            log.warn("[WhatsApp] Template '{}' failed ({}), falling back to text for {}",
                    templateName, templateEx.getMessage(), context);
            try {
                whatsAppService.sendTextMessage(phone, fallbackText);
                log.info("[WhatsApp] ✅ Text fallback sent for {}", context);
            } catch (Exception textEx) {
                log.error("[WhatsApp] ❌ Both template and text failed for {}: {}", context, textEx.getMessage());
            }
        }
    }

    private String normalizePhone(String phone) {
        String digits = phone.replaceAll("[^0-9]", "");
        if (digits.startsWith("91") && digits.length() == 12) return digits;
        if (digits.length() == 10) return "91" + digits;
        return digits;
    }

    private String fmt(BigDecimal amount) {
        if (amount == null) return "0";
        return String.format("%,d", amount.longValue());
    }
}
