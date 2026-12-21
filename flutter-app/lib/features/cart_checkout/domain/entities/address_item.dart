import 'package:equatable/equatable.dart';
import '../../../../core/parsing/json_reader.dart';

class AddressItem extends Equatable {
  final String id;
  final String label;
  final String fullName;
  final String phone;
  final String line1;
  final String? line2;
  final String city;
  final String state;
  final String postalCode;
  final String country;
  final bool isDefault;

  const AddressItem({
    required this.id,
    required this.label,
    required this.fullName,
    required this.phone,
    required this.line1,
    this.line2,
    required this.city,
    required this.state,
    required this.postalCode,
    required this.country,
    this.isDefault = false,
  });

  factory AddressItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'AddressItem');
    return AddressItem(
      id: r.reqString('id'),
      label: r.optString('label') ?? 'Home',
      fullName: r.reqString('fullName'),
      phone: r.reqString('phone'),
      line1: r.reqString('line1', aliases: const ['street']),
      line2: r.optString('line2'),
      city: r.reqString('city'),
      state: r.reqString('state', allowEmpty: true),
      postalCode: r.reqString('postalCode', allowEmpty: true),
      country: r.reqString('country'),
      isDefault: r.optBool('isDefault') ?? false,
    );
  }

  String get oneLine {
    final line2Part =
        (line2 != null && line2!.trim().isNotEmpty) ? ', ${line2!.trim()}' : '';
    return '$line1$line2Part, $city, $state $postalCode, $country';
  }

  @override
  List<Object?> get props => [
        id,
        label,
        fullName,
        phone,
        line1,
        line2,
        city,
        state,
        postalCode,
        country,
        isDefault,
      ];
}
