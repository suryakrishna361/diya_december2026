package com.diya.backend.service;

import com.diya.backend.dto.tally.TallyImportPreviewDTO;
import com.diya.backend.dto.tally.TallyImportResultDTO;
import com.diya.backend.dto.tally.TallyStockItemDTO;
import com.diya.backend.entity.*;
import com.diya.backend.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TallyImportServiceTest {

    @Mock private TallyGatewayService tallyGatewayService;
    @Mock private WholesalerRepository wholesalerRepository;
    @Mock private CategoryRepository categoryRepository;
    @Mock private ProductRepository productRepository;
    @Mock private ProductTallyMappingRepository productTallyMappingRepository;

    @InjectMocks
    private TallyImportService service;

    private Wholesaler wholesaler;

    @BeforeEach
    void setup() {
        wholesaler = new Wholesaler();
        wholesaler.setId(UUID.randomUUID());
        wholesaler.setBusinessName("Test Wholesale");
        when(wholesalerRepository.findByUserEmail(anyString())).thenReturn(Optional.of(wholesaler));
        when(wholesalerRepository.findByUserPhone(anyString())).thenReturn(Optional.of(wholesaler));
    }

    // ── Deduplication fix ──────────────────────────────────────────────────

    @Test
    @DisplayName("Preview: soft-deleted product must appear as NEW — not 'already in DIYA'")
    void preview_treatsDeletedProductAsNew() {
        // A product that was imported and then soft-deleted
        Product deleted = new Product();
        deleted.setName("Dove Soaps");
        deleted.setDeleted(true);

        when(productRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(List.of(deleted));
        when(categoryRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(Collections.emptyList());

        // Tally returns the same product
        TallyStockItemDTO tallyItem = TallyStockItemDTO.builder()
                .name("Dove Soaps").parent("Soaps").baseUnit("PCS")
                .rate(BigDecimal.valueOf(45)).build();
        when(tallyGatewayService.fetchStockItems(any())).thenReturn(List.of(tallyItem));

        TallyImportPreviewDTO preview = service.preview("test@test.com");

        assertThat(preview.getNewProducts()).isEqualTo(1);
        assertThat(preview.getSkippedProducts()).isEqualTo(0);

        // The product row in the category preview must NOT be marked alreadyExists
        boolean markedAsNew = preview.getByCategory().stream()
                .flatMap(c -> c.getProducts().stream())
                .filter(p -> p.getName().equals("Dove Soaps"))
                .findFirst()
                .map(p -> !p.isAlreadyExists())
                .orElse(false);
        assertThat(markedAsNew).isTrue();
    }

    @Test
    @DisplayName("Preview: active product must appear as SKIPPED — prevents duplicates")
    void preview_treatsActiveProductAsSkipped() {
        Product active = new Product();
        active.setName("Surf Excel 1kg");
        active.setDeleted(false);

        when(productRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(List.of(active));
        when(categoryRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(Collections.emptyList());

        TallyStockItemDTO tallyItem = TallyStockItemDTO.builder()
                .name("Surf Excel 1kg").parent("Detergents").baseUnit("PCS")
                .rate(BigDecimal.valueOf(100)).build();
        when(tallyGatewayService.fetchStockItems(any())).thenReturn(List.of(tallyItem));

        TallyImportPreviewDTO preview = service.preview("test@test.com");

        assertThat(preview.getSkippedProducts()).isEqualTo(1);
        assertThat(preview.getNewProducts()).isEqualTo(0);
    }

    // ── Unit normalisation ─────────────────────────────────────────────────

    @Test
    @DisplayName("Import: Tally unit 'Pcs' must be saved as 'PCS' (uppercase match for DIYA dropdown)")
    void importProducts_normalizesUnitToUppercase() {
        when(productRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(Collections.emptyList());
        when(categoryRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(Collections.emptyList());
        when(productRepository.findTopByWholesalerIdOrderBySequenceNumberDesc(wholesaler.getId()))
                .thenReturn(Optional.empty());

        Category savedCat = new Category();
        savedCat.setId(UUID.randomUUID());
        savedCat.setName("Soaps");
        when(categoryRepository.save(any())).thenReturn(savedCat);

        Product savedProduct = new Product();
        savedProduct.setId(UUID.randomUUID());
        when(productRepository.save(any())).thenReturn(savedProduct);

        TallyStockItemDTO item = TallyStockItemDTO.builder()
                .name("Dove Soaps").parent("Soaps").baseUnit("Pcs")
                .rate(BigDecimal.valueOf(45)).closingBalance("100.00 Pcs").build();
        when(tallyGatewayService.fetchStockItems(any())).thenReturn(List.of(item));

        service.importProducts("test@test.com");

        // Capture the saved product and verify unit is uppercase
        verify(productRepository).save(argThat(p -> "PCS".equals(p.getUnit())));
    }

    // ── Price default ──────────────────────────────────────────────────────

    @Test
    @DisplayName("Import: price defaults to 0 when Tally does not return a rate")
    void importProducts_defaultsPriceToZero_whenRateNull() {
        when(productRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(Collections.emptyList());
        when(categoryRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(Collections.emptyList());
        when(productRepository.findTopByWholesalerIdOrderBySequenceNumberDesc(wholesaler.getId()))
                .thenReturn(Optional.empty());

        Category savedCat = new Category();
        savedCat.setId(UUID.randomUUID());
        when(categoryRepository.save(any())).thenReturn(savedCat);

        Product savedProduct = new Product();
        savedProduct.setId(UUID.randomUUID());
        when(productRepository.save(any())).thenReturn(savedProduct);

        // Rate is null — Tally EDU doesn't always return it
        TallyStockItemDTO item = TallyStockItemDTO.builder()
                .name("Parle-G 100g").parent("Biscuits").baseUnit("PCS")
                .rate(null).closingBalance("200.00 Pcs").build();
        when(tallyGatewayService.fetchStockItems(any())).thenReturn(List.of(item));

        service.importProducts("test@test.com");

        verify(productRepository).save(argThat(p -> BigDecimal.ZERO.equals(p.getPrice())));
    }

    // ── Category grouping ──────────────────────────────────────────────────

    @Test
    @DisplayName("Import: Tally 'Primary' group maps to 'Uncategorized' category in DIYA")
    void importProducts_mapsPrimaryGroupToUncategorized() {
        when(productRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(Collections.emptyList());
        when(categoryRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(Collections.emptyList());
        when(productRepository.findTopByWholesalerIdOrderBySequenceNumberDesc(wholesaler.getId()))
                .thenReturn(Optional.empty());

        Category savedCat = new Category();
        savedCat.setId(UUID.randomUUID());
        when(categoryRepository.save(any())).thenReturn(savedCat);
        Product savedProduct = new Product();
        savedProduct.setId(UUID.randomUUID());
        when(productRepository.save(any())).thenReturn(savedProduct);

        TallyStockItemDTO item = TallyStockItemDTO.builder()
                .name("Some Item").parent("Primary") // ← Tally's default uncategorized group
                .baseUnit("PCS").rate(BigDecimal.TEN).build();
        when(tallyGatewayService.fetchStockItems(any())).thenReturn(List.of(item));

        service.importProducts("test@test.com");

        verify(categoryRepository).save(argThat(c -> "Uncategorized".equals(c.getName())));
    }

    @Test
    @DisplayName("Import: null parent also maps to 'Uncategorized'")
    void importProducts_mapsNullGroupToUncategorized() {
        when(productRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(Collections.emptyList());
        when(categoryRepository.findByWholesalerId(wholesaler.getId()))
                .thenReturn(Collections.emptyList());
        when(productRepository.findTopByWholesalerIdOrderBySequenceNumberDesc(wholesaler.getId()))
                .thenReturn(Optional.empty());
        Category savedCat = new Category();
        savedCat.setId(UUID.randomUUID());
        when(categoryRepository.save(any())).thenReturn(savedCat);
        Product savedProduct = new Product();
        savedProduct.setId(UUID.randomUUID());
        when(productRepository.save(any())).thenReturn(savedProduct);

        TallyStockItemDTO item = TallyStockItemDTO.builder()
                .name("No Group Item").parent(null)
                .baseUnit("PCS").rate(BigDecimal.TEN).build();
        when(tallyGatewayService.fetchStockItems(any())).thenReturn(List.of(item));

        service.importProducts("test@test.com");

        verify(categoryRepository).save(argThat(c -> "Uncategorized".equals(c.getName())));
    }

    // ── Empty Tally response ───────────────────────────────────────────────

    @Test
    @DisplayName("Import: returns zero counts when Tally has no items")
    void importProducts_returnsZero_whenTallyEmpty() {
        when(tallyGatewayService.fetchStockItems(any())).thenReturn(Collections.emptyList());

        TallyImportResultDTO result = service.importProducts("test@test.com");

        assertThat(result.getTotalFound()).isEqualTo(0);
        assertThat(result.getProductsCreated()).isEqualTo(0);
        verify(productRepository, never()).save(any());
    }
}
