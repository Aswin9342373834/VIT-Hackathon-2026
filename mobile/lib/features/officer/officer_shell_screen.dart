import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/models/complaint_models.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/providers/citizen_provider.dart';
import '../../core/theme/app_theme.dart';
import '../../shared/widgets/status_badge.dart';
import 'officer_complaint_field_screen.dart';

class OfficerShellScreen extends StatefulWidget {
  const OfficerShellScreen({super.key});

  @override
  State<OfficerShellScreen> createState() => _OfficerShellScreenState();
}

class _OfficerShellScreenState extends State<OfficerShellScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final citizen = context.read<CitizenProvider>();
      citizen.loadDashboard();
      citizen.startRealtimeSync();
    });
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final citizen = context.watch<CitizenProvider>();
    final complaints = citizen.complaints;

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Officer Field Portal', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            Text(
              '${auth.user?.name ?? 'Officer'} • ${auth.user?.department ?? 'Department'}',
              style: const TextStyle(fontSize: 11, color: Color(0xFFCCFBF1)),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: citizen.loadDashboard,
            icon: const Icon(Icons.refresh),
          ),
          IconButton(
            tooltip: 'Sign Out',
            onPressed: () {
              citizen.stopRealtimeSync();
              auth.logout();
            },
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: citizen.loadDashboard,
        child: citizen.isLoading && complaints.isEmpty
            ? const Center(child: CircularProgressIndicator())
            : complaints.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(24),
                    children: const [
                      SizedBox(height: 60),
                      Icon(Icons.assignment_turned_in_outlined, size: 48, color: AppTheme.teal),
                      SizedBox(height: 12),
                      Center(
                        child: Text(
                          'No department complaints assigned yet.',
                          style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                        ),
                      ),
                    ],
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: complaints.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (context, index) {
                      final ComplaintItem c = complaints[index];
                      return Card(
                        child: ListTile(
                          contentPadding: const EdgeInsets.all(14),
                          title: Row(
                            children: [
                              Expanded(
                                child: Text(
                                  c.referenceId,
                                  style: const TextStyle(
                                    fontFamily: 'monospace',
                                    fontWeight: FontWeight.bold,
                                    color: AppTheme.teal,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                              StatusBadge(label: c.urgency, isUrgency: true),
                              const SizedBox(width: 6),
                              StatusBadge(label: c.status),
                            ],
                          ),
                          subtitle: Padding(
                            padding: const EdgeInsets.only(top: 8),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  c.title,
                                  style: const TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w600,
                                    color: AppTheme.navy,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  c.address ?? c.department,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                                ),
                              ],
                            ),
                          ),
                          trailing: const Icon(Icons.chevron_right),
                          onTap: () async {
                            await Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => OfficerComplaintFieldScreen(complaintId: c.id),
                              ),
                            );
                            if (context.mounted) {
                              await context.read<CitizenProvider>().loadDashboard();
                            }
                          },
                        ),
                      );
                    },
                  ),
      ),
    );
  }
}
