// Basic smoke test — app theme wires correctly without Firebase.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:agritech_app/theme/app_theme.dart';

void main() {
  testWidgets('AppTheme light theme builds a MaterialApp', (WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: const Scaffold(body: Text('AgroChain')),
      ),
    );
    expect(find.text('AgroChain'), findsOneWidget);
  });
}
