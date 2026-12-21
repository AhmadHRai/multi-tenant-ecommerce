import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../cubit/wishlist_cubit.dart';
import '../widgets/product_card.dart';

class WishlistScreen extends StatefulWidget {
  const WishlistScreen({super.key});

  @override
  State<WishlistScreen> createState() => _WishlistScreenState();
}

class _WishlistScreenState extends State<WishlistScreen> {
  @override
  void initState() {
    super.initState();
    if (context.read<AuthBloc>().state.isAuthenticated) {
      context.read<WishlistCubit>().load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final authed = context.watch<AuthBloc>().state.isAuthenticated;

    return Scaffold(
      appBar: AppBar(title: const Text('Wishlist')),
      body: !authed
          ? EmptyState(
              icon: Icons.favorite_border_rounded,
              title: 'Sign in to view your wishlist',
              actionLabel: 'Sign in',
              onAction: () => context.push(RouteNames.login),
            )
          : BlocBuilder<WishlistCubit, WishlistState>(
              builder: (context, state) {
                if (state.isLoading && state.items.isEmpty) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (state.items.isEmpty) {
                  return EmptyState(
                    icon: Icons.favorite_border_rounded,
                    title: 'Your wishlist is empty',
                    subtitle: 'Tap the heart on any product to save it here.',
                    actionLabel: 'Browse products',
                    onAction: () => context.go(RouteNames.buyerBrowse),
                  );
                }
                return GridView.builder(
                  padding: const EdgeInsets.all(16),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    mainAxisSpacing: 12,
                    crossAxisSpacing: 12,
                    childAspectRatio: 0.66,
                  ),
                  itemCount: state.items.length,
                  itemBuilder: (_, i) => ProductCard(product: state.items[i]),
                );
              },
            ),
    );
  }
}
