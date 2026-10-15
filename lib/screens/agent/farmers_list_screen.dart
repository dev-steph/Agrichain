import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import '../../services/agro_api.dart';
import '../../services/api_client.dart';
import '../../widgets/app_scaffold.dart';

class FarmersListScreen extends StatefulWidget {
  const FarmersListScreen({super.key});

  @override
  State<FarmersListScreen> createState() => _FarmersListScreenState();
}

class _FarmersListScreenState extends State<FarmersListScreen> {
  final _search = TextEditingController();
  bool _loading = true;
  String? _error;
  List<dynamic> _farmers = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await AgroApi.instance.listFarmers(search: _search.text.trim());
      setState(() => _farmers = (res['data'] as List?) ?? []);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'Failed to load farmers.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showFarmerSheet(Map<String, dynamic> f) {
    final theme = Theme.of(context);
    final farmerId = f['farmer_id']?.toString() ?? '';
    final name = f['full_name']?.toString() ?? 'Farmer';
    final nrc = f['nrc_number']?.toString() ?? '—';
    final phone = f['phone']?.toString() ?? '—';
    final province = f['province']?.toString() ?? '—';

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: theme.scaffoldBackgroundColor,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey[300],
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 16),
            // Header
            Row(
              children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: theme.colorScheme.primary,
                  child: Text(
                    name.isNotEmpty ? name[0].toUpperCase() : '?',
                    style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.bold),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                      const SizedBox(height: 2),
                      Text('NRC: $nrc', style: TextStyle(color: Colors.grey[600], fontSize: 13, fontWeight: FontWeight.w500)),
                      Text('📍 $province Province', style: TextStyle(color: Colors.grey[500], fontSize: 12)),
                    ],
                  ),
                ),
              ],
            ),
            const Divider(height: 28),

            // Quick Info Tiles
            Row(
              children: [
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surface,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: Colors.grey.withOpacity(0.15)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('PHONE', style: TextStyle(color: Colors.grey[600], fontSize: 10, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 2),
                        Text(phone, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.surface,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: Colors.grey.withOpacity(0.15)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('REGISTRY ID', style: TextStyle(color: Colors.grey[600], fontSize: 10, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 2),
                        InkWell(
                          onTap: () {
                            Clipboard.setData(ClipboardData(text: farmerId));
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Farmer ID copied')),
                            );
                          },
                          child: Row(
                            children: [
                              Expanded(
                                child: Text(
                                  farmerId.length > 8 ? '${farmerId.substring(0, 8)}...' : farmerId,
                                  style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13, fontFamily: 'monospace'),
                                ),
                              ),
                              const Icon(Icons.copy, size: 14, color: Colors.grey),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            const Text(
              'FIELD ACTIONS FOR THIS FARMER',
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 1.1),
            ),
            const SizedBox(height: 10),

            // Action Buttons
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                ActionChip(
                  avatar: const Icon(Icons.verified, size: 18, color: Colors.green),
                  label: const Text('Check FISP'),
                  onPressed: () {
                    Navigator.pop(ctx);
                    context.push('/agent/fisp');
                  },
                ),
                ActionChip(
                  avatar: const Icon(Icons.qr_code_2, size: 18, color: Colors.amber),
                  label: const Text('Issue Voucher'),
                  onPressed: () {
                    Navigator.pop(ctx);
                    context.push('/agent/issue-voucher');
                  },
                ),
                ActionChip(
                  avatar: const Icon(Icons.payments, size: 18, color: Colors.blue),
                  label: const Text('Initiate Payment'),
                  onPressed: () {
                    Navigator.pop(ctx);
                    context.push('/agent/payment');
                  },
                ),
                ActionChip(
                  avatar: const Icon(Icons.local_shipping, size: 18, color: Colors.teal),
                  label: const Text('Schedule Delivery'),
                  onPressed: () {
                    Navigator.pop(ctx);
                    context.push('/agent/logistics');
                  },
                ),
              ],
            ),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('CLOSE'),
              ),
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return AppScaffold(
      title: 'Farmer Registry',
      subtitle: '${_farmers.length} registered producers',
      actions: [
        IconButton(
          icon: const Icon(Icons.person_add),
          onPressed: () => context.push('/agent/register-farmer'),
          tooltip: 'Register Farmer',
        ),
        IconButton(
          icon: const Icon(Icons.refresh),
          onPressed: _load,
          tooltip: 'Refresh',
        ),
      ],
      body: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: theme.scaffoldBackgroundColor,
              border: Border(bottom: BorderSide(color: Colors.grey.withOpacity(0.15))),
            ),
            child: TextField(
              controller: _search,
              decoration: InputDecoration(
                hintText: 'Search by farmer name, NRC, or phone…',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: _search.text.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.clear),
                        onPressed: () {
                          _search.clear();
                          _load();
                        },
                      )
                    : IconButton(
                        icon: const Icon(Icons.arrow_forward),
                        onPressed: _load,
                      ),
              ),
              onSubmitted: (_) => _load(),
            ),
          ),
          Expanded(
            child: _loading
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
                              Text(_error!),
                              const SizedBox(height: 16),
                              ElevatedButton(onPressed: _load, child: const Text('Retry')),
                            ],
                          ),
                        ),
                      )
                    : _farmers.isEmpty
                        ? Center(
                            child: Padding(
                              padding: const EdgeInsets.all(32),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.person_search, size: 64, color: Colors.grey[400]),
                                  const SizedBox(height: 16),
                                  const Text('No Farmers Found', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                                  const SizedBox(height: 8),
                                  Text(
                                    'Try adjusting your search criteria, or register a new farmer into the registry.',
                                    textAlign: TextAlign.center,
                                    style: TextStyle(color: Colors.grey[600], fontSize: 13),
                                  ),
                                  const SizedBox(height: 20),
                                  ElevatedButton.icon(
                                    onPressed: () => context.push('/agent/register-farmer'),
                                    icon: const Icon(Icons.person_add),
                                    label: const Text('Register New Farmer'),
                                  ),
                                ],
                              ),
                            ),
                          )
                        : RefreshIndicator(
                            onRefresh: _load,
                            child: ListView.separated(
                              padding: const EdgeInsets.all(12),
                              itemCount: _farmers.length,
                              separatorBuilder: (_, __) => const SizedBox(height: 8),
                              itemBuilder: (ctx, i) {
                                final f = _farmers[i] as Map<String, dynamic>;
                                final name = f['full_name']?.toString() ?? '—';
                                final nrc = f['nrc_number']?.toString() ?? '—';
                                final province = f['province']?.toString() ?? '—';
                                final phone = f['phone']?.toString();

                                return Card(
                                  elevation: 0.5,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                    side: BorderSide(color: Colors.grey.withOpacity(0.15)),
                                  ),
                                  child: ListTile(
                                    leading: CircleAvatar(
                                      backgroundColor: theme.colorScheme.primary.withOpacity(0.12),
                                      foregroundColor: theme.colorScheme.primary,
                                      child: Text(
                                        name.isNotEmpty ? name[0].toUpperCase() : '?',
                                        style: const TextStyle(fontWeight: FontWeight.bold),
                                      ),
                                    ),
                                    title: Text(name, style: const TextStyle(fontWeight: FontWeight.bold)),
                                    subtitle: Text(
                                      'NRC: $nrc · $province${phone != null && phone.isNotEmpty ? '\n📞 $phone' : ''}',
                                      style: TextStyle(fontSize: 12, color: Colors.grey[600]),
                                    ),
                                    isThreeLine: phone != null && phone.isNotEmpty,
                                    trailing: const Icon(Icons.chevron_right, size: 20, color: Colors.grey),
                                    onTap: () => _showFarmerSheet(f),
                                  ),
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }
}
