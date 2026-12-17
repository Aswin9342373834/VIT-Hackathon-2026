import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/providers/citizen_provider.dart';
import '../../core/theme/app_theme.dart';

class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final citizen = context.watch<CitizenProvider>();
    final items = citizen.notifications;

    return RefreshIndicator(
      onRefresh: citizen.loadDashboard,
      child: items.isEmpty
          ? ListView(
              children: const [
                SizedBox(height: 80),
                Center(child: Text('No notifications yet.')),
              ],
            )
          : ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: items.length,
              itemBuilder: (context, idx) {
                final n = items[idx];
                return Card(
                  color: n.isRead ? Colors.white : const Color(0xFFF0FDFA),
                  margin: const EdgeInsets.only(bottom: 10),
                  child: ListTile(
                    leading: Icon(
                      n.isRead ? Icons.notifications_none : Icons.notifications_active,
                      color: n.isRead ? Colors.grey : AppTheme.teal,
                    ),
                    title: Text(n.title, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text(n.message),
                    trailing: n.isRead
                        ? const Text('Read', style: TextStyle(fontSize: 11, color: Colors.grey))
                        : TextButton(
                            onPressed: () => citizen.markNotificationRead(n.id),
                            child: const Text('Mark Read'),
                          ),
                  ),
                );
              },
            ),
    );
  }
}
