import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../widgets/app_scaffold.dart';

class AdminProfileScreen extends StatelessWidget {
  const AdminProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => context.go('/admin_dashboard'),
        ),
        title: Text(
          'ADMIN PROFILE',
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.bold,
            letterSpacing: 1.1,
            color: isDark ? theme.colorScheme.secondary : theme.colorScheme.primary,
          ),
        ),
        centerTitle: true,
        actions: [
          IconButton(
            icon: const Icon(Icons.logout, color: Colors.red),
            onPressed: () => confirmLogout(context),
          )
        ],
      ),
      body: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16.0),
          child: Column(
            children: [
              // Profile Summary
              const SizedBox(height: 24),
              Center(
                child: Column(
                  children: [
                    Stack(
                      alignment: Alignment.bottomRight,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(4),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: theme.colorScheme.secondary, width: 3),
                          ),
                          child: const CircleAvatar(
                            radius: 50,
                            backgroundImage: NetworkImage('https://i.pravatar.cc/150?img=11'),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.all(2),
                          decoration: BoxDecoration(
                            color: theme.colorScheme.secondary,
                            shape: BoxShape.circle,
                            border: Border.all(color: theme.scaffoldBackgroundColor, width: 2),
                          ),
                          child: const Icon(Icons.verified, color: Colors.white, size: 16),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    const Text('Director Mwamba Kapwepwe', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
                    Text('Super Admin - Head of Digital Transformation', style: TextStyle(fontSize: 12, color: theme.colorScheme.primary, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                      decoration: BoxDecoration(
                        color: theme.colorScheme.primary.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.security, size: 12, color: theme.colorScheme.primary),
                          const SizedBox(width: 4),
                          Text(
                            'OFFICIAL VERIFIED ACCOUNT',
                            style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: theme.colorScheme.primary),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 32),

              // System Stats
              Row(
                children: [
                  Expanded(child: _buildStatBox('LAST LOGIN', '2 mins ago', theme, isDark)),
                  const SizedBox(width: 12),
                  Expanded(child: _buildStatBox('SESSIONS', '3 Active', theme, isDark)),
                  const SizedBox(width: 12),
                  Expanded(child: _buildStatBox('SECURITY', 'Secure', theme, isDark, valueColor: Colors.green)),
                ],
              ),
              const SizedBox(height: 32),

              // Settings Groups
              _buildSettingsGroup(
                title: 'ACCOUNT SETTINGS',
                isDark: isDark,
                theme: theme,
                items: [
                  _SettingsItem(icon: Icons.manage_accounts, title: 'Edit Profile', showChevron: true),
                  _SettingsItem(icon: Icons.lock, title: 'Change Password', showChevron: true),
                  _SettingsItem(icon: Icons.verified_user, title: 'Two-Factor Authentication', trailing: _buildBadge('ON', Colors.green)),
                ]
              ),
              const SizedBox(height: 24),
              
              _buildSettingsGroup(
                title: 'ADMINISTRATIVE CONTROLS',
                isDark: isDark,
                theme: theme,
                items: [
                  _SettingsItem(icon: Icons.group, title: 'User Management', showChevron: true),
                  _SettingsItem(icon: Icons.rule, title: 'Role Permissions', showChevron: true),
                  _SettingsItem(icon: Icons.receipt_long, title: 'System Audit Logs', showChevron: true),
                ]
              ),
              const SizedBox(height: 24),

              _buildSettingsGroup(
                title: 'PREFERENCES',
                isDark: isDark,
                theme: theme,
                items: [
                  _SettingsItem(icon: Icons.language, title: 'Language', trailing: const Text('English (ZM)', style: TextStyle(color: Colors.grey, fontSize: 13))),
                  _SettingsItem(icon: Icons.dark_mode, title: 'Dark Mode', trailing: _buildToggle(false, theme)),
                  _SettingsItem(icon: Icons.notifications_active, title: 'Push Notifications', trailing: _buildToggle(true, theme)),
                ]
              ),
              const SizedBox(height: 24),

              _buildSettingsGroup(
                title: 'SUPPORT & LEGAL',
                isDark: isDark,
                theme: theme,
                items: [
                  _SettingsItem(icon: Icons.help_center, title: 'Help Center', trailing: const Icon(Icons.open_in_new, size: 18, color: Colors.grey)),
                  _SettingsItem(icon: Icons.policy, title: 'Privacy Policy'),
                ]
              ),
              const SizedBox(height: 16),
              const Center(
                child: Text('FRA System Version 2.4.0-release.zm', style: TextStyle(fontSize: 10, color: Colors.grey)),
              ),
              const SizedBox(height: 24),

              // Sign out from all devices button
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: () => context.go('/login'),
                  icon: const Icon(Icons.logout),
                  label: const Text('SIGN OUT FROM ALL DEVICES'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: theme.colorScheme.primary,
                    side: BorderSide(color: theme.colorScheme.primary.withOpacity(0.2), width: 2),
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ),
              const SizedBox(height: 100), // padding for bottom nav
            ],
          ),
        ),
      ),
      bottomNavigationBar: BottomNavigationBar(
        type: BottomNavigationBarType.fixed,
        selectedItemColor: theme.colorScheme.primary,
        unselectedItemColor: Colors.grey,
        selectedFontSize: 10,
        unselectedFontSize: 10,
        currentIndex: 3, // profile active
        onTap: (index) {
          if (index == 0) {
            context.go('/admin_dashboard');
          }
        },
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.dashboard), label: 'DASHBOARD'),
          BottomNavigationBarItem(icon: Icon(Icons.analytics), label: 'REPORTS'),
          BottomNavigationBarItem(icon: Icon(Icons.agriculture), label: 'FARMERS'),
          BottomNavigationBarItem(icon: Icon(Icons.person), label: 'PROFILE'),
        ],
      ),
    );
  }

  Widget _buildStatBox(String label, String value, ThemeData theme, bool isDark, {Color? valueColor}) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF1E293B) : Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: theme.colorScheme.primary.withOpacity(0.05)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.02),
            blurRadius: 4,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          Text(label, style: const TextStyle(fontSize: 9, fontWeight: FontWeight.bold, color: Colors.grey)),
          const SizedBox(height: 4),
          Text(
            value,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.bold,
              color: valueColor ?? theme.colorScheme.primary,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSettingsGroup({
    required String title,
    required bool isDark,
    required ThemeData theme,
    required List<_SettingsItem> items,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 8.0),
          child: Text(
            title,
            style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 1.2),
          ),
        ),
        Container(
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF1E293B) : Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: theme.colorScheme.primary.withOpacity(0.05)),
          ),
          child: Column(
            children: items.asMap().entries.map((entry) {
              final int idx = entry.key;
              final _SettingsItem item = entry.value;
              return Column(
                children: [
                  ListTile(
                    leading: Icon(item.icon, color: theme.colorScheme.primary),
                    title: Text(item.title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500)),
                    trailing: item.trailing ?? (item.showChevron ? const Icon(Icons.chevron_right, color: Colors.grey) : null),
                    onTap: () {},
                  ),
                  if (idx < items.length - 1)
                    Divider(height: 1, indent: 56, color: theme.colorScheme.primary.withOpacity(0.05)),
                ],
              );
            }).toList(),
          ),
        ),
      ],
    );
  }

  Widget _buildBadge(String text, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        text,
        style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: color),
      ),
    );
  }

  Widget _buildToggle(bool isOn, ThemeData theme) {
    return Container(
      width: 40,
      height: 20,
      decoration: BoxDecoration(
        color: isOn ? theme.colorScheme.primary : Colors.grey[300],
        borderRadius: BorderRadius.circular(10),
      ),
      child: Stack(
        children: [
          AnimatedPositioned(
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeIn,
            top: 2,
            left: isOn ? 22 : 2,
            right: isOn ? 2 : 22,
            child: Container(
              width: 16,
              height: 16,
              decoration: const BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
 class _SettingsItem {
  final IconData icon;
  final String title;
  final bool showChevron;
  final Widget? trailing;

  _SettingsItem({
    required this.icon,
    required this.title,
    this.showChevron = false,
    this.trailing,
  });
}
