package com.diya.backend.controller;

import com.diya.backend.dto.order.OrderListItemDTO;
import com.diya.backend.dto.order.WholesalerOrderDetailDTO;
import com.diya.backend.dto.order.WholesalerOrderAcceptRequest;
import com.diya.backend.dto.order.WholesalerOrderEditRequest;
import com.diya.backend.dto.order.WholesalerOrderCreditPatchRequest;
import com.diya.backend.dto.order.WholesalerCreateOrderRequest;
import com.diya.backend.dto.order.PreviousDueDTO;
import com.diya.backend.entity.Order;
import com.diya.backend.service.OrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/wholesaler/orders")
@RequiredArgsConstructor
public class WholesalerOrderController {

    private final OrderService orderService;

    // ✅ Fetch wholesaler’s orders (incoming + filters)
    @GetMapping
    public ResponseEntity<List<OrderListItemDTO>> getOrdersForWholesaler(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String dateRange,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) UUID retailerId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        String authType = identifier.contains("@") ? "EMAIL" : "PHONE";

        List<OrderListItemDTO> list = orderService.getOrdersForWholesaler(identifier, authType, status, search,
                dateRange, region, retailerId, page, size);

        return ResponseEntity.ok(list);
    }

    // ✅ Create order directly from wholesaler dashboard
    @PostMapping
    public ResponseEntity<?> createOrder(@RequestBody WholesalerCreateOrderRequest req) {
        try {
            String identifier = SecurityContextHolder.getContext().getAuthentication().getName();
            Order order = orderService.createOrderForWholesaler(identifier, req);
            java.util.Map<String, Object> resp = new java.util.HashMap<>();
            resp.put("success", true);
            resp.put("orderId", order.getId());
            resp.put("orderNumber", order.getOrderNumber());
            return ResponseEntity.ok(resp);
        } catch (RuntimeException e) {
            java.util.Map<String, Object> errorResponse = new java.util.HashMap<>();
            errorResponse.put("success", false);
            errorResponse.put("message", e.getMessage() != null ? e.getMessage() : "Create order failed");
            return ResponseEntity.badRequest().body(errorResponse);
        } catch (Exception e) {
            java.util.Map<String, Object> errorResponse = new java.util.HashMap<>();
            errorResponse.put("success", false);
            errorResponse.put("message", "Internal server error: " + e.getMessage());
            return ResponseEntity.status(500).body(errorResponse);
        }
    }

    // ✅ Get order detail for wholesaler
    @GetMapping("/{orderId}")
    public ResponseEntity<WholesalerOrderDetailDTO> getOrderDetail(@PathVariable UUID orderId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        String authType = identifier.contains("@") ? "EMAIL" : "PHONE";

        WholesalerOrderDetailDTO dto = orderService.getWholesalerOrderDetailDto(identifier, authType, orderId);
        return ResponseEntity.ok(dto);
    }

    @PatchMapping("/{orderId}/credit")
    public ResponseEntity<?> patchOrderCredit(
            @PathVariable UUID orderId, @RequestBody WholesalerOrderCreditPatchRequest req) {
        try {
            String identifier = SecurityContextHolder.getContext().getAuthentication().getName();
            String authType = identifier.contains("@") ? "EMAIL" : "PHONE";
            return ResponseEntity.ok(orderService.wholesalerPatchOrderCredit(identifier, authType, orderId, req));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage() != null ? e.getMessage() : "Update failed"));
        }
    }

    // ==========================================================
    // ✅ Amazon-style ACTION endpoints
    // ==========================================================

    @PostMapping("/{orderId}/accept")
    public ResponseEntity<?> acceptOrder(
            @PathVariable UUID orderId,
            @RequestParam(required = false, defaultValue = "false") boolean force,
            @RequestParam(required = false, defaultValue = "false") boolean forceCredit,
            @RequestBody(required = false) WholesalerOrderAcceptRequest req) {
        try {
            String identifier = SecurityContextHolder.getContext().getAuthentication().getName();
            return ResponseEntity.ok(orderService.wholesalerAcceptOrder(identifier, orderId, force, forceCredit, req));
        } catch (RuntimeException e) {
            java.util.Map<String, Object> errorResponse = new java.util.HashMap<>();
            errorResponse.put("success", false);
            errorResponse.put("message", e.getMessage() != null ? e.getMessage() : "Accept failed");
            return ResponseEntity.badRequest().body(errorResponse);
        } catch (Exception e) {
            java.util.Map<String, Object> errorResponse = new java.util.HashMap<>();
            errorResponse.put("success", false);
            errorResponse.put("message", "Internal server error: " + e.getMessage());
            return ResponseEntity.status(500).body(errorResponse);
        }
    }

    @PostMapping("/{orderId}/reject")
    public ResponseEntity<Order> rejectOrder(@PathVariable UUID orderId) {
        String identifier = SecurityContextHolder.getContext().getAuthentication().getName();
        Order updated = orderService.wholesalerUpdateOrderStatus(identifier, orderId, "REJECTED");
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{orderId}/packing")
    public ResponseEntity<Order> markPacking(@PathVariable UUID orderId) {
        String identifier = SecurityContextHolder.getContext().getAuthentication().getName();
        Order updated = orderService.wholesalerUpdateOrderStatus(identifier, orderId, "PACKING");
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{orderId}/dispatch")
    public ResponseEntity<Order> dispatchOrder(@PathVariable UUID orderId) {
        String identifier = SecurityContextHolder.getContext().getAuthentication().getName();
        Order updated = orderService.wholesalerUpdateOrderStatus(identifier, orderId, "DISPATCHED");
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{orderId}/deliver")
    public ResponseEntity<Order> deliverOrder(@PathVariable UUID orderId) {
        String identifier = SecurityContextHolder.getContext().getAuthentication().getName();
        Order updated = orderService.wholesalerUpdateOrderStatus(identifier, orderId, "DELIVERED");
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{orderId}/complete")
    public ResponseEntity<Order> completeOrder(@PathVariable UUID orderId) {
        String identifier = SecurityContextHolder.getContext().getAuthentication().getName();
        Order updated = orderService.wholesalerUpdateOrderStatus(identifier, orderId, "COMPLETED");
        return ResponseEntity.ok(updated);
    }

    // Optional: wholesaler cancellation policy
    @PostMapping("/{orderId}/cancel")
    public ResponseEntity<Order> cancelOrder(@PathVariable UUID orderId) {
        String identifier = SecurityContextHolder.getContext().getAuthentication().getName();
        Order updated = orderService.wholesalerUpdateOrderStatus(identifier, orderId, "CANCELLED");
        return ResponseEntity.ok(updated);
    }

    // ✅ Direct edit order (no retailer approval)
    @PostMapping("/{orderId}/edit")
    public ResponseEntity<?> editOrder(@PathVariable UUID orderId, @RequestBody WholesalerOrderEditRequest req) {
        try {
            String identifier = SecurityContextHolder.getContext().getAuthentication().getName();
            return ResponseEntity.ok(orderService.wholesalerEditOrder(identifier, orderId, req));
        } catch (RuntimeException e) {
            java.util.Map<String, Object> errorResponse = new java.util.HashMap<>();
            errorResponse.put("success", false);
            errorResponse.put("message", e.getMessage() != null ? e.getMessage() : "Edit failed");
            return ResponseEntity.badRequest().body(errorResponse);
        } catch (Exception e) {
            java.util.Map<String, Object> errorResponse = new java.util.HashMap<>();
            errorResponse.put("success", false);
            errorResponse.put("message", "Internal server error: " + e.getMessage());
            return ResponseEntity.status(500).body(errorResponse);
        }
    }

    /**
     * Previous due for a retailer across ACCEPTED orders only:
     * SUM(order.totalAmount - confirmedPaid), excluding the current order.
     */
    @GetMapping("/retailer/{retailerId}/previous-due")
    public ResponseEntity<PreviousDueDTO> previousDue(
            @PathVariable UUID retailerId,
            @RequestParam(required = false) UUID excludeOrderId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();
        String authType = identifier.contains("@") ? "EMAIL" : "PHONE";
        return ResponseEntity.ok(PreviousDueDTO.builder()
                .previousDue(orderService.getPreviousDueForRetailerAcceptedOnly(identifier, authType, retailerId, excludeOrderId))
                .build());
    }

    /**
     * Get recently ordered items for a specific retailer.
     * Returns products that the retailer has ordered before, sorted by frequency.
     */
    @GetMapping("/retailer/{retailerId}/recently-ordered")
    public ResponseEntity<List<com.diya.backend.dto.order.RecentlyOrderedItemDTO>> getRecentlyOrderedItems(
            @PathVariable UUID retailerId,
            @RequestParam(required = false, defaultValue = "10") Integer limit) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();

        List<com.diya.backend.dto.order.RecentlyOrderedItemDTO> items =
                orderService.getRecentlyOrderedItems(identifier, retailerId, limit);

        return ResponseEntity.ok(items);
    }

    /**
     * Get order templates for a retailer (auto-detected patterns + manual templates)
     */
    @GetMapping("/retailer/{retailerId}/templates")
    public ResponseEntity<List<com.diya.backend.dto.order.OrderTemplateDTO>> getOrderTemplates(
            @PathVariable UUID retailerId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String identifier = auth.getName();

        List<com.diya.backend.dto.order.OrderTemplateDTO> templates =
                orderService.getOrderTemplates(identifier, retailerId);

        return ResponseEntity.ok(templates);
    }

    /**
     * Save a new order template
     */
    @PostMapping("/retailer/{retailerId}/templates")
    public ResponseEntity<com.diya.backend.dto.order.OrderTemplateDTO> saveOrderTemplate(
            @PathVariable UUID retailerId,
            @RequestBody Map<String, Object> request) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String identifier = auth.getName();

            String name = (String) request.get("name");
            String description = (String) request.get("description");

            @SuppressWarnings("unchecked")
            List<Map<String, Object>> itemMaps = (List<Map<String, Object>>) request.get("items");

            List<com.diya.backend.dto.order.OrderTemplateDTO.TemplateItem> items = new ArrayList<>();
            if (itemMaps != null) {
                for (Map<String, Object> itemMap : itemMaps) {
                    String productIdStr = (String) itemMap.get("productId");
                    Integer quantity = itemMap.get("quantity") instanceof Integer
                            ? (Integer) itemMap.get("quantity")
                            : Integer.parseInt(itemMap.get("quantity").toString());

                    items.add(com.diya.backend.dto.order.OrderTemplateDTO.TemplateItem.builder()
                            .productId(UUID.fromString(productIdStr))
                            .quantity(quantity)
                            .build());
                }
            }

            com.diya.backend.dto.order.OrderTemplateDTO template =
                    orderService.saveOrderTemplate(identifier, retailerId, name, description, items);

            return ResponseEntity.ok(template);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().build();
        }
    }

    /**
     * Delete an order template
     */
    @DeleteMapping("/templates/{templateId}")
    public ResponseEntity<Void> deleteOrderTemplate(@PathVariable UUID templateId) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String identifier = auth.getName();

            orderService.deleteOrderTemplate(identifier, templateId);
            return ResponseEntity.ok().build();
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().build();
        }
    }

    /**
     * Record template usage (called when template is used to create an order)
     */
    @PostMapping("/templates/{templateId}/use")
    public ResponseEntity<Void> recordTemplateUsage(@PathVariable UUID templateId) {
        orderService.recordTemplateUsage(templateId);
        return ResponseEntity.ok().build();
    }
}
