import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/config/app_config.dart';
import 'core/providers/auth_provider.dart';
import 'core/providers/citizen_provider.dart';
import 'core/services/api_client.dart';
import 'core/services/token_storage.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/login_screen.dart';
import 'features/dashboard/citizen_shell_screen.dart';
import 'features/officer/officer_shell_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const JanasetuApp());
}

class JanasetuApp extends StatelessWidget {
  const JanasetuApp({super.key, this.authProvider, this.citizenProvider});

  final AuthProvider? authProvider;
  final CitizenProvider? citizenProvider;

  @override
  Widget build(BuildContext context) {
    final tokenStorage = SecureTokenStorage();
    late final AuthProvider resolvedAuth;
    final apiClient = ApiClient(
      tokenStorage: tokenStorage,
      onUnauthorized: () => resolvedAuth.handleUnauthorized(),
    );
    resolvedAuth = authProvider ??
        (AuthProvider(apiClient: apiClient, tokenStorage: tokenStorage)..restoreSession());
    final resolvedCitizen = citizenProvider ?? CitizenProvider(apiClient: apiClient);

    return MultiProvider(
      providers: [
        ChangeNotifierProvider<AuthProvider>.value(value: resolvedAuth),
        ChangeNotifierProvider<CitizenProvider>.value(value: resolvedCitizen),
      ],
      child: MaterialApp(
        title: AppConfig.appName,
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(),
        home: const _AuthGate(),
      ),
    );
  }
}

class _AuthGate extends StatelessWidget {
  const _AuthGate();

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();

    if (auth.isInitializing) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }

    if (!auth.isAuthenticated) {
      return const LoginScreen();
    }

    if (auth.user?.role == 'officer') {
      return const OfficerShellScreen();
    }

    return const CitizenShellScreen();
  }
}
