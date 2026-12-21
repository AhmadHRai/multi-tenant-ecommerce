import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import '../utils/media_url.dart';

/// Resolves relative `/static/...` or absolute image URLs with disk/memory caching.
class AppNetworkImage extends StatelessWidget {
  final String? url;
  final double? width;
  final double? height;
  final BoxFit fit;
  final BorderRadius? borderRadius;
  final int? memCacheWidth;
  final IconData fallbackIcon;

  const AppNetworkImage({
    super.key,
    required this.url,
    this.width,
    this.height,
    this.fit = BoxFit.cover,
    this.borderRadius,
    this.memCacheWidth = 600,
    this.fallbackIcon = Icons.image_outlined,
  });

  @override
  Widget build(BuildContext context) {
    final resolved = MediaUrl.resolve(url);
    final scheme = Theme.of(context).colorScheme;

    Widget fallback() => Container(
          width: width,
          height: height,
          color: scheme.surfaceContainerHighest,
          alignment: Alignment.center,
          child: Icon(
            fallbackIcon,
            color: scheme.onSurfaceVariant,
            size: 28,
          ),
        );

    final diskCacheWidth = memCacheWidth != null ? memCacheWidth! * 2 : 900;

    final Widget child = resolved == null
        ? fallback()
        : CachedNetworkImage(
            imageUrl: resolved,
            width: width,
            height: height,
            fit: fit,
            memCacheWidth: memCacheWidth,
            maxWidthDiskCache: diskCacheWidth,
            fadeInDuration: const Duration(milliseconds: 120),
            fadeOutDuration: Duration.zero,
            placeholder: (_, _) => ColoredBox(
              color: scheme.surfaceContainerHighest,
            ),
            errorWidget: (_, _, _) => fallback(),
          );

    if (borderRadius != null) {
      return ClipRRect(borderRadius: borderRadius!, child: child);
    }
    return child;
  }
}
