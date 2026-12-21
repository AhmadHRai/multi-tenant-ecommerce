import 'package:flutter/material.dart';

class FilterOption<T> {
  final T value;
  final String label;
  final int? count;

  const FilterOption({
    required this.value,
    required this.label,
    this.count,
  });
}

/// Clean horizontal scrollable filter chip bar for status/category filtering.
class FilterChipBar<T> extends StatelessWidget {
  final List<FilterOption<T>> options;
  final T selected;
  final ValueChanged<T> onSelected;
  final EdgeInsetsGeometry padding;

  const FilterChipBar({
    super.key,
    required this.options,
    required this.selected,
    required this.onSelected,
    this.padding = const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
  });

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return SizedBox(
      height: 52,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: padding,
        itemCount: options.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (context, index) {
          final opt = options[index];
          final isSelected = opt.value == selected;
          final text = opt.count != null
              ? '${opt.label} (${opt.count})'
              : opt.label;
          return ChoiceChip(
            label: Text(
              text,
              style: TextStyle(
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                color: isSelected ? scheme.onPrimary : scheme.onSurface,
              ),
            ),
            selected: isSelected,
            selectedColor: scheme.primary,
            showCheckmark: false,
            onSelected: (_) => onSelected(opt.value),
          );
        },
      ),
    );
  }
}
