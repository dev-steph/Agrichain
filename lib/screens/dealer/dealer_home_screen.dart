import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../data/user_store.dart';
import '../../widgets/app_scaffold.dart';

class DealerHomeScreen extends StatelessWidget {
  const DealerHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final user = UserStore.instance.currentUser;
    final theme = Theme.of(context);

    return AppScaffold(
      title: 'Agro-Dealer Portal',
      subtitle: user?.agencyName ?? 'FISP Input Redemption Point',
      actions: [
        IconButton(
          icon: const Icon(Icons.person_outline),
          onPressed: () => context.push('/farmer/profile'),
          tooltip: 'Dealer Profile',
        ),
        IconButton(
          icon: const Icon(Icons.logout, color: Colors.redAccent),
          onPressed: () => confirmLogout(context),
          tooltip: 'Sign Out',
        ),
      ],
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Dealer Banner
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFF0F766E), Color(0xFF115E59)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(20),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF0F766E).withOpacity(0.3),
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
                      'ACCREDITED FISP SUPPLIER',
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
                          Icon(Icons.verified, size: 12, color: Colors.amberAccent),
                          SizedBox(width: 4),
                          Text('CERTIFIED OUTLET',
                              style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold)),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  user?.agencyName ?? user?.fullName ?? 'Agro-Chemicals & Seed Depo',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    const Icon(Icons.person, color: Colors.white70, size: 16),
                    const SizedBox(width: 6),
                    Text(
                      user?.fullName ?? 'Store Manager',
                      style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(width: 14),
                    const Icon(Icons.location_on, color: Colors.white70, size: 16),
                    const SizedBox(width: 4),
                    Text(
                      user?.province ?? 'Central Province',
                      style: const TextStyle(color: Colors.white70, fontSize: 13),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // Operational Status Indicators
          Row(
            children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.teal.withOpacity(0.08),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.teal.withOpacity(0.25)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Icon(Icons.qr_code_2, size: 16, color: Colors.teal[700]),
                          const SizedBox(width: 6),
                          Text('INSTANT FISP', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.teal[800])),
                        ],
                      ),
                      const SizedBox(height: 6),
                      const Text('Scan & Redeem', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                      const Text('Verify farmer seed voucher', style: TextStyle(fontSize: 11, color: Colors.grey)),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.orange.withOpacity(0.08),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.orange.withOpacity(0.25)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Icon(Icons.inventory, size: 16, color: Colors.orange[700]),
                          const SizedBox(width: 6),
                          Text('STOCK CLAIM', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.orange[800])),
                        ],
                      ),
                      const SizedBox(height: 6),
                      const Text('MOA Settlement', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                      const Text('Track redeemed claims', style: TextStyle(fontSize: 11, color: Colors.grey)),
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),

          // Quick Navigation Menu
          const Text('INPUT DISTRIBUTION SERVICES',
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 0.8)),
          const SizedBox(height: 10),

          MenuTile(
            icon: Icons.qr_code_scanner,
            title: 'Redeem Input Voucher',
            subtitle: 'Scan QR code or enter voucher ID to disburse fertilizer/seed',
            onTap: () => context.push('/dealer/redeem'),
          ),
          MenuTile(
            icon: Icons.inventory_2_outlined,
            title: 'Voucher Claims Registry',
            subtitle: 'View redeemed vouchers, input types, and claim status',
            onTap: () => context.push('/dealer/vouchers'),
          ),
          MenuTile(
            icon: Icons.storefront_outlined,
            title: 'Store & Dealer Profile',
            subtitle: 'Business registration, agency name, and contact details',
            onTap: () => context.push('/farmer/profile'),
          ),
        ],
      ),
    );
  }
}
