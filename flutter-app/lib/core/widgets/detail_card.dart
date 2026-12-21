import 'package:flutter/material.dart';
import '../theme/app_semantic_colors.dart';
import '../theme/app_theme.dart';

/// Structured card container with optional header title & trailing badge/action.
class DetailCard extends StatelessWidget {
  final String? title;
  final Widget? trailing;
  final Widget child;
  final EdgeInsetsGeometry padding;

  const DetailCard({
    super.key,
    this.title,
    this.trailing,
    required this.child,
    this.padding = const EdgeInsets.all(16),
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      child: Padding(
        padding: padding,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (title != null) ...[
              Row(
                children: [
                  Expanded(
                    child: Text(
                      title!,
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  ?trailing,
                ],
              ),
              const SizedBox(height: 12),
            ],
            child,
          ],
        ),
      ),
    );
  }
}

/// Clean key-value metadata row with optional monospace value styling.
class KeyValueRow extends StatelessWidget {
  final String label;
  final String value;
  final bool monoValue;
  final bool emphasize;
  final Color? valueColor;

  const KeyValueRow({
    super.key,
    required this.label,
    required this.value,
    this.monoValue = false,
    this.emphasize = false,
    this.valueColor,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final semantic = context.semanticColors;

    final baseValueStyle = (emphasize
            ? theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)
            : theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500))
        ?.copyWith(color: valueColor);

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 2,
            child: Text(
              label,
              style: emphasize
                  ? theme.textTheme.titleSmall
                      ?.copyWith(fontWeight: FontWeight.w700)
                  : theme.textTheme.bodyMedium?.copyWith(
                      color: semantic.mutedForeground,
                    ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            flex: 3,
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: monoValue
                  ? AppTheme.monoStyle(
                      baseValueStyle,
                      fontWeight: emphasize ? FontWeight.w700 : FontWeight.w600,
                    )
                  : baseValueStyle,
            ),
          ),
        ],
      ),
    );
  }
}
