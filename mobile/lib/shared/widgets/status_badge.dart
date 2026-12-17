import 'package:flutter/material.dart';

class StatusBadge extends StatelessWidget {
  const StatusBadge({
    super.key,
    required this.label,
    this.isUrgency = false,
  });

  final String label;
  final bool isUrgency;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = _colors();
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: fg,
          fontSize: 11,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }

  (Color, Color) _colors() {
    if (isUrgency) {
      switch (label) {
        case 'Critical':
          return (const Color(0xFFFEE2E2), const Color(0xFFB91C1C));
        case 'High':
          return (const Color(0xFFFEF3C7), const Color(0xFFB45309));
        case 'Medium':
          return (const Color(0xFFE0F2FE), const Color(0xFF0369A1));
        default:
          return (const Color(0xFFF1F5F9), const Color(0xFF334155));
      }
    }

    switch (label) {
      case 'Resolved':
      case 'Closed':
        return (const Color(0xFFD1FAE5), const Color(0xFF065F46));
      case 'In Progress':
      case 'Assigned':
        return (const Color(0xFFCCFBF1), const Color(0xFF0F766E));
      case 'In Review':
        return (const Color(0xFFE0E7FF), const Color(0xFF3730A3));
      default:
        return (const Color(0xFFF1F5F9), const Color(0xFF334155));
    }
  }
}
