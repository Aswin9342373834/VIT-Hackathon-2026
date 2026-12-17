/// Runtime configuration injected via `--dart-define` or `--dart-define-from-file=.env`.
class AppConfig {
  const AppConfig._();

  static const String appName = String.fromEnvironment(
    'APP_NAME',
    defaultValue: 'JANASETU AI',
  );

  static const String appDomain = String.fromEnvironment(
    'APP_DOMAIN',
    defaultValue: 'civic-grievance-triage',
  );

  /// Default uses Android emulator loopback (10.0.2.2). Override for physical devices.
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:5000/api/v1',
  );
}
