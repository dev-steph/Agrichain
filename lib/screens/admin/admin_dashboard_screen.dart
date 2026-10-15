// lib/screens/admin/admin_dashboard_screen.dart
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../data/user_store.dart';
import '../../services/agro_api.dart';
import '../../services/api_client.dart';
import '../../widgets/app_scaffold.dart';
import '../../widgets/stat_card.dart';

class AdminDashboardScreen extends StatefulWidget {
  const AdminDashboardScreen({super.key});

  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic>? _stats;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await AgroApi.instance.dashboardAnalytics();
      setState(() => _stats = res['data'] as Map<String, dynamic>?);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'Could not load dashboard. Is the API running?');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final admin = UserStore.instance.currentUser;
    final s = _stats;

    return AppScaffold(
      title: admin?.fullName ?? 'FRA Administrator',
      subtitle: admin?.province != null ? 'National FRA Console · ${admin!.province}' : 'National FRA Command Console',
      actions: [
        IconButton(
          icon: const Icon(Icons.refresh),
          onPressed: _load,
          tooltip: 'Refresh Analytics',
        ),
        IconButton(
          icon: const Icon(Icons.person_outline),
          onPressed: () => context.go('/admin_profile'),
          tooltip: 'Admin Profile',
        ),
        IconButton(
          icon: const Icon(Icons.logout, color: Colors.redAccent),
          onPressed: () => confirmLogout(context),
          tooltip: 'Sign Out',
        ),
      ],
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (_error != null)
                    Card(
                      color: const Color(0xFFFEE2E2),
                      margin: const EdgeInsets.only(bottom: 16),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Row(
                          children: [
                            const Icon(Icons.error_outline, color: Colors.red),
                            const SizedBox(width: 8),
                            Expanded(child: Text(_error!, style: const TextStyle(color: Colors.red))),
                          ],
                        ),
                      ),
                    ),

                  // FRA Executive Banner
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [Color(0xFF1E3A8A), Color(0xFF1E293B)],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      borderRadius: BorderRadius.circular(20),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF1E3A8A).withOpacity(0.3),
                          blurRadius: 10,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              'AGRICHAIN NATIONAL EXECUTIVE',
                              style: TextStyle(
                                color: Colors.white70,
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                                letterSpacing: 1.1,
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                              decoration: BoxDecoration(
                                color: Colors.white24,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Row(
                                children: const [
                                  Icon(Icons.shield, size: 12, color: Colors.amberAccent),
                                  SizedBox(width: 4),
                                  Text('SUPERVISORY ACCESS',
                                      style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold)),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Text(
                          admin?.fullName ?? 'Food Reserve Agency Officer',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 20,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Row(
                          children: [
                            const Icon(Icons.verified_user, color: Colors.white70, size: 16),
                            const SizedBox(width: 6),
                            Text(
                              admin?.role ?? 'FRA_ADMIN',
                              style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
                            ),
                            const SizedBox(width: 14),
                            const Icon(Icons.domain, color: Colors.white70, size: 16),
                            const SizedBox(width: 4),
                            const Text(
                              'Republic of Zambia',
                              style: TextStyle(color: Colors.white70, fontSize: 13),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),

                  // Analytics Grid
                  const Text('KEY PERFORMANCE INDICATORS',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 0.8)),
                  const SizedBox(height: 10),
                  GridView.count(
                    crossAxisCount: 2,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    crossAxisSpacing: 12,
                    mainAxisSpacing: 12,
                    childAspectRatio: 1.15,
                    children: [
                      StatCard(
                        icon: Icons.groups,
                        iconColor: theme.colorScheme.primary,
                        iconBackgroundColor: theme.colorScheme.primary.withOpacity(0.1),
                        title: 'Farmers',
                        value: '${s?['totalFarmers'] ?? 0}',
                        trendValue: 'Registered Registry',
                      ),
                      StatCard(
                        icon: Icons.confirmation_number,
                        iconColor: theme.colorScheme.secondary,
                        iconBackgroundColor: theme.colorScheme.secondary.withOpacity(0.1),
                        title: 'Vouchers',
                        value: '${s?['totalVouchers'] ?? 0}',
                        trendValue: '${s?['vouchersRedeemed'] ?? 0} redeemed',
                      ),
                      StatCard(
                        icon: Icons.local_shipping,
                        iconColor: Colors.blue,
                        iconBackgroundColor: Colors.blue.withOpacity(0.1),
                        title: 'In transit',
                        value: '${s?['deliveriesInTransit'] ?? 0}',
                        trendValue: 'Deliveries tracked',
                      ),
                      StatCard(
                        icon: Icons.warehouse,
                        iconColor: Colors.orange,
                        iconBackgroundColor: Colors.orange.withOpacity(0.1),
                        title: 'Storage',
                        value: '${s?['storageUtilizationPct'] ?? 0}%',
                        trendValue: '${s?['totalStockKg'] ?? 0} kg stocked',
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),

                  // Web portal callout
                  const Text('SYSTEM MANAGEMENT',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 0.8)),
                  const SizedBox(height: 10),
                  MenuTile(
                    icon: Icons.web,
                    title: 'Web Admin Portal',
                    subtitle: 'Full desktop console for batch approvals, CSV exports, & user setup',
                    onTap: () {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text(
                            'Open admin-portal at http://localhost:5173 to access batch payments and full reports.',
                          ),
                        ),
                      );
                    },
                  ),
                  MenuTile(
                    icon: Icons.badge_outlined,
                    title: 'Administrator Credentials',
                    subtitle: 'Inspect current profile, administrative role, and security details',
                    onTap: () => context.go('/admin_profile'),
                  ),
                ],
              ),
            ),
    );
  }
}
