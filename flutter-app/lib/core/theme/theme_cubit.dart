import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../storage/app_preferences.dart';

/// Manages the global Marketplace/ERP [ThemeMode] (never mutates scoped vendor themes).
class ThemeCubit extends Cubit<ThemeMode> {
  final AppPreferences _prefs;

  ThemeCubit(this._prefs) : super(_prefs.getThemeMode());

  Future<void> setThemeMode(ThemeMode mode) async {
    emit(mode);
    await _prefs.setThemeMode(mode);
  }

  Future<void> toggleLightDark(Brightness currentPlatformBrightness) async {
    final isCurrentlyDark = state == ThemeMode.dark ||
        (state == ThemeMode.system &&
            currentPlatformBrightness == Brightness.dark);
    await setThemeMode(isCurrentlyDark ? ThemeMode.light : ThemeMode.dark);
  }
}
