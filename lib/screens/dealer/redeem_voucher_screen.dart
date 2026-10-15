import 'package:flutter/material.dart';
import '../../services/agro_api.dart';
import '../../services/api_client.dart';
import '../../widgets/app_scaffold.dart';
import '../../widgets/status_chip.dart';

class RedeemVoucherScreen extends StatefulWidget {
  const RedeemVoucherScreen({super.key});

  @override
  State<RedeemVoucherScreen> createState() => _RedeemVoucherScreenState();
}

class _RedeemVoucherScreenState extends State<RedeemVoucherScreen> {
  final _id = TextEditingController();
  bool _loading = false;
  bool _looking = false;
  String? _error;
  String? _success;
  Map<String, dynamic>? _voucher;

  @override
  void dispose() {
    _id.dispose();
    super.dispose();
  }

  Future<void> _lookup() async {
    if (_id.text.trim().isEmpty) return;
    setState(() {
      _looking = true;
      _error = null;
      _success = null;
      _voucher = null;
    });
    try {
      final res = await AgroApi.instance.getVoucher(_id.text.trim());
      setState(() => _voucher = res['data'] as Map<String, dynamic>?);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _looking = false);
    }
  }

  Future<void> _redeem() async {
    if (_voucher == null) return;
    final id = _voucher!['voucher_id']?.toString() ?? _id.text.trim();
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await AgroApi.instance.redeemVoucher(id);
      setState(() {
        _voucher = res['data'] as Map<String, dynamic>?;
        _success = 'Voucher redeemed successfully! Inputs can now be disbursed to the farmer.';
      });
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return AppScaffold(
      title: 'Redeem FISP Voucher',
      subtitle: 'Agro-dealer input collection & verification',
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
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
                const Text(
                  'Enter or Scan Voucher Code',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                ),
                const SizedBox(height: 8),
                Text(
                  'Enter the 36-character UUID from the farmer\'s electronic voucher or SMS slip.',
                  style: TextStyle(color: Colors.grey[600], fontSize: 12),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: _id,
                  decoration: InputDecoration(
                    labelText: 'Voucher ID',
                    hintText: 'e.g. 7fa91823-...',
                    prefixIcon: const Icon(Icons.qr_code_scanner),
                    suffixIcon: _id.text.isNotEmpty
                        ? IconButton(
                            icon: const Icon(Icons.clear),
                            onPressed: () {
                              _id.clear();
                              setState(() {
                                _voucher = null;
                                _error = null;
                                _success = null;
                              });
                            },
                          )
                        : null,
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    onPressed: _looking ? null : _lookup,
                    icon: _looking
                        ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, valueColor: AlwaysStoppedAnimation(Colors.white)))
                        : const Icon(Icons.search),
                    label: Text(_looking ? 'Verifying with FRA Registry…' : 'VERIFY VOUCHER'),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          if (_error != null)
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

          if (_success != null) ...[
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFFDCFCE7),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: Colors.green.withOpacity(0.3)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.check_circle, color: Colors.green, size: 28),
                  const SizedBox(width: 12),
                  Expanded(child: Text(_success!, style: TextStyle(color: Colors.green[900], fontWeight: FontWeight.w600))),
                ],
              ),
            ),
            const SizedBox(height: 16),
          ],

          if (_voucher != null) ...[
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(
                  color: (_voucher!['status']?.toString() == 'REDEEMED')
                      ? Colors.grey.withOpacity(0.3)
                      : theme.colorScheme.primary.withOpacity(0.3),
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withOpacity(0.04),
                    blurRadius: 10,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        _voucher!['input_type']?.toString() ?? 'Subsidized Input',
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
                      ),
                      StatusChip(_voucher!['status']?.toString() ?? 'ISSUED'),
                    ],
                  ),
                  const Divider(height: 20),
                  _row('Voucher ID', _voucher!['voucher_id']?.toString() ?? '—', isMono: true),
                  if (_voucher!['farmer'] is Map) ...[
                    _row('Beneficiary', (_voucher!['farmer'] as Map)['full_name']?.toString() ?? '—'),
                    _row('NRC Number', (_voucher!['farmer'] as Map)['nrc_number']?.toString() ?? '—'),
                    _row('Province', (_voucher!['farmer'] as Map)['province']?.toString() ?? '—'),
                  ],
                  _row('Issue Date', _voucher!['issued_at']?.toString() ?? '—'),

                  const SizedBox(height: 16),
                  if ((_voucher!['status']?.toString() ?? '') != 'REDEEMED')
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: _loading ? null : _redeem,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF1B5E20),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                        ),
                        icon: _loading
                            ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, valueColor: AlwaysStoppedAnimation(Colors.white)))
                            : const Icon(Icons.check_circle_outline),
                        label: Text(_loading ? 'Processing Redemption…' : 'CONFIRM INPUT COLLECTION'),
                      ),
                    )
                  else
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.grey.withOpacity(0.12),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Center(
                        child: Text(
                          'ALREADY REDEEMED',
                          style: TextStyle(fontWeight: FontWeight.bold, color: Colors.grey),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _row(String label, String value, {bool isMono = false}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 100,
            child: Text(label, style: TextStyle(color: Colors.grey[600], fontSize: 12)),
          ),
          Expanded(
            child: Text(
              value,
              style: TextStyle(
                fontWeight: FontWeight.w600,
                fontSize: 13,
                fontFamily: isMono ? 'monospace' : null,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
