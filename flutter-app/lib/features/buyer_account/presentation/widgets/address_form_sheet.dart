import 'package:fpdart/fpdart.dart' show Either;
import 'package:flutter/material.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';

/// Opens the reusable shipping address creation modal bottom sheet.
///
/// Shared between `AddressesScreen` and `CheckoutScreen` so validation rules,
/// field controllers, and payload formatting remain in a single place.
Future<void> showAddressFormSheet(
  BuildContext context, {
  required String title,
  required String submitLabel,
  required Future<Either<Failure, Object?>> Function(
    Map<String, dynamic> payload,
  ) onSubmit,
}) {
  return showAppBottomSheet<void>(
    context: context,
    title: title,
    builder: (_) => _AddressFormBody(
      submitLabel: submitLabel,
      onSubmit: onSubmit,
    ),
  );
}

class _AddressFormBody extends StatefulWidget {
  final String submitLabel;
  final Future<Either<Failure, Object?>> Function(
    Map<String, dynamic> payload,
  ) onSubmit;

  const _AddressFormBody({
    required this.submitLabel,
    required this.onSubmit,
  });

  @override
  State<_AddressFormBody> createState() => _AddressFormBodyState();
}

class _AddressFormBodyState extends State<_AddressFormBody> {
  final _formKey = GlobalKey<FormState>();
  final _labelCtrl = TextEditingController(text: 'Home');
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _line1Ctrl = TextEditingController();
  final _line2Ctrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _stateCtrl = TextEditingController();
  final _zipCtrl = TextEditingController();
  final _countryCtrl = TextEditingController(text: 'US');
  bool _submitting = false;

  @override
  void dispose() {
    _labelCtrl.dispose();
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _line1Ctrl.dispose();
    _line2Ctrl.dispose();
    _cityCtrl.dispose();
    _stateCtrl.dispose();
    _zipCtrl.dispose();
    _countryCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleSubmit() async {
    if (_submitting || !(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _submitting = true);
    final line2 = _line2Ctrl.text.trim();
    final res = await widget.onSubmit({
      'label': _labelCtrl.text.trim(),
      'fullName': _nameCtrl.text.trim(),
      'phone': _phoneCtrl.text.trim(),
      'line1': _line1Ctrl.text.trim(),
      if (line2.isNotEmpty) 'line2': line2,
      'city': _cityCtrl.text.trim(),
      'state': _stateCtrl.text.trim(),
      'postalCode': _zipCtrl.text.trim(),
      'country': _countryCtrl.text.trim(),
    });
    if (!mounted) return;
    setState(() => _submitting = false);
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) => Navigator.of(context).pop(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Form(
      key: _formKey,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextFormField(
            controller: _labelCtrl,
            decoration: const InputDecoration(
              labelText: 'Label (e.g. Home, Work)',
            ),
            validator: (v) => Validators.requiredField(v, 'Label'),
          ),
          const SizedBox(height: 10),
          TextFormField(
            controller: _nameCtrl,
            decoration: InputDecoration(labelText: l10n.authNameLabel),
            validator: (v) => Validators.requiredField(v, 'Full name'),
          ),
          const SizedBox(height: 10),
          TextFormField(
            controller: _phoneCtrl,
            keyboardType: TextInputType.phone,
            decoration: const InputDecoration(labelText: 'Phone'),
            validator: (v) => Validators.requiredField(v, 'Phone'),
          ),
          const SizedBox(height: 10),
          TextFormField(
            controller: _line1Ctrl,
            decoration: const InputDecoration(labelText: 'Address Line 1'),
            validator: (v) => Validators.requiredField(v, 'Address line 1'),
          ),
          const SizedBox(height: 10),
          TextFormField(
            controller: _line2Ctrl,
            decoration: const InputDecoration(
              labelText: 'Address Line 2 (optional)',
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _cityCtrl,
                  decoration: const InputDecoration(labelText: 'City'),
                  validator: (v) => Validators.requiredField(v, 'City'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _stateCtrl,
                  decoration: const InputDecoration(labelText: 'State'),
                  validator: (v) => Validators.requiredField(v, 'State'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: _zipCtrl,
                  decoration: const InputDecoration(labelText: 'Postal Code'),
                  validator: (v) => Validators.requiredField(v, 'Postal code'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _countryCtrl,
                  decoration: const InputDecoration(labelText: 'Country'),
                  validator: (v) => Validators.requiredField(v, 'Country'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          FilledButton(
            onPressed: _submitting ? null : _handleSubmit,
            child: _submitting
                ? const SizedBox(
                    height: 18,
                    width: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text(widget.submitLabel),
          ),
        ],
      ),
    );
  }
}
