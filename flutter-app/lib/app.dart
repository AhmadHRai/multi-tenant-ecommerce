import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'core/di/injection_container.dart';
import 'core/l10n/generated/app_localizations.dart';
import 'core/l10n/locale_cubit.dart';
import 'core/router/app_router.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/marketplace_channel.dart';
import 'core/theme/theme_cubit.dart';
import 'features/app_config/presentation/cubit/app_config_cubit.dart';
import 'features/app_config/presentation/screens/app_gate_screen.dart';
import 'features/auth/presentation/bloc/auth_bloc.dart';
import 'features/auth/presentation/bloc/auth_event.dart';
import 'features/auth/presentation/bloc/auth_state.dart';
import 'features/cart_checkout/presentation/bloc/cart_bloc.dart';
import 'features/marketplace/presentation/cubit/compare_cubit.dart';
import 'features/marketplace/presentation/cubit/wishlist_cubit.dart';

class MtecomApp extends StatefulWidget {
  const MtecomApp({super.key});

  @override
  State<MtecomApp> createState() => _MtecomAppState();
}

class _MtecomAppState extends State<MtecomApp> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(sl<AppConfigCubit>().check(force: true));
    sl<AuthBloc>().add(const AuthStarted());
    sl<CartBloc>().add(const CartLoaded());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(sl<AppConfigCubit>().check());
      if (sl<AuthBloc>().state.status == AuthStatus.offlineRetry) {
        sl<AuthBloc>().add(const AuthStarted());
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider<ThemeCubit>.value(value: sl<ThemeCubit>()),
        BlocProvider<LocaleCubit>.value(value: sl<LocaleCubit>()),
        BlocProvider<MarketplaceChannelCubit>.value(
          value: sl<MarketplaceChannelCubit>(),
        ),
        BlocProvider<AppConfigCubit>.value(value: sl<AppConfigCubit>()),
        BlocProvider<AuthBloc>.value(value: sl<AuthBloc>()),
        BlocProvider<WishlistCubit>.value(value: sl<WishlistCubit>()),
        BlocProvider<CompareCubit>.value(value: sl<CompareCubit>()),
        BlocProvider<CartBloc>.value(value: sl<CartBloc>()),
      ],
      child: BlocBuilder<ThemeCubit, ThemeMode>(
        builder: (context, themeMode) {
          return BlocBuilder<LocaleCubit, Locale>(
            builder: (context, locale) {
              return MaterialApp.router(
                debugShowCheckedModeBanner: false,
                title: 'MTEcom',
                theme: AppTheme.light(),
                darkTheme: AppTheme.dark(),
                themeMode: themeMode,
                locale: locale,
                localizationsDelegates: AppLocalizations.localizationsDelegates,
                supportedLocales: AppLocalizations.supportedLocales,
                routerConfig: sl<AppRouter>().router,
                builder: (ctx, child) {
                  return AnnotatedRegion<SystemUiOverlayStyle>(
                    value: AppTheme.overlayStyleFor(
                      Theme.of(ctx).scaffoldBackgroundColor,
                    ),
                    child: BlocBuilder<AppConfigCubit, AppConfigState>(
                      builder: (_, gateState) {
                        if (gateState.status == AppGateStatus.maintenance ||
                            gateState.status == AppGateStatus.forceUpdate) {
                          return AppGateScreen(
                            state: gateState,
                            onRetry: () => unawaited(
                              sl<AppConfigCubit>().check(force: true),
                            ),
                          );
                        }
                        return child ?? const SizedBox.shrink();
                      },
                    ),
                  );
                },
              );
            },
          );
        },
      ),
    );
  }
}
