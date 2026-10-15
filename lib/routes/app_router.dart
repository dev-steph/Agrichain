// lib/routes/app_router.dart
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../screens/auth/auth_screens.dart';
import '../screens/admin/admin_screens.dart';
import '../screens/farmer/farmer_home_screen.dart';
import '../screens/farmer/farmer_vouchers_screen.dart';
import '../screens/farmer/farmer_payments_screen.dart';
import '../screens/farmer/farmer_profile_screen.dart';
import '../screens/agent/agent_home_screen.dart';
import '../screens/agent/register_farmer_screen.dart';
import '../screens/agent/farmers_list_screen.dart';
import '../screens/agent/fisp_agent_screen.dart';
import '../screens/agent/issue_voucher_screen.dart';
import '../screens/agent/agent_logistics_screen.dart';
import '../screens/agent/agent_payment_screen.dart';
import '../screens/dealer/dealer_home_screen.dart';
import '../screens/dealer/redeem_voucher_screen.dart';
import '../screens/dealer/dealer_vouchers_screen.dart';
import '../screens/transporter/transporter_home_screen.dart';
import '../screens/transporter/collections_screen.dart';
import '../data/user_store.dart';

final GoRouter appRouter = GoRouter(
  initialLocation: '/',
  routes: [
    GoRoute(path: '/', builder: (context, state) => const SplashScreen()),
    GoRoute(path: '/login', builder: (context, state) => const MultiRoleLoginScreen()),
    GoRoute(path: '/signup', builder: (context, state) => const SignupScreen()),

    // Admin (mobile overview)
    GoRoute(path: '/admin_dashboard', builder: (context, state) => const AdminDashboardScreen()),
    GoRoute(path: '/admin_profile', builder: (context, state) => const AdminProfileScreen()),

    // Farmer
    GoRoute(path: '/farmer', builder: (context, state) => const FarmerHomeScreen()),
    GoRoute(path: '/farmer/vouchers', builder: (context, state) => const FarmerVouchersScreen()),
    GoRoute(path: '/farmer/payments', builder: (context, state) => const FarmerPaymentsScreen()),
    GoRoute(path: '/farmer/profile', builder: (context, state) => const FarmerProfileScreen()),

    // Field agent / FISP officer
    GoRoute(path: '/agent', builder: (context, state) => const AgentHomeScreen()),
    GoRoute(path: '/agent/register-farmer', builder: (context, state) => const RegisterFarmerScreen()),
    GoRoute(path: '/agent/farmers', builder: (context, state) => const FarmersListScreen()),
    GoRoute(path: '/agent/fisp', builder: (context, state) => const FispAgentScreen()),
    GoRoute(path: '/agent/issue-voucher', builder: (context, state) => const IssueVoucherScreen()),
    GoRoute(path: '/agent/logistics', builder: (context, state) => const AgentLogisticsScreen()),
    GoRoute(path: '/agent/payment', builder: (context, state) => const AgentPaymentScreen()),

    // Agro-dealer
    GoRoute(path: '/dealer', builder: (context, state) => const DealerHomeScreen()),
    GoRoute(path: '/dealer/redeem', builder: (context, state) => const RedeemVoucherScreen()),
    GoRoute(path: '/dealer/vouchers', builder: (context, state) => const DealerVouchersScreen()),

    // Transporter
    GoRoute(path: '/transporter', builder: (context, state) => const TransporterHomeScreen()),
    GoRoute(path: '/transporter/collections', builder: (context, state) => const CollectionsScreen()),

    // Fallback
    GoRoute(
      path: '/user_dashboard',
      builder: (context, state) {
        final role = UserStore.instance.currentUser?.role ?? 'User';
        final home = UserStore.instance.homeRouteForRole(role);
        if (home != '/user_dashboard') {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (context.mounted) context.go(home);
          });
        }
        return Scaffold(
          appBar: AppBar(title: Text('$role Dashboard')),
          body: Center(child: Text('Redirecting…')),
        );
      },
    ),
  ],
);
