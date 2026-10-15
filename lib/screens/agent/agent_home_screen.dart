import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../data/user_store.dart';
import '../../widgets/app_scaffold.dart';

class AgentHomeScreen extends StatelessWidget {
  const AgentHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final user = UserStore.instance.currentUser;
    final theme = Theme.of(context);

    return AppScaffold(
      title: 'Field Agent Console',
      subtitle: '${user?.fullName ?? 'Officer'} · ${user?.province ?? 'Field Operations'}',
      actions: [
        IconButton(
          icon: const Icon(Icons.person_outline),
          onPressed: () => context.push('/farmer/profile'),
          tooltip: 'Agent Profile',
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
          // Agent Banner
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [theme.colorScheme.primary, const Color(0xFF2E7D32)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(20),
              boxShadow: [
                BoxShadow(
                  color: theme.colorScheme.primary.withOpacity(0.25),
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
                    const Text('FRA FIELD OPERATIONS',
                        style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.bold, letterSpacing: 1.1)),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF9A825),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Text('ACTIVE AGENT', style: TextStyle(color: Colors.black, fontSize: 10, fontWeight: FontWeight.bold)),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  user?.fullName ?? 'Field Officer',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '${user?.province ?? 'National'} Operations Depot · Digital Extension',
                  style: const TextStyle(color: Colors.white70, fontSize: 13),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),

          const Padding(
            padding: EdgeInsets.only(left: 4, bottom: 8),
            child: Text(
              'PRODUCER & FISP MANAGEMENT',
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 1.1),
            ),
          ),
          MenuTile(
            icon: Icons.person_add,
            title: 'Register Farmer',
            subtitle: 'Digital registration, NRC verification & farm sizing',
            onTap: () => context.push('/agent/register-farmer'),
          ),
          const SizedBox(height: 4),
          MenuTile(
            icon: Icons.groups,
            title: 'Farmer Registry Directory',
            subtitle: 'Search, review farmer profiles & launch quick actions',
            onTap: () => context.push('/agent/farmers'),
          ),
          const SizedBox(height: 4),
          MenuTile(
            icon: Icons.verified,
            title: 'FISP Eligibility Verification',
            subtitle: 'Real-time subsidy check by NRC & hectarage qualification',
            onTap: () => context.push('/agent/fisp'),
          ),
          const SizedBox(height: 4),
          MenuTile(
            icon: Icons.qr_code_2,
            title: 'Issue FISP E-Voucher',
            subtitle: 'Generate input allocation vouchers with farmer picker',
            onTap: () => context.push('/agent/issue-voucher'),
          ),

          const SizedBox(height: 16),
          const Padding(
            padding: EdgeInsets.only(left: 4, bottom: 8),
            child: Text(
              'INTAKE & LOGISTICS',
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 1.1),
            ),
          ),
          MenuTile(
            icon: Icons.payments,
            title: 'Initiate Produce Payment',
            subtitle: 'Weigh produce, compute ZMW payout & submit for approval',
            onTap: () => context.push('/agent/payment'),
          ),
          const SizedBox(height: 4),
          MenuTile(
            icon: Icons.local_shipping,
            title: 'Logistics & Dispatch',
            subtitle: 'Schedule collection trucks & track delivery status',
            onTap: () => context.push('/agent/logistics'),
          ),
        ],
      ),
    );
  }
}
