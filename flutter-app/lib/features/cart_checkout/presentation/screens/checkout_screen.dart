import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/detail_card.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/section_header.dart';
import '../../../app_config/presentation/cubit/app_config_cubit.dart';
import '../../../buyer_account/presentation/widgets/address_form_sheet.dart';
import '../bloc/cart_bloc.dart';
import '../cubit/checkout_cubit.dart';

class CheckoutScreen extends StatelessWidget {
  const CheckoutScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<CheckoutCubit>(
      create: (_) => sl<CheckoutCubit>()..loadAddresses(),
      child: const _CheckoutView(),
    );
  }
}

class _CheckoutView extends StatelessWidget {
  const _CheckoutView();

  Future<void> _placeOrder(BuildContext context) async {
    final cartState = context.read<CartBloc>().state;
    if (!cartState.totals.canCheckout) return;

    final couponCodes = cartState.appliedCoupons.values
        .map((c) => c.code)
        .toList(growable: false);

    final res = await context.read<CheckoutCubit>().placeOrder(
          couponCodes: couponCodes,
          idempotencyKey: cartState.checkoutIdempotencyKey,
        );
    if (!context.mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (checkoutResult) {
        context.read<CartBloc>().add(const CartClearedLocally());
        context.go(RouteNames.orderCompleted, extra: checkoutResult);
      },
    );
  }

  Future<void> _openAddAddressSheet(BuildContext context) {
    final cubit = context.read<CheckoutCubit>();
    final cartBloc = context.read<CartBloc>();
    final l10n = AppLocalizations.of(context);
    return showAddressFormSheet(
      context,
      title: l10n.checkoutAddShippingAddress,
      submitLabel: l10n.checkoutSaveAddress,
      onSubmit: (payload) => cubit.createAddress(
        payload,
        onRotateIdempotencyKey: () =>
            cartBloc.add(const CartCheckoutKeyRotated()),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final cartState = context.watch<CartBloc>().state;
    final totals = cartState.totals;
    final semantic = context.semanticColors;
    final mockPaymentsEnabled = context
        .watch<AppConfigCubit>()
        .state
        .config
        .featureFlags
        .mockPaymentsEnabled;

    return BlocBuilder<CheckoutCubit, CheckoutState>(
      builder: (context, state) {
        final canSubmit = !state.isSubmitting &&
            state.selectedAddressId != null &&
            totals.canCheckout;

        return Scaffold(
          appBar: AppBar(title: Text(l10n.checkoutTitle)),
          bottomNavigationBar: SafeArea(
            child: Container(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.surface,
                border: Border(top: BorderSide(color: semantic.border)),
              ),
              child: FilledButton(
                onPressed: canSubmit ? () => _placeOrder(context) : null,
                child: state.isSubmitting
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(l10n.checkoutPlaceOrder(totals.total.format())),
              ),
            ),
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
            children: [
              SectionHeader(
                title: l10n.checkoutShippingAddress,
                padding: const EdgeInsets.fromLTRB(0, 8, 0, 8),
                trailing: TextButton.icon(
                  onPressed: () => _openAddAddressSheet(context),
                  icon: const Icon(Icons.add_rounded, size: 18),
                  label: Text(l10n.checkoutAddNew),
                ),
              ),
              if (state.isLoadingAddresses)
                const ShimmerBox(height: 88)
              else if (state.addresses.isEmpty)
                DetailCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        l10n.checkoutNoAddress,
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 12),
                      OutlinedButton.icon(
                        onPressed: () => _openAddAddressSheet(context),
                        icon: const Icon(Icons.add_location_alt_outlined),
                        label: Text(l10n.checkoutAddShippingAddress),
                      ),
                    ],
                  ),
                )
              else
                RadioGroup<String>(
                  groupValue: state.selectedAddressId,
                  onChanged: (nextId) {
                    final shouldRotate =
                        context.read<CheckoutCubit>().selectAddress(nextId);
                    if (shouldRotate) {
                      context
                          .read<CartBloc>()
                          .add(const CartCheckoutKeyRotated());
                    }
                  },
                  child: Column(
                    children: [
                      for (final addr in state.addresses) ...[
                        Card(
                          child: RadioListTile<String>(
                            value: addr.id,
                            title: Text(
                              '${addr.label} · ${addr.fullName}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            subtitle: Text(addr.oneLine),
                          ),
                        ),
                        const SizedBox(height: 8),
                      ],
                    ],
                  ),
                ),
              SectionHeader(
                title: l10n.checkoutPaymentMethod,
                padding: const EdgeInsets.fromLTRB(0, 20, 0, 8),
              ),
              if (mockPaymentsEnabled)
                RadioGroup<String>(
                  groupValue: state.paymentMethod,
                  onChanged: (nextMethod) {
                    if (nextMethod == null) return;
                    final shouldRotate = context
                        .read<CheckoutCubit>()
                        .selectPaymentMethod(nextMethod);
                    if (shouldRotate) {
                      context
                          .read<CartBloc>()
                          .add(const CartCheckoutKeyRotated());
                    }
                  },
                  child: Column(
                    children: [
                      Card(
                        child: RadioListTile<String>(
                          value: 'cod',
                          title: Text(
                            l10n.checkoutCashOnDelivery,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          subtitle: Text(l10n.checkoutPayUponDelivery),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Card(
                        child: RadioListTile<String>(
                          value: 'mock',
                          title: Text(
                            l10n.checkoutDevMockPayment,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          subtitle: Text(l10n.checkoutDevMockPaymentSubtitle),
                        ),
                      ),
                    ],
                  ),
                )
              else
                DetailCard(
                  child: KeyValueRow(
                    label: l10n.checkoutMethodLabel,
                    value: l10n.checkoutCodValue,
                  ),
                ),
              SectionHeader(
                title: l10n.checkoutOrderSummary,
                padding: const EdgeInsets.fromLTRB(0, 20, 0, 8),
              ),
              DetailCard(
                child: Column(
                  children: [
                    for (final g in cartState.vendorGroups) ...[
                      KeyValueRow(
                        label: l10n.checkoutVendorItems(
                          g.vendorName,
                          g.items.length,
                        ),
                        value: g.subtotal.format(),
                        monoValue: true,
                      ),
                      if (g.discount.cents > 0)
                        KeyValueRow(
                          label: l10n.checkoutCouponLabel(g.coupon?.code ?? ''),
                          value: '-${g.discount.format()}',
                          monoValue: true,
                          valueColor: semantic.success,
                        ),
                    ],
                    const Divider(height: 20),
                    KeyValueRow(
                      label: l10n.summarySubtotal,
                      value: totals.subtotal.format(),
                      monoValue: true,
                    ),
                    KeyValueRow(
                      label: l10n.summaryShipping,
                      value: totals.shipping.format(),
                      monoValue: true,
                    ),
                    if (totals.discount.cents > 0)
                      KeyValueRow(
                        label: l10n.summaryDiscount,
                        value: '-${totals.discount.format()}',
                        monoValue: true,
                        valueColor: semantic.success,
                      ),
                    const Divider(height: 16),
                    KeyValueRow(
                      label: l10n.summaryTotal,
                      value: totals.total.format(),
                      monoValue: true,
                      emphasize: true,
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
