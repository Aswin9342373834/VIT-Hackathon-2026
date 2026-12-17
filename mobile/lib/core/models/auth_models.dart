class ApiException implements Exception {
  ApiException(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

class AuthUser {
  const AuthUser({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    this.department,
    this.phone,
  });

  final String id;
  final String name;
  final String email;
  final String role;
  final String? department;
  final String? phone;

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    return AuthUser(
      id: (json['id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      role: (json['role'] ?? 'citizen').toString(),
      department: json['department']?.toString(),
      phone: json['phone']?.toString(),
    );
  }
}

class AuthPayload {
  const AuthPayload({required this.token, required this.user});

  final String token;
  final AuthUser user;

  factory AuthPayload.fromJson(Map<String, dynamic> json) {
    return AuthPayload(
      token: (json['token'] ?? '').toString(),
      user: AuthUser.fromJson(json['user'] as Map<String, dynamic>),
    );
  }
}
