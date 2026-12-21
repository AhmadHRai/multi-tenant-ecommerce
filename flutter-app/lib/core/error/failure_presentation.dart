import 'package:flutter/widgets.dart';
import '../l10n/generated/app_localizations.dart';
import 'failures.dart';

/// Resolves a user-facing localized error message for any domain [Failure].
String presentFailure(BuildContext context, Failure failure) {
  final l10n = AppLocalizations.of(context);
  if (failure is NetworkFailure) return l10n.errorNetwork;
  if (failure is UnauthorizedFailure) {
    final msg = failure.message.trim();
    if (msg.isNotEmpty && msg != 'Unauthorized' && msg != 'Session expired') {
      return msg;
    }
    return l10n.errorUnauthorized;
  }
  if (failure is ForbiddenFailure) {
    return failure.message.isNotEmpty ? failure.message : l10n.errorForbidden;
  }
  if (failure is NotFoundFailure) return l10n.errorNotFound;
  if (failure is RateLimitFailure) return l10n.errorRateLimited;
  if (failure is ConflictFailure) {
    return failure.message.isNotEmpty ? failure.message : l10n.errorConflict;
  }
  if (failure is ValidationFailure) {
    if (failure.messages.isNotEmpty) {
      return failure.messages.join('\n');
    }
    return failure.message;
  }
  return failure.message.isNotEmpty ? failure.message : l10n.errorGeneric;
}
