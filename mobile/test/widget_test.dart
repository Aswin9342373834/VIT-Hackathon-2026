import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:hackathon_mobile/core/providers/auth_provider.dart';
import 'package:hackathon_mobile/core/providers/citizen_provider.dart';
import 'package:hackathon_mobile/core/services/api_client.dart';
import 'package:hackathon_mobile/core/services/token_storage.dart';
import 'package:hackathon_mobile/main.dart';

class InMemoryTokenStorage implements TokenStorage {
  String? _token;

  @override
  Future<void> clearToken() async => _token = null;

  @override
  Future<String?> readToken() async => _token;

  @override
  Future<void> saveToken(String token) async => _token = token;
}

void main() {
  test('AuthProvider logs in, persists token, restores session, and handles 401', () async {
    final storage = InMemoryTokenStorage();
    late AuthProvider auth;
    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/auth/login')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'token': 'jwt-mobile-123',
              'user': {
                'id': 'u1',
                'name': 'Mobile Citizen',
                'email': 'citizen@example.com',
                'role': 'citizen',
              },
            },
          }),
          200,
        );
      }
      if (req.url.path.endsWith('/auth/me')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'id': 'u1',
              'name': 'Mobile Citizen',
              'email': 'citizen@example.com',
              'role': 'citizen',
            },
          }),
          200,
        );
      }
      return http.Response(jsonEncode({'success': false, 'error': 'Unauthorized'}), 401);
    });

    final client = ApiClient(
      tokenStorage: storage,
      httpClient: mockHttp,
      baseUrl: 'http://localhost:5000/api/v1',
      onUnauthorized: () => auth.handleUnauthorized(),
    );
    auth = AuthProvider(apiClient: client, tokenStorage: storage);

    final ok = await auth.login(email: 'citizen@example.com', password: 'Password123!');
    expect(ok, isTrue);
    expect(auth.isAuthenticated, isTrue);
    expect(await storage.readToken(), 'jwt-mobile-123');

    await auth.restoreSession();
    expect(auth.user?.email, 'citizen@example.com');

    await auth.logout();
    expect(auth.isAuthenticated, isFalse);
    expect(await storage.readToken(), isNull);
  });

  test('CitizenProvider loads dashboard, submits complaint, tracks, and marks notification read',
      () async {
    final storage = InMemoryTokenStorage();
    await storage.saveToken('jwt-mobile-123');

    final mockHttp = MockClient((req) async {
      if (req.method == 'GET' && req.url.path.endsWith('/complaints')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': [
              {
                'id': 'c1',
                'referenceId': 'JS-2026-AA11BB',
                'citizenId': 'u1',
                'title': 'Water leak',
                'description': 'Main pipe leak',
                'department': 'Water',
                'urgency': 'High',
                'status': 'Submitted',
                'attachments': [],
                'createdAt': '2026-12-17T08:00:00Z',
                'updatedAt': '2026-12-17T08:00:00Z',
              },
            ],
          }),
          200,
        );
      }
      if (req.method == 'GET' && req.url.path.endsWith('/notifications')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': [
              {
                'id': 'n1',
                'title': 'Complaint Submitted',
                'message': 'Registered',
                'isRead': false,
                'createdAt': '2026-12-17T08:00:00Z',
              },
            ],
          }),
          200,
        );
      }
      if (req.method == 'POST' && req.url.path.endsWith('/complaints')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'id': 'c2',
              'referenceId': 'JS-2026-CC22DD',
              'citizenId': 'u1',
              'title': 'Streetlight outage',
              'description': 'Lights off for 3 nights',
              'department': 'Electricity',
              'urgency': 'Medium',
              'status': 'Submitted',
              'attachments': [],
              'createdAt': '2026-12-17T09:00:00Z',
              'updatedAt': '2026-12-17T09:00:00Z',
            },
          }),
          201,
        );
      }
      if (req.method == 'PATCH' && req.url.path.endsWith('/notifications/n1/read')) {
        return http.Response(jsonEncode({'success': true, 'data': {'id': 'n1', 'isRead': true}}), 200);
      }
      return http.Response('{}', 404);
    });

    final client = ApiClient(
      tokenStorage: storage,
      httpClient: mockHttp,
      baseUrl: 'http://localhost:5000/api/v1',
    );
    final citizen = CitizenProvider(apiClient: client);

    await citizen.loadDashboard();
    expect(citizen.totalCount, 1);
    expect(citizen.unreadNotificationsCount, 1);

    final created = await citizen.submitComplaint(
      title: 'Streetlight outage',
      description: 'Lights off for 3 nights',
      department: 'Electricity',
    );
    expect(created?.referenceId, 'JS-2026-CC22DD');
    expect(citizen.totalCount, 2);

    await citizen.markNotificationRead('n1');
    expect(citizen.unreadNotificationsCount, 0);
  });

  testWidgets('LoginScreen renders and validates empty submission', (WidgetTester tester) async {
    final storage = InMemoryTokenStorage();
    final client = ApiClient(
      tokenStorage: storage,
      httpClient: MockClient((_) async => http.Response('{}', 200)),
      baseUrl: 'http://localhost:5000/api/v1',
    );
    final auth = AuthProvider(apiClient: client, tokenStorage: storage);
    await auth.restoreSession();
    final citizen = CitizenProvider(apiClient: client);

    await tester.pumpWidget(JanasetuApp(authProvider: auth, citizenProvider: citizen));
    await tester.pumpAndSettle();

    expect(find.text('Citizen Sign In'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
    await tester.pump();
    expect(find.text('Email is required'), findsOneWidget);
  });
}
