import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/config/app_config.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/theme/app_theme.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();

    return Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Column(
              children: [
                const ListTile(
                  leading: Icon(Icons.apps_outlined, color: AppTheme.teal),
                  title: Text('Application'),
                  subtitle: Text('${AppConfig.appName} (${AppConfig.appDomain})'),
                ),
                const Divider(height: 1),
                const ListTile(
                  leading: Icon(Icons.settings_ethernet, color: AppTheme.teal),
                  title: Text('Backend API URL'),
                  subtitle: Text(AppConfig.apiBaseUrl),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.verified_user_outlined, color: AppTheme.teal),
                  title: const Text('Active Role'),
                  subtitle: Text((auth.user?.role ?? 'citizen').toUpperCase()),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: () async {
              await auth.logout();
              if (context.mounted) {
                Navigator.of(context).popUntil((route) => route.isFirst);
              }
            },
            icon: const Icon(Icons.logout, color: Color(0xFFB91C1C)),
            label: const Text('Sign Out', style: TextStyle(color: Color(0xFFB91C1C))),
          ),
        ],
      ),
    );
  }
}
