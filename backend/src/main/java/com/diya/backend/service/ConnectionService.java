package com.diya.backend.service;

import com.diya.backend.dto.connection.ConnectionResponseDTO;
import com.diya.backend.entity.Connection;
import com.diya.backend.entity.Retailer;
import com.diya.backend.entity.User;
import com.diya.backend.entity.Wholesaler;
import com.diya.backend.repository.ConnectionRepository;
import com.diya.backend.repository.RetailerRepository;
import com.diya.backend.repository.UserRepository;
import com.diya.backend.repository.WholesalerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ConnectionService {

    private final ConnectionRepository connectionRepository;
    private final WholesalerRepository wholesalerRepository;
    private final RetailerRepository retailerRepository;
    private final UserRepository userRepository;
    private final WhatsAppNotificationService whatsAppNotificationService;

    /* ------------------------ Retailer APIs ------------------------ */

    /**
     * Enterprise Rule (Mode A):
     * Retailer request is ALWAYS PENDING.
     * Wholesaler must approve manually.
     */
    public ConnectionResponseDTO requestConnection(String identifier, UUID wholesalerId) {
        Retailer retailer = resolveRetailer(identifier);

        Wholesaler wholesaler = wholesalerRepository.findById(wholesalerId)
                .orElseThrow(() -> new RuntimeException("Wholesaler not found"));

        Optional<Connection> existingOpt = connectionRepository.findByWholesalerAndRetailer(wholesaler, retailer);

        // ✅ Idempotency:
        // If already exists, just return existing (don't create duplicate requests)
        if (existingOpt.isPresent()) {
            Connection existing = existingOpt.get();

            // If already approved -> return it
            if (existing.getStatus() == Connection.Status.APPROVED) {
                return toDto(existing);
            }

            // If pending -> return it (avoid multiple pending requests)
            if (existing.getStatus() == Connection.Status.PENDING) {
                return toDto(existing);
            }

            // If rejected/blocked -> treat as new request? (Business decision)
            // For B2B: allow re-request by converting back to PENDING
            if (existing.getStatus() == Connection.Status.REJECTED) {
                existing.setStatus(Connection.Status.PENDING);
                existing.setRequestedAt(LocalDateTime.now());
                existing.setRespondedAt(null);
                return toDto(connectionRepository.save(existing));
            }

            if (existing.getStatus() == Connection.Status.BLOCKED) {
                throw new RuntimeException("Connection blocked by wholesaler");
            }

            if (existing.getStatus() == Connection.Status.REMOVED) {
                existing.setStatus(Connection.Status.PENDING);
                existing.setRequestedAt(LocalDateTime.now());
                existing.setRespondedAt(null);
                return toDto(connectionRepository.save(existing));
            }

            return toDto(existing);
        }

        Connection conn = Connection.builder()
                .wholesaler(wholesaler)
                .retailer(retailer)
                .status(Connection.Status.PENDING)
                .requestedAt(LocalDateTime.now())
                .respondedAt(null)
                .build();

        conn = connectionRepository.save(conn);
        return toDto(conn);
    }

    @Transactional(readOnly = true)
    public List<ConnectionResponseDTO> getMyConnections(String identifier) {
        Retailer retailer = resolveRetailer(identifier);

        return connectionRepository.findByRetailerWithWholesalerProfile(retailer)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ConnectionResponseDTO> getApprovedWholesalers(String identifier) {
        Retailer retailer = resolveRetailer(identifier);

        return connectionRepository.findByRetailerAndStatusWithWholesalerProfile(
                retailer, Connection.Status.APPROVED)
                .stream()
                .map(this::toDto)
                .toList();
    }

    /** Wholesaler IDs that have blocked this retailer (hidden from search). */
    public Set<UUID> getBlockedWholesalerIdsForRetailer(String identifier) {
        Retailer retailer = resolveRetailer(identifier);
        return connectionRepository
                .findByRetailerAndStatusOrderByRequestedAtDesc(retailer, Connection.Status.BLOCKED)
                .stream()
                .filter(c -> c.getWholesaler() != null && c.getWholesaler().getId() != null)
                .map(c -> c.getWholesaler().getId())
                .collect(java.util.stream.Collectors.toSet());
    }

    /* ------------------------ Wholesaler APIs ------------------------ */

    public List<ConnectionResponseDTO> getPendingRequestsForWholesaler(String identifier, String authType) {
        Wholesaler wholesaler = resolveWholesaler(identifier, authType);

        return connectionRepository
                .findByWholesalerAndStatusOrderByRequestedAtDesc(wholesaler, Connection.Status.PENDING)
                .stream()
                .map(this::toDto)
                .toList();
    }

    /**
     * Enterprise rule:
     * Wholesaler can only approve/reject pending requests.
     */
    public ConnectionResponseDTO updateConnectionStatus(
            String identifier,
            String authType,
            UUID connectionId,
            Connection.Status newStatus) {
        Wholesaler wholesaler = resolveWholesaler(identifier, authType);

        Connection conn = connectionRepository.findById(connectionId)
                .orElseThrow(() -> new RuntimeException("Connection not found"));

        // ✅ security check
        if (!conn.getWholesaler().getId().equals(wholesaler.getId())) {
            throw new RuntimeException("Access denied");
        }

        // ✅ validate status
        if (newStatus == null) {
            throw new RuntimeException("Status is required");
        }

        // ✅ enforce workflow
        Connection.Status current = conn.getStatus();

        // Only pending requests can be approved/rejected
        if (current != Connection.Status.PENDING) {
            throw new RuntimeException("Only pending requests can be updated");
        }

        if (newStatus != Connection.Status.APPROVED && newStatus != Connection.Status.REJECTED) {
            throw new RuntimeException("Only APPROVED or REJECTED allowed");
        }

        conn.setStatus(newStatus);
        conn.setRespondedAt(LocalDateTime.now());
        conn = connectionRepository.save(conn);

        // WhatsApp notification to retailer
        Retailer retailer = conn.getRetailer();
        String retailerPhone = retailer != null ? retailerPhone(retailer) : null;
        if (retailerPhone != null) {
            String retailerName = retailerDisplayName(retailer);
            String wholesalerName = wholesaler.getBusinessName() != null ? wholesaler.getBusinessName() : "your wholesaler";
            if (newStatus == Connection.Status.APPROVED) {
                whatsAppNotificationService.sendConnectionApproved(retailerPhone, retailerName, wholesalerName);
            }
        }

        return toDto(conn);
    }

    /* ------------------------ Enforcement helper ------------------------ */

    public void ensureRetailerConnectedToWholesaler(Retailer retailer, Wholesaler wholesaler) {
        Connection conn = connectionRepository.findByWholesalerAndRetailer(wholesaler, retailer)
                .orElseThrow(() -> new RuntimeException("No connection with wholesaler"));

        if (conn.getStatus() != Connection.Status.APPROVED) {
            throw new RuntimeException("Connection not approved");
        }
    }

    /* ------------------------ Resolvers ------------------------ */

    private Retailer resolveRetailer(String identifier) {
        User user;
        if (identifier.contains("@")) {
            user = userRepository.findByEmail(identifier)
                    .orElseThrow(() -> new RuntimeException("User not found"));
        } else {
            user = userRepository.findByPhone(identifier)
                    .orElseThrow(() -> new RuntimeException("User not found"));
        }

        return retailerRepository.findByUserId(user.getId())
                .orElseThrow(() -> new RuntimeException("Retailer profile not found"));
    }

    private Wholesaler resolveWholesaler(String identifier, String authType) {
        if ("EMAIL".equalsIgnoreCase(authType)) {
            return wholesalerRepository.findByUserEmail(identifier)
                    .orElseThrow(() -> new RuntimeException("Wholesaler not found"));
        } else {
            return wholesalerRepository.findByUserPhone(identifier)
                    .orElseThrow(() -> new RuntimeException("Wholesaler not found"));
        }
    }

    public List<ConnectionResponseDTO> getAllConnectionsForWholesaler(String identifier, String authType) {
        Wholesaler wholesaler = resolveWholesaler(identifier, authType);

        return connectionRepository
                .findByWholesalerOrderByRequestedAtDesc(wholesaler)
                .stream()
                .filter(c -> c.getStatus() != Connection.Status.REMOVED)
                .map(this::toDto)
                .toList();
    }

    @org.springframework.transaction.annotation.Transactional
    public ConnectionResponseDTO blockRetailer(String identifier, String authType, UUID retailerId) {
        Wholesaler wholesaler = resolveWholesaler(identifier, authType);
        Retailer retailer = retailerRepository.findById(retailerId)
                .orElseThrow(() -> new RuntimeException("Retailer not found"));
        Connection conn = connectionRepository.findByWholesalerAndRetailer(wholesaler, retailer)
                .orElseThrow(() -> new RuntimeException("No connection"));
        if (conn.getStatus() != Connection.Status.APPROVED) {
            throw new RuntimeException("Only an active retailer can be blocked");
        }
        conn.setStatus(Connection.Status.BLOCKED);
        conn.setRespondedAt(LocalDateTime.now());
        return toDto(connectionRepository.save(conn));
    }

    @org.springframework.transaction.annotation.Transactional
    public ConnectionResponseDTO unblockRetailer(String identifier, String authType, UUID retailerId) {
        Wholesaler wholesaler = resolveWholesaler(identifier, authType);
        Retailer retailer = retailerRepository.findById(retailerId)
                .orElseThrow(() -> new RuntimeException("Retailer not found"));
        Connection conn = connectionRepository.findByWholesalerAndRetailer(wholesaler, retailer)
                .orElseThrow(() -> new RuntimeException("No connection"));
        if (conn.getStatus() != Connection.Status.BLOCKED) {
            throw new RuntimeException("Retailer is not blocked");
        }
        conn.setStatus(Connection.Status.APPROVED);
        conn.setRespondedAt(LocalDateTime.now());
        return toDto(connectionRepository.save(conn));
    }

    @org.springframework.transaction.annotation.Transactional
    public ConnectionResponseDTO removeRetailer(String identifier, String authType, UUID retailerId) {
        Wholesaler wholesaler = resolveWholesaler(identifier, authType);
        Retailer retailer = retailerRepository.findById(retailerId)
                .orElseThrow(() -> new RuntimeException("Retailer not found"));
        Connection conn = connectionRepository.findByWholesalerAndRetailer(wholesaler, retailer)
                .orElseThrow(() -> new RuntimeException("No connection"));
        if (conn.getStatus() != Connection.Status.APPROVED && conn.getStatus() != Connection.Status.BLOCKED) {
            throw new RuntimeException("Only active or blocked retailers can be removed from the list");
        }
        conn.setStatus(Connection.Status.REMOVED);
        conn.setRespondedAt(LocalDateTime.now());
        return toDto(connectionRepository.save(conn));
    }

    private ConnectionResponseDTO toDto(Connection c) {
        Wholesaler w = c.getWholesaler();
        Retailer r = c.getRetailer();

        return ConnectionResponseDTO.builder()
                .id(c.getId())
                .wholesalerId(w != null ? w.getId() : null)
                .retailerId(r != null ? r.getId() : null)
                .status(c.getStatus())
                .requestedAt(c.getRequestedAt())
                .respondedAt(c.getRespondedAt())

                // wholesaler preview (for retailer)
                .wholesalerBusinessName(w != null ? w.getBusinessName() : null)
                .wholesalerHandle(w != null ? w.getHandle() : null)
                .wholesalerCity(w != null ? emptyToNull(w.getCity()) : null)
                .wholesalerState(w != null ? emptyToNull(w.getState()) : null)
                .wholesalerPincode(w != null ? emptyToNull(w.getPincode()) : null)
                .wholesalerPhone(w != null && w.getUser() != null ? emptyToNull(w.getUser().getPhone()) : null)
                .wholesalerLogoUrl(w != null ? emptyToNull(w.getLogoUrl()) : null)
                .wholesalerAvatarUrl(resolveWholesalerAvatarUrl(w))

                // retailer preview (for wholesaler)
                .retailerBusinessName(r != null ? emptyToNull(r.getShopName()) : null)
                .retailerProprietorName(r != null ? proprietorPreview(r) : null)
                .retailerCity(r != null ? emptyToNull(r.getCity()) : null)
                .retailerRegion(r != null ? emptyToNull(r.getRegion()) : null)
                .retailerState(r != null ? emptyToNull(r.getState()) : null)
                .retailerPhone(r != null ? emptyToNull(r.getPhoneContact()) : null)
                .build();
    }

    /** User profile photo (settings) preferred; business logo as fallback. */
    private static String resolveWholesalerAvatarUrl(Wholesaler w) {
        if (w == null) {
            return null;
        }
        if (w.getUser() != null) {
            String avatar = emptyToNull(w.getUser().getAvatarUrl());
            if (avatar != null) {
                return avatar;
            }
        }
        return emptyToNull(w.getLogoUrl());
    }

    private static String retailerPhone(Retailer r) {
        if (r.getPhoneContact() != null && !r.getPhoneContact().isBlank()) return r.getPhoneContact();
        if (r.getUser() != null && r.getUser().getPhone() != null) return r.getUser().getPhone();
        return null;
    }

    private static String retailerDisplayName(Retailer r) {
        if (r.getShopName() != null && !r.getShopName().isBlank()) return r.getShopName();
        if (r.getContactName() != null && !r.getContactName().isBlank()) return r.getContactName();
        if (r.getUser() != null && r.getUser().getName() != null) return r.getUser().getName();
        return "there";
    }

    private static String emptyToNull(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    /** Display name for search / cards: linked user, else contact name. */
    private static String proprietorPreview(Retailer r) {
        if (r.getUser() != null) {
            String n = r.getUser().getName();
            if (n != null && !n.trim().isEmpty()) {
                return n.trim();
            }
        }
        if (r.getContactName() != null && !r.getContactName().trim().isEmpty()) {
            return r.getContactName().trim();
        }
        return null;
    }
}