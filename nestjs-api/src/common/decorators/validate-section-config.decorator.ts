import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';
import { StoreSectionType } from '@prisma/client';
import {
  isSafeCssColor,
  isSafeMediaUrl,
  isSafeRelativeUrl,
} from '../validators/safe-url.validator';
import {
  HeroConfig,
  ProductShelfConfig,
  HotDealsConfig,
  NewArrivalsConfig,
  BannerConfig,
  RichTextConfig,
  CategoryShowcaseConfig,
  TestimonialsConfig,
} from '../../modules/storefront/types/section-configs';

export function ValidateSectionConfig(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'validateSectionConfig',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          const type = (args.object as Record<string, unknown>)
            .type as StoreSectionType;
          // If type is not provided (e.g. during a partial update), we skip decorator validation
          // and let the service validate it after fetching the section from DB.
          if (!type) return true;
          if (!value) return false;

          try {
            validateSectionConfigByType(type, value);
            return true;
          } catch {
            return false;
          }
        },
        defaultMessage(args: ValidationArguments) {
          return `Invalid config for section type ${String((args.object as Record<string, unknown>).type)}`;
        },
      },
    });
  };
}

export function validateSectionConfigByType(
  type: StoreSectionType,
  config: unknown,
) {
  switch (type) {
    case StoreSectionType.hero:
      validateHeroConfig(config);
      break;
    case StoreSectionType.product_shelf:
      validateProductShelfConfig(config);
      break;
    case StoreSectionType.hot_deals:
      validateHotDealsConfig(config);
      break;
    case StoreSectionType.new_arrivals:
      validateNewArrivalsConfig(config);
      break;
    case StoreSectionType.banner:
      validateBannerConfig(config);
      break;
    case StoreSectionType.rich_text:
      validateRichTextConfig(config);
      break;
    case StoreSectionType.category_showcase:
      validateCategoryShowcaseConfig(config);
      break;
    case StoreSectionType.testimonials:
      validateTestimonialsConfig(config);
      break;
    default:
      throw new Error(`Unknown section type: ${String(type)}`);
  }
}

const cuidRegex = /^c[a-z0-9]{24}$/i;
const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidId(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  return cuidRegex.test(val) || uuidRegex.test(val) || val.length >= 8;
}

function isValidImagePath(val: unknown): val is string {
  return isSafeMediaUrl(val);
}

function isRelativeUrl(val: string): boolean {
  return isSafeRelativeUrl(val);
}

function validateHeroConfig(config: unknown): asserts config is HeroConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid config');
  const c = config as Record<string, unknown>;

  if (
    typeof c.layout !== 'string' ||
    !['centered', 'left-aligned', 'split'].includes(c.layout)
  )
    throw new Error('Invalid layout');
  if (
    typeof c.backgroundType !== 'string' ||
    !['color', 'gradient', 'image'].includes(c.backgroundType)
  )
    throw new Error('Invalid backgroundType');

  if (c.backgroundType === 'image') {
    if (
      typeof c.backgroundImageUrl !== 'string' ||
      !isValidImagePath(c.backgroundImageUrl)
    )
      throw new Error('Invalid backgroundImageUrl');
    if (
      c.overlayOpacity !== undefined &&
      (typeof c.overlayOpacity !== 'number' ||
        c.overlayOpacity < 0 ||
        c.overlayOpacity > 1)
    )
      throw new Error('Invalid overlayOpacity');
  }

  if (typeof c.title !== 'string' || c.title.length > 80)
    throw new Error('Invalid title');
  if (
    c.subtitle !== undefined &&
    (typeof c.subtitle !== 'string' || c.subtitle.length > 160)
  )
    throw new Error('Invalid subtitle');

  if (
    c.ctaText !== undefined &&
    (typeof c.ctaText !== 'string' || c.ctaText.length > 30)
  )
    throw new Error('Invalid ctaText');
  if (
    c.ctaLink !== undefined &&
    (typeof c.ctaLink !== 'string' || !isRelativeUrl(c.ctaLink))
  )
    throw new Error('Invalid ctaLink');

  if (
    c.textColor !== undefined &&
    (typeof c.textColor !== 'string' ||
      !['light', 'dark'].includes(c.textColor))
  )
    throw new Error('Invalid textColor');

  if (c.productIds !== undefined) {
    if (
      !Array.isArray(c.productIds) ||
      c.productIds.length > 6 ||
      !(c.productIds as unknown[]).every((id): id is string => isValidId(id))
    ) {
      throw new Error('Invalid productIds');
    }
  }
}

function validateProductShelfConfig(
  config: unknown,
): asserts config is ProductShelfConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid config');
  const c = config as Record<string, unknown>;

  if (
    !Array.isArray(c.productIds) ||
    c.productIds.length < 1 ||
    c.productIds.length > 24 ||
    !(c.productIds as unknown[]).every((id): id is string => isValidId(id))
  ) {
    throw new Error('Invalid productIds');
  }
  if (
    typeof c.layout !== 'string' ||
    !['carousel', 'grid-2', 'grid-3', 'grid-4'].includes(c.layout)
  )
    throw new Error('Invalid layout');
  if (typeof c.showPrices !== 'boolean') throw new Error('Invalid showPrices');
  if (typeof c.showRatings !== 'boolean')
    throw new Error('Invalid showRatings');
  if (typeof c.showAddToCart !== 'boolean')
    throw new Error('Invalid showAddToCart');
}

function validateHotDealsConfig(
  config: unknown,
): asserts config is HotDealsConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid config');
  const c = config as Record<string, unknown>;

  if (
    !Array.isArray(c.productIds) ||
    c.productIds.length < 1 ||
    c.productIds.length > 16 ||
    !(c.productIds as unknown[]).every((id): id is string => isValidId(id))
  ) {
    throw new Error('Invalid productIds');
  }
  if (
    typeof c.layout !== 'string' ||
    !['carousel', 'grid-3', 'grid-4'].includes(c.layout)
  )
    throw new Error('Invalid layout');

  if (typeof c.badgeText !== 'string' || c.badgeText.length > 12)
    throw new Error('Invalid badgeText');
  if (!isSafeCssColor(c.badgeColor) || !isSafeCssColor(c.badgeTextColor))
    throw new Error('Invalid badge colors');

  if (typeof c.showPrices !== 'boolean') throw new Error('Invalid showPrices');
  if (typeof c.showRatings !== 'boolean')
    throw new Error('Invalid showRatings');

  if (
    c.urgencyText !== undefined &&
    (typeof c.urgencyText !== 'string' || c.urgencyText.length > 40)
  )
    throw new Error('Invalid urgencyText');
}

function validateNewArrivalsConfig(
  config: unknown,
): asserts config is NewArrivalsConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid config');
  const c = config as Record<string, unknown>;

  if (typeof c.mode !== 'string' || !['auto', 'manual'].includes(c.mode))
    throw new Error('Invalid mode');

  if (c.mode === 'manual') {
    if (
      !Array.isArray(c.productIds) ||
      c.productIds.length < 1 ||
      c.productIds.length > 12 ||
      !(c.productIds as unknown[]).every((id): id is string => isValidId(id))
    ) {
      throw new Error('Invalid productIds');
    }
  } else {
    if (typeof c.limit !== 'number' || c.limit < 2 || c.limit > 12)
      throw new Error('Invalid limit');
  }

  if (
    typeof c.layout !== 'string' ||
    !['carousel', 'grid-3', 'grid-4'].includes(c.layout)
  )
    throw new Error('Invalid layout');
  if (typeof c.showPrices !== 'boolean') throw new Error('Invalid showPrices');
  if (typeof c.showRatings !== 'boolean')
    throw new Error('Invalid showRatings');
}

function validateBannerConfig(config: unknown): asserts config is BannerConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid config');
  const c = config as Record<string, unknown>;

  if (typeof c.imageUrl !== 'string' || !isValidImagePath(c.imageUrl))
    throw new Error('Invalid imageUrl');
  if (typeof c.altText !== 'string' || c.altText.length > 120)
    throw new Error('Invalid altText');

  if (
    c.link !== undefined &&
    (typeof c.link !== 'string' ||
      !isRelativeUrl(c.link) ||
      c.link.length > 200)
  )
    throw new Error('Invalid link');

  if (
    typeof c.size !== 'string' ||
    !['small', 'medium', 'full'].includes(c.size)
  )
    throw new Error('Invalid size');
  if (
    typeof c.objectFit !== 'string' ||
    !['cover', 'contain'].includes(c.objectFit)
  )
    throw new Error('Invalid objectFit');
}

function validateRichTextConfig(
  config: unknown,
): asserts config is RichTextConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid config');
  const c = config as Record<string, unknown>;

  if (typeof c.content !== 'string' || c.content.length > 2000)
    throw new Error('Invalid content');

  const stripped = c.content.replace(/<[^>]*>/g, '');
  if (stripped.length !== c.content.length)
    throw new Error('HTML tags not allowed');

  if (
    typeof c.alignment !== 'string' ||
    !['left', 'center', 'right'].includes(c.alignment)
  )
    throw new Error('Invalid alignment');
  if (
    typeof c.background !== 'string' ||
    !['white', 'primary', 'secondary', 'muted'].includes(c.background)
  )
    throw new Error('Invalid background');
  if (
    typeof c.maxWidth !== 'string' ||
    !['narrow', 'normal', 'wide'].includes(c.maxWidth)
  )
    throw new Error('Invalid maxWidth');
}

function validateCategoryShowcaseConfig(
  config: unknown,
): asserts config is CategoryShowcaseConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid config');
  const c = config as Record<string, unknown>;

  if (
    !Array.isArray(c.categoryIds) ||
    c.categoryIds.length < 2 ||
    c.categoryIds.length > 8 ||
    !(c.categoryIds as unknown[]).every((id): id is string => isValidId(id))
  )
    throw new Error('Invalid categoryIds');

  if (
    typeof c.layout !== 'string' ||
    !['grid-2', 'grid-3', 'grid-4'].includes(c.layout)
  )
    throw new Error('Invalid layout');
  if (typeof c.showProductCount !== 'boolean')
    throw new Error('Invalid showProductCount');
  if (
    typeof c.imageSource !== 'string' ||
    !['first_product', 'none'].includes(c.imageSource)
  )
    throw new Error('Invalid imageSource');
}

function validateTestimonialsConfig(
  config: unknown,
): asserts config is TestimonialsConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid config');
  const c = config as Record<string, unknown>;

  if (typeof c.limit !== 'number' || c.limit < 1 || c.limit > 6)
    throw new Error('Invalid limit');
  if (typeof c.minRating !== 'number' || ![3, 4, 5].includes(c.minRating))
    throw new Error('Invalid minRating');
  if (
    typeof c.layout !== 'string' ||
    !['carousel', 'grid-2', 'grid-3'].includes(c.layout)
  )
    throw new Error('Invalid layout');
  if (typeof c.showAvatar !== 'boolean') throw new Error('Invalid showAvatar');
  if (typeof c.showDate !== 'boolean') throw new Error('Invalid showDate');
}
