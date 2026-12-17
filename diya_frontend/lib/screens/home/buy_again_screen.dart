import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../providers/cart_provider.dart';
import '../../providers/recently_bought_provider.dart';
import '../../providers/retailer_session_provider.dart';
import '../../providers/selected_wholesaler_provider.dart';
import '../../services/order_service.dart';
import '../../widgets/catalogue/cart_qty_control.dart';
import '../../widgets/catalogue/catalogue_go_to_cart_bar.dart';

// Fetches ALL historically ordered products (not just last 5)
final allBoughtProductsProvider = FutureProvider.autoDispose<List<RecentProductItem>>((ref) async {
  final session = ref.watch(retailerSessionProvider).valueOrNull;
  if (session == null || session.orders.isEmpty) return [];

  final orderSvc = OrderService();
  final seen = <String>{};
  final result = <RecentProductItem>[];

  for (final o in session.orders) {
    final orderId = (o['id'] ?? '').toString();
    if (orderId.isEmpty) continue;

    Map<String, dynamic> detail;
    try {
      detail = await orderSvc.getRetailerOrderDetail(orderId);
    } catch (_) {
      continue;
    }

    final wholesalerMap = detail['wholesaler'] as Map<String, dynamic>?;
    final wholesalerId = (wholesalerMap?['id'] ?? '').toString();
    final wholesalerName = (o['wholesalerName'] ??
            wholesalerMap?['businessName'] ??
            wholesalerMap?['shopName'] ??
            '')
        .toString()
        .trim();

    final rawItems = detail['orderItems'];
    if (rawItems is! List) continue;

    for (final it in rawItems) {
      final m = it is Map ? (it as Map).cast<String, dynamic>() : <String, dynamic>{};
      final pid = (m['productIdSnapshot'] ?? '').toString();
      if (pid.isEmpty || seen.contains(pid)) continue;

      seen.add(pid);
      result.add(RecentProductItem(
        productId: pid,
        productName: (m['productNameSnapshot'] ?? 'Product').toString().trim(),
        price: (m['unitPriceSnapshot'] as num? ?? 0).toDouble(),
        unit: (m['unitSnapshot'] ?? '').toString().trim(),
        wholesalerId: wholesalerId,
        wholesalerName: wholesalerName,
      ));
    }
  }

  return result;
});

class BuyAgainScreen extends ConsumerWidget {
  const BuyAgainScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final allProductsAsync = ref.watch(allBoughtProductsProvider);
    final cartCount = ref.watch(cartBadgeCountProvider);
    final bottomInset = catalogueScrollBottomInset(cartCount);

    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F5),
      appBar: AppBar(
        title: const Text(
          'Buy Again',
          style: TextStyle(fontWeight: FontWeight.w900),
        ),
        backgroundColor: Colors.white,
        foregroundColor: const Color(0xFF171717),
        elevation: 0,
      ),
      body: CatalogueGoToCartOverlay(
        child: SafeArea(
          child: allProductsAsync.when(
            loading: () => const Center(
              child: CircularProgressIndicator(color: Color(0xFFFF7A00)),
            ),
            error: (e, _) => Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.error_outline, color: Color(0xFFDC2626), size: 48),
                    const SizedBox(height: 12),
                    Text(
                      'Failed to load: $e',
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: Color(0xFF737373)),
                    ),
                  ],
                ),
              ),
            ),
            data: (items) {
              if (items.isEmpty) {
                return const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.shopping_bag_outlined, size: 64, color: Color(0xFFD4D4D4)),
                        SizedBox(height: 16),
                        Text(
                          'No order history yet.',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF737373),
                          ),
                        ),
                        SizedBox(height: 8),
                        Text(
                          'Products you order will appear here for quick reordering.',
                          textAlign: TextAlign.center,
                          style: TextStyle(fontSize: 13, color: Color(0xFFA3A3A3)),
                        ),
                      ],
                    ),
                  ),
                );
              }

              return CustomScrollView(
                slivers: [
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
                    sliver: SliverToBoxAdapter(
                      child: Text(
                        '${items.length} product${items.length == 1 ? '' : 's'} ordered before',
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF737373),
                        ),
                      ),
                    ),
                  ),
                  SliverPadding(
                    padding: EdgeInsets.fromLTRB(16, 0, 16, bottomInset),
                    sliver: SliverGrid(
                      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 2,
                        crossAxisSpacing: 12,
                        mainAxisSpacing: 12,
                        childAspectRatio: 0.72,
                      ),
                      delegate: SliverChildBuilderDelegate(
                        (context, i) => _BuyAgainGridCard(item: items[i]),
                        childCount: items.length,
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

// Grid card used in See All screen
class _BuyAgainGridCard extends ConsumerWidget {
  final RecentProductItem item;
  const _BuyAgainGridCard({required this.item});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final qty = ref.watch(cartQuantityProvider(item.productId));

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE5E5E5)),
        boxShadow: const [
          BoxShadow(color: Color(0x08000000), blurRadius: 8, offset: Offset(0, 3)),
        ],
      ),
      padding: const EdgeInsets.all(10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Image placeholder
          Container(
            width: double.infinity,
            height: 80,
            decoration: BoxDecoration(
              color: const Color(0xFFF5F5F5),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Center(
              child: Icon(Icons.inventory_2_outlined, size: 32, color: Color(0xFFD4D4D4)),
            ),
          ),
          const SizedBox(height: 8),
          // Expanded prevents overflow when text is long
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      item.productName,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 12.5,
                        color: Color(0xFF171717),
                        height: 1.2,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '₹${item.price.toStringAsFixed(0)}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w900,
                        fontSize: 14,
                        color: Color(0xFF171717),
                      ),
                    ),
                    if (item.unit.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        item.unit,
                        style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF737373)),
                      ),
                    ],
                    if (item.wholesalerName.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          const Icon(Icons.storefront_outlined, size: 11, color: Color(0xFFA3A3A3)),
                          const SizedBox(width: 3),
                          Expanded(
                            child: Text(
                              item.wholesalerName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: Color(0xFFA3A3A3)),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
                if (qty > 0)
                  CartQtyControl(
                    quantity: qty,
                    compact: true,
                    onDecrement: () => ref.read(cartProvider.notifier).setQuantity(item.productId, qty - 1),
                    onIncrement: () => ref.read(cartProvider.notifier).setQuantity(item.productId, qty + 1),
                  )
                else
                  GestureDetector(
                    onTap: () async {
                      ref.read(selectedWholesalerIdProvider.notifier).state = item.wholesalerId;
                      await ref.read(cartProvider.notifier).addItem(item.productId);
                    },
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFF7A00),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Text(
                        'Add',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w900),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
