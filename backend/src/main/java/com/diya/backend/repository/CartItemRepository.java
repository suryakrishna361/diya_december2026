package com.diya.backend.repository;

import com.diya.backend.entity.CartItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface CartItemRepository extends JpaRepository<CartItem, UUID> {

    void deleteByProduct_Id(UUID productId);

    @Modifying(clearAutomatically = true)
    @Query("DELETE FROM CartItem ci WHERE ci.product.id IN (SELECT p.id FROM Product p WHERE p.wholesaler.id = :wid AND p.category.id = :cid)")
    int deleteByProductsInCategory(@Param("wid") UUID wholesalerId, @Param("cid") UUID categoryId);

    @Modifying(clearAutomatically = true)
    @Query("DELETE FROM CartItem ci WHERE ci.product.id IN (SELECT p.id FROM Product p WHERE p.wholesaler.id = :wid AND p.subcategory.id = :sid)")
    int deleteByProductsInSubcategory(@Param("wid") UUID wholesalerId, @Param("sid") UUID subcategoryId);
}
