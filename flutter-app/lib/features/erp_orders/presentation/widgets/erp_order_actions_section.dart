import 'package:flutter/material.dart';
import '../../../../core/widgets/section_header.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';

class ErpOrderActionsSection extends StatelessWidget {
  final BuyerOrder order;
  final bool canFulfill;
  final bool canShip;
  final bool canReturn;
  final bool isActing;
  final ValueChanged<String> onTransition;
  final VoidCallback onCreateShipment;
  final void Function({required bool approve}) onManageReturn;
  final VoidCallback onCancelOrder;

  const ErpOrderActionsSection({
    super.key,
    required this.order,
    required this.canFulfill,
    required this.canShip,
    required this.canReturn,
    required this.isActing,
    required this.onTransition,
    required this.onCreateShipment,
    required this.onManageReturn,
    required this.onCancelOrder,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SectionHeader(
          title: 'Fulfillment Actions',
          padding: EdgeInsets.fromLTRB(0, 20, 0, 8),
        ),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            if (canFulfill && order.status == 'confirmed')
              FilledButton(
                onPressed: isActing ? null : () => onTransition('processing'),
                child: const Text('Start Processing'),
              ),
            if (canFulfill &&
                (order.status == 'confirmed' || order.status == 'processing'))
              FilledButton(
                onPressed: isActing ? null : () => onTransition('packed'),
                child: const Text('Mark Packed'),
              ),
            if (canShip &&
                (order.status == 'processing' || order.status == 'packed'))
              FilledButton.icon(
                onPressed: isActing ? null : onCreateShipment,
                icon: const Icon(Icons.local_shipping_outlined),
                label: const Text('Create Shipment'),
              ),
            if (canFulfill && order.status == 'shipped')
              FilledButton(
                onPressed: isActing ? null : () => onTransition('delivered'),
                child: const Text('Mark Delivered'),
              ),
            if (canReturn && order.status == 'return_requested') ...[
              FilledButton(
                onPressed: isActing ? null : () => onManageReturn(approve: true),
                child: const Text('Approve Return & Restock'),
              ),
              OutlinedButton(
                onPressed:
                    isActing ? null : () => onManageReturn(approve: false),
                child: const Text('Reject Return'),
              ),
            ],
            if (canFulfill &&
                (order.status == 'confirmed' ||
                    order.status == 'processing' ||
                    order.status == 'packed'))
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  foregroundColor: theme.colorScheme.error,
                ),
                onPressed: isActing ? null : onCancelOrder,
                child: const Text('Cancel Order'),
              ),
          ],
        ),
      ],
    );
  }
}
