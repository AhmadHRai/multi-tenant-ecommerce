import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../cubit/notifications_cubit.dart';

class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<NotificationsCubit>(
      create: (_) => sl<NotificationsCubit>()..load(),
      child: const _NotificationsView(),
    );
  }
}

class _NotificationsView extends StatelessWidget {
  const _NotificationsView();

  @override
  Widget build(BuildContext context) {
    final dtFmt = DateFormat.yMMMd().add_jm();
    final scheme = Theme.of(context).colorScheme;
    final semantic = context.semanticColors;

    return BlocBuilder<NotificationsCubit, NotificationsState>(
      builder: (context, state) {
        final visible = state.visibleItems;

        return Scaffold(
          appBar: AppBar(
            title: const Text('Notifications'),
            actions: [
              if (state.unreadCount > 0)
                TextButton(
                  onPressed: () =>
                      context.read<NotificationsCubit>().markAllRead(),
                  child: const Text('Mark all read'),
                ),
            ],
          ),
          body: Column(
            children: [
              Padding(
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: SizedBox(
                  width: double.infinity,
                  child: SegmentedButton<bool>(
                    segments: [
                      const ButtonSegment(value: false, label: Text('All')),
                      ButtonSegment(
                        value: true,
                        label: Text(
                          state.unreadCount > 0
                              ? 'Unread (${state.unreadCount})'
                              : 'Unread',
                        ),
                      ),
                    ],
                    selected: {state.unreadOnly},
                    onSelectionChanged: (s) => context
                        .read<NotificationsCubit>()
                        .setUnreadOnly(s.first),
                  ),
                ),
              ),
              Expanded(
                child: state.isLoading
                    ? const SkeletonListView()
                    : state.failure != null
                        ? ErrorView(
                            message: presentFailure(context, state.failure!),
                            onRetry: () =>
                                context.read<NotificationsCubit>().load(),
                          )
                        : visible.isEmpty
                            ? const EmptyState(
                                icon: Icons.notifications_none_rounded,
                                title: 'No notifications',
                                subtitle: 'Order and store updates appear here.',
                              )
                            : RefreshIndicator(
                                onRefresh: () =>
                                    context.read<NotificationsCubit>().load(),
                                child: ListView.separated(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: visible.length,
                                  separatorBuilder: (_, _) =>
                                      const SizedBox(height: 8),
                                  itemBuilder: (_, i) {
                                    final n = visible[i];
                                    return Card(
                                      child: ListTile(
                                        contentPadding:
                                            const EdgeInsets.symmetric(
                                          horizontal: 14,
                                          vertical: 6,
                                        ),
                                        leading: Container(
                                          width: 40,
                                          height: 40,
                                          decoration: BoxDecoration(
                                            color: n.isRead
                                                ? semantic.subtleSurface
                                                : scheme.primaryContainer,
                                            borderRadius:
                                                BorderRadius.circular(10),
                                          ),
                                          child: Icon(
                                            n.isRead
                                                ? Icons
                                                    .mark_email_read_outlined
                                                : Icons
                                                    .mark_email_unread_rounded,
                                            color: n.isRead
                                                ? semantic.mutedForeground
                                                : scheme.primary,
                                          ),
                                        ),
                                        title: Text(
                                          n.title,
                                          style: TextStyle(
                                            fontWeight: n.isRead
                                                ? FontWeight.w500
                                                : FontWeight.w700,
                                          ),
                                        ),
                                        subtitle: Padding(
                                          padding:
                                              const EdgeInsets.only(top: 4),
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Text(n.message),
                                              const SizedBox(height: 4),
                                              Text(
                                                dtFmt.format(n.createdAt),
                                                style: TextStyle(
                                                  fontSize: 11,
                                                  color:
                                                      semantic.mutedForeground,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        onTap: n.isRead
                                            ? null
                                            : () => context
                                                .read<NotificationsCubit>()
                                                .markRead(n.id),
                                      ),
                                    );
                                  },
                                ),
                              ),
              ),
            ],
          ),
        );
      },
    );
  }
}
