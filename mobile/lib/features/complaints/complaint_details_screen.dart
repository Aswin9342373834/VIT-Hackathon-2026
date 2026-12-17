import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/models/complaint_models.dart';
import '../../core/providers/citizen_provider.dart';
import '../../core/theme/app_theme.dart';
import '../../shared/widgets/status_badge.dart';

class ComplaintDetailsScreen extends StatefulWidget {
  const ComplaintDetailsScreen({super.key, required this.complaintId});

  final String complaintId;

  @override
  State<ComplaintDetailsScreen> createState() => _ComplaintDetailsScreenState();
}

class _ComplaintDetailsScreenState extends State<ComplaintDetailsScreen> {
  late Future<ComplaintDetailResponse> _future;

  @override
  void initState() {
    super.initState();
    _future = context.read<CitizenProvider>().fetchComplaintDetails(widget.complaintId);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Complaint Details')),
      body: FutureBuilder<ComplaintDetailResponse>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Text(snapshot.error.toString()),
              ),
            );
          }

          final detail = snapshot.data!;
          final c = detail.complaint;
          final ai = detail.aiAnalysis;

          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        c.referenceId,
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          color: AppTheme.teal,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        c.title,
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.navy,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        children: [
                          StatusBadge(label: c.status),
                          StatusBadge(label: c.urgency, isUrgency: true),
                          Chip(label: Text(c.department)),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Text(c.description),
                      if (c.address != null) ...[
                        const SizedBox(height: 8),
                        Text('Location: ${c.address}', style: const TextStyle(fontSize: 12)),
                      ],
                      if (c.attachments.isNotEmpty) ...[
                        const SizedBox(height: 12),
                        const Text('Attachments', style: TextStyle(fontWeight: FontWeight.bold)),
                        ...c.attachments.map((a) => Text('• ${a.originalName} (${a.mimeType})')),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'AI Triage Recommendation',
                        style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.navy),
                      ),
                      const Text(
                        'Advisory recommendation subject to officer review',
                        style: TextStyle(fontSize: 11, color: Colors.grey),
                      ),
                      const SizedBox(height: 10),
                      if (ai == null)
                        const Text('AI analysis is pending for this grievance.')
                      else ...[
                        Text(
                          'Predicted Department: ${ai.predictedDepartment} (${(ai.departmentConfidence * 100).toStringAsFixed(0)}%)',
                        ),
                        Text('Predicted Urgency: ${ai.predictedUrgency}'),
                        const SizedBox(height: 6),
                        Text('Summary: ${ai.summary}'),
                        if (ai.similarComplaints.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          const Text('Similar Complaints:', style: TextStyle(fontWeight: FontWeight.w600)),
                          ...ai.similarComplaints.map(
                            (s) => Text(
                              '• ${s.referenceId} (${(s.similarityScore * 100).toStringAsFixed(0)}%): ${s.summary}',
                            ),
                          ),
                        ],
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Status Timeline',
                        style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.navy),
                      ),
                      const SizedBox(height: 8),
                      ...detail.history.map(
                        (h) => ListTile(
                          dense: true,
                          contentPadding: EdgeInsets.zero,
                          leading: const Icon(Icons.check_circle_outline, color: AppTheme.teal),
                          title: Text(h.toStatus),
                          subtitle: h.note != null ? Text(h.note!) : null,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
