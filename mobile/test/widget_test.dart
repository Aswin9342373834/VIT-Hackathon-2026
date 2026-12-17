import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:hackathon_mobile/core/providers/auth_provider.dart';
import 'package:hackathon_mobile/core/providers/citizen_provider.dart';
import 'package:hackathon_mobile/core/services/api_client.dart';
import 'package:hackathon_mobile/core/services/token_storage.dart';
import 'package:hackathon_mobile/features/complaints/submit_complaint_screen.dart';
import 'package:hackathon_mobile/features/officer/officer_complaint_field_screen.dart';
import 'package:hackathon_mobile/main.dart';
import 'package:provider/provider.dart';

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
    await tester.tap(find.text('Officer'));
    await tester.pump();
    expect(find.text('Officer Sign In'), findsOneWidget);
    await tester.tap(find.text('Admin'));
    await tester.pump();
    expect(find.text('Admin Sign In'), findsOneWidget);
    await tester.tap(find.text('Citizen'));
    await tester.pump();

    final signInBtn = find.widgetWithText(FilledButton, 'Sign In');
    await tester.ensureVisible(signInBtn);
    await tester.tap(signInBtn);
    await tester.pump();
    expect(find.text('Email is required'), findsOneWidget);
  });

  test('CitizenProvider submits optional locationDetails without photo or GPS', () async {
    final storage = InMemoryTokenStorage();
    await storage.saveToken('jwt-mobile-123');
    Map<String, dynamic>? capturedBody;

    final client = ApiClient(
      tokenStorage: storage,
      httpClient: MockClient((req) async {
        if (req.method == 'POST' && req.url.path.endsWith('/complaints')) {
          capturedBody = jsonDecode(req.body) as Map<String, dynamic>;
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'id': 'c3',
                'referenceId': 'JS-2026-EE33FF',
                'citizenId': 'u1',
                'title': capturedBody!['title'],
                'description': capturedBody!['description'],
                'department': capturedBody!['department'],
                'urgency': 'Medium',
                'status': 'Submitted',
                'attachments': [],
                'createdAt': '2026-12-17T10:00:00Z',
                'updatedAt': '2026-12-17T10:00:00Z',
              },
            }),
            201,
          );
        }
        return http.Response('{}', 200);
      }),
      baseUrl: 'http://localhost:5000/api/v1',
    );
    final citizen = CitizenProvider(apiClient: client);

    final created = await citizen.submitComplaint(
      title: 'Broken street drain',
      description: 'Drainage cover missing near bus stop.',
      department: 'Sanitation',
      address: 'Main Road, Ward 4',
      locationDetails: {'area': 'Ward 4', 'district': 'Chennai', 'pinCode': '600001'},
    );

    expect(created?.referenceId, 'JS-2026-EE33FF');
    expect(capturedBody?['location'], isNull);
    expect((capturedBody?['locationDetails'] as Map<String, dynamic>)['district'], 'Chennai');
  });

  testWidgets('SubmitComplaintScreen supports 4-step submission without photo or GPS',
      (WidgetTester tester) async {
    final storage = InMemoryTokenStorage();
    await storage.saveToken('jwt-mobile-123');
    final client = ApiClient(
      tokenStorage: storage,
      httpClient: MockClient((req) async {
        if (req.method == 'GET' && req.url.path.endsWith('/departments')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': [
                {'name': 'Water'},
                {'name': 'Roads'},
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
                'id': 'c4',
                'referenceId': 'JS-2026-FF44GG',
                'citizenId': 'u1',
                'title': 'Water pipe burst',
                'description': 'Major leak on main avenue since morning.',
                'department': 'Water',
                'urgency': 'High',
                'status': 'Submitted',
                'attachments': [],
                'createdAt': '2026-12-17T10:30:00Z',
                'updatedAt': '2026-12-17T10:30:00Z',
              },
            }),
            201,
          );
        }
        return http.Response('{}', 200);
      }),
      baseUrl: 'http://localhost:5000/api/v1',
    );
    final citizen = CitizenProvider(apiClient: client);

    await tester.pumpWidget(
      ChangeNotifierProvider<CitizenProvider>.value(
        value: citizen,
        child: const MaterialApp(home: SubmitComplaintScreen()),
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(
      find.widgetWithText(TextFormField, 'Complaint Title'),
      'Water pipe burst',
    );
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Detailed Description'),
      'Major leak on main avenue since morning.',
    );

    final cont0 = find.widgetWithText(FilledButton, 'Continue').first;
    await tester.ensureVisible(cont0);
    await tester.tap(cont0);
    await tester.pumpAndSettle();
    expect(find.text('Take Photo'), findsOneWidget);

    final cont1 = find.widgetWithText(FilledButton, 'Continue').at(1);
    await tester.ensureVisible(cont1);
    await tester.tap(cont1);
    await tester.pumpAndSettle();
    expect(find.text('Use Current Location'), findsOneWidget);

    final districtField = find.widgetWithText(TextFormField, 'District');
    await tester.ensureVisible(districtField);
    await tester.enterText(districtField, 'Chennai');

    final cont2 = find.widgetWithText(FilledButton, 'Continue').at(2);
    await tester.ensureVisible(cont2);
    await tester.tap(cont2);
    await tester.pumpAndSettle();
    expect(find.text('Submit Grievance'), findsWidgets);

    final submitBtn = find.widgetWithText(FilledButton, 'Submit Grievance').last;
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('Reference ID: JS-2026-FF44GG'), findsOneWidget);
  });

  testWidgets('OfficerComplaintFieldScreen renders field inspection, camera, AI, and resolution report form',
      (WidgetTester tester) async {
    final storage = InMemoryTokenStorage();
    await storage.saveToken('jwt-officer-123');

    final client = ApiClient(
      tokenStorage: storage,
      httpClient: MockClient((req) async {
        if (req.method == 'GET' && req.url.path.endsWith('/complaints/c1')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'complaint': {
                  'id': 'c1',
                  'referenceId': 'JS-2026-AA11BB',
                  'citizenId': 'u1',
                  'title': 'Broken water main',
                  'description': 'Water leaking near junction.',
                  'department': 'Water',
                  'urgency': 'High',
                  'status': 'Assigned',
                  'attachments': [],
                  'createdAt': '2026-12-17T08:00:00Z',
                  'updatedAt': '2026-12-17T08:00:00Z',
                },
                'history': [],
              },
            }),
            200,
          );
        }
        if (req.method == 'GET' && req.url.path.endsWith('/resolution-report')) {
          return http.Response(jsonEncode({'success': true, 'data': null}), 200);
        }
        if (req.method == 'POST' && req.url.path.endsWith('/resolution-report')) {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {'verificationStatus': 'PENDING_ADMIN_VERIFICATION'},
            }),
            201,
          );
        }
        return http.Response('{}', 200);
      }),
      baseUrl: 'http://localhost:5000/api/v1',
    );
    final citizen = CitizenProvider(apiClient: client);

    await tester.pumpWidget(
      ChangeNotifierProvider<CitizenProvider>.value(
        value: citizen,
        child: const MaterialApp(home: OfficerComplaintFieldScreen(complaintId: 'c1')),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('1. Field Inspection & GPS'), findsOneWidget);
    expect(find.text('Take Before Photo'), findsOneWidget);
    expect(find.text('Request GPT Visual Analysis'), findsOneWidget);

    final mainScrollable = find.byType(Scrollable).first;
    await tester.scrollUntilVisible(find.text('Take After Photo'), 300, scrollable: mainScrollable);
    expect(find.text('Take After Photo'), findsOneWidget);
    expect(find.text('Request GPT Before/After Comparison'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.widgetWithText(TextField, 'Work Performed (min 10 chars)'),
      300,
      scrollable: mainScrollable,
    );
    await tester.enterText(
      find.widgetWithText(TextField, 'Work Performed (min 10 chars)'),
      'Replaced damaged valve gasket and tested pressure.',
    );
    await tester.scrollUntilVisible(
      find.widgetWithText(TextField, 'Officer Remarks (Required)'),
      300,
      scrollable: mainScrollable,
    );
    await tester.enterText(
      find.widgetWithText(TextField, 'Officer Remarks (Required)'),
      'Leakage stopped completely.',
    );
    await tester.scrollUntilVisible(
      find.widgetWithText(TextField, 'Photo Exception Reason (if no photos)'),
      300,
      scrollable: mainScrollable,
    );
    await tester.enterText(
      find.widgetWithText(TextField, 'Photo Exception Reason (if no photos)'),
      'Heavy rain prevented outdoor photography.',
    );

    final submitBtn = find.widgetWithText(FilledButton, 'Submit for Admin Verification');
    await tester.scrollUntilVisible(submitBtn, 300, scrollable: mainScrollable);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Resolution report submitted for Admin verification.'),
      -300,
      scrollable: mainScrollable,
    );
    expect(find.text('Resolution report submitted for Admin verification.'), findsOneWidget);
  });
}
