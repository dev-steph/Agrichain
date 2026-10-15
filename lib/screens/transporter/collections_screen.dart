import 'package:flutter/material.dart';
import '../../data/user_store.dart';
import '../../services/agro_api.dart';
import '../../services/api_client.dart';
import '../../widgets/app_scaffold.dart';
import '../../widgets/status_chip.dart';

class CollectionsScreen extends StatefulWidget {
  const CollectionsScreen({super.key});

  @override
  State<CollectionsScreen> createState() => _CollectionsScreenState();
}

class _CollectionsScreenState extends State<CollectionsScreen> {
  bool _loading = true;
  String? _error;
  List<dynamic> _deliveries = [];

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
      final uid = UserStore.instance.currentUser?.id;
      final res = await AgroApi.instance.listDeliveries(transporterId: uid);
      setState(() => _deliveries = (res['data'] as List?) ?? []);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'Failed to load collections.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _updateStatus(String deliveryId, String status) async {
    try {
      await AgroApi.instance.logCheckpoint(deliveryId, {
        'status': status,
        'locationName': status == 'COLLECTED'
            ? 'Farm collection point'
            : status == 'IN_TRANSIT'
                ? 'En route on transport corridor'
                : status == 'DELIVERED'
                    ? 'Central FRA grain silo / storage facility'
                    : 'Logistics checkpoint',
        'notes': 'Status update logged via Transporter mobile app',
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Delivery marked as ${status.replaceAll('_', ' ')}'),
            backgroundColor: const Color(0xFF1B5E20),
          ),
        );
      }
      await _load();
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
  }

  void _showActions(Map<String, dynamic> d) {
    final id = d['delivery_id']?.toString();
    if (id == null) return;
    final currentStatus = d['status']?.toString();

    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 36,
                height: 4,
                margin: const EdgeInsets.only(bottom: 16),
                decoration: BoxDecoration(
                  color: Colors.grey[300],
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                child: Text(
                  'Update Collection Progress',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                ),
              ),
              const Divider(),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFFE0F2FE),
                  child: Icon(Icons.agriculture, color: Color(0xFF0284C7)),
                ),
                title: const Text('Mark Collected from Farm'),
                subtitle: const Text('Produce loaded onto vehicle at collection hub'),
                trailing: currentStatus == 'COLLECTED' ? const Icon(Icons.check, color: Colors.green) : null,
                onTap: () {
                  Navigator.pop(ctx);
                  _updateStatus(id, 'COLLECTED');
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFFEFF6FF),
                  child: Icon(Icons.local_shipping, color: Color(0xFF2563EB)),
                ),
                title: const Text('Mark In Transit'),
                subtitle: const Text('Vehicle en route to grain storage depot'),
                trailing: currentStatus == 'IN_TRANSIT' ? const Icon(Icons.check, color: Colors.green) : null,
                onTap: () {
                  Navigator.pop(ctx);
                  _updateStatus(id, 'IN_TRANSIT');
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFFF0FDF4),
                  child: Icon(Icons.warehouse, color: Color(0xFF15803D)),
                ),
                title: const Text('Mark Delivered & Offloaded'),
                subtitle: const Text('Offloaded at destination storage facility'),
                trailing: currentStatus == 'DELIVERED' ? const Icon(Icons.check, color: Colors.green) : null,
                onTap: () {
                  Navigator.pop(ctx);
                  _updateStatus(id, 'DELIVERED');
                },
              ),
              const SizedBox(height: 8),
            ],
          ),
        ),
      ),
    );
  }

  int _statusStepIndex(String? status) {
    switch (status) {
      case 'COLLECTED':
        return 1;
      case 'IN_TRANSIT':
        return 2;
      case 'DELIVERED':
        return 3;
      default:
        return 0; // SCHEDULED
    }
  }

  Widget _buildStepProgressBar(String? status) {
    final step = _statusStepIndex(status);
    final steps = ['Scheduled', 'Collected', 'In Transit', 'Delivered'];

    return Row(
      children: List.generate(steps.length * 2 - 1, (index) {
        if (index.isOdd) {
          final lineIndex = index ~/ 2;
          final isCompleted = lineIndex < step;
          return Expanded(
            child: Container(
              height: 3,
              color: isCompleted ? const Color(0xFF1B5E20) : Colors.grey[300],
            ),
          );
        } else {
          final circleIndex = index ~/ 2;
          final isCompleted = circleIndex <= step;
          return Container(
            width: 18,
            height: 18,
            decoration: BoxDecoration(
              color: isCompleted ? const Color(0xFF1B5E20) : Colors.grey[200],
              shape: BoxShape.circle,
              border: Border.all(
                color: isCompleted ? const Color(0xFF1B5E20) : Colors.grey[400]!,
                width: 2,
              ),
            ),
            child: isCompleted
                ? const Icon(Icons.check, size: 12, color: Colors.white)
                : null,
          );
        }
      }),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = UserStore.instance.currentUser;
    final theme = Theme.of(context);

    return AppScaffold(
      title: 'Assigned Collections',
      subtitle: user?.vehicleReg != null ? 'Vehicle: ${user!.vehicleReg}' : 'Logistics transport routes',
      actions: [
        IconButton(
          icon: const Icon(Icons.refresh),
          onPressed: _load,
          tooltip: 'Refresh',
        ),
      ],
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.error_outline, size: 48, color: Colors.redAccent),
                        const SizedBox(height: 12),
                        Text(_error!, textAlign: TextAlign.center),
                        const SizedBox(height: 16),
                        ElevatedButton(onPressed: _load, child: const Text('Try Again')),
                      ],
                    ),
                  ),
                )
              : _deliveries.isEmpty
                  ? Center(
                      child: Padding(
                        padding: const EdgeInsets.all(32),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.local_shipping_outlined, size: 64, color: Colors.grey[400]),
                            const SizedBox(height: 16),
                            const Text(
                              'No Collections Assigned',
                              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'When grain collection routes are scheduled and assigned to your vehicle, they will appear here.',
                              textAlign: TextAlign.center,
                              style: TextStyle(color: Colors.grey[600], fontSize: 13),
                            ),
                            const SizedBox(height: 20),
                            OutlinedButton.icon(
                              onPressed: _load,
                              icon: const Icon(Icons.refresh),
                              label: const Text('Refresh list'),
                            ),
                          ],
                        ),
                      ),
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: _deliveries.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 14),
                        itemBuilder: (ctx, i) {
                          final d = _deliveries[i] as Map<String, dynamic>;
                          final farmer = d['farmer_name'] ?? d['farmerId'] ?? 'Produce Collection';
                          final commodity = d['commodity_type'] ?? 'Produce';
                          final weight = d['weight_kg'] ?? 0;
                          final status = (d['status'] ?? 'SCHEDULED').toString();
                          final date = d['scheduled_date'] ?? d['scheduledDate'] ?? '—';
                          final id = d['delivery_id'] ?? '';

                          return Card(
                            elevation: 1,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                              side: BorderSide(color: Colors.grey.withOpacity(0.18)),
                            ),
                            child: Padding(
                              padding: const EdgeInsets.all(16),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Expanded(
                                        child: Text(
                                          farmer.toString(),
                                          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                                        ),
                                      ),
                                      StatusChip(status),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    '📦 $commodity · $weight kg',
                                    style: TextStyle(fontSize: 14, color: Colors.grey[800], fontWeight: FontWeight.w600),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    '📅 Scheduled: $date · ID: ${id.length > 8 ? '${id.substring(0, 8)}...' : id}',
                                    style: TextStyle(fontSize: 11, color: Colors.grey[500]),
                                  ),
                                  const SizedBox(height: 14),

                                  // Status Stepper Progress
                                  _buildStepProgressBar(status),
                                  const SizedBox(height: 14),

                                  // Action button
                                  SizedBox(
                                    width: double.infinity,
                                    child: OutlinedButton.icon(
                                      onPressed: () => _showActions(d),
                                      style: OutlinedButton.styleFrom(
                                        padding: const EdgeInsets.symmetric(vertical: 10),
                                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                      ),
                                      icon: const Icon(Icons.edit_location_alt, size: 18),
                                      label: const Text('Update Delivery Status'),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ),
    );
  }
}
