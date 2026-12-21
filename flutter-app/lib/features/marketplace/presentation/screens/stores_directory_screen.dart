import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/oklch.dart';
import '../../../../core/theme/vendor_themes.dart';
import '../../../../core/widgets/app_network_image.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../cubit/collection_cubit.dart';

class StoresDirectoryScreen extends StatelessWidget {
  const StoresDirectoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<StoresDirectoryCubit>(
      create: (_) => sl<StoresDirectoryCubit>()..load(),
      child: const _StoresDirectoryView(),
    );
  }
}

class _StoresDirectoryView extends StatefulWidget {
  const _StoresDirectoryView();

  @override
  State<_StoresDirectoryView> createState() => _StoresDirectoryViewState();
}

class _StoresDirectoryViewState extends State<_StoresDirectoryView> {
  final _searchCtrl = TextEditingController();

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final semantic = context.semanticColors;
    final isAr = Localizations.localeOf(context).languageCode == 'ar';

    return Scaffold(
      appBar: AppBar(title: Text(l10n.marketplaceStoresTitle)),
      body: BlocBuilder<StoresDirectoryCubit, StoresDirectoryState>(
        builder: (context, state) {
          final visible = state.filteredVendors;

          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
                child: TextField(
                  controller: _searchCtrl,
                  onChanged: (v) =>
                      context.read<StoresDirectoryCubit>().setQuery(v),
                  decoration: InputDecoration(
                    hintText: isAr ? 'ابحث عن متجر...' : 'Search stores...',
                    prefixIcon: const Icon(Icons.search_rounded),
                    suffixIcon: state.query.isNotEmpty
                        ? IconButton(
                            icon: const Icon(Icons.clear_rounded),
                            onPressed: () {
                              _searchCtrl.clear();
                              context
                                  .read<StoresDirectoryCubit>()
                                  .setQuery('');
                            },
                          )
                        : null,
                  ),
                ),
              ),
              Expanded(
                child: state.isLoading
                    ? const SkeletonListView(itemCount: 5, itemHeight: 112)
                    : state.failure != null
                        ? ErrorView(
                            message: presentFailure(context, state.failure!),
                            onRetry: () =>
                                context.read<StoresDirectoryCubit>().load(),
                          )
                        : visible.isEmpty
                            ? const EmptyState(
                                icon: Icons.storefront_outlined,
                                title: 'No stores found',
                                subtitle: 'Try a different store name.',
                              )
                            : RefreshIndicator(
                                onRefresh: () =>
                                    context.read<StoresDirectoryCubit>().load(),
                                child: ListView.separated(
                                  padding: const EdgeInsets.fromLTRB(
                                    16,
                                    6,
                                    16,
                                    24,
                                  ),
                                  itemCount: visible.length,
                                  separatorBuilder: (_, _) =>
                                      const SizedBox(height: 12),
                                  itemBuilder: (_, i) {
                                    final v = visible[i];
                                    final preset =
                                        VendorThemes.resolvePreset(v.themeName);
                                    final palette =
                                        isDark ? preset.dark : preset.light;
                                    final accent = palette.primary;
                                    final cardBg = isDark
                                        ? const Color(0xFF141417)
                                        : Colors.white;
                                    final headerBg = Color.alphaBlend(
                                      accent.withValues(
                                        alpha: isDark ? 0.22 : 0.10,
                                      ),
                                      cardBg,
                                    );
                                    final rawLightFg =
                                        OklchColor.ensureContrast(
                                      preferred: accent,
                                      background: headerBg,
                                      minRatio: 4.5,
                                    );
                                    final logoIconFg =
                                        OklchColor.ensureContrast(
                                      preferred: preset.light.primary,
                                      background: Colors.white,
                                      minRatio: 4.5,
                                    );
                                    final headerFg = isDark
                                        ? Colors.white
                                        : (rawLightFg == const Color(0xFF000000)
                                            ? const Color(0xFF18181B)
                                            : rawLightFg);

                                    return Card(
                                      clipBehavior: Clip.antiAlias,
                                      child: InkWell(
                                        onTap: () => context.push(
                                          RouteNames.vendorStorefrontPath(
                                            v.slug,
                                          ),
                                        ),
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.stretch,
                                          children: [
                                            Container(
                                              height: 46,
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                horizontal: 14,
                                              ),
                                              decoration: BoxDecoration(
                                                color: headerBg,
                                                border: Border(
                                                  bottom: BorderSide(
                                                    color: accent.withValues(
                                                      alpha:
                                                          isDark ? 0.24 : 0.14,
                                                    ),
                                                  ),
                                                ),
                                              ),
                                              child: Row(
                                                children: [
                                                  Container(
                                                    width: 28,
                                                    height: 28,
                                                    decoration: BoxDecoration(
                                                      color: Colors.white,
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                        8,
                                                      ),
                                                      border: Border.all(
                                                        color:
                                                            accent.withValues(
                                                          alpha: 0.22,
                                                        ),
                                                      ),
                                                    ),
                                                    clipBehavior:
                                                        Clip.antiAlias,
                                                    child: (v.logoUrl ?? '')
                                                            .isNotEmpty
                                                        ? AppNetworkImage(
                                                            url: v.logoUrl!,
                                                            fit: BoxFit.cover,
                                                            memCacheWidth: 80,
                                                          )
                                                        : Icon(
                                                            Icons
                                                                .storefront_rounded,
                                                            size: 16,
                                                            color: logoIconFg ==
                                                                    const Color(
                                                                      0xFF000000,
                                                                    )
                                                                ? const Color(
                                                                    0xFF18181B,
                                                                  )
                                                                : logoIconFg,
                                                          ),
                                                  ),
                                                  const SizedBox(width: 10),
                                                  Expanded(
                                                    child: Text(
                                                      v.name,
                                                      maxLines: 1,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                      style: TextStyle(
                                                        color: headerFg,
                                                        fontWeight:
                                                            FontWeight.w800,
                                                        fontSize: 14,
                                                      ),
                                                    ),
                                                  ),
                                                  Icon(
                                                    Icons.chevron_right_rounded,
                                                    color: headerFg,
                                                    size: 20,
                                                  ),
                                                ],
                                              ),
                                            ),
                                            Padding(
                                              padding: const EdgeInsets.all(14),
                                              child: Text(
                                                (v.description ?? '').isNotEmpty
                                                    ? v.description!
                                                    : (isAr
                                                        ? 'متجر موثّق على MTEcom'
                                                        : 'Verified independent store on MTEcom'),
                                                maxLines: 2,
                                                overflow: TextOverflow.ellipsis,
                                                style: TextStyle(
                                                  fontSize: 13,
                                                  color:
                                                      semantic.mutedForeground,
                                                  height: 1.35,
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    );
                                  },
                                ),
                              ),
              ),
            ],
          );
        },
      ),
    );
  }
}
