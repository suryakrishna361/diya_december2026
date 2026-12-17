import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/retailer_session_provider.dart';
import '../services/order_service.dart';

class RecentProductItem {
  final String productId;
  final String productName;
  final double price;
  final String unit;
  final String wholesalerId;
  final String wholesalerName;

  const RecentProductItem({
    required this.productId,
    required this.productName,
    required this.price,
    required this.unit,
    required this.wholesalerId,
    required this.wholesalerName,
  });
}

final recentlyBoughtProvider = FutureProvider.autoDispose<List<RecentProductItem>>((ref) async {
  final session = ref.watch(retailerSessionProvider).valueOrNull;

  debugPrint('🛒 [BuyAgain] session=${session == null ? "null" : "loaded"}, orders=${session?.orders.length ?? 0}');

  if (session == null || session.orders.isEmpty) return [];

  final orderSvc = OrderService();
  final seen = <String>{};
  final result = <RecentProductItem>[];

  for (final o in session.orders.take(5)) {
    if (result.length >= 15) break;

    final orderId = (o['id'] ?? '').toString();
    debugPrint('🛒 [BuyAgain] fetching detail for orderId=$orderId');
    if (orderId.isEmpty) continue;

    Map<String, dynamic> detail;
    try {
      detail = await orderSvc.getRetailerOrderDetail(orderId);
    } catch (e) {
      debugPrint('🛒 [BuyAgain] ❌ detail fetch failed: $e');
      continue;
    }

    debugPrint('🛒 [BuyAgain] detail keys=${detail.keys.toList()}');

    final wholesalerMap = detail['wholesaler'] as Map<String, dynamic>?;
    final wholesalerId = (wholesalerMap?['id'] ?? '').toString();
    final wholesalerName = (o['wholesalerName'] ??
            wholesalerMap?['businessName'] ??
            wholesalerMap?['shopName'] ??
            '')
        .toString()
        .trim();

    final rawItems = detail['orderItems'];
    debugPrint('🛒 [BuyAgain] orderItems type=${rawItems.runtimeType}, value=$rawItems');

    if (rawItems is! List) {
      debugPrint('🛒 [BuyAgain] ⚠️ orderItems is not a List, skipping');
      continue;
    }

    debugPrint('🛒 [BuyAgain] ${rawItems.length} items in order');

    for (final it in rawItems) {
      final m = it is Map ? (it as Map).cast<String, dynamic>() : <String, dynamic>{};
      debugPrint('🛒 [BuyAgain] item keys=${m.keys.toList()}');
      final pid = (m['productIdSnapshot'] ?? m['productId'] ?? '').toString();
      debugPrint('🛒 [BuyAgain] productIdSnapshot=$pid, name=${m['productNameSnapshot']}');

      if (pid.isEmpty || seen.contains(pid)) continue;

      seen.add(pid);
      result.add(RecentProductItem(
        productId: pid,
        productName: (m['productNameSnapshot'] ?? m['productName'] ?? 'Product').toString().trim(),
        price: (m['unitPriceSnapshot'] as num? ?? 0).toDouble(),
        unit: (m['unitSnapshot'] ?? '').toString().trim(),
        wholesalerId: wholesalerId,
        wholesalerName: wholesalerName,
      ));

      if (result.length >= 15) break;
    }
  }

  debugPrint('🛒 [BuyAgain] ✅ returning ${result.length} products');
  return result;
});
