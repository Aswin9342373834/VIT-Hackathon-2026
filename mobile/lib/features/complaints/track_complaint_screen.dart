import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/models/complaint_models.dart';
import '../../core/providers/citizen_provider.dart';
import '../../core/theme/app_theme.dart';
import '../../shared/widgets/status_badge.dart';

class TrackComplaintScreen extends StatefulWidget {
  const TrackComplaintScreen({super.key, this.initialReferenceId});

  final String? initialReferenceId;

  @override
  State<TrackComplaintScreen> createState() => _TrackComplaintScreenState();
}

class _TrackComplaintScreenState extends State<TrackComplaintScreen> {
  final _refCtrl = TextEditingController();
  bool _isSearching = false;
  String? _error;
  TrackComplaintResponse? _result;

  @override
  void initState() {
    super.initState();
    if (widget.initialReferenceId != null && widget.initialReferenceId!.isNotEmpty) {
      _refCtrl.text = widget.initialReferenceId!;
      WidgetsBinding.instance.addPostFrameCallback((_) => _search());
    }
  }

  @override
  void dispose() {
    _refCtrl.dispose();
    super.dispose();
  }

  Future<void> _search() async {
    final ref = _refCtrl.text.trim();
    if (ref.isEmpty) {
      setState(() => _error = 'Enter a complaint reference ID (e.g., JS-2026-A1B2C3).');
      return;
    }

    setState(() {
      _isSearching = true;
      _error = null;
      _result = null;
    });

    try {
      final res = await context.read<CitizenProvider>().trackComplaint(ref);
      if (mounted) setState(() => _result = res);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isSearching = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final body = ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Track by Reference ID',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16, color: AppTheme.navy),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _refCtrl,
                  textCapitalization: TextCapitalization.characters,
                  decoration: const InputDecoration(
                    hintText: 'JS-2026-XXXXXX',
                    prefixIcon: Icon(Icons.search),
                  ),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: _isSearching ? null : _search,
                  child: _isSearching
                      ? const SizedBox(
                          height: 18,
                          width: 18,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Text('Track Status'),
                ),
              ],
            ),
          ),
        ),
        if (_error != null) ...[
          const SizedBox(height: 12),
          Text(_error!, style: const TextStyle(color: Color(0xFFB91C1C))),
        ],
        if (_result != null) ...[
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        _result!.complaint.referenceId,
                        style: const TextStyle(fontWeight: FontWeight.bold, color: AppTheme.teal),
                      ),
                      StatusBadge(label: _result!.complaint.status),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    _result!.complaint.title,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                  Text('Department: ${_result!.complaint.department}'),
                  const Divider(height: 24),
                  const Text('Status Timeline', style: TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  ..._result!.history.map(
                    (h) => ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(Icons.timeline, color: AppTheme.teal),
                      title: Text(h.toStatus),
                      subtitle: h.note != null ? Text(h.note!) : null,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );

    if (widget.initialReferenceId != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Track Complaint')),
        body: body,
      );
    }
    return body;
  }
}
