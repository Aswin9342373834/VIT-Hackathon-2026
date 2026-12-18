import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import '../config/app_config.dart';
import '../models/auth_models.dart';
import 'token_storage.dart';

class ApiClient {
  ApiClient({
    required TokenStorage tokenStorage,
    http.Client? httpClient,
    String? baseUrl,
    this.onUnauthorized,
  })  : _tokenStorage = tokenStorage,
        _http = httpClient ?? http.Client(),
        baseUrl = baseUrl ?? AppConfig.apiBaseUrl;

  final TokenStorage _tokenStorage;
  final http.Client _http;
  final String baseUrl;
  final void Function()? onUnauthorized;

  Future<Map<String, dynamic>> get(String path) async {
    final headers = await _headers();
    final response = await _send(() => _http.get(Uri.parse('$baseUrl$path'), headers: headers));
    return _decode(response);
  }

  Future<Map<String, dynamic>> post(String path, Map<String, dynamic> body) async {
    final headers = await _headers();
    final response = await _send(
      () => _http.post(
        Uri.parse('$baseUrl$path'),
        headers: headers,
        body: jsonEncode(body),
      ),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> patch(String path, Map<String, dynamic> body) async {
    final headers = await _headers();
    final response = await _send(
      () => _http.patch(
        Uri.parse('$baseUrl$path'),
        headers: headers,
        body: jsonEncode(body),
      ),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> delete(String path) async {
    final headers = await _headers();
    final response = await _send(() => _http.delete(Uri.parse('$baseUrl$path'), headers: headers));
    return _decode(response);
  }

  Future<Map<String, dynamic>> uploadFiles(
    String path,
    List<File> files, {
    Map<String, String> fields = const {},
  }) async {
    final token = await _tokenStorage.readToken();
    final request = http.MultipartRequest('POST', Uri.parse('$baseUrl$path'));
    if (token != null && token.isNotEmpty) {
      request.headers['Authorization'] = 'Bearer $token';
    }
    request.fields.addAll(fields);
    for (final file in files) {
      request.files.add(
        await http.MultipartFile.fromPath(
          'files',
          file.path,
          contentType: _mediaTypeForPath(file.path),
        ),
      );
    }

    try {
      final streamed = await _http.send(request);
      final response = await http.Response.fromStream(streamed);
      return _decode(response);
    } on SocketException {
      throw ApiException('Unable to reach server. Please check your connection.');
    }
  }

  MediaType? _mediaTypeForPath(String filePath) {
    final ext = filePath.split('.').last.toLowerCase();
    switch (ext) {
      case 'jpg':
      case 'jpeg':
        return MediaType('image', 'jpeg');
      case 'png':
        return MediaType('image', 'png');
      case 'webp':
        return MediaType('image', 'webp');
      case 'pdf':
        return MediaType('application', 'pdf');
      default:
        return null;
    }
  }

  Future<Map<String, String>> _headers() async {
    final token = await _tokenStorage.readToken();
    return {
      'Content-Type': 'application/json',
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  Future<http.Response> _send(Future<http.Response> Function() fn) async {
    try {
      return await fn().timeout(const Duration(seconds: 45));
    } on TimeoutException {
      throw ApiException('Server is taking too long to respond (cold start). Please try again.');
    } on SocketException {
      throw ApiException('Unable to reach server. Please check your connection.');
    }
  }

  Map<String, dynamic> _decode(http.Response response) {
    Map<String, dynamic> decoded = {};
    if (response.body.isNotEmpty) {
      final raw = jsonDecode(response.body);
      if (raw is Map<String, dynamic>) {
        decoded = raw;
      }
    }

    if (response.statusCode == 401) {
      onUnauthorized?.call();
    }

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return decoded;
    }

    final errorMessage = decoded['error']?.toString() ??
        'Request failed with status ${response.statusCode}';
    throw ApiException(errorMessage, statusCode: response.statusCode);
  }
}
