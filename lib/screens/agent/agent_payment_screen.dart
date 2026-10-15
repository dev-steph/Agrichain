import 'package:flutter/material.dart';
import '../../services/agro_api.dart';
import '../../services/api_client.dart';
import '../../widgets/app_scaffold.dart';
import '../../widgets/farmer_picker.dart';

class AgentPaymentScreen extends StatefulWidget {
  final String? initialFarmerId;
  const AgentPaymentScreen({super.key, this.initialFarmerId});

  @override
  State<AgentPaymentScreen> createState() => _AgentPaymentScreenState();
}

class _AgentPaymentScreenState extends State<AgentPaymentScreen> {
  final _farmerId = TextEditingController();
  final _weight = TextEditingController();
  String _commodity = 'Maize';
  String _grade = 'A';
  String? _selectedFarmerName;
  String? _selectedFarmerNrc;
  bool _loading = false;
  String? _error;
  String? _success;
  Map<String, dynamic>? _preview;

  final List<String> _commodities = const [
    'Maize', 'Soya', 'Groundnuts', 'Sunflower', 'Cotton', 'Rice', 'Beans', 'Sorghum',
  ];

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
    _weight.dispose();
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

  Future<void> _previewCalc() async {
    final w = double.tryParse(_weight.text.trim());
    if (w == null || w <= 0) {
      setState(() => _preview = null);
      return;
    }
    try {
      final res = await AgroApi.instance.calculatePayment(
        weightKg: w,
        commodityType: _commodity,
      );
      if (mounted) {
        setState(() {
          _preview = res['data'] as Map<String, dynamic>?;
        });
      }
    } catch (_) {
      // Ignore background calculation errors
    }
  }

  Future<void> _submit() async {
    if (_farmerId.text.trim().isEmpty || _weight.text.trim().isEmpty) {
      setState(() => _error = 'Farmer ID and weight are required.');
      return;
    }
    final w = double.tryParse(_weight.text.trim());
    if (w == null || w <= 0) {
      setState(() => _error = 'Please enter a valid weight in kg.');
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
      _success = null;
    });
    try {
      await AgroApi.instance.initiatePayment({
        'farmerId': _farmerId.text.trim(),
        'commodityType': _commodity,
        'weightKg': w,
        'qualityGrade': _grade,
      });
      setState(() {
        _success = 'Produce payment of ZMW ${_preview?['amount_zmw'] ?? ''} initiated successfully and queued for approval.';
        _farmerId.clear();
        _weight.clear();
        _selectedFarmerName = null;
        _selectedFarmerNrc = null;
        _preview = null;
      });
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'Failed to initiate payment.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return AppScaffold(
      title: 'Produce Intake Payment',
      subtitle: 'FRA weight recording & payout calculation',
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Farmer Selector Card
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
                    prefixIcon: Icon(Icons.badge),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Commodity and Grade
          Row(
            children: [
              Expanded(
                flex: 2,
                child: DropdownButtonFormField<String>(
                  value: _commodity,
                  decoration: const InputDecoration(
                    labelText: 'Commodity',
                    prefixIcon: Icon(Icons.grain),
                  ),
                  items: _commodities
                      .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) {
                      setState(() => _commodity = v);
                      _previewCalc();
                    }
                  },
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                flex: 1,
                child: DropdownButtonFormField<String>(
                  value: _grade,
                  decoration: const InputDecoration(labelText: 'Grade'),
                  items: const [
                    DropdownMenuItem(value: 'A', child: Text('Grade A')),
                    DropdownMenuItem(value: 'B', child: Text('Grade B')),
                    DropdownMenuItem(value: 'C', child: Text('Grade C')),
                  ],
                  onChanged: (v) => setState(() => _grade = v ?? 'A'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Weight with live calculation trigger
          TextField(
            controller: _weight,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            decoration: const InputDecoration(
              labelText: 'Weight (Kilograms)',
              hintText: 'e.g. 500',
              prefixIcon: Icon(Icons.scale),
              suffixText: 'kg',
            ),
            onChanged: (_) => _previewCalc(),
          ),
          const SizedBox(height: 16),

          // Live calculation banner
          if (_preview != null) ...[
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF1B5E20).withOpacity(0.08),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: const Color(0xFF1B5E20).withOpacity(0.25)),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'ESTIMATED PAYOUT (${_preview!['commodity_type']})',
                        style: TextStyle(color: Colors.grey[600], fontSize: 10, fontWeight: FontWeight.bold, letterSpacing: 1.1),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'ZMW ${_preview!['amount_zmw']}',
                        style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: Color(0xFF1B5E20)),
                      ),
                    ],
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        'Official FRA Rate',
                        style: TextStyle(color: Colors.grey[600], fontSize: 11),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'ZMW ${_preview!['price_per_kg_zmw']} / kg',
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
          ],

          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _loading ? null : _submit,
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
                        Icon(Icons.payments),
                        SizedBox(width: 8),
                        Text('INITIATE INTAKE PAYMENT', style: TextStyle(fontWeight: FontWeight.bold)),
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

          if (_success != null) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFFDCFCE7),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: Colors.green.withOpacity(0.3)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      Icon(Icons.check_circle, color: Colors.green),
                      SizedBox(width: 8),
                      Text('Intake Payment Queued', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.green, fontSize: 15)),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(_success!, style: TextStyle(color: Colors.green[900], fontSize: 13)),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
