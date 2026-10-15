import 'package:flutter/material.dart';
import '../../services/agro_api.dart';
import '../../services/api_client.dart';
import '../../widgets/app_scaffold.dart';

class RegisterFarmerScreen extends StatefulWidget {
  const RegisterFarmerScreen({super.key});

  @override
  State<RegisterFarmerScreen> createState() => _RegisterFarmerScreenState();
}

class _RegisterFarmerScreenState extends State<RegisterFarmerScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nrc = TextEditingController();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _province = TextEditingController();
  final _crop = TextEditingController(text: 'Maize');
  final _size = TextEditingController();
  bool _loading = false;
  String? _error;
  String? _success;

  final _provinces = const [
    'Central', 'Copperbelt', 'Eastern', 'Luapula', 'Lusaka',
    'Muchinga', 'Northern', 'North-Western', 'Southern', 'Western',
  ];
  String? _selectedProvince;

  @override
  void dispose() {
    _nrc.dispose();
    _name.dispose();
    _phone.dispose();
    _province.dispose();
    _crop.dispose();
    _size.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
      _success = null;
    });
    try {
      final reg = await AgroApi.instance.registerFarmer({
        'nrcNumber': _nrc.text.trim(),
        'fullName': _name.text.trim(),
        'phone': _phone.text.trim(),
        'province': _selectedProvince,
      });
      final data = reg['data'] as Map<String, dynamic>?;
      final farmerId = data?['id']?.toString() ?? data?['farmerId']?.toString();

      if (farmerId != null && _size.text.trim().isNotEmpty) {
        await AgroApi.instance.addFarm(farmerId, {
          'cropType': _crop.text.trim().isEmpty ? 'Maize' : _crop.text.trim(),
          'sizeHectares': double.tryParse(_size.text.trim()) ?? 1.0,
        });
      }

      setState(() {
        _success = 'Farmer registered${farmerId != null ? ' (ID: $farmerId)' : ''}.';
        _nrc.clear();
        _name.clear();
        _phone.clear();
        _size.clear();
      });
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'Registration failed.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AppScaffold(
      title: 'Register Farmer',
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(_error!, style: const TextStyle(color: Colors.red)),
              ),
            if (_success != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(_success!, style: const TextStyle(color: Colors.green)),
              ),
            TextFormField(
              controller: _nrc,
              decoration: const InputDecoration(labelText: 'NRC Number'),
              validator: (v) => v == null || v.trim().isEmpty ? 'Required' : null,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _name,
              decoration: const InputDecoration(labelText: 'Full name'),
              validator: (v) => v == null || v.trim().isEmpty ? 'Required' : null,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _phone,
              decoration: const InputDecoration(labelText: 'Phone'),
              keyboardType: TextInputType.phone,
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              value: _selectedProvince,
              decoration: const InputDecoration(labelText: 'Province'),
              items: _provinces
                  .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                  .toList(),
              onChanged: (v) => setState(() => _selectedProvince = v),
              validator: (v) => v == null ? 'Required' : null,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _crop,
              decoration: const InputDecoration(labelText: 'Primary crop'),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _size,
              decoration: const InputDecoration(labelText: 'Farm size (hectares)'),
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: _loading ? null : _submit,
              child: _loading
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Text('REGISTER FARMER'),
            ),
          ],
        ),
      ),
    );
  }
}
