import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../widgets/catalogue/product_card.dart';
import '../../widgets/catalogue/catalogue_go_to_cart_bar.dart';
import '../../widgets/ui/diya_search_bar.dart';
import '../../providers/cart_provider.dart';
import 'catalogue_models.dart';

class SubcategoryCatalogueScreen extends ConsumerStatefulWidget {
  final String wholesalerId;
  final String wholesalerName;
  final String categoryName;
  final CatalogueSubcategory subcategory;

  const SubcategoryCatalogueScreen({
    super.key,
    required this.wholesalerId,
    required this.wholesalerName,
    required this.categoryName,
    required this.subcategory,
  });

  @override
  ConsumerState<SubcategoryCatalogueScreen> createState() => _SubcategoryCatalogueScreenState();
}

class _SubcategoryCatalogueScreenState extends ConsumerState<SubcategoryCatalogueScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  String _searchQuery = '';

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final products = widget.subcategory.products;
    final cartCount = ref.watch(cartBadgeCountProvider);
    final bottomInset = catalogueScrollBottomInset(cartCount);

    final filtered = _searchQuery.isEmpty
        ? products
        : products
            .where((p) => p.name.toLowerCase().contains(_searchQuery.toLowerCase()))
            .toList(growable: false);

    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F5),
      appBar: AppBar(
        title: Text(
          widget.subcategory.name,
          style: const TextStyle(fontWeight: FontWeight.w900),
        ),
        backgroundColor: Colors.white,
        foregroundColor: const Color(0xFF171717),
        elevation: 0,
      ),
      body: CatalogueGoToCartOverlay(
        child: SafeArea(
          child: products.isEmpty
              ? const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      'No products found in this subcategory.',
                      style: TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF737373)),
                      textAlign: TextAlign.center,
                    ),
                  ),
                )
              : CustomScrollView(
                  slivers: [
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 14, 16, 4),
                        child: DiyaSearchBar(
                          controller: _searchCtrl,
                          hint: 'Search in ${widget.subcategory.name}…',
                          onChanged: (q) => setState(() => _searchQuery = q.trim()),
                        ),
                      ),
                    ),
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
                        child: Text(
                          _searchQuery.isEmpty
                              ? '${products.length} product${products.length == 1 ? '' : 's'}'
                              : filtered.isEmpty
                                  ? 'No products found'
                                  : '${filtered.length} product${filtered.length == 1 ? '' : 's'} found',
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF737373),
                          ),
                        ),
                      ),
                    ),
                    if (filtered.isNotEmpty)
                      SliverPadding(
                        padding: EdgeInsets.fromLTRB(16, 0, 16, bottomInset),
                        sliver: SliverGrid(
                          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 2,
                            crossAxisSpacing: 12,
                            mainAxisSpacing: 12,
                            childAspectRatio: 0.57,
                          ),
                          delegate: SliverChildBuilderDelegate(
                            (context, i) => ProductCard(product: filtered[i]),
                            childCount: filtered.length,
                          ),
                        ),
                      ),
                  ],
                ),
        ),
      ),
    );
  }
}
