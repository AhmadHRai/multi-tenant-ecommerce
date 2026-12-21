import 'package:flutter/material.dart';
import '../l10n/generated/app_localizations.dart';
import '../theme/app_semantic_colors.dart';

class StatusBadge extends StatelessWidget {
  final String status;
  final bool showDot;

  const StatusBadge({
    super.key,
    required this.status,
    this.showDot = true,
  });

  @override
  Widget build(BuildContext context) {
    final normalized = status.trim().toLowerCase();
    final scheme = Theme.of(context).colorScheme;
    final semantic = context.semanticColors;
    final l10n = AppLocalizations.of(context);
    final (bg, fg, dot) = _colorsFor(normalized, scheme, semantic);
    final label = _localizedLabel(normalized, l10n) ?? _fallbackLabel(normalized);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (showDot) ...[
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(
                color: dot,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 6),
          ],
          Text(
            label.isEmpty ? status : label,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: fg,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 0.1,
                ),
          ),
        ],
      ),
    );
  }

  static String? _localizedLabel(String normalized, AppLocalizations l10n) {
    return switch (normalized) {
      'active' => l10n.statusActive,
      'default' => l10n.statusDefault,
      'published' => l10n.statusPublished,
      'delivered' => l10n.statusDelivered,
      'paid' => l10n.statusPaid,
      'completed' => l10n.statusCompleted,
      'received' => l10n.statusReceived,
      'approved' => l10n.statusApproved,
      'pending' => l10n.statusPending,
      'pending_payment' => l10n.statusPendingPayment,
      'processing' => l10n.statusProcessing,
      'packed' => l10n.statusPacked,
      'ordered' => l10n.statusOrdered,
      'in_transit' => l10n.statusInTransit,
      'partial' => l10n.statusPartial,
      'return_requested' => l10n.statusReturnRequested,
      'draft' => l10n.statusDraft,
      'low_stock' => l10n.statusLowStock,
      'flagged' => l10n.statusFlagged,
      'confirmed' => l10n.statusConfirmed,
      'shipped' => l10n.statusShipped,
      'dispatched' => l10n.statusDispatched,
      'cancelled' => l10n.statusCancelled,
      'suspended' => l10n.statusSuspended,
      'removed' => l10n.statusRemoved,
      'rejected' => l10n.statusRejected,
      'failed' => l10n.statusFailed,
      'refunded' => l10n.statusRefunded,
      'returned' => l10n.statusReturned,
      'archived' => l10n.statusArchived,
      _ => null,
    };
  }

  static String _fallbackLabel(String normalized) {
    return normalized
        .split('_')
        .where((s) => s.isNotEmpty)
        .map((s) => '${s[0].toUpperCase()}${s.substring(1)}')
        .join(' ');
  }

  static (Color, Color, Color) _colorsFor(
    String status,
    ColorScheme scheme,
    AppSemanticColors semantic,
  ) {
    switch (status) {
      case 'active':
      case 'default':
      case 'published':
      case 'delivered':
      case 'paid':
      case 'completed':
      case 'received':
      case 'approved':
        return (
          semantic.successContainer,
          semantic.onSuccessContainer,
          semantic.success,
        );
      case 'pending':
      case 'pending_payment':
      case 'processing':
      case 'packed':
      case 'ordered':
      case 'in_transit':
      case 'partial':
      case 'return_requested':
      case 'draft':
      case 'low_stock':
      case 'flagged':
        return (
          semantic.warningContainer,
          semantic.onWarningContainer,
          semantic.warning,
        );
      case 'confirmed':
      case 'shipped':
      case 'dispatched':
        return (
          semantic.infoContainer,
          semantic.onInfoContainer,
          semantic.info,
        );
      case 'cancelled':
      case 'suspended':
      case 'removed':
      case 'rejected':
      case 'failed':
      case 'refunded':
      case 'returned':
      case 'archived':
        return (
          scheme.errorContainer,
          scheme.onErrorContainer,
          scheme.error,
        );
      default:
        return (
          semantic.subtleSurface,
          semantic.mutedForeground,
          semantic.mutedForeground,
        );
    }
  }
}
