import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/config/app_config.dart';
import '../../core/providers/citizen_provider.dart';
import '../complaints/my_complaints_screen.dart';
import '../complaints/submit_complaint_screen.dart';
import '../complaints/track_complaint_screen.dart';
import '../notifications/notifications_screen.dart';
import '../profile/profile_screen.dart';
import 'dashboard_screen.dart';

class CitizenShellScreen extends StatefulWidget {
  const CitizenShellScreen({super.key});

  @override
  State<CitizenShellScreen> createState() => _CitizenShellScreenState();
}

class _CitizenShellScreenState extends State<CitizenShellScreen> {
  int _selectedIndex = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<CitizenProvider>().loadDashboard();
    });
  }

  @override
  Widget build(BuildContext context) {
    final unread = context.watch<CitizenProvider>().unreadNotificationsCount;

    const screens = [
      DashboardScreen(),
      MyComplaintsScreen(),
      TrackComplaintScreen(),
      NotificationsScreen(),
      ProfileScreen(),
    ];

    return Scaffold(
      appBar: AppBar(title: const Text(AppConfig.appName)),
      body: IndexedStack(index: _selectedIndex, children: screens),
      floatingActionButton: _selectedIndex <= 1
          ? FloatingActionButton.extended(
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const SubmitComplaintScreen()),
                );
              },
              icon: const Icon(Icons.add),
              label: const Text('Submit'),
            )
          : null,
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (idx) => setState(() => _selectedIndex = idx),
        destinations: [
          const NavigationDestination(icon: Icon(Icons.dashboard_outlined), label: 'Home'),
          const NavigationDestination(icon: Icon(Icons.list_alt_outlined), label: 'Complaints'),
          const NavigationDestination(icon: Icon(Icons.track_changes_outlined), label: 'Track'),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: unread > 0,
              label: Text('$unread'),
              child: const Icon(Icons.notifications_outlined),
            ),
            label: 'Alerts',
          ),
          const NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
        ],
      ),
    );
  }
}
