package com.diya.backend.controller;

import com.diya.backend.entity.Connection;
import com.diya.backend.entity.Retailer;
import com.diya.backend.entity.RetailerNotificationSettings;
import com.diya.backend.entity.User;
import com.diya.backend.entity.Wholesaler;
import com.diya.backend.dto.retailer.RetailerCreditSummaryDTO;
import com.diya.backend.repository.ConnectionRepository;
import com.diya.backend.repository.RetailerNotificationSettingsRepository;
import com.diya.backend.repository.RetailerRepository;
import com.diya.backend.repository.UserRepository;
import com.diya.backend.repository.WholesalerRepository;
import com.diya.backend.service.ConnectionService;
import com.diya.backend.service.KhatabookService;
import com.diya.backend.service.WhatsAppNotificationService;
import com.diya.backend.util.RegionCatalog;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/wholesaler/retailers")
@RequiredArgsConstructor
public class WholesalerRetailerController {

    private final UserRepository userRepository;
    private final WholesalerRepository wholesalerRepository;
    private final RetailerRepository retailerRepository;
    private final ConnectionRepository connectionRepository;
    private final KhatabookService khatabookService;
    private final ConnectionService connectionService;
    private final WhatsAppNotificationService whatsAppNotificationService;
    private final RetailerNotificationSettingsRepository notificationSettingsRepository;

    private static String getAuthType(Authentication auth) {
        return auth.getName().contains("@") ? "EMAIL" : "PHONE";
    }

    /**
     * GET /api/wholesaler/retailers — list all retailers for the logged-in wholesaler.
     * Returns retailers linked via APPROVED connections (created by wholesaler or approved connection requests).
     */
    @GetMapping
    public ResponseEntity<?> getRetailers() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();

        User user = identifier.contains("@")
                ? userRepository.findByEmail(identifier).orElse(null)
                : userRepository.findByPhone(identifier).orElse(null);
        if (user == null || user.getRole() != User.Role.WHOLESALER) {
            return ResponseEntity.status(403).body(Map.of("message", "Only wholesalers can list retailers"));
        }

        Wholesaler wholesaler = wholesalerRepository.findByUserId(user.getId()).orElse(null);
        if (wholesaler == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Wholesaler profile not found"));
        }

        List<Connection> connections = connectionRepository.findByWholesalerAndStatusInOrderByRequestedAtDesc(
                wholesaler, List.of(Connection.Status.APPROVED, Connection.Status.BLOCKED));
        List<Map<String, Object>> result = connections.stream()
                .map(conn -> {
                    Retailer r = conn.getRetailer();
                    String name = r.getUser() != null && r.getUser().getName() != null
                            ? r.getUser().getName()
                            : (r.getContactName() != null && !r.getContactName().isBlank()
                                    ? r.getContactName().trim()
                                    : (r.getShopName() != null ? r.getShopName() : "Retailer"));
                    Map<String, Object> m = new HashMap<>();
                    m.put("id", r.getId());
                    m.put("retailerId", r.getId());
                    m.put("name", name);
                    m.put("retailerBusinessName", name);
                    m.put("shopName", r.getShopName());
                    m.put("contactName", r.getContactName());
                    m.put("phone", r.getPhoneContact());
                    m.put("retailerPhone", r.getPhoneContact());
                    m.put("location", r.getRegion() != null && !r.getRegion().isBlank()
                            ? r.getRegion()
                            : (r.getCity() != null ? r.getCity() : ""));
                    m.put("retailerCity", r.getCity());
                    m.put("region", r.getRegion());
                    m.put("connectionStatus", conn.getStatus().name());
                    return m;
                })
                .toList();

        return ResponseEntity.ok(result);
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> createRetailer(@RequestBody Map<String, Object> body) {
        Map<String, Object> resp = new HashMap<>();

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();

        User user = identifier.contains("@")
                ? userRepository.findByEmail(identifier).orElse(null)
                : userRepository.findByPhone(identifier).orElse(null);
        if (user == null || user.getRole() != User.Role.WHOLESALER) {
            resp.put("success", false);
            resp.put("message", "Only wholesalers can create retailers");
            return ResponseEntity.status(403).body(resp);
        }

        Wholesaler wholesaler = wholesalerRepository.findByUserId(user.getId()).orElse(null);
        if (wholesaler == null) {
            resp.put("success", false);
            resp.put("message", "Wholesaler profile not found");
            return ResponseEntity.badRequest().body(resp);
        }

        String retailerName = (String) body.getOrDefault("retailerName", "");
        String phone = (String) body.getOrDefault("phone", "");
        String shopName = (String) body.getOrDefault("shopName", "");
        retailerName = retailerName == null ? "" : retailerName.trim();
        shopName = shopName == null ? "" : shopName.trim();
        String address = (String) body.getOrDefault("address", "");
        String gstNumber = (String) body.getOrDefault("gstNumber", "");
        Object creditLimitRaw = body.get("creditLimit");
        String notes = (String) body.getOrDefault("notes", "");
        String cityRaw = (String) body.getOrDefault("city", "");
        String stateRaw = (String) body.getOrDefault("state", "");
        String pincodeRaw = (String) body.getOrDefault("pincode", "");
        String region;
        try {
            region = RegionCatalog.requireValidRetailerRegion((String) body.getOrDefault("region", ""));
        } catch (RuntimeException ex) {
            resp.put("success", false);
            resp.put("message", ex.getMessage());
            return ResponseEntity.badRequest().body(resp);
        }

        if (retailerName == null || retailerName.isBlank()
                || phone == null || phone.isBlank()
                || shopName == null || shopName.isBlank()) {
            resp.put("success", false);
            resp.put("message", "Retailer name, phone and shop name are required");
            return ResponseEntity.badRequest().body(resp);
        }

        String contactName = retailerName.trim();
        String city = cityRaw != null && !cityRaw.isBlank() ? cityRaw.trim() : region;
        String state = stateRaw != null && !stateRaw.isBlank() ? stateRaw.trim() : "Not Provided";
        String pincodeDigits = pincodeRaw != null ? pincodeRaw.replaceAll("\\D", "") : "";
        String pincode = pincodeDigits.length() == 6 ? pincodeDigits : null;

        phone = phone.trim();
        // Enforce global phone uniqueness across User and Retailer
        if (userRepository.existsByPhone(phone) || retailerRepository.findByPhoneContact(phone).isPresent()) {
            return ResponseEntity.status(409).body(Map.of(
                    "success", false,
                    "message", "Retailer already exists"
            ));
        }

        String gst = gstNumber != null ? gstNumber.trim().toUpperCase() : "";
        if (!gst.isBlank()) {
            // Duplicate GSTIN check (best-effort). Format is validated on frontend; backend just ensures uniqueness.
            if (retailerRepository.existsByGstNumber(gst)) {
                return ResponseEntity.status(409).body(Map.of(
                        "success", false,
                        "message", "Retailer already exists"
                ));
            }
        }

        BigDecimal creditLimit = null;
        if (creditLimitRaw instanceof Number) {
            creditLimit = BigDecimal.valueOf(((Number) creditLimitRaw).doubleValue());
        }

        final Retailer retailerToSave = Retailer.builder()
                .user(null)
                .contactName(contactName)
                .shopName(shopName)
                .address(address != null ? address.trim() : "")
                .city(city)
                .pincode(pincode)
                .region(region)
                .state(state)
                .phoneContact(phone)
                .isActive(true)
                .accountStatus(Retailer.AccountStatus.CREATED_BY_WHOLESALER)
                .gstNumber(gst)
                .creditLimit(creditLimit)
                .notes(notes != null ? notes.trim() : "")
                .build();

        Retailer retailer = retailerRepository.save(retailerToSave);

        // Create or update connection between this wholesaler and retailer, mark as
        // APPROVED
        Connection connection = connectionRepository.findByWholesalerAndRetailer(wholesaler, retailer)
                .orElseGet(() -> Connection.builder()
                        .wholesaler(wholesaler)
                        .retailer(retailer)
                        .build());
        connection.setStatus(Connection.Status.APPROVED);
        connectionRepository.save(connection);

        resp.put("success", true);
        resp.put("message", "Retailer invited successfully");
        resp.put("retailerId", retailer.getId());
        return ResponseEntity.ok(resp);
    }

    // ==========================================================
    // Search connected retailers for this wholesaler (autocomplete)
    // - If query is empty or missing -> return ALL connected retailers
    // - If query is present         -> filter by name / shop / phone (case-insensitive)
    // ==========================================================
    @GetMapping("/search")
    public ResponseEntity<?> searchRetailers(@RequestParam(value = "query", required = false) String query) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();

        User user = identifier.contains("@")
                ? userRepository.findByEmail(identifier).orElse(null)
                : userRepository.findByPhone(identifier).orElse(null);
        if (user == null || user.getRole() != User.Role.WHOLESALER) {
            return ResponseEntity.status(403).body(Map.of("message", "Only wholesalers can search retailers"));
        }

        Wholesaler wholesaler = wholesalerRepository.findByUserId(user.getId()).orElse(null);
        if (wholesaler == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Wholesaler profile not found"));
        }

        String q = query == null ? "" : query.trim().toLowerCase();

        // Start from all APPROVED connections so we include:
        // 1) Retailers created by wholesaler
        // 2) Self-signup retailers connected to this wholesaler
        List<Connection> connections = connectionRepository.findByWholesalerAndStatusInOrderByRequestedAtDesc(
                wholesaler, List.of(Connection.Status.APPROVED, Connection.Status.BLOCKED));

        List<Map<String, Object>> all = connections.stream()
                .map(conn -> {
                    Retailer r = conn.getRetailer();
                    String retailerName = r.getUser() != null && r.getUser().getName() != null
                            ? r.getUser().getName()
                            : (r.getContactName() != null && !r.getContactName().isBlank()
                                    ? r.getContactName().trim()
                                    : (r.getShopName() != null ? r.getShopName() : "Retailer"));
                    String shopName = r.getShopName() != null ? r.getShopName() : retailerName;
                    String city = r.getCity() != null ? r.getCity() : "";
                    String state = r.getState() != null ? r.getState() : "";
                    String reg = r.getRegion() != null ? r.getRegion().trim() : "";
                    String location = !reg.isEmpty()
                            ? reg
                            : (city + (city.isEmpty() || state.isEmpty() ? "" : " – ") + state).trim();
                    String phone = r.getPhoneContact() != null ? r.getPhoneContact() : "";

                    Map<String, Object> m = new HashMap<>();
                    m.put("id", r.getId());
                    m.put("name", retailerName);
                    m.put("shopName", shopName);
                    m.put("location", location);
                    m.put("phone", phone);
                    return m;
                })
                .toList();

        // If no query -> return all connected retailers (up to 50 for safety)
        if (q.isEmpty()) {
            return ResponseEntity.ok(all.stream().limit(50).toList());
        }

        // Filter by name / shopName / phone (case-insensitive)
        List<Map<String, Object>> filtered = all.stream()
                .filter(m -> {
                    String name = String.valueOf(m.getOrDefault("name", "")).toLowerCase();
                    String shop = String.valueOf(m.getOrDefault("shopName", "")).toLowerCase();
                    String phone = String.valueOf(m.getOrDefault("phone", "")).toLowerCase();
                    return name.contains(q) || shop.contains(q) || phone.contains(q);
                })
                .limit(20)
                .toList();

        return ResponseEntity.ok(filtered);
    }

    /**
     * GET /api/wholesaler/retailers/{retailerId}/credit-summary
     */
    @GetMapping("/{retailerId}/credit-summary")
    public ResponseEntity<?> getCreditSummary(@PathVariable UUID retailerId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        User user = identifier.contains("@")
                ? userRepository.findByEmail(identifier).orElse(null)
                : userRepository.findByPhone(identifier).orElse(null);
        if (user == null || user.getRole() != User.Role.WHOLESALER) {
            return ResponseEntity.status(403).body(Map.of("message", "Only wholesalers can view credit summary"));
        }
        Wholesaler wholesaler = wholesalerRepository.findByUserId(user.getId()).orElse(null);
        if (wholesaler == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Wholesaler profile not found"));
        }
        try {
            RetailerCreditSummaryDTO dto = khatabookService.getRetailerCreditSummary(wholesaler.getId(), retailerId);
            return ResponseEntity.ok(dto);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage() != null ? e.getMessage() : "Failed"));
        }
    }

    /**
     * PATCH /api/wholesaler/retailers/{retailerId}/credit-limit
     * Body: { "creditLimit": 150000 } or { "creditLimit": null } to clear.
     */
    @PatchMapping("/{retailerId}/credit-limit")
    public ResponseEntity<Map<String, Object>> patchCreditLimit(
            @PathVariable UUID retailerId,
            @RequestBody Map<String, Object> body) {
        Map<String, Object> resp = new HashMap<>();
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        User user = identifier.contains("@")
                ? userRepository.findByEmail(identifier).orElse(null)
                : userRepository.findByPhone(identifier).orElse(null);
        if (user == null || user.getRole() != User.Role.WHOLESALER) {
            resp.put("success", false);
            resp.put("message", "Only wholesalers can update credit limit");
            return ResponseEntity.status(403).body(resp);
        }
        Wholesaler wholesaler = wholesalerRepository.findByUserId(user.getId()).orElse(null);
        if (wholesaler == null) {
            resp.put("success", false);
            resp.put("message", "Wholesaler profile not found");
            return ResponseEntity.badRequest().body(resp);
        }
        Retailer retailer = retailerRepository.findById(retailerId).orElse(null);
        if (retailer == null) {
            resp.put("success", false);
            resp.put("message", "Retailer not found");
            return ResponseEntity.badRequest().body(resp);
        }
        Optional<Connection> conn = connectionRepository.findByWholesalerAndRetailer(wholesaler, retailer);
        Connection.Status st = conn.map(Connection::getStatus).orElse(null);
        if (conn.isEmpty() || (st != Connection.Status.APPROVED && st != Connection.Status.BLOCKED)) {
            resp.put("success", false);
            resp.put("message", "Retailer is not connected to your business");
            return ResponseEntity.status(403).body(resp);
        }

        Object raw = body != null ? body.get("creditLimit") : null;
        BigDecimal limit;
        if (raw == null) {
            limit = null;
        } else if (raw instanceof Number) {
            limit = BigDecimal.valueOf(((Number) raw).doubleValue());
            if (limit.compareTo(BigDecimal.ZERO) < 0) {
                resp.put("success", false);
                resp.put("message", "creditLimit cannot be negative");
                return ResponseEntity.badRequest().body(resp);
            }
        } else {
            resp.put("success", false);
            resp.put("message", "creditLimit must be a number or null");
            return ResponseEntity.badRequest().body(resp);
        }

        retailer.setCreditLimit(limit);
        retailerRepository.save(retailer);
        resp.put("success", true);
        resp.put("creditLimit", limit);
        return ResponseEntity.ok(resp);
    }

    @PatchMapping("/{retailerId}/gst-number")
    public ResponseEntity<Map<String, Object>> patchRetailerGstNumber(
            @PathVariable UUID retailerId,
            @RequestBody Map<String, Object> body) {
        Map<String, Object> resp = new HashMap<>();
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        User user = identifier.contains("@")
                ? userRepository.findByEmail(identifier).orElse(null)
                : userRepository.findByPhone(identifier).orElse(null);
        if (user == null || user.getRole() != User.Role.WHOLESALER) {
            resp.put("success", false);
            resp.put("message", "Only wholesalers can update retailer GST number");
            return ResponseEntity.status(403).body(resp);
        }
        Wholesaler wholesaler = wholesalerRepository.findByUserId(user.getId()).orElse(null);
        if (wholesaler == null) {
            resp.put("success", false);
            resp.put("message", "Wholesaler profile not found");
            return ResponseEntity.badRequest().body(resp);
        }
        Retailer retailer = retailerRepository.findById(retailerId).orElse(null);
        if (retailer == null) {
            resp.put("success", false);
            resp.put("message", "Retailer not found");
            return ResponseEntity.badRequest().body(resp);
        }
        String gst = body != null ? (String) body.getOrDefault("gstNumber", null) : null;
        retailer.setGstNumber(gst != null ? gst.trim().toUpperCase() : null);
        retailerRepository.save(retailer);
        resp.put("success", true);
        resp.put("gstNumber", retailer.getGstNumber());
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/{retailerId}/block")
    public ResponseEntity<?> blockRetailer(@PathVariable UUID retailerId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        try {
            return ResponseEntity.ok(connectionService.blockRetailer(auth.getName(), getAuthType(auth), retailerId));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage() != null ? e.getMessage() : "Failed"));
        }
    }

    @PostMapping("/{retailerId}/unblock")
    public ResponseEntity<?> unblockRetailer(@PathVariable UUID retailerId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        try {
            return ResponseEntity.ok(connectionService.unblockRetailer(auth.getName(), getAuthType(auth), retailerId));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage() != null ? e.getMessage() : "Failed"));
        }
    }

    @PostMapping("/{retailerId}/remove-from-list")
    public ResponseEntity<?> removeRetailerFromList(@PathVariable UUID retailerId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        try {
            return ResponseEntity.ok(connectionService.removeRetailer(auth.getName(), getAuthType(auth), retailerId));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage() != null ? e.getMessage() : "Failed"));
        }
    }

    /**
     * GET /api/wholesaler/retailers/{retailerId}/notification-settings
     * Returns current WhatsApp notification settings for this retailer.
     * If no custom settings exist, returns the system defaults.
     */
    @GetMapping("/{retailerId}/notification-settings")
    public ResponseEntity<Map<String, Object>> getNotificationSettings(@PathVariable UUID retailerId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        try {
            Wholesaler wholesaler = identifier.contains("@")
                    ? wholesalerRepository.findByUserEmail(identifier).orElseThrow(() -> new RuntimeException("Wholesaler not found"))
                    : wholesalerRepository.findByUserPhone(identifier).orElseThrow(() -> new RuntimeException("Wholesaler not found"));

            Retailer retailer = retailerRepository.findById(retailerId)
                    .orElseThrow(() -> new RuntimeException("Retailer not found"));

            RetailerNotificationSettings s = notificationSettingsRepository
                    .findByWholesalerAndRetailer(wholesaler, retailer)
                    .orElse(null);

            // Return settings or defaults if no row yet
            Map<String, Object> result = new java.util.LinkedHashMap<>();
            result.put("paymentReminderEnabled",    s != null ? s.isPaymentReminderEnabled() : true);
            result.put("paymentReminderDaysBefore", s != null ? s.getPaymentReminderDaysBefore() : 3);
            result.put("overdueAlertEnabled",       s != null ? s.isOverdueAlertEnabled() : true);
            result.put("overdueAlertDaysAfter",     s != null ? s.getOverdueAlertDaysAfter() : 1);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage() != null ? e.getMessage() : "Failed"));
        }
    }

    /**
     * PUT /api/wholesaler/retailers/{retailerId}/notification-settings
     * Upserts WhatsApp notification settings for this retailer.
     * Body: { paymentReminderEnabled, paymentReminderDaysBefore, overdueAlertEnabled, overdueAlertDaysAfter }
     */
    @PutMapping("/{retailerId}/notification-settings")
    public ResponseEntity<Map<String, Object>> updateNotificationSettings(
            @PathVariable UUID retailerId,
            @RequestBody Map<String, Object> body) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        try {
            Wholesaler wholesaler = identifier.contains("@")
                    ? wholesalerRepository.findByUserEmail(identifier).orElseThrow(() -> new RuntimeException("Wholesaler not found"))
                    : wholesalerRepository.findByUserPhone(identifier).orElseThrow(() -> new RuntimeException("Wholesaler not found"));

            Retailer retailer = retailerRepository.findById(retailerId)
                    .orElseThrow(() -> new RuntimeException("Retailer not found"));

            RetailerNotificationSettings s = notificationSettingsRepository
                    .findByWholesalerAndRetailer(wholesaler, retailer)
                    .orElse(RetailerNotificationSettings.builder()
                            .wholesaler(wholesaler).retailer(retailer).build());

            if (body.containsKey("paymentReminderEnabled"))
                s.setPaymentReminderEnabled(Boolean.TRUE.equals(body.get("paymentReminderEnabled")));
            if (body.containsKey("paymentReminderDaysBefore")) {
                int days = Integer.parseInt(body.get("paymentReminderDaysBefore").toString());
                s.setPaymentReminderDaysBefore(Math.max(1, Math.min(14, days)));
            }
            if (body.containsKey("overdueAlertEnabled"))
                s.setOverdueAlertEnabled(Boolean.TRUE.equals(body.get("overdueAlertEnabled")));
            if (body.containsKey("overdueAlertDaysAfter")) {
                int days = Integer.parseInt(body.get("overdueAlertDaysAfter").toString());
                s.setOverdueAlertDaysAfter(Math.max(0, Math.min(7, days)));
            }

            notificationSettingsRepository.save(s);
            return ResponseEntity.ok(Map.of("success", true));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage() != null ? e.getMessage() : "Failed"));
        }
    }

    /**
     * POST /api/wholesaler/retailers/{retailerId}/request-payment-whatsapp
     * Sends a WhatsApp payment request message to the retailer.
     * Body: { "outstandingAmount": 1350.00 }
     */
    @PostMapping("/{retailerId}/request-payment-whatsapp")
    public ResponseEntity<Map<String, Object>> requestPaymentViaWhatsApp(
            @PathVariable UUID retailerId,
            @RequestBody(required = false) Map<String, Object> body) {

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();

        try {
            Wholesaler wholesaler = identifier.contains("@")
                    ? wholesalerRepository.findByUserEmail(identifier)
                            .orElseThrow(() -> new RuntimeException("Wholesaler not found"))
                    : wholesalerRepository.findByUserPhone(identifier)
                            .orElseThrow(() -> new RuntimeException("Wholesaler not found"));

            Retailer retailer = retailerRepository.findById(retailerId)
                    .orElseThrow(() -> new RuntimeException("Retailer not found"));

            String phone = retailer.getPhoneContact();
            if (phone == null && retailer.getUser() != null)
                phone = retailer.getUser().getPhone();
            if (phone == null || phone.isBlank())
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Retailer has no phone number on file"));

            String retailerName = retailer.getShopName() != null ? retailer.getShopName()
                    : (retailer.getContactName() != null ? retailer.getContactName() : "there");

            BigDecimal amount = BigDecimal.ZERO;
            if (body != null && body.get("outstandingAmount") != null) {
                amount = new BigDecimal(body.get("outstandingAmount").toString());
            }

            whatsAppNotificationService.sendPaymentRequest(
                    phone, retailerName, amount, wholesaler.getBusinessName());

            return ResponseEntity.ok(Map.of("success", true,
                    "message", "Payment request sent to " + retailerName + " (" + phone + ")"));

        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("success", false,
                    "message", e.getMessage() != null ? e.getMessage() : "Failed to send"));
        }
    }
}
