import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/models/money.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';
import '../../data/repositories/erp_catalog_repository.dart';
import '../cubit/erp_product_form_cubit.dart';
import '../widgets/erp_product_basic_info_section.dart';
import '../widgets/erp_product_flags_section.dart';
import '../widgets/erp_product_images_section.dart';
import '../widgets/erp_product_variant_card.dart';

class ErpProductFormScreen extends StatelessWidget {
  final ProductItem? existing;
  final String? productId;

  const ErpProductFormScreen({super.key, this.existing, this.productId});

  @override
  Widget build(BuildContext context) {
    final vendorId =
        context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpProductFormCubit>(
      create: (_) => sl<ErpProductFormCubit>()
        ..initialize(
          vendorId: vendorId,
          productId: productId,
          initialProduct: existing,
        ),
      child: _ErpProductFormView(existing: existing, productId: productId),
    );
  }
}

class _ErpProductFormView extends StatefulWidget {
  final ProductItem? existing;
  final String? productId;

  const _ErpProductFormView({this.existing, this.productId});

  @override
  State<_ErpProductFormView> createState() => _ErpProductFormViewState();
}

class _ErpProductFormViewState extends State<_ErpProductFormView> {
  final _picker = ImagePicker();
  final _formKey = GlobalKey<FormState>();

  late final TextEditingController _titleCtrl;
  late final TextEditingController _descCtrl;
  late final TextEditingController _specsCtrl;
  late String _status;
  bool _fastDelivery = false;
  bool _freeShipping = false;
  String? _categoryId;
  final List<String> _imageUrls = [];
  final List<ErpVariantDraft> _variants = [];
  static const Set<String> _editableStatuses = {
    'published',
    'draft',
    'archived',
  };

  bool get _isSuspended => _status == 'suspended';
  bool get _canEditStatus =>
      !_isSuspended && _editableStatuses.contains(_status);

  @override
  void initState() {
    super.initState();
    _titleCtrl = TextEditingController();
    _descCtrl = TextEditingController();
    _specsCtrl = TextEditingController();
    _status = 'published';

    if (widget.existing != null) {
      _populateFromProduct(widget.existing!);
    } else if (widget.productId == null || widget.productId!.isEmpty) {
      _variants.add(ErpVariantDraft());
    }
  }

  void _populateFromProduct(ProductItem e) {
    _titleCtrl.text = e.title;
    _descCtrl.text = e.description;
    _specsCtrl.text = e.specifications ?? '';
    _status = e.status.trim().toLowerCase();
    _categoryId = e.categoryId.isNotEmpty ? e.categoryId : null;
    _fastDelivery = e.fastDelivery;
    _freeShipping = e.freeShipping;
    _imageUrls
      ..clear()
      ..addAll(e.images.map((img) => img.url));
    for (final v in _variants) {
      v.dispose();
    }
    _variants.clear();
    for (final v in e.variants) {
      _variants.add(
        ErpVariantDraft(
          id: v.id.isNotEmpty ? v.id : null,
          barcode: v.barcode,
          trackInventory: v.trackInventory,
          attributes: Map<String, String>.from(v.attributes),
          sku: v.sku,
          price: v.price.toDecimalString(),
          compareAtPrice: v.compareAtPrice?.toDecimalString() ?? '',
          costPrice: v.costPrice.toDecimalString(),
          stock: '${v.stock}',
        ),
      );
    }
    if (_variants.isEmpty) {
      _variants.add(ErpVariantDraft());
    }
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _specsCtrl.dispose();
    for (final v in _variants) {
      v.dispose();
    }
    super.dispose();
  }

  Future<void> _pickAndUploadImage() async {
    if (_isSuspended) return;
    final file = await _picker.pickImage(source: ImageSource.gallery);
    if (file == null || !mounted) return;
    final res = await context.read<ErpProductFormCubit>().uploadImage(file.path);
    if (!mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (uploaded) => setState(() => _imageUrls.add(uploaded.url)),
    );
  }

  Future<void> _save(ErpProductFormState state) async {
    if (_isSuspended || state.isLoading || state.isSaving) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final l10n = AppLocalizations.of(context);
    final vendorId =
        context.read<AuthBloc>().state.activeMembership?.vendorId;
    if (vendorId == null) return;
    if (_categoryId == null || _categoryId!.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l10n.erpProductSelectCategoryError)),
      );
      return;
    }

    final variantsPayload = <UpsertProductVariantRequest>[];
    for (var i = 0; i < _variants.length; i++) {
      final v = _variants[i];
      final price = Money.tryParseNonNegative(v.price.text);
      final costText = v.costPrice.text.trim();
      final cost = costText.isEmpty
          ? Money.zero
          : Money.tryParseNonNegative(costText);
      final compareText = v.compareAtPrice.text.trim();
      final compare = compareText.isNotEmpty
          ? Money.tryParseNonNegative(compareText)
          : null;
      if (price == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l10n.erpProductInvalidPrice(i + 1))),
        );
        return;
      }
      if (cost == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l10n.erpProductInvalidCostPrice(i + 1))),
        );
        return;
      }
      if (compareText.isNotEmpty && compare == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l10n.erpProductInvalidComparePrice(i + 1))),
        );
        return;
      }
      variantsPayload.add(
        UpsertProductVariantRequest(
          id: v.id,
          sku: v.sku.text.trim(),
          price: price,
          compareAtPrice: compare,
          costPrice: cost,
          barcode: v.barcode,
          trackInventory: v.trackInventory,
          attributes: v.attributes,
          stock: int.tryParse(v.stock.text.trim()) ?? 0,
          isDefault: i == 0,
        ),
      );
    }

    final specs = _specsCtrl.text.trim();
    final request = UpsertProductRequest(
      title: _titleCtrl.text.trim(),
      description: _descCtrl.text.trim(),
      specifications: specs.isNotEmpty ? specs : null,
      categoryId: _categoryId!,
      status: _canEditStatus ? _status : null,
      fastDelivery: _fastDelivery,
      freeShipping: _freeShipping,
      variants: variantsPayload,
      images: [
        for (var i = 0; i < _imageUrls.length; i++)
          UpsertProductImageRequest(url: _imageUrls[i], order: i),
      ],
    );

    final editingId = state.existingProduct?.id ?? widget.productId;
    final res = await context.read<ErpProductFormCubit>().save(
          vendorId: vendorId,
          request: request,
          productId: editingId,
        );
    if (!mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) => context.pop(true),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l10n = AppLocalizations.of(context);
    final isEditing = widget.existing != null ||
        (widget.productId != null && widget.productId!.isNotEmpty);

    return BlocConsumer<ErpProductFormCubit, ErpProductFormState>(
      listenWhen: (prev, next) => prev.isLoading && !next.isLoading,
      listener: (context, state) {
        setState(() {
          if (state.existingProduct != null) {
            _populateFromProduct(state.existingProduct!);
          }
          _categoryId ??= state.categories.firstOrNull?.id;
        });
      },
      builder: (context, state) {
        final effectiveProduct = state.existingProduct ?? widget.existing;
        if (state.isLoading && effectiveProduct == null && isEditing) {
          return Scaffold(
            appBar: AppBar(title: Text(l10n.erpProductEditTitle)),
            body: const Center(child: CircularProgressIndicator()),
          );
        }
        if (state.failure != null && effectiveProduct == null) {
          final vendorId =
              context.read<AuthBloc>().state.activeMembership?.vendorId;
          return Scaffold(
            appBar: AppBar(title: Text(l10n.erpProductEditTitle)),
            body: ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: () => context.read<ErpProductFormCubit>().initialize(
                    vendorId: vendorId,
                    productId: widget.productId,
                    initialProduct: widget.existing,
                  ),
            ),
          );
        }

        return Scaffold(
          appBar: AppBar(
            title: Text(
              isEditing ? l10n.erpProductEditTitle : l10n.erpProductNewTitle,
            ),
          ),
          bottomNavigationBar: SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: SizedBox(
                height: 48,
                child: FilledButton(
                  onPressed: (state.isSaving || state.isLoading || _isSuspended)
                      ? null
                      : () => _save(state),
                  child: Text(
                    _isSuspended
                        ? l10n.erpProductLockedByModeration
                        : (state.isSaving
                            ? l10n.commonSaving
                            : l10n.erpProductSaveAction),
                  ),
                ),
              ),
            ),
          ),
          body: Form(
            key: _formKey,
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                ErpProductBasicInfoSection(
                  titleController: _titleCtrl,
                  descriptionController: _descCtrl,
                  specificationsController: _specsCtrl,
                  categories: state.categories,
                  categoryId: _categoryId,
                  status: _status,
                  isSuspended: _isSuspended,
                  canEditStatus: _canEditStatus,
                  moderationReason: effectiveProduct?.moderationReason,
                  onCategoryChanged: (v) => setState(() => _categoryId = v),
                  onStatusChanged: (v) => setState(() => _status = v),
                ),
                const SizedBox(height: 8),
                ErpProductFlagsSection(
                  fastDelivery: _fastDelivery,
                  freeShipping: _freeShipping,
                  isReadOnly: _isSuspended,
                  onFastDeliveryChanged: (v) =>
                      setState(() => _fastDelivery = v),
                  onFreeShippingChanged: (v) =>
                      setState(() => _freeShipping = v),
                ),
                const SizedBox(height: 20),
                ErpProductImagesSection(
                  imageUrls: _imageUrls,
                  isUploading: state.isUploading,
                  isReadOnly: _isSuspended,
                  onUploadTap: _pickAndUploadImage,
                  onRemoveAt: (i) => setState(() => _imageUrls.removeAt(i)),
                ),
                const SizedBox(height: 20),
                Row(
                  children: [
                    Text(
                      l10n.erpProductVariantsHeader(_variants.length),
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const Spacer(),
                    TextButton.icon(
                      onPressed: _isSuspended
                          ? null
                          : () => setState(
                                () => _variants.add(
                                  ErpVariantDraft(
                                    sku: 'SKU-${_variants.length + 1}',
                                  ),
                                ),
                              ),
                      icon: const Icon(Icons.add_rounded, size: 18),
                      label: Text(l10n.erpProductAddVariant),
                    ),
                  ],
                ),
                for (var i = 0; i < _variants.length; i++)
                  ErpProductVariantCard(
                    index: i,
                    draft: _variants[i],
                    isReadOnly: _isSuspended,
                    canDelete: _variants.length > 1,
                    onChanged: () => setState(() {}),
                    onDelete: () => setState(() {
                      _variants[i].dispose();
                      _variants.removeAt(i);
                    }),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}
