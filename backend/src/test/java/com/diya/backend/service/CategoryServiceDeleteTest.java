package com.diya.backend.service;

import com.diya.backend.entity.*;
import com.diya.backend.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CategoryServiceDeleteTest {

    @Mock private WholesalerRepository wholesalerRepository;
    @Mock private CategoryRepository categoryRepository;
    @Mock private SubCategoryRepository subCategoryRepository;
    @Mock private ProductRepository productRepository;
    @Mock private CartItemRepository cartItemRepository;

    @InjectMocks
    private CategoryService categoryService;

    private Wholesaler wholesaler;
    private Category category;

    @BeforeEach
    void setup() {
        wholesaler = new Wholesaler();
        wholesaler.setId(UUID.randomUUID());

        category = new Category();
        category.setId(UUID.randomUUID());
        category.setName("Soaps");
        category.setWholesaler(wholesaler);

        when(wholesalerRepository.findByUserEmail(anyString())).thenReturn(Optional.of(wholesaler));
        when(categoryRepository.findByIdAndWholesalerId(category.getId(), wholesaler.getId()))
                .thenReturn(Optional.of(category));
        when(subCategoryRepository.findByCategoryId(category.getId()))
                .thenReturn(Collections.emptyList());
    }

    // ── force=false (safe guard) ───────────────────────────────────────────

    @Test
    @DisplayName("Delete without force: throws when category has products")
    void delete_throwsException_whenHasProducts_andNoForce() {
        when(productRepository.existsByWholesalerIdAndCategoryIdAndDeletedFalse(
                wholesaler.getId(), category.getId())).thenReturn(true);

        assertThatThrownBy(() ->
                categoryService.deleteCategory("test@test.com", "EMAIL", category.getId(), false))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("Cannot delete category with products");
    }

    @Test
    @DisplayName("Delete without force: throws when category has subcategories")
    void delete_throwsException_whenHasSubcategories_andNoForce() {
        when(productRepository.existsByWholesalerIdAndCategoryIdAndDeletedFalse(any(), any()))
                .thenReturn(false);

        SubCategory sub = new SubCategory();
        sub.setId(UUID.randomUUID());
        when(subCategoryRepository.findByCategoryId(category.getId()))
                .thenReturn(List.of(sub));

        assertThatThrownBy(() ->
                categoryService.deleteCategory("test@test.com", "EMAIL", category.getId(), false))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("Cannot delete category with subcategories");
    }

    // ── force=true (the new behaviour) ────────────────────────────────────

    @Test
    @DisplayName("Force delete: cart items are cleared so retailers can't checkout deleted products")
    void forceDelete_clearsCartItems() {
        when(productRepository.existsByWholesalerIdAndCategoryIdAndDeletedFalse(any(), any()))
                .thenReturn(true);

        categoryService.deleteCategory("test@test.com", "EMAIL", category.getId(), true);

        verify(cartItemRepository)
                .deleteByProductsInCategory(wholesaler.getId(), category.getId());
    }

    @Test
    @DisplayName("Force delete: products are bulk-soft-deleted (no entity-by-entity save)")
    void forceDelete_bulkSoftDeletesProducts() {
        when(productRepository.existsByWholesalerIdAndCategoryIdAndDeletedFalse(any(), any()))
                .thenReturn(true);

        categoryService.deleteCategory("test@test.com", "EMAIL", category.getId(), true);

        verify(productRepository).bulkSoftDeleteByCategory(wholesaler.getId(), category.getId());
        // Should NOT use findByWholesalerId for entity-level soft-delete
        verify(productRepository, never()).findByWholesalerId(wholesaler.getId());
    }

    @Test
    @DisplayName("Force delete: FK refs are nulled so the category row can be deleted")
    void forceDelete_detachesProductFKs() {
        when(productRepository.existsByWholesalerIdAndCategoryIdAndDeletedFalse(any(), any()))
                .thenReturn(true);

        categoryService.deleteCategory("test@test.com", "EMAIL", category.getId(), true);

        verify(productRepository)
                .detachDeletedProductsFromCategory(wholesaler.getId(), category.getId());
    }

    @Test
    @DisplayName("Force delete: category row is actually deleted")
    void forceDelete_deletesTheCategoryRow() {
        when(productRepository.existsByWholesalerIdAndCategoryIdAndDeletedFalse(any(), any()))
                .thenReturn(false);

        categoryService.deleteCategory("test@test.com", "EMAIL", category.getId(), true);

        verify(categoryRepository).delete(category);
    }

    @Test
    @DisplayName("Force delete: empty category deletes cleanly with no product operations")
    void forceDelete_emptyCategory_deletesCleanly() {
        when(productRepository.existsByWholesalerIdAndCategoryIdAndDeletedFalse(any(), any()))
                .thenReturn(false);

        categoryService.deleteCategory("test@test.com", "EMAIL", category.getId(), true);

        // Cart clear still runs (safe even if 0 items)
        verify(cartItemRepository).deleteByProductsInCategory(wholesaler.getId(), category.getId());
        verify(categoryRepository).delete(category);
    }
}
