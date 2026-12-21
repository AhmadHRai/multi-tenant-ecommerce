import 'package:flutter/material.dart';
import '../../../../core/l10n/generated/app_localizations.dart';

class ErpProductFlagsSection extends StatelessWidget {
  final bool fastDelivery;
  final bool freeShipping;
  final bool isReadOnly;
  final ValueChanged<bool> onFastDeliveryChanged;
  final ValueChanged<bool> onFreeShippingChanged;

  const ErpProductFlagsSection({
    super.key,
    required this.fastDelivery,
    required this.freeShipping,
    required this.isReadOnly,
    required this.onFastDeliveryChanged,
    required this.onFreeShippingChanged,
  });

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Column(
      children: [
        SwitchListTile.adaptive(
          contentPadding: EdgeInsets.zero,
          title: Text(l10n.productFastDelivery),
          subtitle: Text(l10n.erpProductFastDeliverySubtitle),
          value: fastDelivery,
          onChanged: isReadOnly ? null : onFastDeliveryChanged,
        ),
        SwitchListTile.adaptive(
          contentPadding: EdgeInsets.zero,
          title: Text(l10n.productFreeShipping),
          subtitle: Text(l10n.erpProductFreeShippingSubtitle),
          value: freeShipping,
          onChanged: isReadOnly ? null : onFreeShippingChanged,
        ),
      ],
    );
  }
}
