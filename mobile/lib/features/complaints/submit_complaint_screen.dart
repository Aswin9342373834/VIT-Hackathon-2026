import 'dart:io';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../../core/models/complaint_models.dart';
import '../../core/providers/citizen_provider.dart';
import '../../core/theme/app_theme.dart';
import 'track_complaint_screen.dart';

class SubmitComplaintScreen extends StatefulWidget {
  const SubmitComplaintScreen({super.key});

  @override
  State<SubmitComplaintScreen> createState() => _SubmitComplaintScreenState();
}

class _SubmitComplaintScreenState extends State<SubmitComplaintScreen> {
  final _formKey = GlobalKey<FormState>();
  final _titleCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _latCtrl = TextEditingController();
  final _lngCtrl = TextEditingController();
  final _imagePicker = ImagePicker();

  String _selectedDepartment = 'Water';
  final List<File> _attachments = [];
  String? _fileError;
  ComplaintItem? _submitted;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<CitizenProvider>().loadDepartments();
    });
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _addressCtrl.dispose();
    _latCtrl.dispose();
    _lngCtrl.dispose();
    super.dispose();
  }

  Future<void> _addFile(File file) async {
    setState(() => _fileError = null);

    if (_attachments.length >= maxAttachmentsPerUpload) {
      setState(() => _fileError = 'Maximum $maxAttachmentsPerUpload attachments allowed.');
      return;
    }

    final lower = file.path.toLowerCase();
    final validExt = allowedAttachmentExtensions.any((ext) => lower.endsWith(ext));
    if (!validExt) {
      setState(() => _fileError = 'Allowed file types: JPG, PNG, WEBP, PDF.');
      return;
    }

    final size = await file.length();
    if (size > maxAttachmentSizeBytes) {
      setState(() => _fileError = 'File exceeds 5 MB limit.');
      return;
    }

    setState(() => _attachments.add(file));
  }

  Future<void> _pickFromCamera() async {
    final picked = await _imagePicker.pickImage(source: ImageSource.camera, imageQuality: 85);
    if (picked != null) await _addFile(File(picked.path));
  }

  Future<void> _pickFromGallery() async {
    final picked = await _imagePicker.pickImage(source: ImageSource.gallery, imageQuality: 85);
    if (picked != null) await _addFile(File(picked.path));
  }

  Future<void> _pickPdf() async {
    final res = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf', 'jpg', 'jpeg', 'png', 'webp'],
    );
    final path = res?.files.single.path;
    if (path != null) await _addFile(File(path));
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    final latText = _latCtrl.text.trim();
    final lngText = _lngCtrl.text.trim();
    double? lat;
    double? lng;
    if (latText.isNotEmpty || lngText.isNotEmpty) {
      lat = double.tryParse(latText);
      lng = double.tryParse(lngText);
      if (lat == null || lng == null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Enter valid latitude and longitude, or leave both blank.')),
        );
        return;
      }
    }

    final created = await context.read<CitizenProvider>().submitComplaint(
          title: _titleCtrl.text,
          description: _descCtrl.text,
          department: _selectedDepartment,
          address: _addressCtrl.text,
          latitude: lat,
          longitude: lng,
          attachments: List<File>.from(_attachments),
        );

    if (created != null && mounted) {
      setState(() {
        _submitted = created;
        _attachments.clear();
        _titleCtrl.clear();
        _descCtrl.clear();
        _addressCtrl.clear();
        _latCtrl.clear();
        _lngCtrl.clear();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final citizen = context.watch<CitizenProvider>();
    final categories = citizen.departments;

    return Scaffold(
      appBar: AppBar(title: const Text('Submit Grievance')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_submitted != null) ...[
                Card(
                  color: const Color(0xFFECFDF5),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Grievance Submitted Successfully',
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            color: Color(0xFF065F46),
                            fontSize: 16,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text('Reference ID: ${_submitted!.referenceId}'),
                        Text('Department: ${_submitted!.department}'),
                        const SizedBox(height: 10),
                        FilledButton(
                          onPressed: () {
                            Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => TrackComplaintScreen(
                                  initialReferenceId: _submitted!.referenceId,
                                ),
                              ),
                            );
                          },
                          child: const Text('Track Complaint'),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),
              ],
              if (citizen.errorMessage != null) ...[
                Text(
                  citizen.errorMessage!,
                  style: const TextStyle(color: Color(0xFFB91C1C), fontSize: 13),
                ),
                const SizedBox(height: 12),
              ],
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        TextFormField(
                          controller: _titleCtrl,
                          decoration: const InputDecoration(labelText: 'Complaint Title'),
                          validator: (v) => (v == null || v.trim().length < 5)
                              ? 'Minimum 5 characters required'
                              : null,
                        ),
                        const SizedBox(height: 12),
                        DropdownButtonFormField<String>(
                          initialValue: categories.contains(_selectedDepartment)
                              ? _selectedDepartment
                              : categories.first,
                          decoration: const InputDecoration(labelText: 'Category / Department'),
                          items: categories
                              .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                              .toList(),
                          onChanged: (v) {
                            if (v != null) setState(() => _selectedDepartment = v);
                          },
                        ),
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: _descCtrl,
                          maxLines: 4,
                          decoration: const InputDecoration(labelText: 'Detailed Description'),
                          validator: (v) => (v == null || v.trim().length < 10)
                              ? 'Minimum 10 characters required'
                              : null,
                        ),
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: _addressCtrl,
                          decoration: const InputDecoration(labelText: 'Location / Address (Optional)'),
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: TextFormField(
                                controller: _latCtrl,
                                keyboardType: TextInputType.number,
                                decoration: const InputDecoration(labelText: 'Latitude (Optional)'),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: TextFormField(
                                controller: _lngCtrl,
                                keyboardType: TextInputType.number,
                                decoration: const InputDecoration(labelText: 'Longitude (Optional)'),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),
                        const Text(
                          'Evidence Attachments (Max 3: JPG, PNG, WEBP, PDF, 5 MB each)',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                        ),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            OutlinedButton.icon(
                              onPressed: _pickFromCamera,
                              icon: const Icon(Icons.camera_alt_outlined, size: 18),
                              label: const Text('Camera'),
                            ),
                            OutlinedButton.icon(
                              onPressed: _pickFromGallery,
                              icon: const Icon(Icons.photo_library_outlined, size: 18),
                              label: const Text('Gallery'),
                            ),
                            OutlinedButton.icon(
                              onPressed: _pickPdf,
                              icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                              label: const Text('PDF / File'),
                            ),
                          ],
                        ),
                        if (_fileError != null) ...[
                          const SizedBox(height: 8),
                          Text(_fileError!, style: const TextStyle(color: Color(0xFFB91C1C), fontSize: 12)),
                        ],
                        for (int i = 0; i < _attachments.length; i++)
                          ListTile(
                            dense: true,
                            contentPadding: EdgeInsets.zero,
                            leading: const Icon(Icons.attach_file, color: AppTheme.teal),
                            title: Text(_attachments[i].path.split(Platform.pathSeparator).last),
                            trailing: IconButton(
                              icon: const Icon(Icons.close, size: 18),
                              onPressed: () => setState(() => _attachments.removeAt(i)),
                            ),
                          ),
                        const SizedBox(height: 16),
                        FilledButton(
                          onPressed: citizen.isSubmitting ? null : _submit,
                          child: citizen.isSubmitting
                              ? const SizedBox(
                                  height: 18,
                                  width: 18,
                                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                                )
                              : const Text('Submit Grievance'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
