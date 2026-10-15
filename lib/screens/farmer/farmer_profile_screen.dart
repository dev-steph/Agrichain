import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../data/user_store.dart';
import '../../widgets/app_scaffold.dart';

class FarmerProfileScreen extends StatelessWidget {
  const FarmerProfileScreen({super.key});

  void _copyToClipboard(BuildContext context, String text, String label) {
    Clipboard.setData(ClipboardData(text: text));
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('$label copied to clipboard'),
        duration: const Duration(seconds: 2),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final u = UserStore.instance.currentUser;
    if (u == null) {
      return const Scaffold(body: Center(child: Text('Not signed in')));
    }

    Widget infoTile(IconData icon, String label, String value, {bool copyable = false}) {
      if (value.isEmpty) return const SizedBox.shrink();
      return Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: theme.colorScheme.surface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: Colors.grey.withOpacity(0.15)),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: theme.colorScheme.primary.withOpacity(0.08),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(icon, size: 20, color: theme.colorScheme.primary),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(label, style: TextStyle(color: Colors.grey[600], fontSize: 11, fontWeight: FontWeight.w500)),
                  const SizedBox(height: 2),
                  Text(value, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                ],
              ),
            ),
            if (copyable)
              IconButton(
                icon: const Icon(Icons.copy, size: 18, color: Colors.grey),
                onPressed: () => _copyToClipboard(context, value, label),
                tooltip: 'Copy',
              ),
          ],
        ),
      );
    }

    return AppScaffold(
      title: 'Profile & Account',
      subtitle: '${u.role} · ${u.province}',
      actions: [
        IconButton(
          icon: const Icon(Icons.logout, color: Colors.redAccent),
          onPressed: () => confirmLogout(context),
          tooltip: 'Sign Out',
        ),
      ],
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Header Card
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
                  blurRadius: 12,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Column(
              children: [
                CircleAvatar(
                  radius: 38,
                  backgroundColor: Colors.white,
                  child: CircleAvatar(
                    radius: 35,
                    backgroundColor: theme.colorScheme.primary,
                    child: Text(
                      u.initials,
                      style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  u.fullName,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 4),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    u.role.toUpperCase(),
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 1.1,
                    ),
                  ),
                ),
                if (u.province.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(
                    '📍 ${u.province} Province',
                    style: const TextStyle(color: Colors.white70, fontSize: 13),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 20),

          // Primary Identification
          const Padding(
            padding: EdgeInsets.only(left: 4, bottom: 8),
            child: Text(
              'IDENTIFICATION & CONTACT',
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 1.1),
            ),
          ),
          infoTile(Icons.badge, 'NRC / ID Number', u.nrc, copyable: true),
          infoTile(Icons.email, 'Email Address', u.email, copyable: true),
          infoTile(Icons.phone, 'Phone Number', u.phone, copyable: true),
          infoTile(Icons.location_on, 'Registered Province', u.province),

          // Role-specific Details
          if (u.farmSize != null || u.cropType != null || u.agencyName != null || u.vehicleReg != null || u.department != null) ...[
            const SizedBox(height: 12),
            const Padding(
              padding: EdgeInsets.only(left: 4, bottom: 8),
              child: Text(
                'ROLE SPECIFIC DETAILS',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 1.1),
              ),
            ),
            if (u.farmSize != null && u.farmSize!.isNotEmpty)
              infoTile(Icons.landscape, 'Farm Size', '${u.farmSize} Hectares'),
            if (u.cropType != null && u.cropType!.isNotEmpty)
              infoTile(Icons.grass, 'Primary Crop', u.cropType!),
            if (u.agencyName != null && u.agencyName!.isNotEmpty)
              infoTile(Icons.store, 'Agro-Dealership / Agency', u.agencyName!),
            if (u.vehicleReg != null && u.vehicleReg!.isNotEmpty)
              infoTile(Icons.local_shipping, 'Vehicle Registration', u.vehicleReg!, copyable: true),
            if (u.department != null && u.department!.isNotEmpty)
              infoTile(Icons.business, 'Department / Agency', u.department!),
          ],

          const SizedBox(height: 20),
          // Logout button
          OutlinedButton.icon(
            onPressed: () => confirmLogout(context),
            style: OutlinedButton.styleFrom(
              foregroundColor: Colors.redAccent,
              side: const BorderSide(color: Colors.redAccent),
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
            icon: const Icon(Icons.logout),
            label: const Text('SIGN OUT', style: TextStyle(fontWeight: FontWeight.bold)),
          ),
          const SizedBox(height: 24),
        ],
      ),
    );
  }
}
