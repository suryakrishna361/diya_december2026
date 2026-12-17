import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../providers/cart_provider.dart';
import '../../providers/recently_bought_provider.dart';
import '../../providers/retailer_session_provider.dart';
import '../../providers/selected_wholesaler_provider.dart';
import '../../screens/home/buy_again_screen.dart';
import '../../widgets/dashboard/retailer_dashboard_header.dart';
import '../../widgets/ui/diya_card.dart';
import '../../widgets/ui/stat_card.dart';
import '../../widgets/catalogue/cart_qty_control.dart';

class RetailerDashboard extends ConsumerWidget {
  const RetailerDashboard({super.key});

  String _fmtInr(num value) => "₹${value.toStringAsFixed(0)}";

  String _fmtDateTime(DateTime? dt) {
    if (dt == null) return "";
    final h = dt.hour % 12 == 0 ? 12 : dt.hour % 12;
    final mm = dt.minute.toString().padLeft(2, '0');
    final ampm = dt.hour >= 12 ? "PM" : "AM";
    return "${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')}/${dt.year} • $h:$mm $ampm";
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final sessionAsync = ref.watch(retailerSessionProvider);
    final session = sessionAsync.valueOrNull;

    if (session == null) {
      if (sessionAsync.isLoading) {
        return const Center(
          child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFFFF7A00)),
        );
      }
      return Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline, color: Color(0xFFDC2626), size: 40),
              const SizedBox(height: 12),
              const Text(
                "Couldn't load dashboard data.",
                textAlign: TextAlign.center,
                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () => ref.read(retailerSessionProvider.notifier).sync(),
                style: FilledButton.styleFrom(backgroundColor: const Color(0xFFFF7A00)),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      );
    }

    final shopName = session.shopName;
    final userName = shopName.isNotEmpty ? shopName : 'Retailer';
    final totalDue = _fmtInr(session.totalDue);
    final lastOrder = session.lastOrder;
    final lastOrderAmt = _fmtInr(
      (lastOrder?['amount'] is num)
          ? (lastOrder?['amount'] as num)
          : num.tryParse((lastOrder?['amount'] ?? '0').toString()) ?? 0,
    );
    final recentOrders = session.recentOrders;
    final recentlyBoughtAsync = ref.watch(recentlyBoughtProvider);

    return CustomScrollView(
      slivers: [
        SliverToBoxAdapter(
          child: RetailerDashboardHeader(
            displayName: userName,
            shopLabel: shopName.isNotEmpty ? shopName : userName,
            onAccountTap: () => Navigator.pushNamed(context, '/account'),
          ),
        ),

        // Stat cards
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
          sliver: SliverToBoxAdapter(
            child: GridView.count(
              crossAxisCount: 2,
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              children: [
                StatCard(
                  label: "Total Due",
                  value: totalDue,
                  icon: Icons.account_balance_wallet_outlined,
                  bg: const Color(0xFFFEE2E2),
                  fg: const Color(0xFFDC2626),
                ),
                StatCard(
                  label: "Last Order",
                  value: lastOrderAmt,
                  icon: Icons.shopping_bag_outlined,
                  bg: const Color(0xFFDBEAFE),
                  fg: const Color(0xFF2563EB),
                ),
              ],
            ),
          ),
        ),

        // Buy Again
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 22, 16, 0),
          sliver: SliverToBoxAdapter(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      "Buy Again",
                      style: TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w900,
                        color: Color(0xFF171717),
                        letterSpacing: -0.2,
                      ),
                    ),
                    TextButton(
                      onPressed: () => Navigator.push(
                        context,
                        MaterialPageRoute(builder: (_) => const BuyAgainScreen()),
                      ),
                      child: const Text(
                        "See All",
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFFFF7A00),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                recentlyBoughtAsync.when(
                  loading: () => const SizedBox(
                    height: 40,
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFFFF7A00)),
                      ),
                    ),
                  ),
                  error: (e, _) {
                    debugPrint('🛒 [BuyAgain] provider error: $e');
                    return Text('Error: $e', style: const TextStyle(fontSize: 11, color: Color(0xFFDC2626)));
                  },
                  data: (items) {
                    if (items.isEmpty) {
                      return const Padding(
                        padding: EdgeInsets.only(bottom: 4),
                        child: Text(
                          "Place your first order to see products here.",
                          style: TextStyle(
                            fontSize: 13,
                            color: Color(0xFF737373),
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      );
                    }
                    return SizedBox(
                      height: 210,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        physics: const BouncingScrollPhysics(),
                        itemCount: items.length,
                        separatorBuilder: (_, __) => const SizedBox(width: 10),
                        itemBuilder: (context, i) => _BuyAgainCard(item: items[i]),
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
        ),

        // Recent Orders
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 22, 16, 20),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    "Recent Orders",
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w900,
                      color: Color(0xFF171717),
                      letterSpacing: -0.2,
                    ),
                  ),
                  TextButton(
                    onPressed: () => Navigator.pushNamed(context, '/orders'),
                    child: const Text(
                      "View All",
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFFFF7A00),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              if (sessionAsync.isLoading)
                const Padding(
                  padding: EdgeInsets.only(top: 12),
                  child: Center(
                    child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFFFF7A00)),
                  ),
                )
              else if (recentOrders.isEmpty)
                const Padding(
                  padding: EdgeInsets.only(top: 8),
                  child: Text(
                    "No recent orders yet.",
                    style: TextStyle(fontSize: 13, color: Color(0xFF737373), fontWeight: FontWeight.w600),
                  ),
                )
              else
                ...recentOrders.map((o) {
                  final orderNumber = (o['orderNumber'] ?? o['id'] ?? '').toString();
                  final amount = (o['amount'] is num)
                      ? (o['amount'] as num)
                      : num.tryParse((o['amount'] ?? '0').toString()) ?? 0;
                  final status = (o['status'] ?? '').toString();
                  final placedAt = DateTime.tryParse((o['date'] ?? '').toString()) ??
                      DateTime.tryParse((o['placedAt'] ?? '').toString());
                  final wholesalerName = (o['wholesalerName'] ?? '').toString().trim();
                  final avatarLabel = wholesalerName.isNotEmpty
                      ? wholesalerName.split(' ').take(2).map((w) => w.isEmpty ? '' : w[0].toUpperCase()).join()
                      : '#';

                  return Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: DiyaCard(
                      onTap: () => Navigator.pushNamed(context, '/orders'),
                      child: Row(
                        children: [
                          Container(
                            width: 48,
                            height: 48,
                            decoration: BoxDecoration(
                              color: const Color(0xFFFFE7D1),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Center(
                              child: Text(
                                avatarLabel,
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w900,
                                  color: Color(0xFFFF7A00),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  wholesalerName.isNotEmpty ? wholesalerName : "Order $orderNumber",
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF171717)),
                                ),
                                if (wholesalerName.isNotEmpty) ...[
                                  const SizedBox(height: 2),
                                  Text(
                                    "Order #$orderNumber",
                                    style: const TextStyle(fontSize: 11, color: Color(0xFF525252)),
                                  ),
                                ],
                                const SizedBox(height: 2),
                                Text(
                                  _fmtDateTime(placedAt),
                                  style: const TextStyle(fontSize: 12, color: Color(0xFF737373)),
                                ),
                              ],
                            ),
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(
                                _fmtInr(amount),
                                style: const TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF171717)),
                              ),
                              const SizedBox(height: 4),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFEF3C7),
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  status.isEmpty ? "Placed" : status,
                                  style: const TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: Color(0xFFB45309),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                }),
            ]),
          ),
        ),
      ],
    );
  }

}

// ─── Buy Again Card ──────────────────────────────────────────────────────────

class _BuyAgainCard extends ConsumerWidget {
  final RecentProductItem item;

  const _BuyAgainCard({required this.item});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final qty = ref.watch(cartQuantityProvider(item.productId));

    return Container(
      width: 140,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE5E5E5)),
        boxShadow: const [
          BoxShadow(color: Color(0x08000000), blurRadius: 10, offset: Offset(0, 4)),
        ],
      ),
      padding: const EdgeInsets.all(10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Product image placeholder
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

          // Expanded prevents overflow regardless of text/unit height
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
                        fontSize: 12,
                        color: Color(0xFF171717),
                        height: 1.2,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '₹${item.price.toStringAsFixed(0)}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w900,
                        fontSize: 13.5,
                        color: Color(0xFF171717),
                      ),
                    ),
                    if (item.unit.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        item.unit,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF737373),
                        ),
                      ),
                    ],
                  ],
                ),
                if (qty > 0)
                  CartQtyControl(
                    quantity: qty,
                    compact: true,
                    onDecrement: () =>
                        ref.read(cartProvider.notifier).setQuantity(item.productId, qty - 1),
                    onIncrement: () =>
                        ref.read(cartProvider.notifier).setQuantity(item.productId, qty + 1),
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
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Text(
                        'Add',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 12,
                          fontWeight: FontWeight.w900,
                        ),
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
