import 'dart:io';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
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
  final _detailsFormKey = GlobalKey<FormState>();
  final _titleCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _areaCtrl = TextEditingController();
  final _districtCtrl = TextEditingController();
  final _stateCtrl = TextEditingController();
  final _pinCodeCtrl = TextEditingController();
  final _latCtrl = TextEditingController();
  final _lngCtrl = TextEditingController();
  final _imagePicker = ImagePicker();

  int _currentStep = 0;
  String _selectedDepartment = 'Water';
  final List<File> _attachments = [];
  String? _fileError;
  String? _gpsStatus;
  String? _gpsError;
  double? _gpsAccuracy;
  bool _locating = false;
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
    _areaCtrl.dispose();
    _districtCtrl.dispose();
    _stateCtrl.dispose();
    _pinCodeCtrl.dispose();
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
    try {
      final picked = await _imagePicker.pickImage(source: ImageSource.camera, imageQuality: 85);
      if (picked != null) await _addFile(File(picked.path));
    } catch (e) {
      if (mounted) {
        setState(() => _fileError = 'Camera unavailable or permission denied. You can still submit without photos.');
      }
    }
  }

  Future<void> _pickFromGallery() async {
    try {
      final picked = await _imagePicker.pickImage(source: ImageSource.gallery, imageQuality: 85);
      if (picked != null) await _addFile(File(picked.path));
    } catch (e) {
      if (mounted) {
        setState(() => _fileError = 'Gallery unavailable. You can still submit without photos.');
      }
    }
  }

  Future<void> _pickPdf() async {
    try {
      final res = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: ['pdf', 'jpg', 'jpeg', 'png', 'webp'],
      );
      final path = res?.files.single.path;
      if (path != null) await _addFile(File(path));
    } catch (e) {
      if (mounted) {
        setState(() => _fileError = 'File picker failed. You can still submit without attachments.');
      }
    }
  }

  Future<void> _detectCurrentLocation() async {
    setState(() {
      _locating = true;
      _gpsError = null;
      _gpsStatus = null;
    });

    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        setState(() => _gpsError = 'Location services are disabled. Please enter your address manually.');
        return;
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
        setState(
          () => _gpsError = 'Location permission denied. You can enter your address manually or submit without location.',
        );
        return;
      }

      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 15),
        ),
      );
      setState(() {
        _latCtrl.text = pos.latitude.toStringAsFixed(6);
        _lngCtrl.text = pos.longitude.toStringAsFixed(6);
        _gpsAccuracy = pos.accuracy;
        _gpsStatus =
            'Captured GPS (${pos.latitude.toStringAsFixed(5)}, ${pos.longitude.toStringAsFixed(5)}, ±${pos.accuracy.round()}m)';
      });
    } catch (e) {
      if (mounted) {
        setState(() => _gpsError = 'Unable to acquire GPS location. You may enter your address manually.');
      }
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  void _clearGps() {
    setState(() {
      _latCtrl.clear();
      _lngCtrl.clear();
      _gpsAccuracy = null;
      _gpsStatus = null;
      _gpsError = null;
    });
  }

  bool _isImageFile(File file) {
    final lower = file.path.toLowerCase();
    return lower.endsWith('.jpg') ||
        lower.endsWith('.jpeg') ||
        lower.endsWith('.png') ||
        lower.endsWith('.webp');
  }

  Future<void> _submit() async {
    if (!(_detailsFormKey.currentState?.validate() ?? true)) {
      setState(() => _currentStep = 0);
      return;
    }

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
        setState(() => _currentStep = 2);
        return;
      }
    }

    final details = <String, dynamic>{
      if (_areaCtrl.text.trim().isNotEmpty) 'area': _areaCtrl.text.trim(),
      if (_districtCtrl.text.trim().isNotEmpty) 'district': _districtCtrl.text.trim(),
      if (_stateCtrl.text.trim().isNotEmpty) 'state': _stateCtrl.text.trim(),
      if (_pinCodeCtrl.text.trim().isNotEmpty) 'pinCode': _pinCodeCtrl.text.trim(),
      if (_gpsAccuracy != null) 'accuracyMeters': _gpsAccuracy,
    };

    final created = await context.read<CitizenProvider>().submitComplaint(
          title: _titleCtrl.text,
          description: _descCtrl.text,
          department: _selectedDepartment,
          address: _addressCtrl.text,
          locationDetails: details.isEmpty ? null : details,
          latitude: lat,
          longitude: lng,
          attachments: List<File>.from(_attachments),
        );

    if (created != null && mounted) {
      setState(() {
        _submitted = created;
        _currentStep = 0;
        _attachments.clear();
        _titleCtrl.clear();
        _descCtrl.clear();
        _addressCtrl.clear();
        _areaCtrl.clear();
        _districtCtrl.clear();
        _stateCtrl.clear();
        _pinCodeCtrl.clear();
        _latCtrl.clear();
        _lngCtrl.clear();
        _gpsAccuracy = null;
        _gpsStatus = null;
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
          padding: const EdgeInsets.all(12),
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
                const SizedBox(height: 12),
              ],
              if (citizen.errorMessage != null) ...[
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: Text(
                    citizen.errorMessage!,
                    style: const TextStyle(color: Color(0xFFB91C1C), fontSize: 13),
                  ),
                ),
                const SizedBox(height: 8),
              ],
              Stepper(
                physics: const ClampingScrollPhysics(),
                currentStep: _currentStep,
                onStepTapped: (step) => setState(() => _currentStep = step),
                controlsBuilder: (context, details) {
                  return Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Row(
                      children: [
                        if (_currentStep < 3)
                          FilledButton(
                            onPressed: () {
                              if (_currentStep == 0 && !(_detailsFormKey.currentState?.validate() ?? false)) {
                                return;
                              }
                              setState(() => _currentStep += 1);
                            },
                            child: const Text('Continue'),
                          )
                        else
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
                        if (_currentStep > 0) ...[
                          const SizedBox(width: 8),
                          TextButton(
                            onPressed: citizen.isSubmitting
                                ? null
                                : () => setState(() => _currentStep -= 1),
                            child: const Text('Back'),
                          ),
                        ],
                      ],
                    ),
                  );
                },
                steps: [
                  Step(
                    title: const Text('1. Complaint Details'),
                    isActive: _currentStep >= 0,
                    content: Form(
                      key: _detailsFormKey,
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
                        ],
                      ),
                    ),
                  ),
                  Step(
                    title: const Text('2. Evidence (Optional)'),
                    subtitle: Text('${_attachments.length}/$maxAttachmentsPerUpload attached'),
                    isActive: _currentStep >= 1,
                    content: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'Optional: Capture a photo, pick from gallery, or attach a PDF (max 3 files, 5 MB each).',
                          style: TextStyle(fontSize: 12, color: Color(0xFF475569)),
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            OutlinedButton.icon(
                              onPressed: _pickFromCamera,
                              icon: const Icon(Icons.camera_alt_outlined, size: 18),
                              label: const Text('Take Photo'),
                            ),
                            OutlinedButton.icon(
                              onPressed: _pickFromGallery,
                              icon: const Icon(Icons.photo_library_outlined, size: 18),
                              label: const Text('Upload Photo'),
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
                            leading: _isImageFile(_attachments[i])
                                ? ClipRRect(
                                    borderRadius: BorderRadius.circular(6),
                                    child: Image.file(
                                      _attachments[i],
                                      width: 40,
                                      height: 40,
                                      fit: BoxFit.cover,
                                    ),
                                  )
                                : const Icon(Icons.picture_as_pdf, color: AppTheme.teal),
                            title: Text(_attachments[i].path.split(Platform.pathSeparator).last),
                            trailing: IconButton(
                              icon: const Icon(Icons.close, size: 18),
                              onPressed: () => setState(() => _attachments.removeAt(i)),
                            ),
                          ),
                      ],
                    ),
                  ),
                  Step(
                    title: const Text('3. Location (Optional)'),
                    isActive: _currentStep >= 2,
                    content: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'Optional: Use GPS only when you tap below, or enter address details manually.',
                          style: TextStyle(fontSize: 12, color: Color(0xFF475569)),
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            OutlinedButton.icon(
                              onPressed: _locating ? null : _detectCurrentLocation,
                              icon: _locating
                                  ? const SizedBox(
                                      width: 14,
                                      height: 14,
                                      child: CircularProgressIndicator(strokeWidth: 2),
                                    )
                                  : const Icon(Icons.my_location, size: 18),
                              label: Text(_locating ? 'Locating...' : 'Use Current Location'),
                            ),
                            if (_latCtrl.text.isNotEmpty || _lngCtrl.text.isNotEmpty)
                              TextButton(
                                onPressed: _clearGps,
                                child: const Text('Clear GPS'),
                              ),
                          ],
                        ),
                        if (_gpsStatus != null) ...[
                          const SizedBox(height: 8),
                          Text(_gpsStatus!, style: const TextStyle(fontSize: 12, color: Color(0xFF065F46))),
                        ],
                        if (_gpsError != null) ...[
                          const SizedBox(height: 8),
                          Text(_gpsError!, style: const TextStyle(fontSize: 12, color: Color(0xFFB91C1C))),
                        ],
                        const SizedBox(height: 10),
                        TextFormField(
                          controller: _addressCtrl,
                          decoration: const InputDecoration(labelText: 'Street / Landmark Address (Optional)'),
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: TextFormField(
                                controller: _areaCtrl,
                                decoration: const InputDecoration(labelText: 'Area / Ward'),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: TextFormField(
                                controller: _districtCtrl,
                                decoration: const InputDecoration(labelText: 'District'),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: TextFormField(
                                controller: _stateCtrl,
                                decoration: const InputDecoration(labelText: 'State'),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: TextFormField(
                                controller: _pinCodeCtrl,
                                keyboardType: TextInputType.number,
                                decoration: const InputDecoration(labelText: 'PIN Code'),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: TextFormField(
                                controller: _latCtrl,
                                keyboardType: TextInputType.number,
                                decoration: const InputDecoration(labelText: 'Latitude (Optional)'),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: TextFormField(
                                controller: _lngCtrl,
                                keyboardType: TextInputType.number,
                                decoration: const InputDecoration(labelText: 'Longitude (Optional)'),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  Step(
                    title: const Text('4. Review & Submit'),
                    isActive: _currentStep >= 3,
                    content: Card(
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Title: ${_titleCtrl.text.trim().isEmpty ? "-" : _titleCtrl.text.trim()}'),
                            const SizedBox(height: 4),
                            Text('Department: $_selectedDepartment'),
                            const SizedBox(height: 4),
                            Text('Evidence files: ${_attachments.length}'),
                            const SizedBox(height: 4),
                            Text(
                              'Location: ${_addressCtrl.text.trim().isEmpty && _latCtrl.text.trim().isEmpty ? "Not provided (Optional)" : "${_addressCtrl.text.trim()} ${_latCtrl.text.isNotEmpty ? "(${_latCtrl.text}, ${_lngCtrl.text})" : ""}".trim()}',
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
