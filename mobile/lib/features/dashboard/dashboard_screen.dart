import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/providers/citizen_provider.dart';
import '../../core/theme/app_theme.dart';
import '../../shared/widgets/status_badge.dart';
import '../complaints/complaint_details_screen.dart';
import '../complaints/submit_complaint_screen.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final citizen = context.watch<CitizenProvider>();

    return RefreshIndicator(
      onRefresh: citizen.loadDashboard,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [AppTheme.navy, AppTheme.teal]),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Welcome, ${user?.name ?? 'Citizen'}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Submit civic grievances and track AI-assisted triage progress.',
                  style: TextStyle(color: Color(0xFFCCFBF1), fontSize: 13),
                ),
                const SizedBox(height: 14),
                FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: AppTheme.navy,
                  ),
                  onPressed: () {
                    Navigator.of(context).push(
                      MaterialPageRoute(builder: (_) => const SubmitComplaintScreen()),
                    );
                  },
                  icon: const Icon(Icons.add_circle_outline, size: 18),
                  label: const Text('Submit Grievance'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (citizen.errorMessage != null) ...[
            Card(
              color: const Color(0xFFFEF2F2),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        citizen.errorMessage!,
                        style: const TextStyle(color: Color(0xFFB91C1C), fontSize: 13),
                      ),
                    ),
                    TextButton(onPressed: citizen.loadDashboard, child: const Text('Retry')),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
          if (citizen.isLoading)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 32),
              child: Center(child: CircularProgressIndicator()),
            )
          else ...[
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.75,
              children: [
                _KpiCard(title: 'Total', count: citizen.totalCount, color: AppTheme.navy),
                _KpiCard(
                  title: 'Pending',
                  count: citizen.pendingCount,
                  color: const Color(0xFFD97706),
                ),
                _KpiCard(
                  title: 'In Progress',
                  count: citizen.inProgressCount,
                  color: AppTheme.teal,
                ),
                _KpiCard(
                  title: 'Resolved',
                  count: citizen.resolvedCount,
                  color: const Color(0xFF059669),
                ),
              ],
            ),
            const SizedBox(height: 20),
            const Text(
              'Recent Complaints',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppTheme.navy),
            ),
            const SizedBox(height: 8),
            if (citizen.complaints.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(20),
                  child: Text('No complaints submitted yet.'),
                ),
              )
            else
              ...citizen.complaints.take(4).map(
                    (c) => Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: ListTile(
                        title: Text(c.title, maxLines: 1, overflow: TextOverflow.ellipsis),
                        subtitle: Text('${c.referenceId} • ${c.department}'),
                        trailing: StatusBadge(label: c.status),
                        onTap: () {
                          Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => ComplaintDetailsScreen(complaintId: c.id),
                            ),
                          );
                        },
                      ),
                    ),
                  ),
          ],
        ],
      ),
    );
  }
}

class _KpiCard extends StatelessWidget {
  const _KpiCard({required this.title, required this.count, required this.color});

  final String title;
  final int count;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              title.toUpperCase(),
              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Colors.grey),
            ),
            const SizedBox(height: 6),
            Text(
              '$count',
              style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: color),
            ),
          ],
        ),
      ),
    );
  }
}
