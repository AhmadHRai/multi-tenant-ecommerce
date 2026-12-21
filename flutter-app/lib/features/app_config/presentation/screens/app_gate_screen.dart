import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/config/app_env.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../cubit/app_config_cubit.dart';

class AppGateScreen extends StatelessWidget {
  final AppConfigState state;
  final VoidCallback onRetry;

  const AppGateScreen({
    super.key,
    required this.state,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final isMaintenance = state.status == AppGateStatus.maintenance;

    final title =
        isMaintenance ? l10n.gateMaintenanceTitle : l10n.gateForceUpdateTitle;
    final message = isMaintenance
        ? (state.config.maintenanceMessage?.trim().isNotEmpty == true
            ? state.config.maintenanceMessage!
            : l10n.gateMaintenanceFallback)
        : l10n.gateForceUpdateMessage(state.config.latestVersion);
    final storeUrl = AppEnv.currentStoreUrl;

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 72,
                  height: 72,
                  decoration: BoxDecoration(
                    color: scheme.primaryContainer,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    isMaintenance
                        ? Icons.construction_rounded
                        : Icons.system_update_rounded,
                    size: 36,
                    color: scheme.onPrimaryContainer,
                  ),
                ),
                const SizedBox(height: 24),
                Text(
                  title,
                  style: theme.textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),
                Text(
                  message,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 28),
                if (!isMaintenance && storeUrl.isNotEmpty) ...[
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: () async {
                        final uri = Uri.tryParse(storeUrl);
                        if (uri != null) {
                          await launchUrl(
                            uri,
                            mode: LaunchMode.externalApplication,
                          );
                        }
                      },
                      icon: const Icon(Icons.open_in_new_rounded),
                      label: Text(l10n.gateUpdateNow),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: onRetry,
                    icon: const Icon(Icons.refresh_rounded),
                    label: Text(l10n.commonRetry),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
