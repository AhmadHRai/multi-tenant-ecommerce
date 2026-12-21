import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/vendor_themes.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../storefront/domain/entities/storefront_entities.dart';
import '../cubit/erp_ops_cubits.dart';

/// Mobile-first Storefront Customizer: 43 tweakcn theme picker + light/dark mode
/// + `ReorderableListView` section manager + native Live Storefront Preview.
class ErpStorefrontCustomizerScreen extends StatelessWidget {
  const ErpStorefrontCustomizerScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final active = context.read<AuthBloc>().state.activeMembership;
    final vendorId = active?.vendorId;
    final slug = active?.vendor.slug;

    return BlocProvider<ErpStorefrontCustomizerCubit>(
      create: (_) {
        final cubit = sl<ErpStorefrontCustomizerCubit>();
        if (vendorId != null && slug != null) {
          cubit.load(vendorId: vendorId, slug: slug);
        }
        return cubit;
      },
      child: _ErpStorefrontCustomizerView(vendorId: vendorId, slug: slug),
    );
  }
}

class _ErpStorefrontCustomizerView extends StatelessWidget {
  final String? vendorId;
  final String? slug;

  const _ErpStorefrontCustomizerView({
    required this.vendorId,
    required this.slug,
  });

  Future<void> _saveTheme(BuildContext context) async {
    final vId = vendorId;
    if (vId == null) return;
    final res = await context.read<ErpStorefrontCustomizerCubit>().saveTheme(vId);
    if (!context.mounted) return;
    final l10n = AppLocalizations.of(context);
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l10n.erpCustomizerThemeUpdated)),
      ),
    );
  }

  Future<void> _deleteSection(
    BuildContext context,
    StoreSectionItem section,
  ) async {
    final vId = vendorId;
    if (vId == null) return;
    final l10n = AppLocalizations.of(context);
    final label =
        section.title?.isNotEmpty == true ? section.title! : section.type;
    final confirmed = await showConfirmDialog(
      context,
      title: l10n.erpCustomizerDeleteSectionTitle,
      message: l10n.erpCustomizerDeleteSectionMessage(label),
      confirmLabel: l10n.commonDelete,
      destructive: true,
    );
    if (!confirmed || !context.mounted) return;
    final res = await context
        .read<ErpStorefrontCustomizerCubit>()
        .deleteSection(vId, section.id);
    if (!context.mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) {},
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return BlocBuilder<ErpStorefrontCustomizerCubit,
        ErpStorefrontCustomizerState>(
      builder: (context, state) {
        return DefaultTabController(
          length: 2,
          child: Scaffold(
            appBar: AppBar(
              title: Text(l10n.erpStorefrontCustomizerTitle),
              actions: [
                if (slug != null)
                  IconButton(
                    icon: const Icon(Icons.visibility_outlined),
                    tooltip: l10n.erpCustomizerLivePreview,
                    onPressed: () =>
                        context.push(RouteNames.vendorStorefrontPath(slug!)),
                  ),
              ],
              bottom: TabBar(
                tabs: [
                  Tab(text: l10n.erpCustomizerTabTheme),
                  Tab(text: l10n.erpCustomizerTabSections),
                ],
              ),
            ),
            body: state.isLoading
                ? const SkeletonListView()
                : state.failure != null
                    ? ErrorView(
                        message: presentFailure(context, state.failure!),
                        onRetry: vendorId == null || slug == null
                            ? null
                            : () => context
                                .read<ErpStorefrontCustomizerCubit>()
                                .load(vendorId: vendorId!, slug: slug!),
                      )
                    : TabBarView(
                        children: [
                          _buildThemeTab(context, state),
                          _buildSectionsTab(context, state),
                        ],
                      ),
          ),
        );
      },
    );
  }

  Widget _buildThemeTab(
    BuildContext context,
    ErpStorefrontCustomizerState state,
  ) {
    final effectiveMode =
        const {'light', 'dark', 'system'}.contains(state.selectedMode)
            ? state.selectedMode
            : 'light';
    final isDark = effectiveMode == 'dark' ||
        (effectiveMode == 'system' &&
            Theme.of(context).brightness == Brightness.dark);
    const presets = VendorThemes.all;

    final l10n = AppLocalizations.of(context);
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Row(
            children: [
              Expanded(
                child: SegmentedButton<String>(
                  segments: [
                    ButtonSegment(
                      value: 'light',
                      label: Text(l10n.erpCustomizerModeLight),
                    ),
                    ButtonSegment(
                      value: 'dark',
                      label: Text(l10n.erpCustomizerModeDark),
                    ),
                    ButtonSegment(
                      value: 'system',
                      label: Text(l10n.erpCustomizerModeSystem),
                    ),
                  ],
                  selected: {effectiveMode},
                  onSelectionChanged: (s) => context
                      .read<ErpStorefrontCustomizerCubit>()
                      .selectMode(s.first),
                ),
              ),
              const SizedBox(width: 12),
              FilledButton(
                onPressed: state.isSaving ? null : () => _saveTheme(context),
                child: Text(
                  state.isSaving
                      ? l10n.commonSaving
                      : l10n.erpCustomizerSaveTheme,
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: GridView.builder(
            padding: const EdgeInsets.all(16),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.85,
            ),
            itemCount: presets.length,
            itemBuilder: (_, i) {
              final preset = presets[i];
              final palette = isDark ? preset.dark : preset.light;
              final selected = preset.name == state.selectedTheme;
              return InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: () => context
                    .read<ErpStorefrontCustomizerCubit>()
                    .selectTheme(preset.name),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: palette.background,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: selected ? palette.primary : palette.border,
                      width: selected ? 2.2 : 1,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 18,
                            height: 18,
                            decoration: BoxDecoration(
                              color: palette.primary,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Container(
                            width: 18,
                            height: 18,
                            decoration: BoxDecoration(
                              color: palette.accent,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const Spacer(),
                          if (selected)
                            Icon(
                              Icons.check_circle_rounded,
                              size: 18,
                              color: palette.primary,
                            ),
                        ],
                      ),
                      Text(
                        preset.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: palette.foreground,
                          fontWeight: FontWeight.w700,
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildSectionsTab(
    BuildContext context,
    ErpStorefrontCustomizerState state,
  ) {
    if (state.sections.isEmpty) {
      final l10n = AppLocalizations.of(context);
      return EmptyState(
        icon: Icons.view_agenda_outlined,
        title: l10n.erpCustomizerNoSectionsTitle,
        subtitle: l10n.erpCustomizerNoSectionsSubtitle,
      );
    }

    return ReorderableListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: state.sections.length,
      onReorder: (oldIndex, newIndex) async {
        final vId = vendorId;
        if (vId == null) return;
        final res = await context
            .read<ErpStorefrontCustomizerCubit>()
            .reorderSections(vId, oldIndex, newIndex);
        if (!context.mounted) return;
        res.fold(
          (f) => ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(presentFailure(context, f))),
          ),
          (_) {},
        );
      },
      itemBuilder: (_, i) {
        final s = state.sections[i];
        return Card(
          key: ValueKey(s.id),
          margin: const EdgeInsets.only(bottom: 10),
          child: ListTile(
            leading: const Icon(Icons.drag_handle_rounded),
            title: Text(
              s.title?.isNotEmpty == true ? s.title! : s.type,
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            subtitle: Text(s.type),
            trailing: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Switch(
                  value: s.isVisible,
                  onChanged: vendorId == null
                      ? null
                      : (val) => context
                          .read<ErpStorefrontCustomizerCubit>()
                          .toggleSection(vendorId!, s.id, val),
                ),
                IconButton(
                  icon: Icon(
                    Icons.delete_outline_rounded,
                    color: Theme.of(context).colorScheme.error,
                  ),
                  onPressed: () => _deleteSection(context, s),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
