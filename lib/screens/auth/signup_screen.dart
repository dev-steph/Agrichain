// lib/screens/auth/signup_screen.dart
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../data/user_store.dart';

class SignupScreen extends StatefulWidget {
  const SignupScreen({super.key});

  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends State<SignupScreen> {
  final _formKey = GlobalKey<FormState>();
  String? _selectedRole;
  String? _selectedProvince;
  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  String? _errorMessage;
  bool _isLoading = false;

  // Controllers
  final _fullNameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _nrcCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();

  // Role-specific
  final _farmSizeCtrl = TextEditingController();
  final _cropTypeCtrl = TextEditingController();
  final _agencyNameCtrl = TextEditingController();
  final _vehicleRegCtrl = TextEditingController();
  final _departmentCtrl = TextEditingController();

  final List<String> _roles = [
    'Farmer',
    'Agent',
    'Dealer',
    'Transporter',
    'Administrator',
  ];

  final List<String> _provinces = [
    'Central',
    'Copperbelt',
    'Eastern',
    'Luapula',
    'Lusaka',
    'Muchinga',
    'Northern',
    'North-Western',
    'Southern',
    'Western',
  ];

  @override
  void dispose() {
    _fullNameCtrl.dispose();
    _emailCtrl.dispose();
    _nrcCtrl.dispose();
    _phoneCtrl.dispose();
    _passwordCtrl.dispose();
    _confirmCtrl.dispose();
    _farmSizeCtrl.dispose();
    _cropTypeCtrl.dispose();
    _agencyNameCtrl.dispose();
    _vehicleRegCtrl.dispose();
    _departmentCtrl.dispose();
    super.dispose();
  }

  Future<void> _register() async {
    setState(() => _errorMessage = null);
    if (!_formKey.currentState!.validate()) return;
    if (_selectedRole == null) {
      setState(() => _errorMessage = 'Please select a role.');
      return;
    }
    if (_selectedProvince == null) {
      setState(() => _errorMessage = 'Please select a province.');
      return;
    }
    if (_passwordCtrl.text != _confirmCtrl.text) {
      setState(() => _errorMessage = 'Passwords do not match.');
      return;
    }

    setState(() => _isLoading = true);

    final user = AppUser(
      id: '', // Firebase will assign the real UID
      role: _selectedRole!,
      fullName: _fullNameCtrl.text.trim(),
      email: _emailCtrl.text.trim(),
      nrc: _nrcCtrl.text.trim(),
      province: _selectedProvince!,
      phone: _phoneCtrl.text.trim(),
      farmSize: _farmSizeCtrl.text.trim().isEmpty
          ? null
          : _farmSizeCtrl.text.trim(),
      cropType: _cropTypeCtrl.text.trim().isEmpty
          ? null
          : _cropTypeCtrl.text.trim(),
      agencyName: _agencyNameCtrl.text.trim().isEmpty
          ? null
          : _agencyNameCtrl.text.trim(),
      vehicleReg: _vehicleRegCtrl.text.trim().isEmpty
          ? null
          : _vehicleRegCtrl.text.trim(),
      department: _departmentCtrl.text.trim().isEmpty
          ? null
          : _departmentCtrl.text.trim(),
    );

    final err = await UserStore.instance.register(user, _passwordCtrl.text);
    setState(() => _isLoading = false);

    if (err != null) {
      setState(() => _errorMessage = err);
      return;
    }

    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
            'Account created for ${user.fullName}! Please log in.'),
        backgroundColor: Colors.green,
      ),
    );
    context.go('/login');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => context.go('/login'),
        ),
        title: Text(
          'CREATE ACCOUNT',
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.bold,
            letterSpacing: 1.1,
            color: isDark
                ? theme.colorScheme.secondary
                : theme.colorScheme.primary,
          ),
        ),
        centerTitle: true,
      ),
      body: Form(
        key: _formKey,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24.0),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Header
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: theme.colorScheme.primary.withOpacity(0.05),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                        color:
                            theme.colorScheme.primary.withOpacity(0.1)),
                  ),
                  child: Column(
                    children: [
                      Icon(Icons.how_to_reg,
                          size: 40, color: theme.colorScheme.primary),
                      const SizedBox(height: 8),
                      Text(
                        'Join the AgroChain Network',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                          color: theme.colorScheme.primary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Register to access your role-specific dashboard',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                            fontSize: 12, color: Colors.grey[600]),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),

                // Error banner
                if (_errorMessage != null) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: Colors.red.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                          color: Colors.red.withOpacity(0.3)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.error_outline,
                            color: Colors.red, size: 16),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(_errorMessage!,
                              style: const TextStyle(
                                  color: Colors.red, fontSize: 12)),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                ],

                _sectionLabel('ACCOUNT TYPE'),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  decoration: InputDecoration(
                    hintText: 'Select your role',
                    prefixIcon: Icon(Icons.badge,
                        color: theme.colorScheme.primary
                            .withOpacity(0.6)),
                  ),
                  value: _selectedRole,
                  items: _roles.map((role) {
                    return DropdownMenuItem(
                        value: role, child: Text(role));
                  }).toList(),
                  onChanged: (val) =>
                      setState(() => _selectedRole = val),
                  validator: (v) =>
                      v == null ? 'Please select a role' : null,
                ),
                const SizedBox(height: 20),

                _sectionLabel('PERSONAL INFORMATION'),
                const SizedBox(height: 8),
                _buildField(
                  controller: _fullNameCtrl,
                  hint: 'Full name as on NRC',
                  icon: Icons.person,
                  theme: theme,
                  validator: (v) => v == null || v.trim().isEmpty
                      ? 'Full name is required'
                      : null,
                ),
                const SizedBox(height: 12),
                _buildField(
                  controller: _nrcCtrl,
                  hint: 'NRC Number (e.g. 123456/78/1)',
                  icon: Icons.credit_card,
                  theme: theme,
                  validator: (v) => v == null || v.trim().isEmpty
                      ? 'NRC number is required'
                      : null,
                ),
                const SizedBox(height: 12),
                _buildField(
                  controller: _phoneCtrl,
                  hint: 'Phone number',
                  icon: Icons.phone,
                  theme: theme,
                  keyboardType: TextInputType.phone,
                  validator: (v) => v == null || v.trim().isEmpty
                      ? 'Phone number is required'
                      : null,
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  decoration: InputDecoration(
                    hintText: 'Select province',
                    prefixIcon: Icon(Icons.location_on,
                        color: theme.colorScheme.primary
                            .withOpacity(0.6)),
                  ),
                  value: _selectedProvince,
                  items: _provinces.map((p) {
                    return DropdownMenuItem(value: p, child: Text(p));
                  }).toList(),
                  onChanged: (val) =>
                      setState(() => _selectedProvince = val),
                  validator: (v) =>
                      v == null ? 'Please select a province' : null,
                ),
                const SizedBox(height: 20),

                _sectionLabel('LOGIN CREDENTIALS'),
                const SizedBox(height: 8),
                _buildField(
                  controller: _emailCtrl,
                  hint: 'Email address',
                  icon: Icons.email,
                  theme: theme,
                  keyboardType: TextInputType.emailAddress,
                  validator: (v) {
                    if (v == null || v.trim().isEmpty) {
                      return 'Email is required';
                    }
                    if (!v.contains('@')) return 'Enter a valid email';
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _passwordCtrl,
                  obscureText: _obscurePassword,
                  decoration: InputDecoration(
                    hintText: 'Create a password',
                    prefixIcon: Icon(Icons.lock,
                        color: theme.colorScheme.primary
                            .withOpacity(0.6)),
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscurePassword
                            ? Icons.visibility
                            : Icons.visibility_off,
                        color: Colors.grey,
                      ),
                      onPressed: () => setState(
                          () => _obscurePassword = !_obscurePassword),
                    ),
                  ),
                  validator: (v) {
                    if (v == null || v.isEmpty) {
                      return 'Password is required';
                    }
                    if (v.length < 6) {
                      return 'Password must be at least 6 characters';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _confirmCtrl,
                  obscureText: _obscureConfirm,
                  decoration: InputDecoration(
                    hintText: 'Confirm password',
                    prefixIcon: Icon(Icons.lock_outline,
                        color: theme.colorScheme.primary
                            .withOpacity(0.6)),
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscureConfirm
                            ? Icons.visibility
                            : Icons.visibility_off,
                        color: Colors.grey,
                      ),
                      onPressed: () => setState(
                          () => _obscureConfirm = !_obscureConfirm),
                    ),
                  ),
                  validator: (v) => v == null || v.isEmpty
                      ? 'Please confirm your password'
                      : null,
                ),

                // Role-specific fields
                if (_selectedRole != null) ...[
                  const SizedBox(height: 20),
                  _sectionLabel(
                      '${_selectedRole!.toUpperCase()} DETAILS'),
                  const SizedBox(height: 8),
                  ..._roleSpecificFields(theme),
                ],

                const SizedBox(height: 32),

                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: _isLoading ? null : _register,
                    style: ElevatedButton.styleFrom(
                      padding:
                          const EdgeInsets.symmetric(vertical: 16),
                    ),
                    child: _isLoading
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white),
                          )
                        : const Row(
                            mainAxisAlignment:
                                MainAxisAlignment.center,
                            children: [
                              Text('CREATE ACCOUNT',
                                  style:
                                      TextStyle(letterSpacing: 1.1)),
                              SizedBox(width: 8),
                              Icon(Icons.how_to_reg),
                            ],
                          ),
                  ),
                ),
                const SizedBox(height: 16),
                Center(
                  child: GestureDetector(
                    onTap: () => context.go('/login'),
                    child: RichText(
                      text: TextSpan(
                        text: 'Already have an account? ',
                        style: TextStyle(
                            color: Colors.grey[500], fontSize: 13),
                        children: [
                          TextSpan(
                            text: 'Log In',
                            style: TextStyle(
                              color: theme.colorScheme.primary,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 40),
              ],
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _roleSpecificFields(ThemeData theme) {
    switch (_selectedRole) {
      case 'Farmer':
        return [
          _buildField(
            controller: _farmSizeCtrl,
            hint: 'Farm size (e.g. 2.5 hectares)',
            icon: Icons.landscape,
            theme: theme,
          ),
          const SizedBox(height: 12),
          _buildField(
            controller: _cropTypeCtrl,
            hint: 'Primary crop (e.g. Maize, Soya)',
            icon: Icons.grass,
            theme: theme,
          ),
        ];
      case 'Agent':
      case 'Dealer':
        return [
          _buildField(
            controller: _agencyNameCtrl,
            hint: '${_selectedRole} / business name',
            icon: Icons.business,
            theme: theme,
          ),
        ];
      case 'Transporter':
        return [
          _buildField(
            controller: _vehicleRegCtrl,
            hint: 'Vehicle registration number',
            icon: Icons.local_shipping,
            theme: theme,
          ),
        ];
      case 'Administrator':
        return [
          _buildField(
            controller: _departmentCtrl,
            hint: 'Department / office',
            icon: Icons.account_balance,
            theme: theme,
            validator: (v) => v == null || v.trim().isEmpty
                ? 'Department is required for administrators'
                : null,
          ),
        ];
      default:
        return [];
    }
  }

  Widget _sectionLabel(String text) {
    final theme = Theme.of(context);
    return Text(
      text,
      style: TextStyle(
        fontSize: 10,
        fontWeight: FontWeight.bold,
        color: theme.colorScheme.primary.withOpacity(0.8),
        letterSpacing: 1.2,
      ),
    );
  }

  Widget _buildField({
    required TextEditingController controller,
    required String hint,
    required IconData icon,
    required ThemeData theme,
    TextInputType? keyboardType,
    String? Function(String?)? validator,
  }) {
    return TextFormField(
      controller: controller,
      keyboardType: keyboardType,
      decoration: InputDecoration(
        hintText: hint,
        prefixIcon: Icon(icon,
            color: theme.colorScheme.primary.withOpacity(0.6)),
      ),
      validator: validator,
    );
  }
}