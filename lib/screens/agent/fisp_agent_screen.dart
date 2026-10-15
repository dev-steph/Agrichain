import 'package:flutter/material.dart';
import '../../services/agro_api.dart';
import '../../services/api_client.dart';
import '../../widgets/app_scaffold.dart';

class FispAgentScreen extends StatefulWidget {
  const FispAgentScreen({super.key});

  @override
  State<FispAgentScreen> createState() => _FispAgentScreenState();
}

class _FispAgentScreenState extends State<FispAgentScreen> {
  final _nrc = TextEditingController();
  bool _loading = false;
  String? _error;
  Map<String, dynamic>? _result;

  @override
  void dispose() {
    _nrc.dispose();
    super.dispose();
  }

  Future<void> _check() async {
    if (_nrc.text.trim().isEmpty) {
      setState(() => _error = 'Enter NRC number');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
      _result = null;
    });
    try {
      final res = await AgroApi.instance.checkEligibilityByNrc(_nrc.text.trim());
      setState(() => _result = res['data'] as Map<String, dynamic>?);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (_) {
      setState(() => _error = 'Eligibility check failed.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final eligible = _result?['eligible'] == true || _result?['isEligible'] == true;

    return AppScaffold(
      title: 'FISP Eligibility',
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            controller: _nrc,
            decoration: const InputDecoration(
              labelText: 'Farmer NRC',
              hintText: 'e.g. 123456/78/1',
            ),
          ),
          const SizedBox(height: 12),
          ElevatedButton(
            onPressed: _loading ? null : _check,
            child: _loading
                ? const SizedBox(
                    width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('CHECK ELIGIBILITY'),
          ),
          if (_error != null) ...[
            const SizedBox(height: 16),
            Text(_error!, style: const TextStyle(color: Colors.red)),
          ],
          if (_result != null) ...[
            const SizedBox(height: 20),
            Card(
              color: eligible ? const Color(0xFFDCFCE7) : const Color(0xFFFEE2E2),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      eligible ? 'ELIGIBLE' : 'NOT ELIGIBLE',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        color: eligible ? Colors.green[800] : Colors.red[800],
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(_result!['reason']?.toString() ?? ''),
                    if (_result!['totalHectares'] != null)
                      Text('Total hectares: ${_result!['totalHectares']}'),
                    if (_result!['farmer'] is Map)
                      Text(
                        'Farmer: ${(_result!['farmer'] as Map)['full_name'] ?? ''}',
                      ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
