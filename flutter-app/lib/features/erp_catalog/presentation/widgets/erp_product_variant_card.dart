import 'package:flutter/material.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/models/money.dart';
import '../../../../core/utils/validators.dart';

class ErpVariantDraft {
  final String? id;
  final String? barcode;
  final bool trackInventory;
  final Map<String, String> attributes;
  final TextEditingController sku;
  final TextEditingController price;
  final TextEditingController compareAtPrice;
  final TextEditingController costPrice;
  final TextEditingController stock;

  ErpVariantDraft({
    this.id,
    this.barcode,
    this.trackInventory = true,
    this.attributes = const {},
    String sku = '',
    String price = '0.00',
    String compareAtPrice = '',
    String costPrice = '0.00',
    String stock = '0',
  })  : sku = TextEditingController(text: sku),
        price = TextEditingController(text: price),
        compareAtPrice = TextEditingController(text: compareAtPrice),
        costPrice = TextEditingController(text: costPrice),
        stock = TextEditingController(text: stock);

  double? get marginPct {
    final p = Money.tryParseNonNegative(price.text);
    final c = Money.tryParseNonNegative(costPrice.text);
    if (p == null || c == null || p.cents <= 0) return null;
    return ((p.cents - c.cents) / p.cents) * 100.0;
  }

  void dispose() {
    sku.dispose();
    price.dispose();
    compareAtPrice.dispose();
    costPrice.dispose();
    stock.dispose();
  }
}

class ErpProductVariantCard extends StatelessWidget {
  final int index;
  final ErpVariantDraft draft;
  final bool isReadOnly;
  final bool canDelete;
  final VoidCallback onChanged;
  final VoidCallback? onDelete;

  const ErpProductVariantCard({
    super.key,
    required this.index,
    required this.draft,
    required this.isReadOnly,
    required this.canDelete,
    required this.onChanged,
    this.onDelete,
  });

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final margin = draft.marginPct;

    return Card(
      margin: const EdgeInsets.only(top: 10),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text(
                  index == 0
                      ? l10n.erpProductVariantDefaultLabel(index + 1)
                      : l10n.erpProductVariantLabel(index + 1),
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                const Spacer(),
                if (margin != null)
                  Chip(
                    label: Text(
                      l10n.erpProductMarginLabel(margin.toStringAsFixed(1)),
                    ),
                    visualDensity: VisualDensity.compact,
                  ),
                if (canDelete && !isReadOnly)
                  IconButton(
                    icon: const Icon(Icons.delete_outline_rounded),
                    onPressed: onDelete,
                  ),
              ],
            ),
            const SizedBox(height: 8),
            TextFormField(
              controller: draft.sku,
              enabled: !isReadOnly,
              decoration: InputDecoration(labelText: l10n.erpProductSkuLabel),
              validator: (v) =>
                  Validators.requiredField(v, l10n.erpProductSkuLabel),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: draft.price,
                    enabled: !isReadOnly,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    onChanged: (_) => onChanged(),
                    decoration: InputDecoration(
                      labelText: l10n.erpProductPriceLabel,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextFormField(
                    controller: draft.costPrice,
                    enabled: !isReadOnly,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    onChanged: (_) => onChanged(),
                    decoration: InputDecoration(
                      labelText: l10n.erpProductCostLabel,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: draft.compareAtPrice,
                    enabled: !isReadOnly,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: InputDecoration(
                      labelText: l10n.erpProductCompareAtLabel,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextFormField(
                    controller: draft.stock,
                    enabled: !isReadOnly,
                    keyboardType: TextInputType.number,
                    decoration: InputDecoration(
                      labelText: l10n.erpProductStockLabel,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
