import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../providers/retailer_session_provider.dart';
import '../../widgets/dashboard/retailer_dashboard_header.dart';
import '../../widgets/ui/diya_card.dart';
import '../../widgets/ui/stat_card.dart';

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

  Widget _sessionGate({
    required Widget child,
    required WidgetRef ref,
    required AsyncValue<RetailerSessionData?> sessionAsync,
    required RetailerSessionData? session,
  }) {
    if (session != null) return child;

    if (sessionAsync.isLoading) {
      return const CustomScrollView(
        slivers: [
          SliverFillRemaining(
            child: Center(
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: Color(0xFFFF7A00),
              ),
            ),
          ),
        ],
      );
    }

    return CustomScrollView(
      slivers: [
        SliverFillRemaining(
          hasScrollBody: false,
          child: Center(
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
                  const SizedBox(height: 8),
                  const Text(
                    "Check your connection and try again.",
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Color(0xFF737373)),
                  ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: () => ref.read(retailerSessionProvider.notifier).sync(),
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFFFF7A00),
                    ),
                    child: const Text('Retry'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final sessionAsync = ref.watch(retailerSessionProvider);
    final session = sessionAsync.valueOrNull;

    return _sessionGate(
      ref: ref,
      sessionAsync: sessionAsync,
      session: session,
      child: _DashboardBody(
        ref: ref,
        session: session!,
        sessionAsync: sessionAsync,
        fmtInr: _fmtInr,
        fmtDateTime: _fmtDateTime,
      ),
    );
  }
}

class _DashboardBody extends StatelessWidget {
  final WidgetRef ref;
  final RetailerSessionData session;
  final AsyncValue<RetailerSessionData?> sessionAsync;
  final String Function(num) fmtInr;
  final String Function(DateTime?) fmtDateTime;

  const _DashboardBody({
    required this.ref,
    required this.session,
    required this.sessionAsync,
    required this.fmtInr,
    required this.fmtDateTime,
  });

  @override
  Widget build(BuildContext context) {
    final shopName = session.shopName;
    final userName = shopName.isNotEmpty ? shopName : 'Retailer';

    final totalDue = fmtInr(session.totalDue);
    final lastOrder = session.lastOrder;
    final lastOrderAmt = fmtInr(
      (lastOrder?['amount'] is num)
          ? (lastOrder?['amount'] as num)
          : num.tryParse((lastOrder?['amount'] ?? '0').toString()) ?? 0,
    );
    final recentOrders = session.recentOrders;

    // ✅ IMPORTANT:
    // This screen must NOT return Scaffold.
    // RetailerShell is the scaffold + navbar holder.

    final shopLabel = shopName.isNotEmpty ? shopName : userName;

    return CustomScrollView(
      slivers: [
        SliverToBoxAdapter(
          child: RetailerDashboardHeader(
            displayName: userName,
            shopLabel: shopLabel,
            onAccountTap: () => Navigator.pushNamed(context, '/account'),
          ),
        ),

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
                    bg: Color(0xFFFEE2E2),
                    fg: Color(0xFFDC2626),
                  ),
                  StatCard(
                    label: "Last Order",
                    value: lastOrderAmt,
                    icon: Icons.shopping_bag_outlined,
                    bg: Color(0xFFDBEAFE),
                    fg: Color(0xFF2563EB),
                  ),
                ],
              ),
            ),
        ),

        // BODY
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
          sliver: SliverList(
            delegate: SliverChildListDelegate(
              [
                const SizedBox(height: 6),

                // Quick actions
                const Text(
                  "Quick Actions",
                  style: TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w900,
                    color: Color(0xFF171717),
                    letterSpacing: -0.2,
                  ),
                ),
                const SizedBox(height: 12),

                SizedBox(
                  height: 160,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    children: [
                      SizedBox(
                        width: 160,
                        child: DiyaCard(
                          onTap: () => Navigator.pushNamed(context, '/wholesalers'),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: const [
                              _RoundIcon(
                                bg: Color(0xFFE0F2FE),
                                fg: Color(0xFF0284C7),
                                icon: Icons.store,
                              ),
                              SizedBox(height: 10),
                              Text(
                                "My Wholesalers",
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF404040),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      SizedBox(
                        width: 160,
                        child: DiyaCard(
                          onTap: () => Navigator.pushNamed(context, '/payments'),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: const [
                              _RoundIcon(
                                bg: Color(0xFFDBEAFE),
                                fg: Color(0xFF2563EB),
                                icon: Icons.account_balance_wallet_outlined,
                              ),
                              SizedBox(height: 10),
                              Text(
                                "Pay Bill",
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF404040),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      SizedBox(
                        width: 160,
                        child: DiyaCard(
                          onTap: () => Navigator.pushNamed(context, '/connect'),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: const [
                              _RoundIcon(
                                bg: Color(0xFFF3E8FF),
                                fg: Color(0xFF9333EA),
                                icon: Icons.storefront,
                              ),
                              SizedBox(height: 10),
                              Text(
                                "Search Wholesalers",
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF404040),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 22),

                // Recent orders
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
                    )
                  ],
                ),
                const SizedBox(height: 10),

                if (sessionAsync.isLoading)
                  const Padding(
                    padding: EdgeInsets.only(top: 12),
                    child: Center(
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Color(0xFFFF7A00),
                      ),
                    ),
                  )
                else if (recentOrders.isEmpty)
                  const Padding(
                    padding: EdgeInsets.only(top: 8),
                    child: Text(
                      "No recent orders yet.",
                      style: TextStyle(
                        fontSize: 13,
                        color: Color(0xFF737373),
                        fontWeight: FontWeight.w600,
                      ),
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
                        : (orderNumber.isNotEmpty ? '#${orderNumber.length > 4 ? orderNumber.substring(orderNumber.length - 4) : orderNumber}' : '#');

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
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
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
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w900,
                                      color: Color(0xFF171717),
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  if (wholesalerName.isNotEmpty)
                                    Text(
                                      "Order #$orderNumber",
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 11,
                                        color: Color(0xFF525252),
                                      ),
                                    ),
                                  const SizedBox(height: 2),
                                  Text(
                                    fmtDateTime(placedAt),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Color(0xFF737373),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text(
                                  fmtInr(amount),
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w900,
                                    color: Color(0xFF171717),
                                  ),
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
                            )
                          ],
                        ),
                      ),
                    );
                  }),

                const SizedBox(height: 10),

                // ✅ Logout removed from home (should be in Account screen)
                // keep home clean for daily usage
              ],
            ),
          ),
        )
      ],
    );
  }
}

class _RoundIcon extends StatelessWidget {
  final Color bg;
  final Color fg;
  final IconData icon;

  const _RoundIcon({required this.bg, required this.fg, required this.icon});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 40,
      height: 40,
      decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
      child: Icon(icon, color: fg, size: 20),
    );
  }
}
