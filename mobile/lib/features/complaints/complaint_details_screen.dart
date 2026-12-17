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
  Map<String, dynamic>? _resolutionReport;
  bool _submittingFeedback = false;
  String? _feedbackStatus;

  @override
  void initState() {
    super.initState();
    _future = context.read<CitizenProvider>().fetchComplaintDetails(widget.complaintId);
    _loadResolutionReport();
  }

  Future<void> _loadResolutionReport() async {
    try {
      final api = context.read<CitizenProvider>().apiClient;
      final res = await api.get('/complaints/${widget.complaintId}/resolution-report');
      if (mounted) {
        setState(() => _resolutionReport = res['data'] as Map<String, dynamic>?);
      }
    } catch (_) {
      // Optional if no resolution report exists yet
    }
  }

  Future<void> _submitFeedback(bool solved) async {
    setState(() {
      _submittingFeedback = true;
      _feedbackStatus = null;
    });
    try {
      final api = context.read<CitizenProvider>().apiClient;
      final res = await api.post('/complaints/${widget.complaintId}/citizen-feedback', {
        'solved': solved,
      });
      if (mounted) {
        setState(() {
          _feedbackStatus = solved
              ? 'Thank you for confirming your problem is solved.'
              : 'Your feedback has been sent to the Administrator for review.';
          if (_resolutionReport != null) {
            _resolutionReport!['citizenFeedback'] = res['data'];
          }
        });
      }
    } catch (e) {
      if (mounted) setState(() => _feedbackStatus = e.toString());
    } finally {
      if (mounted) setState(() => _submittingFeedback = false);
    }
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
              if (_resolutionReport != null) ...[
                const SizedBox(height: 12),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (_resolutionReport!['verificationStatus'] == 'VERIFIED_COMPLETED')
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(10),
                            margin: const EdgeInsets.only(bottom: 10),
                            decoration: BoxDecoration(
                              color: const Color(0xFFECFDF5),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: const Color(0xFFA7F3D0)),
                            ),
                            child: const Text(
                              'YOUR COMPLAINT HAS BEEN VERIFIED',
                              style: TextStyle(
                                fontWeight: FontWeight.bold,
                                color: Color(0xFF065F46),
                                fontSize: 12,
                              ),
                            ),
                          ),
                        Text(
                          'Resolution Status: ${_resolutionReport!['verificationStatus']}',
                          style: const TextStyle(fontWeight: FontWeight.bold, color: AppTheme.navy),
                        ),
                        if (_resolutionReport!['workDescription'] != null) ...[
                          const SizedBox(height: 6),
                          Text('Work Performed: ${_resolutionReport!['workDescription']}'),
                        ],
                        if (_resolutionReport!['adminRemarks'] != null) ...[
                          const SizedBox(height: 6),
                          Text('Admin Remarks: ${_resolutionReport!['adminRemarks']}'),
                        ],
                        const SizedBox(height: 6),
                        Text(
                          'Before photos: ${((_resolutionReport!['beforeEvidence'] as List?) ?? []).length} • After photos: ${((_resolutionReport!['afterEvidence'] as List?) ?? []).length}',
                          style: const TextStyle(fontSize: 12, color: Color(0xFF475569)),
                        ),
                        if (_resolutionReport!['verificationStatus'] == 'VERIFIED_COMPLETED') ...[
                          const SizedBox(height: 12),
                          const Text(
                            'IS YOUR PROBLEM SOLVED?',
                            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                          ),
                          if (_feedbackStatus != null) ...[
                            const SizedBox(height: 6),
                            Text(_feedbackStatus!, style: const TextStyle(fontSize: 12, color: Color(0xFF065F46))),
                          ],
                          if (_resolutionReport!['citizenFeedback'] == null) ...[
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                FilledButton(
                                  onPressed: _submittingFeedback ? null : () => _submitFeedback(true),
                                  child: const Text('Yes, problem solved'),
                                ),
                                OutlinedButton(
                                  onPressed: _submittingFeedback ? null : () => _submitFeedback(false),
                                  child: const Text('No, still present'),
                                ),
                              ],
                            ),
                          ],
                        ],
                      ],
                    ),
                  ),
                ),
              ],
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
