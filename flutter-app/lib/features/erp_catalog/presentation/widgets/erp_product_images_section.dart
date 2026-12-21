import 'package:flutter/material.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/widgets/app_network_image.dart';

class ErpProductImagesSection extends StatelessWidget {
  final List<String> imageUrls;
  final bool isUploading;
  final bool isReadOnly;
  final VoidCallback onUploadTap;
  final ValueChanged<int> onRemoveAt;

  const ErpProductImagesSection({
    super.key,
    required this.imageUrls,
    required this.isUploading,
    required this.isReadOnly,
    required this.onUploadTap,
    required this.onRemoveAt,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Text(
              l10n.erpProductImagesHeader(imageUrls.length),
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const Spacer(),
            OutlinedButton.icon(
              onPressed: (isUploading || isReadOnly) ? null : onUploadTap,
              icon: const Icon(Icons.upload_rounded, size: 18),
              label: Text(
                isUploading ? l10n.erpProductUploading : l10n.erpProductUpload,
              ),
            ),
          ],
        ),
        if (imageUrls.isNotEmpty) ...[
          const SizedBox(height: 8),
          SizedBox(
            height: 88,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: imageUrls.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (_, i) => Stack(
                children: [
                  AppNetworkImage(
                    url: imageUrls[i],
                    width: 88,
                    height: 88,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  if (!isReadOnly)
                    Positioned(
                      right: 2,
                      top: 2,
                      child: InkWell(
                        onTap: () => onRemoveAt(i),
                        child: const CircleAvatar(
                          radius: 12,
                          child: Icon(Icons.close, size: 14),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }
}
