import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../data/user_store.dart';
import '../../widgets/app_scaffold.dart';

class TransporterHomeScreen extends StatelessWidget {
  const TransporterHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final user = UserStore.instance.currentUser;
    final theme = Theme.of(context);

    return AppScaffold(
      title: 'Transporter Fleet',
      subtitle: user?.vehicleReg != null
          ? 'Vehicle: ${user!.vehicleReg}'
          : 'Logistics Operations',
      actions: [
        IconButton(
          icon: const Icon(Icons.person_outline),
          onPressed: () => context.push('/farmer/profile'),
          tooltip: 'Driver Profile',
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
          // Vehicle & Driver Banner
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [const Color(0xFF0284C7), const Color(0xFF0369A1)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(20),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF0284C7).withOpacity(0.3),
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
                      'FRA LOGISTICS PARTNER',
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
                          Icon(Icons.check_circle, size: 12, color: Colors.lightGreenAccent),
                          SizedBox(width: 4),
                          Text('ACTIVE FLEET',
                              style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold)),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  user?.fullName ?? 'Fleet Driver',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    const Icon(Icons.directions_car, color: Colors.white70, size: 16),
                    const SizedBox(width: 6),
                    Text(
                      'Plate: ${user?.vehicleReg ?? 'ZMB-9481-B'}',
                      style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(width: 14),
                    const Icon(Icons.location_on, color: Colors.white70, size: 16),
                    const SizedBox(width: 4),
                    Text(
                      user?.province ?? 'Copperbelt Depot',
                      style: const TextStyle(color: Colors.white70, fontSize: 13),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // Operational Status Overview
          Row(
            children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.blue.withOpacity(0.08),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.blue.withOpacity(0.25)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Icon(Icons.inventory, size: 16, color: Colors.blue[700]),
                          const SizedBox(width: 6),
                          Text('DISPATCH', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.blue[800])),
                        ],
                      ),
                      const SizedBox(height: 6),
                      const Text('Ready for Pickup', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                      const Text('Track assigned waybills', style: TextStyle(fontSize: 11, color: Colors.grey)),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 12),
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
                          Icon(Icons.warehouse, size: 16, color: Colors.teal[700]),
                          const SizedBox(width: 6),
                          Text('DEPOT DROP', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.teal[800])),
                        ],
                      ),
                      const SizedBox(height: 6),
                      const Text('FRA Silos', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                      const Text('Direct grain transfer', style: TextStyle(fontSize: 11, color: Colors.grey)),
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),

          // Quick Navigation Menu
          const Text('LOGISTICS SERVICES',
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 0.8)),
          const SizedBox(height: 10),

          MenuTile(
            icon: Icons.local_shipping,
            title: 'Assigned Collections',
            subtitle: 'Update 4-step delivery progress & view waybills',
            onTap: () => context.push('/transporter/collections'),
          ),
          MenuTile(
            icon: Icons.person_outline,
            title: 'Driver & Vehicle Profile',
            subtitle: 'Review license details, phone, and assigned truck',
            onTap: () => context.push('/farmer/profile'),
          ),
        ],
      ),
    );
  }
}
