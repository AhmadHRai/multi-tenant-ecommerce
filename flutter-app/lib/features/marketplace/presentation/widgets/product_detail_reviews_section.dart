import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../domain/entities/catalog_entities.dart';
import '../cubit/product_detail_cubit.dart';

class ProductDetailReviewsSection extends StatelessWidget {
  final ProductItem product;
  final List<ReviewItem> reviews;
  final ReviewEligibility? eligibility;
  final VoidCallback onWriteOrEdit;

  const ProductDetailReviewsSection({
    super.key,
    required this.product,
    required this.reviews,
    required this.eligibility,
    required this.onWriteOrEdit,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final semantic = context.semanticColors;
    final l10n = AppLocalizations.of(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Text(
              l10n.productDetailCustomerReviews(reviews.length),
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const Spacer(),
            if (eligibility != null &&
                eligibility!.isEligible &&
                eligibility!.orderItemId != null &&
                eligibility!.existingReview?.moderatedByPlatform != true)
              TextButton(
                onPressed: onWriteOrEdit,
                child: Text(
                  eligibility!.existingReview != null
                      ? l10n.productDetailEditReview
                      : l10n.productDetailWriteReviewAction,
                ),
              ),
          ],
        ),
        const SizedBox(height: 8),
        if (reviews.isEmpty)
          Text(
            l10n.productDetailNoReviews,
            style: theme.textTheme.bodySmall?.copyWith(
              color: semantic.mutedForeground,
            ),
          )
        else
          for (final rev in reviews) ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            rev.authorName,
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                        ),
                        Row(
                          children: List.generate(
                            5,
                            (i) => Icon(
                              i < rev.rating
                                  ? Icons.star_rounded
                                  : Icons.star_outline_rounded,
                              size: 16,
                              color: Colors.amber,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if ((rev.title ?? '').isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        rev.title!,
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ],
                    if ((rev.body ?? '').isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(rev.body!),
                    ],
                  ],
                ),
              ),
            ),
            const SizedBox(height: 8),
          ],
      ],
    );
  }
}

Future<void> showProductReviewSheet(
  BuildContext context, {
  required ProductItem product,
  required ReviewEligibility? eligibility,
}) async {
  final cubit = context.read<ProductDetailCubit>();
  final authed = context.read<AuthBloc>().state.isAuthenticated;
  final l10n = AppLocalizations.of(context);
  final existing = eligibility?.existingReview;
  var rating = existing?.rating ?? 5;
  final titleCtrl = TextEditingController(text: existing?.title ?? '');
  final bodyCtrl = TextEditingController(text: existing?.body ?? '');

  try {
    await showAppBottomSheet<void>(
      context: context,
      title: existing != null
          ? l10n.productDetailEditReview
          : l10n.productDetailWriteReviewTitle,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(5, (i) {
                final star = i + 1;
                return IconButton(
                  icon: Icon(
                    star <= rating
                        ? Icons.star_rounded
                        : Icons.star_outline_rounded,
                    color: Colors.amber,
                    size: 32,
                  ),
                  onPressed: () => setSheet(() => rating = star),
                );
              }),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: titleCtrl,
              decoration: InputDecoration(
                labelText: l10n.productDetailReviewTitleLabel,
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: bodyCtrl,
              maxLines: 3,
              decoration: InputDecoration(
                labelText: l10n.productDetailReviewBodyLabel,
              ),
            ),
            const SizedBox(height: 18),
            FilledButton(
              onPressed: () async {
                final orderItemId = eligibility?.orderItemId ?? '';
                final res = await cubit.submitReview(
                  productId: product.id,
                  orderItemId: orderItemId,
                  rating: rating,
                  isAuthenticated: authed,
                  title: titleCtrl.text,
                  body: bodyCtrl.text,
                );
                if (!ctx.mounted) return;
                res.fold(
                  (f) => ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(presentFailure(ctx, f))),
                  ),
                  (_) => Navigator.of(ctx).pop(),
                );
              },
              child: Text(l10n.commonSave),
            ),
          ],
        ),
      ),
    );
  } finally {
    titleCtrl.dispose();
    bodyCtrl.dispose();
  }
}
