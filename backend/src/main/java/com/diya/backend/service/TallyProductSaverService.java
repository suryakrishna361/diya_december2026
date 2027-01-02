package com.diya.backend.service;

import com.diya.backend.entity.Category;
import com.diya.backend.entity.Product;
import com.diya.backend.entity.ProductTallyMapping;
import com.diya.backend.entity.Wholesaler;
import com.diya.backend.repository.CategoryRepository;
import com.diya.backend.repository.ProductRepository;
import com.diya.backend.repository.ProductTallyMappingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Each method runs in its own NEW transaction so that a single bad product
 * never poisons the outer import transaction.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class TallyProductSaverService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final ProductTallyMappingRepository productTallyMappingRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Category saveCategory(Category category) {
        return categoryRepository.save(category);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Product saveNewProduct(Product product, Wholesaler wholesaler, String tallyItemName) {
        Product saved = productRepository.save(product);
        productTallyMappingRepository.save(ProductTallyMapping.builder()
                .wholesaler(wholesaler)
                .product(saved)
                .tallyStockItemName(tallyItemName)
                .build());
        return saved;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void updateExistingProduct(Product existing) {
        productRepository.save(existing);
    }
}
