import 'package:flutter_test/flutter_test.dart';
import 'package:hackathon_mobile/main.dart';

void main() {
  testWidgets('HomeScreen renders workspace ready shell', (WidgetTester tester) async {
    await tester.pumpWidget(const HackathonApp());
    expect(find.text('Workspace Ready'), findsOneWidget);
  });
}
