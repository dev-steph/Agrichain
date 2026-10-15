import 'package:flutter/material.dart';
import '../../services/agro_api.dart';
import '../../services/api_client.dart';
import '../../widgets/app_scaffold.dart';
import '../../widgets/status_chip.dart';
import '../../widgets/farmer_picker.dart';

class AgentLogisticsScreen extends StatefulWidget {
  const AgentLogisticsScreen({super.key});

  @override
  State<AgentLogisticsScreen> createState() => _AgentLogisticsScreenState();
}

class _AgentLogisticsScreenState extends State<AgentLogisticsScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabs;
  bool _loading = true;
  String? _error;
  List<dynamic> _deliveries = [];
  List<dynamic> _storage = [];
  List<dynamic> _trucks = [];

  final _farmerId = TextEditingController();
  final _weight = TextEditingController();
  final _commodity = TextEditingController(text: 'Maize');
  String? _selectedFarmerName;
  String? _transporterId;
  String? _destinationId;
  bool _scheduling = false;

  final _qr = TextEditingController();
  Map<String, dynamic>? _track;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 3, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    _farmerId.dispose();
    _weight.dispose();
    _commodity.dispose();
    _qr.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final d = await AgroApi.instance.listDeliveries();
      final s = await AgroApi.instance.listStorage();
      final t = await AgroApi.instance.listTrucks();
      setState(() {
        _deliveries = (d['data'] as List?) ?? [];
        _storage = (s['data'] as List?) ?? [];
        _trucks = (t['data'] as List?) ?? [];
      });
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'Failed to load logistics.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _schedule() async {
    if (_farmerId.text.isEmpty ||
        _transporterId == null ||
        _destinationId == null ||
        _weight.text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Fill all required fields')),
      );
      return;
    }
    setState(() => _scheduling = true);
    try {
      await AgroApi.instance.scheduleDelivery({
        'farmerId': _farmerId.text.trim(),
        'transporterId': _transporterId,
        'commodityType': _commodity.text.trim(),
        'weightKg': double.parse(_weight.text.trim()),
        'scheduledDate': DateTime.now().toUtc().toIso8601String(),
        'destinationId': _destinationId,
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Delivery scheduled')),
        );
      }
      _farmerId.clear();
      _weight.clear();
      await _load();
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    } finally {
      if (mounted) setState(() => _scheduling = false);
    }
  }

  Future<void> _doTrack() async {
    if (_qr.text.trim().isEmpty) return;
    try {
      final res = await AgroApi.instance.trackByQr(_qr.text.trim());
      setState(() => _track = res['data'] as Map<String, dynamic>?);
    } on ApiException catch (e) {
      setState(() => _track = {'error': e.message});
    }
  }

  @override
  Widget build(BuildContext context) {
    return AppScaffold(
      title: 'Logistics',
      body: Column(
        children: [
          TabBar(
            controller: _tabs,
            labelColor: Theme.of(context).colorScheme.primary,
            tabs: const [
              Tab(text: 'Deliveries'),
              Tab(text: 'Schedule'),
              Tab(text: 'Track'),
            ],
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                    ? Center(child: Text(_error!))
                    : TabBarView(
                        controller: _tabs,
                        children: [
                          RefreshIndicator(
                            onRefresh: _load,
                            child: ListView.builder(
                              itemCount: _deliveries.length,
                              itemBuilder: (ctx, i) {
                                final d = _deliveries[i] as Map<String, dynamic>;
                                return ListTile(
                                  title: Text(d['farmer_name']?.toString() ?? d['qr_code']?.toString() ?? '—'),
                                  subtitle: Text(
                                    '${d['crop_type'] ?? ''} · ${d['weight_kg'] ?? ''} kg',
                                  ),
                                  trailing: StatusChip(d['status']?.toString() ?? 'SCHEDULED'),
                                );
                              },
                            ),
                          ),
                          ListView(
                            padding: const EdgeInsets.all(16),
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: TextField(
                                      controller: _farmerId,
                                      decoration: InputDecoration(
                                        labelText: 'Farmer ID',
                                        hintText: _selectedFarmerName ?? 'UUID',
                                        helperText: _selectedFarmerName != null ? 'Farmer: $_selectedFarmerName' : null,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  OutlinedButton.icon(
                                    onPressed: () async {
                                      final picked = await FarmerPickerSheet.show(context);
                                      if (picked != null) {
                                        setState(() {
                                          _farmerId.text = picked['id'] ?? '';
                                          _selectedFarmerName = picked['name'];
                                        });
                                      }
                                    },
                                    icon: const Icon(Icons.person_search, size: 18),
                                    label: const Text('Pick'),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              DropdownButtonFormField<String>(
                                value: _transporterId,
                                decoration: const InputDecoration(labelText: 'Transporter'),
                                items: _trucks.map((t) {
                                  final m = t as Map<String, dynamic>;
                                  return DropdownMenuItem(
                                    value: m['transporter_id']?.toString(),
                                    child: Text(
                                      '${m['driver_name'] ?? ''} ${m['registration_plate'] ?? ''}',
                                    ),
                                  );
                                }).toList(),
                                onChanged: (v) => setState(() => _transporterId = v),
                              ),
                              const SizedBox(height: 8),
                              DropdownButtonFormField<String>(
                                value: _destinationId,
                                decoration: const InputDecoration(labelText: 'Storage facility'),
                                items: _storage.map((s) {
                                  final m = s as Map<String, dynamic>;
                                  return DropdownMenuItem(
                                    value: m['facility_id']?.toString(),
                                    child: Text(m['name']?.toString() ?? 'Facility'),
                                  );
                                }).toList(),
                                onChanged: (v) => setState(() => _destinationId = v),
                              ),
                              const SizedBox(height: 8),
                              TextField(
                                controller: _commodity,
                                decoration: const InputDecoration(labelText: 'Commodity'),
                              ),
                              const SizedBox(height: 8),
                              TextField(
                                controller: _weight,
                                decoration: const InputDecoration(labelText: 'Weight (kg)'),
                                keyboardType: TextInputType.number,
                              ),
                              const SizedBox(height: 16),
                              ElevatedButton(
                                onPressed: _scheduling ? null : _schedule,
                                child: Text(_scheduling ? 'Scheduling…' : 'SCHEDULE DELIVERY'),
                              ),
                            ],
                          ),
                          ListView(
                            padding: const EdgeInsets.all(16),
                            children: [
                              TextField(
                                controller: _qr,
                                decoration: const InputDecoration(labelText: 'QR / Delivery ID'),
                              ),
                              const SizedBox(height: 8),
                              ElevatedButton(onPressed: _doTrack, child: const Text('TRACK')),
                              if (_track != null) ...[
                                const SizedBox(height: 16),
                                if (_track!['error'] != null)
                                  Text(_track!['error'].toString(),
                                      style: const TextStyle(color: Colors.red))
                                else ...[
                                  Text(
                                    'Status: ${(_track!['delivery'] as Map?)?['status'] ?? '—'}',
                                    style: const TextStyle(fontWeight: FontWeight.bold),
                                  ),
                                  ...(((_track!['checkpoints'] as List?) ?? []).map((cp) {
                                    final c = cp as Map<String, dynamic>;
                                    return ListTile(
                                      dense: true,
                                      title: Text((c['checkpoint_type'] ?? '').toString().replaceAll('_', ' ')),
                                      subtitle: Text(c['location_name']?.toString() ?? ''),
                                    );
                                  })),
                                ],
                              ],
                            ],
                          ),
                        ],
                      ),
          ),
        ],
      ),
    );
  }
}
