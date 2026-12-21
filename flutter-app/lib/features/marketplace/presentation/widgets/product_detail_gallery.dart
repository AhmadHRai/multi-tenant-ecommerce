import 'package:flutter/material.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/app_network_image.dart';
import '../../domain/entities/catalog_entities.dart';

class ProductDetailGallery extends StatelessWidget {
  final List<ProductImageItem> images;
  final int imageIndex;
  final PageController pageController;
  final ValueChanged<int> onPageChanged;

  const ProductDetailGallery({
    super.key,
    required this.images,
    required this.imageIndex,
    required this.pageController,
    required this.onPageChanged,
  });

  @override
  Widget build(BuildContext context) {
    final semantic = context.semanticColors;

    return SizedBox(
      height: 320,
      child: images.isEmpty
          ? Container(
              color: semantic.subtleSurface,
              child: Icon(
                Icons.image_outlined,
                size: 64,
                color: semantic.mutedForeground,
              ),
            )
          : Stack(
              alignment: Alignment.bottomCenter,
              children: [
                PageView.builder(
                  controller: pageController,
                  itemCount: images.length,
                  onPageChanged: onPageChanged,
                  itemBuilder: (_, idx) => AppNetworkImage(
                    url: images[idx].url,
                    fit: BoxFit.cover,
                    memCacheWidth: 900,
                  ),
                ),
                if (images.length > 1)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.6),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        '${imageIndex + 1} / ${images.length}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
    );
  }
}
