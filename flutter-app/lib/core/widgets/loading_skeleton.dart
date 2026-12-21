import 'package:flutter/material.dart';
import '../theme/app_semantic_colors.dart';

/// Provides a single shared [Animation<double>] to descendant [ShimmerBox]
/// widgets so grids and lists allocate only one [AnimationController] / ticker.
class ShimmerScope extends StatefulWidget {
  final Widget child;
  final Duration duration;

  const ShimmerScope({
    super.key,
    required this.child,
    this.duration = const Duration(milliseconds: 1100),
  });

  /// Returns the shared shimmer animation if wrapped in a [ShimmerScope],
  /// or `null` when a [ShimmerBox] is rendered standalone.
  static Animation<double>? maybeAnimationOf(BuildContext context) {
    return context
        .dependOnInheritedWidgetOfExactType<_ShimmerScopeInherited>()
        ?.animation;
  }

  @override
  State<ShimmerScope> createState() => _ShimmerScopeState();
}

class _ShimmerScopeState extends State<ShimmerScope>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: widget.duration,
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return _ShimmerScopeInherited(
      animation: _controller,
      child: widget.child,
    );
  }
}

class _ShimmerScopeInherited extends InheritedWidget {
  final Animation<double> animation;

  const _ShimmerScopeInherited({
    required this.animation,
    required super.child,
  });

  @override
  bool updateShouldNotify(_ShimmerScopeInherited oldWidget) =>
      animation != oldWidget.animation;
}

/// Animated shimmer placeholder box for skeleton loading states.
///
/// Reuses an ancestor [ShimmerScope]'s single [AnimationController] when
/// available, falling back to a local controller only when rendered standalone.
class ShimmerBox extends StatefulWidget {
  final double? width;
  final double height;
  final double borderRadius;

  const ShimmerBox({
    super.key,
    this.width,
    required this.height,
    this.borderRadius = 10,
  });

  @override
  State<ShimmerBox> createState() => _ShimmerBoxState();
}

class _ShimmerBoxState extends State<ShimmerBox>
    with SingleTickerProviderStateMixin {
  AnimationController? _fallbackController;

  Animation<double> _resolveAnimation(BuildContext context) {
    final scoped = ShimmerScope.maybeAnimationOf(context);
    if (scoped != null) return scoped;
    return _fallbackController ??= AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1100),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _fallbackController?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final semantic = context.semanticColors;
    final baseColor = semantic.subtleSurface;
    final highlightColor = semantic.border;
    final animation = _resolveAnimation(context);

    return AnimatedBuilder(
      animation: animation,
      builder: (context, _) {
        return Container(
          width: widget.width,
          height: widget.height,
          decoration: BoxDecoration(
            color: Color.lerp(baseColor, highlightColor, animation.value),
            borderRadius: BorderRadius.circular(widget.borderRadius),
          ),
        );
      },
    );
  }
}

/// Skeleton list mimicking structured cards (orders, inventory, CRM, etc.).
class SkeletonListView extends StatelessWidget {
  final int itemCount;
  final double itemHeight;
  final EdgeInsetsGeometry padding;

  const SkeletonListView({
    super.key,
    this.itemCount = 6,
    this.itemHeight = 84,
    this.padding = const EdgeInsets.all(16),
  });

  @override
  Widget build(BuildContext context) {
    return ShimmerScope(
      child: ListView.separated(
        physics: const NeverScrollableScrollPhysics(),
        padding: padding,
        itemCount: itemCount,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, _) => Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: SizedBox(
              height: itemHeight - 28,
              child: const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Row(
                    children: [
                      Expanded(child: ShimmerBox(height: 14)),
                      SizedBox(width: 24),
                      ShimmerBox(width: 68, height: 22, borderRadius: 999),
                    ],
                  ),
                  SizedBox(height: 10),
                  ShimmerBox(width: 180, height: 12),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Skeleton grid for product catalogs and search results.
class SkeletonProductGrid extends StatelessWidget {
  final int itemCount;

  const SkeletonProductGrid({super.key, this.itemCount = 6});

  @override
  Widget build(BuildContext context) {
    return ShimmerScope(
      child: GridView.builder(
        physics: const NeverScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          childAspectRatio: 0.68,
        ),
        itemCount: itemCount,
        itemBuilder: (_, _) => const Card(
          clipBehavior: Clip.antiAlias,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: ShimmerBox(
                  width: double.infinity,
                  height: double.infinity,
                  borderRadius: 0,
                ),
              ),
              Padding(
                padding: EdgeInsets.all(10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ShimmerBox(width: 72, height: 10),
                    SizedBox(height: 6),
                    ShimmerBox(height: 14),
                    SizedBox(height: 6),
                    ShimmerBox(width: 84, height: 16),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Skeleton for Merchant ERP executive overview KPI grid + chart block.
class SkeletonKpiDashboard extends StatelessWidget {
  const SkeletonKpiDashboard({super.key});

  @override
  Widget build(BuildContext context) {
    return ShimmerScope(
      child: ListView(
        physics: const NeverScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        children: [
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.55,
            children: List.generate(
              6,
              (_) => const Card(
                child: Padding(
                  padding: EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      ShimmerBox(width: 90, height: 12),
                      ShimmerBox(width: 110, height: 22),
                    ],
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: ShimmerBox(height: 180),
            ),
          ),
        ],
      ),
    );
  }
}
