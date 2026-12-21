import 'package:flutter/material.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/utils/validators.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';

class ErpProductBasicInfoSection extends StatelessWidget {
  final TextEditingController titleController;
  final TextEditingController descriptionController;
  final TextEditingController specificationsController;
  final List<CategoryItem> categories;
  final String? categoryId;
  final String status;
  final bool isSuspended;
  final bool canEditStatus;
  final String? moderationReason;
  final ValueChanged<String?> onCategoryChanged;
  final ValueChanged<String> onStatusChanged;

  const ErpProductBasicInfoSection({
    super.key,
    required this.titleController,
    required this.descriptionController,
    required this.specificationsController,
    required this.categories,
    required this.categoryId,
    required this.status,
    required this.isSuspended,
    required this.canEditStatus,
    this.moderationReason,
    required this.onCategoryChanged,
    required this.onStatusChanged,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (isSuspended) ErpProductModerationBanner(reason: moderationReason),
        TextFormField(
          controller: titleController,
          enabled: !isSuspended,
          decoration: InputDecoration(
            labelText: l10n.erpProductTitleLabel,
          ),
          validator: (v) =>
              Validators.requiredField(v, l10n.erpProductTitleRequired),
        ),
        const SizedBox(height: 12),
        if (categories.isNotEmpty)
          DropdownButtonFormField<String>(
            key: ValueKey('cat_$categoryId'),
            initialValue: categories.any((c) => c.id == categoryId)
                ? categoryId
                : null,
            decoration: InputDecoration(
              labelText: l10n.erpProductCategoryLabel,
            ),
            items: categories
                .map(
                  (c) => DropdownMenuItem(
                    value: c.id,
                    child: Text(c.name),
                  ),
                )
                .toList(growable: false),
            onChanged: isSuspended ? null : onCategoryChanged,
          ),
        const SizedBox(height: 12),
        if (!canEditStatus)
          InputDecorator(
            decoration: InputDecoration(
              labelText: l10n.erpProductStatusLabel,
            ),
            child: Text(
              isSuspended
                  ? l10n.erpProductSuspendedStatus
                  : (status.isEmpty ? l10n.commonUnknown : status),
              style: TextStyle(
                color: isSuspended
                    ? theme.colorScheme.error
                    : theme.colorScheme.onSurfaceVariant,
                fontWeight: FontWeight.w600,
              ),
            ),
          )
        else
          DropdownButtonFormField<String>(
            key: ValueKey('status_$status'),
            initialValue: status,
            decoration: InputDecoration(
              labelText: l10n.erpProductStatusLabel,
            ),
            items: [
              DropdownMenuItem(
                value: 'published',
                child: Text(l10n.statusPublished),
              ),
              DropdownMenuItem(
                value: 'draft',
                child: Text(l10n.statusDraft),
              ),
              DropdownMenuItem(
                value: 'archived',
                child: Text(l10n.statusArchived),
              ),
            ],
            onChanged: (v) {
              if (v != null) onStatusChanged(v);
            },
          ),
        const SizedBox(height: 12),
        TextFormField(
          controller: descriptionController,
          enabled: !isSuspended,
          maxLines: 3,
          decoration: InputDecoration(
            labelText: l10n.productDetailDescription,
          ),
          validator: (v) => Validators.requiredField(
            v,
            l10n.productDetailDescription,
          ),
        ),
        const SizedBox(height: 12),
        TextFormField(
          controller: specificationsController,
          enabled: !isSuspended,
          maxLines: 2,
          decoration: InputDecoration(
            labelText: l10n.erpProductSpecsLabel,
          ),
        ),
      ],
    );
  }
}

class ErpProductModerationBanner extends StatelessWidget {
  final String? reason;

  const ErpProductModerationBanner({super.key, this.reason});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context);
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: theme.colorScheme.errorContainer,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            Icons.gavel_rounded,
            color: theme.colorScheme.onErrorContainer,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l10n.erpProductSuspendedBannerTitle,
                  style: theme.textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                    color: theme.colorScheme.onErrorContainer,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  reason ?? l10n.erpProductSuspendedBannerFallback,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onErrorContainer,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
