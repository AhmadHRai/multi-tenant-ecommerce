import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../../../../core/widgets/detail_card.dart';
import '../../../../core/widgets/section_header.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';
import '../cubit/erp_order_detail_cubit.dart';

class ErpOrderShipmentsSection extends StatelessWidget {
  final List<ShipmentTracking> shipments;
  final DateFormat dateFormat;
  final bool canAddEvent;
  final ValueChanged<ShipmentTracking> onAddTrackingEvent;

  const ErpOrderShipmentsSection({
    super.key,
    required this.shipments,
    required this.dateFormat,
    required this.canAddEvent,
    required this.onAddTrackingEvent,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final semantic = context.semanticColors;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SectionHeader(
          title: 'Shipments',
          padding: EdgeInsets.fromLTRB(0, 20, 0, 8),
        ),
        for (final ship in shipments) ...[
          DetailCard(
            title: ship.carrier,
            trailing: Text(
              ship.trackingNumber,
              style: AppTheme.monoStyle(theme.textTheme.labelMedium),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final ev in ship.events)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${ev.title}${(ev.location ?? '').isNotEmpty ? ' · ${ev.location}' : ''}',
                            style: const TextStyle(
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ),
                        Text(
                          dateFormat.format(ev.occurredAt),
                          style: theme.textTheme.labelSmall?.copyWith(
                            color: semantic.mutedForeground,
                          ),
                        ),
                      ],
                    ),
                  ),
                if (canAddEvent)
                  Align(
                    alignment: Alignment.centerRight,
                    child: TextButton.icon(
                      onPressed: () => onAddTrackingEvent(ship),
                      icon: const Icon(Icons.add_rounded, size: 18),
                      label: const Text('Add Tracking Event'),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

Future<void> showCreateShipmentSheet({
  required BuildContext context,
  required String vendorId,
  required String orderId,
}) async {
  final cubit = context.read<ErpOrderDetailCubit>();
  final carrierCtrl = TextEditingController();
  final trackingCtrl = TextEditingController();
  final urlCtrl = TextEditingController();
  final notesCtrl = TextEditingController();
  try {
    await showAppBottomSheet<void>(
      context: context,
      title: 'Create Shipment',
      subtitle: 'Attach carrier and tracking details to fulfill this order.',
      builder: (ctx) => Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: carrierCtrl,
            decoration:
                const InputDecoration(labelText: 'Carrier (e.g. UPS, DHL)'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: trackingCtrl,
            decoration: const InputDecoration(labelText: 'Tracking Number'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: urlCtrl,
            decoration:
                const InputDecoration(labelText: 'Tracking URL (optional)'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: notesCtrl,
            decoration: const InputDecoration(labelText: 'Notes (optional)'),
          ),
          const SizedBox(height: 18),
          FilledButton(
            onPressed: () async {
              if (carrierCtrl.text.trim().isEmpty ||
                  trackingCtrl.text.trim().isEmpty) {
                return;
              }
              final res = await cubit.createShipment(
                vendorId: vendorId,
                orderId: orderId,
                carrier: carrierCtrl.text,
                trackingNumber: trackingCtrl.text,
                trackingUrl: urlCtrl.text,
                notes: notesCtrl.text,
              );
              if (!ctx.mounted) return;
              res.fold(
                (f) => ScaffoldMessenger.of(ctx).showSnackBar(
                  SnackBar(content: Text(presentFailure(ctx, f))),
                ),
                (_) => Navigator.of(ctx).pop(),
              );
            },
            child: const Text('Create Shipment'),
          ),
        ],
      ),
    );
  } finally {
    carrierCtrl.dispose();
    trackingCtrl.dispose();
    urlCtrl.dispose();
    notesCtrl.dispose();
  }
}

Future<void> showAddTrackingEventSheet({
  required BuildContext context,
  required String vendorId,
  required String orderId,
  required ShipmentTracking shipment,
}) async {
  final cubit = context.read<ErpOrderDetailCubit>();
  String status = 'in_transit';
  final titleCtrl = TextEditingController(text: 'In transit');
  final locationCtrl = TextEditingController();
  try {
    await showAppBottomSheet<void>(
      context: context,
      title: 'Add Tracking Event',
      subtitle: '${shipment.carrier} · ${shipment.trackingNumber}',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            DropdownButtonFormField<String>(
              initialValue: status,
              decoration: const InputDecoration(labelText: 'Event Status'),
              items: const [
                DropdownMenuItem(value: 'picked_up', child: Text('Picked Up')),
                DropdownMenuItem(
                  value: 'in_transit',
                  child: Text('In Transit'),
                ),
                DropdownMenuItem(
                  value: 'out_for_delivery',
                  child: Text('Out for Delivery'),
                ),
                DropdownMenuItem(
                  value: 'delivered',
                  child: Text('Delivered'),
                ),
              ],
              onChanged: (v) {
                if (v != null) setSheet(() => status = v);
              },
            ),
            const SizedBox(height: 10),
            TextField(
              controller: titleCtrl,
              decoration: const InputDecoration(labelText: 'Title'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: locationCtrl,
              decoration:
                  const InputDecoration(labelText: 'Location (optional)'),
            ),
            const SizedBox(height: 18),
            FilledButton(
              onPressed: () async {
                if (titleCtrl.text.trim().isEmpty) return;
                final res = await cubit.addShipmentEvent(
                  vendorId: vendorId,
                  orderId: orderId,
                  shipmentId: shipment.id,
                  status: status,
                  title: titleCtrl.text,
                  location: locationCtrl.text,
                );
                if (!ctx.mounted) return;
                res.fold(
                  (f) => ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(presentFailure(ctx, f))),
                  ),
                  (_) => Navigator.of(ctx).pop(),
                );
              },
              child: const Text('Add Event'),
            ),
          ],
        ),
      ),
    );
  } finally {
    titleCtrl.dispose();
    locationCtrl.dispose();
  }
}
