package com.diya.backend.service;

import com.diya.backend.dto.tally.TallyImportPreviewDTO;
import com.diya.backend.dto.tally.TallyImportResultDTO;
import com.diya.backend.dto.tally.TallyStockItemDTO;
import com.diya.backend.entity.*;
import com.diya.backend.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class TallyImportService {

    private static final String UNCATEGORIZED = "Uncategorized";

    private final TallyGatewayService tallyGatewayService;
    private final TallySettingsService tallySettingsService;
    private final WholesalerRepository wholesalerRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final TallyProductSaverService tallyProductSaverService;

    private Wholesaler resolveWholesaler(String identifier) {
        if (identifier.contains("@")) {
            return wholesalerRepository.findByUserEmail(identifier)
                    .orElseThrow(() -> new RuntimeException("Wholesaler not found"));
        }
        return wholesalerRepository.findByUserPhone(identifier)
                .orElseThrow(() -> new RuntimeException("Wholesaler not found"));
    }

    @Transactional(readOnly = true)
    public TallyImportPreviewDTO preview(String identifier) {
        Wholesaler wholesaler = resolveWholesaler(identifier);
        String tallyUrl = tallySettingsService.getTallyUrl(identifier);
        List<TallyStockItemDTO> items = tallyGatewayService.fetchStockItems(tallyUrl);
        return buildPreview(wholesaler, items);
    }

    @Transactional(readOnly = true)
    public TallyImportPreviewDTO previewFromItems(Wholesaler wholesaler, List<TallyStockItemDTO> items) {
        return buildPreview(wholesaler, items);
    }

    private TallyImportPreviewDTO buildPreview(Wholesaler wholesaler, List<TallyStockItemDTO> items) {
        Set<String> existingNames = existingProductNames(wholesaler.getId());
        Set<String> existingCatNames = existingCategoryNames(wholesaler.getId());

        // Group items by their resolved category name
        Map<String, List<TallyStockItemDTO>> byGroup = groupByCategory(items);

        List<TallyImportPreviewDTO.CategoryPreview> catPreviews = new ArrayList<>();
        int totalNew = 0, totalSkipped = 0, catsNew = 0, catsExisting = 0;

        for (Map.Entry<String, List<TallyStockItemDTO>> entry : byGroup.entrySet()) {
            String catName = entry.getKey();
            boolean catIsNew = !existingCatNames.contains(catName.toLowerCase());
            if (catIsNew) catsNew++; else catsExisting++;

            List<TallyImportPreviewDTO.ProductPreview> productPreviews = new ArrayList<>();
            int groupNew = 0, groupSkipped = 0;

            for (TallyStockItemDTO item : entry.getValue()) {
                boolean exists = existingNames.contains(item.getName().toLowerCase().trim());
                if (exists) groupSkipped++; else groupNew++;

                productPreviews.add(TallyImportPreviewDTO.ProductPreview.builder()
                        .name(item.getName())
                        .unit(item.getBaseUnit())
                        .hsnCode(item.getHsnCode())
                        .gstRate(item.getGstRate())
                        .price(item.getRate() != null ? item.getRate() : BigDecimal.ZERO)
                        .stock(parseStockQty(item.getClosingBalance()))
                        .alreadyExists(exists)
                        .build());
            }

            totalNew += groupNew;
            totalSkipped += groupSkipped;

            catPreviews.add(TallyImportPreviewDTO.CategoryPreview.builder()
                    .categoryName(catName)
                    .isNew(catIsNew)
                    .newCount(groupNew)
                    .skippedCount(groupSkipped)
                    .products(productPreviews)
                    .build());
        }

        // Sort: categories with new products first, then alphabetically
        catPreviews.sort(Comparator
                .<TallyImportPreviewDTO.CategoryPreview>comparingInt(c -> -c.getNewCount())
                .thenComparing(TallyImportPreviewDTO.CategoryPreview::getCategoryName));

        return TallyImportPreviewDTO.builder()
                .totalFound(items.size())
                .newProducts(totalNew)
                .skippedProducts(totalSkipped)
                .newCategories(catsNew)
                .existingCategories(catsExisting)
                .byCategory(catPreviews)
                .build();
    }

    /**
     * Execute the import — creates categories and products, skips duplicates.
     */
    @Transactional
    public TallyImportResultDTO importProducts(String identifier) {
        Wholesaler wholesaler = resolveWholesaler(identifier);
        String tallyUrl = tallySettingsService.getTallyUrl(identifier);
        List<TallyStockItemDTO> items = tallyGatewayService.fetchStockItems(tallyUrl);
        return doImport(wholesaler, items);
    }

    @Transactional
    public TallyImportResultDTO importFromItems(Wholesaler wholesaler, List<TallyStockItemDTO> items) {
        return doImport(wholesaler, items);
    }

    // Max lengths matching DB column sizes — we clip rather than reject
    private static final int MAX_NAME    = 250;
    private static final int MAX_UNIT    = 100;
    private static final int MAX_HSN     = 20;
    private static final int MAX_CATNAME = 250;

    private static String clip(String value, int max) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.length() > max ? trimmed.substring(0, max) : trimmed;
    }

    // Not @Transactional — per-product saves use REQUIRES_NEW via TallyProductSaverService
    private TallyImportResultDTO doImport(Wholesaler wholesaler, List<TallyStockItemDTO> items) {
        if (items.isEmpty()) {
            return TallyImportResultDTO.builder()
                    .totalFound(0).categoriesCreated(0).productsCreated(0).productsSkipped(0)
                    .build();
        }

        // Build a name → Product map for existing products (for HSN/GST/unit updates)
        Map<String, Product> existingProductMap = productRepository.findByWholesalerId(wholesaler.getId())
                .stream().filter(p -> !p.isDeleted())
                .collect(Collectors.toMap(p -> p.getName().toLowerCase().trim(), p -> p));
        Set<String> existingNames = existingProductMap.keySet();

        // Build a live category map (lowercase name → Category entity)
        Map<String, Category> categoryMap = categoryRepository.findByWholesalerId(wholesaler.getId())
                .stream().collect(Collectors.toMap(c -> c.getName().toLowerCase(), c -> c));

        // Starting sequence for SKU generation
        int nextSeq = productRepository
                .findTopByWholesalerIdOrderBySequenceNumberDesc(wholesaler.getId())
                .map(p -> p.getSequenceNumber() == null ? 1 : p.getSequenceNumber() + 1)
                .orElse(1);

        Map<String, List<TallyStockItemDTO>> byGroup = groupByCategory(items);

        int categoriesCreated = 0, productsCreated = 0, productsSkipped = 0, productsErrored = 0;

        for (Map.Entry<String, List<TallyStockItemDTO>> entry : byGroup.entrySet()) {
            // Clip category name to DB limit
            String catName = clip(entry.getKey(), MAX_CATNAME);
            if (catName == null || catName.isBlank()) catName = UNCATEGORIZED;

            // Find or create category (each in its own try so one bad category doesn't abort all)
            Category category = categoryMap.get(catName.toLowerCase());
            if (category == null) {
                try {
                    category = tallyProductSaverService.saveCategory(
                            Category.builder().wholesaler(wholesaler).name(catName).build());
                    categoryMap.put(catName.toLowerCase(), category);
                    categoriesCreated++;
                    log.info("Tally import: created category '{}'", catName);
                } catch (Exception e) {
                    log.warn("Tally import: could not create category '{}': {}", catName, e.getMessage());
                    // Fall back to Uncategorized
                    category = categoryMap.computeIfAbsent(UNCATEGORIZED.toLowerCase(), k -> {
                        Category uc = categoryRepository.findByWholesalerIdAndNameIgnoreCase(
                                wholesaler.getId(), UNCATEGORIZED).orElseGet(() ->
                            tallyProductSaverService.saveCategory(Category.builder()
                                    .wholesaler(wholesaler).name(UNCATEGORIZED).build()));
                        return uc;
                    });
                }
            }

            for (TallyStockItemDTO item : entry.getValue()) {
                // ── Sanitize every field — clip to DB column limit, never reject ──
                String rawName = item.getName() != null ? item.getName() : "";
                String nameTrimmed = clip(rawName, MAX_NAME);
                if (nameTrimmed == null || nameTrimmed.isBlank()) {
                    log.warn("Tally import: skipping item with blank name");
                    productsErrored++;
                    continue;
                }
                String nameKey = nameTrimmed.toLowerCase();

                String unit    = clip(item.getBaseUnit(), MAX_UNIT);
                String hsnCode = clip(item.getHsnCode(), MAX_HSN);
                BigDecimal gstRate = item.getGstRate();
                BigDecimal price   = item.getRate() != null ? item.getRate() : BigDecimal.ZERO;
                Integer stock      = parseStockQty(item.getClosingBalance());

                if (existingNames.contains(nameKey)) {
                    // Update HSN, GST rate, unit on existing products with whatever Tally has
                    Product existing = existingProductMap.get(nameKey);
                    boolean changed = false;
                    if (hsnCode != null && (existing.getHsnCode() == null || existing.getHsnCode().isBlank())) {
                        existing.setHsnCode(hsnCode);
                        changed = true;
                    }
                    if (gstRate != null && existing.getGstRate() == null) {
                        existing.setGstRate(gstRate);
                        changed = true;
                    }
                    if (unit != null && (existing.getUnit() == null || existing.getUnit().isBlank())) {
                        existing.setUnit(unit);
                        changed = true;
                    }
                    if (changed) {
                        try {
                            tallyProductSaverService.updateExistingProduct(existing);
                        } catch (Exception e) {
                            log.warn("Tally import: could not update existing product '{}': {}", nameTrimmed, e.getMessage());
                        }
                    }
                    productsSkipped++;
                    continue;
                }

                // New product — save in its own REQUIRES_NEW transaction
                try {
                    String sku = generateSku(nextSeq);
                    Product product = Product.builder()
                            .wholesaler(wholesaler)
                            .category(category)
                            .name(nameTrimmed)
                            .unit(unit)
                            .hsnCode(hsnCode)
                            .gstRate(gstRate)
                            .price(price)
                            .stock(stock != null ? stock : 0)
                            .sequenceNumber(nextSeq)
                            .sku(sku)
                            .tallyItemSynced(true)
                            .build();

                    Product saved = tallyProductSaverService.saveNewProduct(product, wholesaler, nameTrimmed);
                    existingProductMap.put(nameKey, saved);
                    nextSeq++;
                    productsCreated++;
                } catch (Exception e) {
                    log.warn("Tally import: skipping product '{}': {}", nameTrimmed, e.getMessage());
                    productsErrored++;
                }
            }
        }

        log.info("Tally import done for wholesaler {}: {} categories, {} created, {} skipped, {} errored",
                wholesaler.getId(), categoriesCreated, productsCreated, productsSkipped, productsErrored);

        return TallyImportResultDTO.builder()
                .totalFound(items.size())
                .categoriesCreated(categoriesCreated)
                .productsCreated(productsCreated)
                .productsSkipped(productsSkipped)
                .build();
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private Map<String, List<TallyStockItemDTO>> groupByCategory(List<TallyStockItemDTO> items) {
        Map<String, List<TallyStockItemDTO>> map = new LinkedHashMap<>();
        for (TallyStockItemDTO item : items) {
            String group = resolvedGroupName(item.getParent());
            map.computeIfAbsent(group, k -> new ArrayList<>()).add(item);
        }
        return map;
    }

    private String resolvedGroupName(String parent) {
        if (parent == null || parent.isBlank() || parent.equalsIgnoreCase("Primary")) {
            return UNCATEGORIZED;
        }
        return parent.trim();
    }

    private Set<String> existingProductNames(UUID wholesalerId) {
        return productRepository.findByWholesalerId(wholesalerId).stream()
                .filter(p -> !p.isDeleted())
                .map(p -> p.getName().toLowerCase().trim())
                .collect(Collectors.toCollection(HashSet::new));
    }

    private Set<String> existingCategoryNames(UUID wholesalerId) {
        return categoryRepository.findByWholesalerId(wholesalerId).stream()
                .map(c -> c.getName().toLowerCase())
                .collect(Collectors.toCollection(HashSet::new));
    }

    private Integer parseStockQty(String closingBalance) {
        if (closingBalance == null || closingBalance.isBlank()) return 0;
        // Format: "500.00 Nos" or "250 Pcs" — take the numeric part before the space
        String numeric = closingBalance.trim().split("\\s+")[0].replaceAll("[^0-9.]", "");
        try {
            return new BigDecimal(numeric).intValue();
        } catch (Exception e) {
            return 0;
        }
    }

    private String generateSku(int seq) {
        return "P" + String.format("%03d", seq);
    }
}
