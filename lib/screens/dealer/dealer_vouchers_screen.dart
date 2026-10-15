import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../services/agro_api.dart';
import '../../services/api_client.dart';
import '../../widgets/app_scaffold.dart';
import '../../widgets/status_chip.dart';

class DealerVouchersScreen extends StatefulWidget {
  const DealerVouchersScreen({super.key});

  @override
  State<DealerVouchersScreen> createState() => _DealerVouchersScreenState();
}

class _DealerVouchersScreenState extends State<DealerVouchersScreen> {
  bool _loading = true;
  String? _error;
  List<dynamic> _vouchers = [];
  String _filter = 'ALL';
  final _search = TextEditingController();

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
      final res = await AgroApi.instance.listVouchers();
      setState(() => _vouchers = (res['data'] as List?) ?? []);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'Failed to load vouchers.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<dynamic> get _filteredVouchers {
    final query = _search.text.trim().toLowerCase();
    return _vouchers.where((v) {
      if (v is! Map) return false;
      final status = (v['status'] ?? 'ISSUED').toString().toUpperCase();
      if (_filter != 'ALL' && status != _filter) return false;

      if (query.isNotEmpty) {
        final farmer = v['farmer'];
        final farmerName = (farmer is Map ? farmer['full_name'] : '').toString().toLowerCase();
        final id = (v['voucher_id'] ?? '').toString().toLowerCase();
        final input = (v['input_type'] ?? '').toString().toLowerCase();
        if (!farmerName.contains(query) && !id.contains(query) && !input.contains(query)) {
          return false;
        }
      }
      return true;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final displayed = _filteredVouchers;

    return AppScaffold(
      title: 'Voucher Records',
      subtitle: '${_vouchers.length} total vouchers in area',
      actions: [
        IconButton(
          icon: const Icon(Icons.qr_code_scanner),
          onPressed: () => context.push('/dealer/redeem'),
          tooltip: 'Redeem Voucher',
        ),
        IconButton(
          icon: const Icon(Icons.refresh),
          onPressed: _load,
          tooltip: 'Refresh',
        ),
      ],
      body: Column(
        children: [
          // Search & Filter header
          Container(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            decoration: BoxDecoration(
              color: theme.scaffoldBackgroundColor,
              border: Border(bottom: BorderSide(color: Colors.grey.withOpacity(0.12))),
            ),
            child: Column(
              children: [
                TextField(
                  controller: _search,
                  decoration: InputDecoration(
                    hintText: 'Search farmer name or voucher ID…',
                    prefixIcon: const Icon(Icons.search),
                    suffixIcon: _search.text.isNotEmpty
                        ? IconButton(
                            icon: const Icon(Icons.clear),
                            onPressed: () => setState(() => _search.clear()),
                          )
                        : null,
                  ),
                  onChanged: (_) => setState(() {}),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    _filterChip('ALL', 'All (${_vouchers.length})'),
                    const SizedBox(width: 8),
                    _filterChip('ISSUED', 'Ready (${_vouchers.where((v) => v['status'] == 'ISSUED').length})'),
                    const SizedBox(width: 8),
                    _filterChip('REDEEMED', 'Redeemed (${_vouchers.where((v) => v['status'] == 'REDEEMED').length})'),
                  ],
                ),
              ],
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
                              ElevatedButton(onPressed: _load, child: const Text('Try Again')),
                            ],
                          ),
                        ),
                      )
                    : displayed.isEmpty
                        ? Center(
                            child: Padding(
                              padding: const EdgeInsets.all(32),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.inventory_2_outlined, size: 56, color: Colors.grey[400]),
                                  const SizedBox(height: 12),
                                  const Text('No Vouchers Found', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                                  const SizedBox(height: 6),
                                  Text('Try clearing the search or changing status filter.', style: TextStyle(color: Colors.grey[600], fontSize: 12)),
                                ],
                              ),
                            ),
                          )
                        : RefreshIndicator(
                            onRefresh: _load,
                            child: ListView.separated(
                              padding: const EdgeInsets.all(16),
                              itemCount: displayed.length,
                              separatorBuilder: (_, __) => const SizedBox(height: 10),
                              itemBuilder: (ctx, i) {
                                final v = displayed[i] as Map<String, dynamic>;
                                final farmer = v['farmer'];
                                final farmerName = farmer is Map ? farmer['full_name']?.toString() ?? 'Farmer' : 'Beneficiary';
                                final id = (v['voucher_id'] ?? '').toString();
                                final inputType = (v['input_type'] ?? 'Input').toString();
                                final status = (v['status'] ?? 'ISSUED').toString();
                                final isRedeemed = status == 'REDEEMED';

                                return Card(
                                  elevation: 0.5,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(14),
                                    side: BorderSide(color: Colors.grey.withOpacity(0.15)),
                                  ),
                                  child: ListTile(
                                    leading: CircleAvatar(
                                      backgroundColor: isRedeemed ? Colors.grey[200] : const Color(0xFFDCFCE7),
                                      foregroundColor: isRedeemed ? Colors.grey : const Color(0xFF1B5E20),
                                      child: Icon(isRedeemed ? Icons.check : Icons.confirmation_number_outlined, size: 20),
                                    ),
                                    title: Text(inputType, style: const TextStyle(fontWeight: FontWeight.bold)),
                                    subtitle: Text(
                                      'Farmer: $farmerName\nID: ${id.length > 10 ? '${id.substring(0, 10)}...' : id}',
                                      style: const TextStyle(fontSize: 12),
                                    ),
                                    isThreeLine: true,
                                    trailing: Column(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      crossAxisAlignment: CrossAxisAlignment.end,
                                      children: [
                                        StatusChip(status),
                                        if (!isRedeemed) ...[
                                          const SizedBox(height: 4),
                                          const Text('Tap to redeem', style: TextStyle(fontSize: 10, color: Color(0xFF1B5E20), fontWeight: FontWeight.bold)),
                                        ],
                                      ],
                                    ),
                                    onTap: !isRedeemed ? () => context.push('/dealer/redeem') : null,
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

  Widget _filterChip(String filterKey, String label) {
    final isSelected = _filter == filterKey;
    final theme = Theme.of(context);
    return ChoiceChip(
      selected: isSelected,
      label: Text(label, style: TextStyle(fontSize: 11, fontWeight: isSelected ? FontWeight.bold : FontWeight.normal)),
      selectedColor: theme.colorScheme.primary.withOpacity(0.18),
      onSelected: (_) => setState(() => _filter = filterKey),
    );
  }
}
