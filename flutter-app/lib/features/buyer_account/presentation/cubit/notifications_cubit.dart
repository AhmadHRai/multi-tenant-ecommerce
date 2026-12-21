import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failures.dart';
import '../../data/repositories/buyer_account_repository.dart';

class NotificationsState extends Equatable {
  final bool isLoading;
  final bool unreadOnly;
  final Failure? failure;
  final List<NotificationItem> items;

  const NotificationsState({
    this.isLoading = true,
    this.unreadOnly = false,
    this.failure,
    this.items = const [],
  });

  List<NotificationItem> get visibleItems => unreadOnly
      ? items.where((n) => !n.isRead).toList(growable: false)
      : items;

  int get unreadCount => items.where((n) => !n.isRead).length;

  NotificationsState copyWith({
    bool? isLoading,
    bool? unreadOnly,
    Failure? failure,
    bool clearFailure = false,
    List<NotificationItem>? items,
  }) {
    return NotificationsState(
      isLoading: isLoading ?? this.isLoading,
      unreadOnly: unreadOnly ?? this.unreadOnly,
      failure: clearFailure ? null : (failure ?? this.failure),
      items: items ?? this.items,
    );
  }

  @override
  List<Object?> get props => [isLoading, unreadOnly, failure, items];
}

class NotificationsCubit extends Cubit<NotificationsState> {
  final BuyerAccountRepository _repository;

  NotificationsCubit(this._repository) : super(const NotificationsState());

  Future<void> load() async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchNotifications();
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, items: page.data)),
    );
  }

  void setUnreadOnly(bool value) => emit(state.copyWith(unreadOnly: value));

  Future<void> markRead(String id) async {
    final res = await _repository.markNotificationRead(id);
    if (isClosed) return;
    if (res.isRight()) {
      final updated = state.items
          .map((n) => n.id == id ? n.copyWith(isRead: true) : n)
          .toList(growable: false);
      emit(state.copyWith(items: updated));
    }
  }

  Future<void> markAllRead() async {
    final res = await _repository.markAllNotificationsRead();
    if (isClosed) return;
    if (res.isRight()) {
      final updated =
          state.items.map((n) => n.copyWith(isRead: true)).toList(growable: false);
      emit(state.copyWith(items: updated));
    }
  }
}
