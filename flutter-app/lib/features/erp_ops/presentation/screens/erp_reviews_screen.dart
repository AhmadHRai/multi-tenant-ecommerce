import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../erp_inventory/presentation/cubit/erp_supply_chain_cubits.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';
import '../cubit/erp_ops_cubits.dart';

class ErpReviewsScreen extends StatelessWidget {
  const ErpReviewsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final vendorId = context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpReviewsCubit>(
      create: (_) {
        final cubit = sl<ErpReviewsCubit>();
        if (vendorId != null) cubit.load(vendorId);
        return cubit;
      },
      child: _ErpReviewsView(vendorId: vendorId),
    );
  }
}

class _ErpReviewsView extends StatelessWidget {
  final String? vendorId;

  const _ErpReviewsView({required this.vendorId});

  Future<void> _moderate(
    BuildContext context,
    ReviewItem review,
    String status,
  ) async {
    final vid = vendorId;
    if (vid == null) return;
    final cubit = context.read<ErpReviewsCubit>();
    final res = await cubit.moderate(vid, review.id, status);
    if (!context.mounted) return;
    res.fold((f) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      );
      if (f is ForbiddenFailure) {
        cubit.load(vid);
      }
    }, (_) {});
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.of(context).erpReviewsTitle)),
      body: BlocBuilder<ErpReviewsCubit, ErpListState<ReviewItem>>(
        builder: (context, state) {
          if (state.isLoading) return const SkeletonListView();
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: vendorId == null
                  ? null
                  : () => context.read<ErpReviewsCubit>().load(vendorId!),
            );
          }
          if (state.items.isEmpty) {
            return const EmptyState(
              icon: Icons.reviews_outlined,
              title: 'No customer reviews yet',
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              if (vendorId != null) {
                await context.read<ErpReviewsCubit>().load(vendorId!);
              }
            },
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: state.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final r = state.items[i];
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                r.productTitle ?? r.authorName,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            StatusBadge(status: r.status),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            ...List.generate(
                              5,
                              (idx) => Icon(
                                idx < r.rating
                                    ? Icons.star_rounded
                                    : Icons.star_outline_rounded,
                                size: 15,
                                color: Colors.amber,
                              ),
                            ),
                            const SizedBox(width: 6),
                            Text(
                              r.authorName,
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                          ],
                        ),
                        if ((r.body ?? '').isNotEmpty) ...[
                          const SizedBox(height: 8),
                          Text(r.body!),
                        ],
                        if (r.moderatedByPlatform) ...[
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              Icon(
                                Icons.lock_outline_rounded,
                                size: 14,
                                color: Theme.of(context).colorScheme.error,
                              ),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(
                                  (r.moderationReason ?? '').isNotEmpty
                                      ? 'Platform locked: ${r.moderationReason}'
                                      : 'Locked by platform moderation',
                                  style: Theme.of(context)
                                      .textTheme
                                      .bodySmall
                                      ?.copyWith(
                                        color: Theme.of(context)
                                            .colorScheme
                                            .error,
                                      ),
                                ),
                              ),
                            ],
                          ),
                        ],
                        if (vendorId != null && !r.moderatedByPlatform) ...[
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            children: [
                              if (r.status != 'published')
                                FilledButton.tonal(
                                  onPressed: state.isMutating
                                      ? null
                                      : () => _moderate(
                                            context,
                                            r,
                                            'published',
                                          ),
                                  child: const Text('Publish'),
                                ),
                              if (r.status != 'removed')
                                OutlinedButton(
                                  onPressed: state.isMutating
                                      ? null
                                      : () => _moderate(
                                            context,
                                            r,
                                            'removed',
                                          ),
                                  child: const Text('Remove'),
                                ),
                              if (r.status != 'flagged')
                                OutlinedButton(
                                  onPressed: state.isMutating
                                      ? null
                                      : () => _moderate(
                                            context,
                                            r,
                                            'flagged',
                                          ),
                                  child: const Text('Flag'),
                                ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }
}
