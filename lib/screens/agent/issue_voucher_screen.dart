import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../services/agro_api.dart';
import '../../services/api_client.dart';
import '../../widgets/app_scaffold.dart';
import '../../widgets/farmer_picker.dart';

class IssueVoucherScreen extends StatefulWidget {
  final String? initialFarmerId;
  const IssueVoucherScreen({super.key, this.initialFarmerId});

  @override
  State<IssueVoucherScreen> createState() => _IssueVoucherScreenState();
}

class _IssueVoucherScreenState extends State<IssueVoucherScreen> {
  final _farmerId = TextEditingController();
  String? _selectedFarmerName;
  String? _selectedFarmerNrc;
  String _inputType = 'SEEDS';
  bool _loading = false;
  String? _error;
  Map<String, dynamic>? _voucher;

  @override
  void initState() {
    super.initState();
    if (widget.initialFarmerId != null) {
      _farmerId.text = widget.initialFarmerId!;
    }
  }

  @override
  void dispose() {
    _farmerId.dispose();
    super.dispose();
  }

  Future<void> _pickFarmer() async {
    final picked = await FarmerPickerSheet.show(context);
    if (picked != null) {
      setState(() {
        _farmerId.text = picked['id'] ?? '';
        _selectedFarmerName = picked['name'];
        _selectedFarmerNrc = picked['nrc'];
        _error = null;
      });
    }
  }

  Future<void> _issue() async {
    if (_farmerId.text.trim().isEmpty) {
      setState(() => _error = 'Please select or enter a Farmer ID.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
      _voucher = null;
    });
    try {
      final res = await AgroApi.instance.generateVoucher(
        farmerId: _farmerId.text.trim(),
        inputType: _inputType,
      );
      setState(() => _voucher = res['data'] as Map<String, dynamic>?);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'Failed to issue voucher.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return AppScaffold(
      title: 'Issue FISP Voucher',
      subtitle: 'Electronic subsidy entitlement',
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Select Farmer Box
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: theme.colorScheme.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: theme.colorScheme.primary.withOpacity(0.2)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Farmer Information',
                      style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                    ),
                    TextButton.icon(
                      onPressed: _pickFarmer,
                      icon: const Icon(Icons.person_search, size: 18),
                      label: const Text('Pick Farmer'),
                    ),
                  ],
                ),
                if (_selectedFarmerName != null) ...[
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.primary.withOpacity(0.08),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      children: [
                        CircleAvatar(
                          backgroundColor: theme.colorScheme.primary,
                          radius: 18,
                          child: const Icon(Icons.check, color: Colors.white, size: 18),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                _selectedFarmerName!,
                                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                              ),
                              Text('NRC: ${_selectedFarmerNrc ?? '—'}', style: TextStyle(color: Colors.grey[600], fontSize: 12)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                TextField(
                  controller: _farmerId,
                  decoration: const InputDecoration(
                    labelText: 'Farmer ID (UUID)',
                    hintText: 'Select above or paste UUID',
                    prefixIcon: Icon(Icons.fingerprint),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Input type selection
          DropdownButtonFormField<String>(
            value: _inputType,
            decoration: const InputDecoration(
              labelText: 'Subsidized Input Type',
              prefixIcon: Icon(Icons.inventory_2),
            ),
            items: const [
              DropdownMenuItem(value: 'SEEDS', child: Text('🌱 Certified Seed Pack')),
              DropdownMenuItem(value: 'FERTILIZER', child: Text('🧪 D-Compound / Urea Fertilizer')),
              DropdownMenuItem(value: 'EQUIPMENT', child: Text('🛠️ Agricultural Tools & Equipment')),
            ],
            onChanged: (v) => setState(() => _inputType = v ?? 'SEEDS'),
          ),
          const SizedBox(height: 20),

          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _loading ? null : _issue,
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 16),
              ),
              child: _loading
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, valueColor: AlwaysStoppedAnimation(Colors.white)),
                    )
                  : const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.qr_code_2),
                        SizedBox(width: 8),
                        Text('GENERATE DIGITAL VOUCHER', style: TextStyle(fontWeight: FontWeight.bold)),
                      ],
                    ),
            ),
          ),

          if (_error != null) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFFEE2E2),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: Colors.redAccent.withOpacity(0.3)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.error_outline, color: Colors.red),
                  const SizedBox(width: 8),
                  Expanded(child: Text(_error!, style: const TextStyle(color: Colors.red))),
                ],
              ),
            ),
          ],

          if (_voucher != null) ...[
            const SizedBox(height: 24),
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF1B5E20), Color(0xFF2E7D32)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(18),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF1B5E20).withOpacity(0.3),
                    blurRadius: 12,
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
                      const Row(
                        children: [
                          Icon(Icons.verified, color: Color(0xFFF9A825), size: 20),
                          SizedBox(width: 6),
                          Text(
                            'VOUCHER ISSUED',
                            style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13, letterSpacing: 1.1),
                          ),
                        ],
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.white24,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          _voucher!['input_type']?.toString() ?? '',
                          style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
                        ),
                      ),
                    ],
                  ),
                  const Divider(color: Colors.white24, height: 24),
                  Text(
                    'Voucher ID:',
                    style: TextStyle(color: Colors.white.withOpacity(0.7), fontSize: 11),
                  ),
                  const SizedBox(height: 2),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          _voucher!['voucher_id']?.toString() ?? '',
                          style: const TextStyle(
                            color: Colors.white,
                            fontFamily: 'monospace',
                            fontWeight: FontWeight.bold,
                            fontSize: 14,
                          ),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.copy, color: Colors.white, size: 18),
                        onPressed: () {
                          Clipboard.setData(ClipboardData(text: _voucher!['voucher_id']?.toString() ?? ''));
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Voucher ID copied')),
                          );
                        },
                      ),
                    ],
                  ),
                  if (_voucher!['farmer'] is Map) ...[
                    const SizedBox(height: 8),
                    Text(
                      'Farmer: ${(_voucher!['farmer'] as Map)['full_name']}',
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
                    ),
                  ],
                  const SizedBox(height: 8),
                  Text(
                    'Status: ${_voucher!['status']} · Can now be redeemed by agro-dealer',
                    style: const TextStyle(color: Colors.white70, fontSize: 12),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
