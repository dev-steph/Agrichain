import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../data/user_store.dart';
import '../../widgets/app_scaffold.dart';

class FarmerHomeScreen extends StatelessWidget {
  const FarmerHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final user = UserStore.instance.currentUser;
    final theme = Theme.of(context);

    return AppScaffold(
      title: 'Farmer Dashboard',
      subtitle: '${user?.fullName ?? 'Producer'} · ${user?.province ?? ''}',
      actions: [
        IconButton(
          icon: const Icon(Icons.person_outline),
          onPressed: () => context.push('/farmer/profile'),
          tooltip: 'Profile',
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
          // Welcome Banner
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
                    const Text('DIGITAL PRODUCER PORTAL',
                        style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.bold, letterSpacing: 1.1)),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: Colors.white24,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Text('FRA REGISTERED', style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold)),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  user?.fullName ?? 'Farmer',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                if (user?.nrc.isNotEmpty == true) ...[
                  const SizedBox(height: 4),
                  Text('NRC: ${user!.nrc}',
                      style: const TextStyle(color: Colors.white70, fontSize: 13)),
                ],
                if (user?.cropType != null && user!.cropType!.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text('Primary Crop: ${user.cropType} · Farm: ${user.farmSize ?? '1'} ha',
                      style: const TextStyle(color: Colors.white60, fontSize: 12)),
                ],
              ],
            ),
          ),
          const SizedBox(height: 20),

          const Padding(
            padding: EdgeInsets.only(left: 4, bottom: 8),
            child: Text(
              'SERVICES & TRANSACTIONS',
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 1.1),
            ),
          ),

          MenuTile(
            icon: Icons.confirmation_number,
            title: 'My FISP Vouchers',
            subtitle: 'Electronic vouchers for certified seed & fertilizer subsidies',
            onTap: () => context.push('/farmer/vouchers'),
          ),
          const SizedBox(height: 4),
          MenuTile(
            icon: Icons.payments,
            title: 'Payment History',
            subtitle: 'Track produce intake payments and approval status',
            onTap: () => context.push('/farmer/payments'),
          ),
          const SizedBox(height: 4),
          MenuTile(
            icon: Icons.person,
            title: 'My Farm Profile',
            subtitle: 'Personal identification, hectarage, and contact information',
            onTap: () => context.push('/farmer/profile'),
          ),
        ],
      ),
    );
  }
}
