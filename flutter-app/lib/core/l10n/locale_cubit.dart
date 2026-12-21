import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../storage/app_preferences.dart';

class LocaleCubit extends Cubit<Locale> {
  final AppPreferences _prefs;

  LocaleCubit(this._prefs)
      : super(Locale(_prefs.getLocaleCode() ?? 'en'));

  bool get isArabic => state.languageCode == 'ar';

  Future<void> setLocale(Locale locale) async {
    await _prefs.setLocaleCode(locale.languageCode);
    emit(locale);
  }

  Future<void> toggleLanguage() {
    return setLocale(Locale(isArabic ? 'en' : 'ar'));
  }
}
