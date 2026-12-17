import 'package:flutter/foundation.dart';
import '../models/auth_models.dart';
import '../services/api_client.dart';
import '../services/token_storage.dart';

class AuthProvider extends ChangeNotifier {
  AuthProvider({required this.apiClient, required this.tokenStorage});

  final ApiClient apiClient;
  final TokenStorage tokenStorage;

  AuthUser? _user;
  bool _isInitializing = true;
  bool _isLoading = false;
  String? _errorMessage;

  AuthUser? get user => _user;
  bool get isAuthenticated => _user != null;
  bool get isInitializing => _isInitializing;
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;

  Future<void> restoreSession() async {
    _isInitializing = true;
    notifyListeners();

    try {
      final token = await tokenStorage.readToken();
      if (token == null || token.isEmpty) {
        _user = null;
        return;
      }

      final res = await apiClient.get('/auth/me');
      _user = AuthUser.fromJson(res['data'] as Map<String, dynamic>);
    } catch (_) {
      await tokenStorage.clearToken();
      _user = null;
    } finally {
      _isInitializing = false;
      notifyListeners();
    }
  }

  Future<bool> login({required String email, required String password}) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final res = await apiClient.post('/auth/login', {
        'email': email.trim(),
        'password': password,
      });
      final payload = AuthPayload.fromJson(res['data'] as Map<String, dynamic>);
      await tokenStorage.saveToken(payload.token);
      _user = payload.user;
      return true;
    } catch (e) {
      _errorMessage = e.toString();
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> registerCitizen({
    required String name,
    required String email,
    required String password,
    String? phone,
  }) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      // Public registration is strictly for Citizen accounts (enforced by backend).
      final res = await apiClient.post('/auth/register', {
        'name': name.trim(),
        'email': email.trim(),
        'password': password,
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      });
      final payload = AuthPayload.fromJson(res['data'] as Map<String, dynamic>);
      await tokenStorage.saveToken(payload.token);
      _user = payload.user;
      return true;
    } catch (e) {
      _errorMessage = e.toString();
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<String?> forgotPassword(String email) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final res = await apiClient.post('/auth/forgot-password', {'email': email.trim()});
      final data = res['data'] as Map<String, dynamic>;
      return data['message']?.toString();
    } catch (e) {
      _errorMessage = e.toString();
      return null;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> updateProfile({required String name, String? phone}) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final res = await apiClient.patch('/users/profile', {
        'name': name.trim(),
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      });
      _user = AuthUser.fromJson(res['data'] as Map<String, dynamic>);
      return true;
    } catch (e) {
      _errorMessage = e.toString();
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    await tokenStorage.clearToken();
    _user = null;
    _errorMessage = null;
    notifyListeners();
  }

  void handleUnauthorized() {
    if (_user != null) {
      tokenStorage.clearToken();
      _user = null;
      _errorMessage = 'Your session has expired. Please sign in again.';
      notifyListeners();
    }
  }

  void clearError() {
    _errorMessage = null;
    notifyListeners();
  }
}
