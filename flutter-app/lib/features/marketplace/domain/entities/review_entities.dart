import 'package:equatable/equatable.dart';
import '../../../../core/parsing/json_reader.dart';

class ReviewItem extends Equatable {
  final String id;
  final String productId;
  final String userId;
  final int rating;
  final String? title;
  final String? body;
  final bool isVerifiedPurchase;
  final String status;
  final bool moderatedByPlatform;
  final String? moderationReason;
  final String authorName;
  final String? productTitle;
  final DateTime createdAt;

  const ReviewItem({
    required this.id,
    required this.productId,
    required this.userId,
    required this.rating,
    this.title,
    this.body,
    this.isVerifiedPurchase = false,
    this.status = 'published',
    this.moderatedByPlatform = false,
    this.moderationReason,
    this.authorName = 'Customer',
    this.productTitle,
    required this.createdAt,
  });

  factory ReviewItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'ReviewItem');
    final userMap = r.optMap('user');
    final productMap = r.optMap('product');
    return ReviewItem(
      id: r.reqString('id'),
      productId: r.reqString('productId'),
      userId: r.reqString('userId'),
      rating: r.reqInt('rating'),
      title: r.optString('title'),
      body: r.optString('body'),
      isVerifiedPurchase: r.optBool('isVerifiedPurchase') ?? false,
      status: r.reqString('status'),
      moderatedByPlatform: r.optBool('moderatedByPlatform') ?? false,
      moderationReason: r.optString('moderationReason'),
      authorName: userMap != null
          ? (JsonReader(userMap, 'ReviewItem.user').optString('name') ??
              'Customer')
          : 'Customer',
      productTitle: productMap != null
          ? JsonReader(productMap, 'ReviewItem.product').optString('title')
          : null,
      createdAt: r.reqDateTime('createdAt'),
    );
  }

  @override
  List<Object?> get props => [
        id,
        productId,
        userId,
        rating,
        title,
        body,
        isVerifiedPurchase,
        status,
        moderatedByPlatform,
        moderationReason,
        authorName,
        productTitle,
        createdAt,
      ];
}

class ReviewEligibility extends Equatable {
  final bool isEligible;
  final String? orderItemId;
  final ReviewItem? existingReview;

  const ReviewEligibility({
    required this.isEligible,
    this.orderItemId,
    this.existingReview,
  });

  factory ReviewEligibility.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'ReviewEligibility');
    final existingMap = r.optMap('existingReview');
    return ReviewEligibility(
      isEligible: r.reqBool('isEligible'),
      orderItemId: r.optString('orderItemId'),
      existingReview:
          existingMap != null ? ReviewItem.fromJson(existingMap) : null,
    );
  }

  @override
  List<Object?> get props => [isEligible, orderItemId, existingReview];
}
