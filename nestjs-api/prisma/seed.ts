import {
  PrismaClient,
  PlatformRole,
  UserStatus,
  VendorMemberStatus,
  VendorStatus,
  ProductStatus,
  StoreSectionType,
  CouponType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PurchaseOrderStatus,
  StockMovementReason,
  StockMovementReferenceType,
  Prisma,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';
import { SYSTEM_VENDOR_ROLE_PRESETS } from '../src/common/constants/vendor-permissions';

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

interface SeedVariantSpec {
  sku: string;
  price: string;
  compareAtPrice?: string;
  costPrice: string;
  barcode: string;
  mainOnHand: number;
  secondaryOnHand: number;
  reorderPoint?: number;
  attributes: Record<string, string>;
  isDefault?: boolean;
}

type SeedImageSpec = string | { url: string; variantSku?: string };

interface SeedProductSpec {
  vendorId: string;
  categoryId: string;
  title: string;
  description: string;
  specifications?: string;
  basePrice: string;
  images: SeedImageSpec[];
  variants: SeedVariantSpec[];
}

async function main(): Promise<void> {
  console.log('Seeding MTEcom v2 database...');

  // ── 1. System VendorRole Presets (7 canonical roles) ──────────────────────
  const roleBySlug = new Map<string, string>();

  for (const preset of SYSTEM_VENDOR_ROLE_PRESETS) {
    const existing = await prisma.vendorRole.findFirst({
      where: { vendorId: null, slug: preset.slug, isSystem: true },
    });

    if (existing) {
      const updated = await prisma.vendorRole.update({
        where: { id: existing.id },
        data: {
          name: preset.name,
          description: preset.description,
          permissions: preset.permissions,
        },
      });
      roleBySlug.set(preset.slug, updated.id);
    } else {
      const created = await prisma.vendorRole.create({
        data: {
          vendorId: null,
          slug: preset.slug,
          name: preset.name,
          description: preset.description,
          isSystem: true,
          permissions: preset.permissions,
        },
      });
      roleBySlug.set(preset.slug, created.id);
    }
  }
  const ownerRoleId = roleBySlug.get('owner')!;
  const managerRoleId = roleBySlug.get('manager')!;
  const inventoryClerkRoleId = roleBySlug.get('inventory_clerk')!;
  console.log('Seeded 7 system VendorRole presets.');

  // ── 2. Platform Users (4 platform roles + vendor owners) ──────────────────
  const adminHash = await argon2.hash('Admin1234!');
  const opsHash = await argon2.hash('Ops1234!');
  const supportHash = await argon2.hash('Support1234!');
  const buyerHash = await argon2.hash('Buyer1234!');
  const vendorHash = await argon2.hash('Vendor1234!');

  const admin = await prisma.user.upsert({
    where: { email: 'admin@platform.local' },
    update: {
      platformRole: PlatformRole.platform_admin,
      status: UserStatus.active,
    },
    create: {
      email: 'admin@platform.local',
      passwordHash: adminHash,
      name: 'Platform Admin',
      platformRole: PlatformRole.platform_admin,
      status: UserStatus.active,
    },
  });

  const opsUser = await prisma.user.upsert({
    where: { email: 'ops@platform.local' },
    update: {
      platformRole: PlatformRole.platform_ops,
      status: UserStatus.active,
    },
    create: {
      email: 'ops@platform.local',
      passwordHash: opsHash,
      name: 'Platform Ops',
      platformRole: PlatformRole.platform_ops,
      status: UserStatus.active,
    },
  });

  const supportUser = await prisma.user.upsert({
    where: { email: 'support@platform.local' },
    update: {
      platformRole: PlatformRole.platform_support,
      status: UserStatus.active,
    },
    create: {
      email: 'support@platform.local',
      passwordHash: supportHash,
      name: 'Platform Support',
      platformRole: PlatformRole.platform_support,
      status: UserStatus.active,
    },
  });

  const buyer = await prisma.user.upsert({
    where: { email: 'buyer@example.local' },
    update: { platformRole: PlatformRole.buyer, status: UserStatus.active },
    create: {
      email: 'buyer@example.local',
      passwordHash: buyerHash,
      name: 'Jane Buyer',
      platformRole: PlatformRole.buyer,
      status: UserStatus.active,
    },
  });

  const vendorOwner1 = await prisma.user.upsert({
    where: { email: 'vendor@example.local' },
    update: { status: UserStatus.active },
    create: {
      email: 'vendor@example.local',
      passwordHash: vendorHash,
      name: 'John Vendor',
      platformRole: PlatformRole.buyer,
      status: UserStatus.active,
    },
  });

  const vendorOwner2 = await prisma.user.upsert({
    where: { email: 'atelier@example.local' },
    update: { status: UserStatus.active },
    create: {
      email: 'atelier@example.local',
      passwordHash: vendorHash,
      name: 'Clara Atelier',
      platformRole: PlatformRole.buyer,
      status: UserStatus.active,
    },
  });

  const vendorClerk = await prisma.user.upsert({
    where: { email: 'clerk@example.local' },
    update: { status: UserStatus.active },
    create: {
      email: 'clerk@example.local',
      passwordHash: vendorHash,
      name: 'Sam Inventory Clerk',
      platformRole: PlatformRole.buyer,
      status: UserStatus.active,
    },
  });

  console.log(
    'Users seeded:',
    admin.email,
    opsUser.email,
    supportUser.email,
    buyer.email,
    vendorOwner1.email,
    vendorOwner2.email,
  );

  // ── 3. Two Active Vendors with Distinct tweakcn Themes ───────────────────
  const demoStore = await prisma.vendor.upsert({
    where: { slug: 'demo-store' },
    update: {
      status: VendorStatus.active,
      flatShippingFee: new Prisma.Decimal('4.99'),
      theme: {
        themeName: 'catppuccin',
        mode: 'dark',
        announcementBar: {
          enabled: true,
          text: 'Free express upgrade on electronics orders over $150!',
          backgroundColor: '#303446',
          textColor: '#c6d0f5',
        },
      },
    },
    create: {
      slug: 'demo-store',
      name: 'Demo Tech & Apparel',
      description:
        'Flagship vendor featuring flagship smartphones, gaming gear, and everyday essentials.',
      status: VendorStatus.active,
      flatShippingFee: new Prisma.Decimal('4.99'),
      returnPolicy:
        '30-day hassle-free returns on unopened or defective items.',
      shippingPolicy: 'Ships within 24 hours from our US fulfillment centers.',
      theme: {
        themeName: 'catppuccin',
        mode: 'dark',
        announcementBar: {
          enabled: true,
          text: 'Free express upgrade on electronics orders over $150!',
          backgroundColor: '#303446',
          textColor: '#c6d0f5',
        },
      },
    },
  });

  const nordicHome = await prisma.vendor.upsert({
    where: { slug: 'nordic-atelier' },
    update: {
      status: VendorStatus.active,
      flatShippingFee: new Prisma.Decimal('6.50'),
      theme: {
        themeName: 'modern-minimal',
        mode: 'light',
        announcementBar: {
          enabled: true,
          text: 'New Season Collection — Crafted Home, Audio & Desk Objects',
          backgroundColor: '#18181b',
          textColor: '#fafafa',
        },
      },
    },
    create: {
      slug: 'nordic-atelier',
      name: 'Nordic Atelier',
      description:
        'Minimalist home goods, workspace ergonomics, and acoustic audio hardware.',
      status: VendorStatus.active,
      flatShippingFee: new Prisma.Decimal('6.50'),
      returnPolicy: '45-day studio return guarantee on all home & desk goods.',
      shippingPolicy: 'Carbon-neutral parcel shipping across North America.',
      theme: {
        themeName: 'modern-minimal',
        mode: 'light',
        announcementBar: {
          enabled: true,
          text: 'New Season Collection — Crafted Home, Audio & Desk Objects',
          backgroundColor: '#18181b',
          textColor: '#fafafa',
        },
      },
    },
  });

  // Vendor memberships
  await prisma.vendorMember.upsert({
    where: {
      userId_vendorId: { userId: vendorOwner1.id, vendorId: demoStore.id },
    },
    update: { roleId: ownerRoleId, status: VendorMemberStatus.active },
    create: {
      userId: vendorOwner1.id,
      vendorId: demoStore.id,
      roleId: ownerRoleId,
      status: VendorMemberStatus.active,
    },
  });

  await prisma.vendorMember.upsert({
    where: {
      userId_vendorId: { userId: vendorClerk.id, vendorId: demoStore.id },
    },
    update: { roleId: inventoryClerkRoleId, status: VendorMemberStatus.active },
    create: {
      userId: vendorClerk.id,
      vendorId: demoStore.id,
      roleId: inventoryClerkRoleId,
      status: VendorMemberStatus.active,
    },
  });

  await prisma.vendorMember.upsert({
    where: {
      userId_vendorId: { userId: vendorOwner2.id, vendorId: nordicHome.id },
    },
    update: { roleId: ownerRoleId, status: VendorMemberStatus.active },
    create: {
      userId: vendorOwner2.id,
      vendorId: nordicHome.id,
      roleId: ownerRoleId,
      status: VendorMemberStatus.active,
    },
  });

  await prisma.vendorMember.upsert({
    where: {
      userId_vendorId: { userId: vendorOwner1.id, vendorId: nordicHome.id },
    },
    update: { roleId: managerRoleId, status: VendorMemberStatus.active },
    create: {
      userId: vendorOwner1.id,
      vendorId: nordicHome.id,
      roleId: managerRoleId,
      status: VendorMemberStatus.active,
    },
  });
  console.log('Seeded 2 active vendors + memberships.');

  // ── 4. Warehouses (MAIN + Secondary per vendor) ──────────────────────────
  const demoMainWh = await prisma.warehouse.upsert({
    where: { vendorId_code: { vendorId: demoStore.id, code: 'MAIN' } },
    update: { isDefault: true, isActive: true },
    create: {
      vendorId: demoStore.id,
      name: 'Central Fulfillment Hub',
      code: 'MAIN',
      address: {
        line1: '400 Logistics Pkwy',
        city: 'Chicago',
        state: 'IL',
        postalCode: '60607',
        country: 'US',
      },
      isDefault: true,
      isActive: true,
    },
  });

  const demoWestWh = await prisma.warehouse.upsert({
    where: { vendorId_code: { vendorId: demoStore.id, code: 'WEST' } },
    update: { isDefault: false, isActive: true },
    create: {
      vendorId: demoStore.id,
      name: 'West Coast Depot',
      code: 'WEST',
      address: {
        line1: '880 Harbor Blvd',
        city: 'Oakland',
        state: 'CA',
        postalCode: '94607',
        country: 'US',
      },
      isDefault: false,
      isActive: true,
    },
  });

  const nordicMainWh = await prisma.warehouse.upsert({
    where: { vendorId_code: { vendorId: nordicHome.id, code: 'MAIN' } },
    update: { isDefault: true, isActive: true },
    create: {
      vendorId: nordicHome.id,
      name: 'Nordic Primary Studio',
      code: 'MAIN',
      address: {
        line1: '120 Design Ave',
        city: 'Portland',
        state: 'OR',
        postalCode: '97209',
        country: 'US',
      },
      isDefault: true,
      isActive: true,
    },
  });

  const nordicEastWh = await prisma.warehouse.upsert({
    where: { vendorId_code: { vendorId: nordicHome.id, code: 'EAST' } },
    update: { isDefault: false, isActive: true },
    create: {
      vendorId: nordicHome.id,
      name: 'East Coast Annex',
      code: 'EAST',
      address: {
        line1: '55 Hudson Warehouse Way',
        city: 'Newark',
        state: 'NJ',
        postalCode: '07102',
        country: 'US',
      },
      isDefault: false,
      isActive: true,
    },
  });
  console.log('Seeded 4 warehouses.');

  // ── 5. Nested Categories & Attributes ────────────────────────────────────
  const clothing = await prisma.category.upsert({
    where: { slug: 'clothing' },
    update: {},
    create: { name: 'Clothing', slug: 'clothing' },
  });
  const clothingTops = await prisma.category.upsert({
    where: { slug: 'clothing-tops' },
    update: {},
    create: { name: 'Tops', slug: 'clothing-tops', parentId: clothing.id },
  });
  const clothingOuterwear = await prisma.category.upsert({
    where: { slug: 'clothing-outerwear' },
    update: {},
    create: {
      name: 'Outerwear',
      slug: 'clothing-outerwear',
      parentId: clothing.id,
    },
  });

  const electronics = await prisma.category.upsert({
    where: { slug: 'electronics' },
    update: {},
    create: { name: 'Electronics', slug: 'electronics' },
  });
  const smartphones = await prisma.category.upsert({
    where: { slug: 'electronics-smartphones' },
    update: {},
    create: {
      name: 'Smartphones',
      slug: 'electronics-smartphones',
      parentId: electronics.id,
    },
  });
  const consoles = await prisma.category.upsert({
    where: { slug: 'electronics-consoles' },
    update: {},
    create: {
      name: 'Gaming Consoles',
      slug: 'electronics-consoles',
      parentId: electronics.id,
    },
  });
  const audio = await prisma.category.upsert({
    where: { slug: 'electronics-audio' },
    update: {},
    create: {
      name: 'Audio & Headphones',
      slug: 'electronics-audio',
      parentId: electronics.id,
    },
  });

  const homeOffice = await prisma.category.upsert({
    where: { slug: 'home-office' },
    update: {},
    create: { name: 'Home & Office', slug: 'home-office' },
  });
  const deskAccessories = await prisma.category.upsert({
    where: { slug: 'home-office-desk' },
    update: {},
    create: {
      name: 'Desk Accessories',
      slug: 'home-office-desk',
      parentId: homeOffice.id,
    },
  });
  const lighting = await prisma.category.upsert({
    where: { slug: 'home-office-lighting' },
    update: {},
    create: {
      name: 'Lighting',
      slug: 'home-office-lighting',
      parentId: homeOffice.id,
    },
  });

  const attrNames = ['Size', 'Color', 'Storage', 'Model', 'Material', 'Finish'];
  for (const name of attrNames) {
    await prisma.attributeDefinition.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
  console.log('Seeded nested categories & attribute definitions.');

  // ── 6. 22 Products with Variants, Real Pricing, COGS & InventoryLevels ───
  const productsSpec: SeedProductSpec[] = [
    // Demo Store (12 products)
    {
      vendorId: demoStore.id,
      categoryId: clothingTops.id,
      title: 'Classic Crewneck T-Shirt',
      description:
        'Heavyweight 220gsm combed cotton crewneck t-shirt built for daily wear.',
      basePrice: '24.99',
      images: [
        { url: '/static/white-t-shirt.png', variantSku: 'TSHIRT-S-WHITE' },
        {
          url: '/static/seed-thermal-henley.jpg',
          variantSku: 'TSHIRT-S-BLACK',
        },
      ],
      variants: [
        {
          sku: 'TSHIRT-S-WHITE',
          price: '24.99',
          compareAtPrice: '29.99',
          costPrice: '8.50',
          barcode: '890100000101',
          mainOnHand: 40,
          secondaryOnHand: 15,
          attributes: { Size: 'S', Color: 'White' },
          isDefault: true,
        },
        {
          sku: 'TSHIRT-M-WHITE',
          price: '24.99',
          compareAtPrice: '29.99',
          costPrice: '8.50',
          barcode: '890100000102',
          mainOnHand: 35,
          secondaryOnHand: 12,
          attributes: { Size: 'M', Color: 'White' },
        },
        {
          sku: 'TSHIRT-S-BLACK',
          price: '24.99',
          costPrice: '8.50',
          barcode: '890100000103',
          mainOnHand: 22,
          secondaryOnHand: 8,
          attributes: { Size: 'S', Color: 'Black' },
        },
        {
          sku: 'TSHIRT-M-BLACK',
          price: '24.99',
          costPrice: '8.50',
          barcode: '890100000104',
          mainOnHand: 6,
          secondaryOnHand: 4,
          reorderPoint: 10,
          attributes: { Size: 'M', Color: 'Black' },
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: clothingTops.id,
      title: 'Premium Button-Down Oxford Shirt',
      description:
        'Tailored long-sleeve Oxford cloth button-down for office and smart-casual rotation.',
      basePrice: '49.99',
      images: [
        { url: '/static/white-shirt.png', variantSku: 'SHIRT-M-WHITE' },
        { url: '/static/seed-rain-jacket.jpg', variantSku: 'SHIRT-M-BLACK' },
      ],
      variants: [
        {
          sku: 'SHIRT-M-WHITE',
          price: '49.99',
          compareAtPrice: '64.99',
          costPrice: '18.00',
          barcode: '890100000201',
          mainOnHand: 18,
          secondaryOnHand: 7,
          attributes: { Size: 'M', Color: 'White' },
          isDefault: true,
        },
        {
          sku: 'SHIRT-M-BLACK',
          price: '49.99',
          costPrice: '18.00',
          barcode: '890100000202',
          mainOnHand: 12,
          secondaryOnHand: 5,
          attributes: { Size: 'M', Color: 'Black' },
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: smartphones.id,
      title: 'iPhone 13 Pro',
      description:
        'ProMotion 120Hz OLED display with triple-lens Pro camera system and A15 Bionic.',
      basePrice: '999.00',
      images: [
        { url: '/static/iphone-green.webp', variantSku: 'IPHONE13-128-GREEN' },
        { url: '/static/iphone-purple.jpg', variantSku: 'IPHONE13-256-PURPLE' },
        { url: '/static/iphone-orange.jpg', variantSku: 'IPHONE13-128-ORANGE' },
      ],
      variants: [
        {
          sku: 'IPHONE13-128-GREEN',
          price: '999.00',
          compareAtPrice: '1099.00',
          costPrice: '720.00',
          barcode: '890100000301',
          mainOnHand: 8,
          secondaryOnHand: 3,
          reorderPoint: 5,
          attributes: { Storage: '128GB', Color: 'Green' },
          isDefault: true,
        },
        {
          sku: 'IPHONE13-256-PURPLE',
          price: '1099.00',
          costPrice: '790.00',
          barcode: '890100000302',
          mainOnHand: 4,
          secondaryOnHand: 2,
          reorderPoint: 5,
          attributes: { Storage: '256GB', Color: 'Purple' },
        },
        {
          sku: 'IPHONE13-128-ORANGE',
          price: '999.00',
          costPrice: '720.00',
          barcode: '890100000303',
          mainOnHand: 0,
          secondaryOnHand: 0,
          reorderPoint: 5,
          attributes: { Storage: '128GB', Color: 'Orange' },
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: consoles.id,
      title: 'PlayStation 2 Console (Refurbished)',
      description:
        'Collector-grade refurbished PS2 console tested with dual memory card slots and AV output.',
      basePrice: '149.99',
      images: [
        { url: '/static/ps2-fat.png', variantSku: 'PS2-FAT' },
        { url: '/static/ps2-slim.png', variantSku: 'PS2-SLIM' },
      ],
      variants: [
        {
          sku: 'PS2-FAT',
          price: '149.99',
          compareAtPrice: '179.99',
          costPrice: '82.00',
          barcode: '890100000401',
          mainOnHand: 9,
          secondaryOnHand: 4,
          attributes: { Model: 'Fat' },
          isDefault: true,
        },
        {
          sku: 'PS2-SLIM',
          price: '129.99',
          costPrice: '72.00',
          barcode: '890100000402',
          mainOnHand: 6,
          secondaryOnHand: 3,
          attributes: { Model: 'Slim' },
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: consoles.id,
      title: 'PlayStation 3 Console (Collector Edition)',
      description:
        'High-definition gaming console with Blu-ray playback and upgraded SSD storage.',
      basePrice: '199.99',
      images: ['/static/ps3-1.jpg', '/static/ps3-2.png'],
      variants: [
        {
          sku: 'PS3-STANDARD',
          price: '199.99',
          compareAtPrice: '239.99',
          costPrice: '115.00',
          barcode: '890100000501',
          mainOnHand: 18,
          secondaryOnHand: 7,
          attributes: { Model: 'Standard' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: smartphones.id,
      title: 'Pixel 9 Pro Unlocked',
      description:
        'AI-first flagship smartphone with 5x telephoto periscope lens and 7 years of updates.',
      basePrice: '899.00',
      images: ['/static/seed-smartphone.jpg'],
      variants: [
        {
          sku: 'PIXEL9P-256-OBS',
          price: '899.00',
          compareAtPrice: '999.00',
          costPrice: '640.00',
          barcode: '890100000601',
          mainOnHand: 14,
          secondaryOnHand: 6,
          attributes: { Storage: '256GB', Color: 'Obsidian' },
          isDefault: true,
        },
        {
          sku: 'PIXEL9P-512-POR',
          price: '1019.00',
          costPrice: '720.00',
          barcode: '890100000602',
          mainOnHand: 5,
          secondaryOnHand: 2,
          attributes: { Storage: '512GB', Color: 'Porcelain' },
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: clothingOuterwear.id,
      title: 'Tech-Shell Rain Jacket',
      description:
        '3-layer waterproof breathable shell with sealed seams and underarm vents.',
      basePrice: '139.00',
      images: ['/static/seed-rain-jacket.jpg'],
      variants: [
        {
          sku: 'JACKET-M-SLATE',
          price: '139.00',
          compareAtPrice: '169.00',
          costPrice: '54.00',
          barcode: '890100000701',
          mainOnHand: 20,
          secondaryOnHand: 10,
          attributes: { Size: 'M', Color: 'Slate' },
          isDefault: true,
        },
        {
          sku: 'JACKET-L-SLATE',
          price: '139.00',
          costPrice: '54.00',
          barcode: '890100000702',
          mainOnHand: 15,
          secondaryOnHand: 6,
          attributes: { Size: 'L', Color: 'Slate' },
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: clothingOuterwear.id,
      title: 'Merino Wool Zip Hoodie',
      description:
        'Temperature-regulating 260gsm merino wool fleece hoodie for travel and layering.',
      basePrice: '118.00',
      images: ['/static/seed-merino-hoodie.jpg'],
      variants: [
        {
          sku: 'HOODIE-M-CHAR',
          price: '118.00',
          costPrice: '46.00',
          barcode: '890100000801',
          mainOnHand: 25,
          secondaryOnHand: 8,
          attributes: { Size: 'M', Color: 'Charcoal' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: audio.id,
      title: 'Pulse Pro Wireless ANC Earbuds',
      description:
        'Hybrid active noise cancelling earbuds with 36-hour charging case and multipoint Bluetooth.',
      basePrice: '149.00',
      images: ['/static/seed-anc-earbuds.jpg'],
      variants: [
        {
          sku: 'PULSE-EAR-BLK',
          price: '149.00',
          compareAtPrice: '189.00',
          costPrice: '62.00',
          barcode: '890100000901',
          mainOnHand: 30,
          secondaryOnHand: 14,
          attributes: { Color: 'Black' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: consoles.id,
      title: 'Pro Wireless Gamepad Controller',
      description:
        'Hall-effect thumbsticks, mechanical triggers, and 40-hour battery life.',
      basePrice: '69.99',
      images: ['/static/seed-gamepad.jpg'],
      variants: [
        {
          sku: 'GAMEPAD-PRO-BLK',
          price: '69.99',
          compareAtPrice: '84.99',
          costPrice: '28.00',
          barcode: '890100001001',
          mainOnHand: 32,
          secondaryOnHand: 12,
          attributes: { Color: 'Black', Model: 'Pro' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: clothingTops.id,
      title: 'Heavyweight Thermal Henley',
      description: 'Waffle-knit organic cotton henley with corozo nut buttons.',
      basePrice: '44.00',
      images: ['/static/seed-thermal-henley.jpg'],
      variants: [
        {
          sku: 'HENLEY-L-OAT',
          price: '44.00',
          costPrice: '15.50',
          barcode: '890100001101',
          mainOnHand: 19,
          secondaryOnHand: 6,
          attributes: { Size: 'L', Color: 'Oatmeal' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: demoStore.id,
      categoryId: smartphones.id,
      title: 'MagSafe 15W GaN Charging Dock',
      description:
        'Compact 3-in-1 aluminum desktop charger for phone, watch, and earbuds.',
      basePrice: '79.00',
      images: ['/static/seed-smartphone.jpg'],
      variants: [
        {
          sku: 'DOCK-GAN-SLV',
          price: '79.00',
          compareAtPrice: '99.00',
          costPrice: '31.00',
          barcode: '890100001201',
          mainOnHand: 28,
          secondaryOnHand: 10,
          attributes: { Finish: 'Silver' },
          isDefault: true,
        },
      ],
    },

    // Nordic Atelier (10 products)
    {
      vendorId: nordicHome.id,
      categoryId: deskAccessories.id,
      title: 'Walnut Monitor Riser Shelf',
      description:
        'Solid American black walnut dual-monitor desk shelf with powder-coated steel legs.',
      basePrice: '185.00',
      images: ['/static/seed-light-bar.jpg'],
      variants: [
        {
          sku: 'NA-RISER-WAL-46',
          price: '185.00',
          compareAtPrice: '215.00',
          costPrice: '74.00',
          barcode: '890200000101',
          mainOnHand: 16,
          secondaryOnHand: 6,
          attributes: { Material: 'Walnut', Size: '46 inch' },
          isDefault: true,
        },
        {
          sku: 'NA-RISER-OAK-46',
          price: '175.00',
          costPrice: '68.00',
          barcode: '890200000102',
          mainOnHand: 11,
          secondaryOnHand: 4,
          attributes: { Material: 'White Oak', Size: '46 inch' },
        },
      ],
    },
    {
      vendorId: nordicHome.id,
      categoryId: deskAccessories.id,
      title: 'Merino Felt Desk Mat',
      description:
        '3mm German merino wool felt desk pad that softens workspace acoustics.',
      basePrice: '58.00',
      images: ['/static/seed-desk-mat.jpg'],
      variants: [
        {
          sku: 'NA-MAT-LG-ANTH',
          price: '58.00',
          costPrice: '21.00',
          barcode: '890200000201',
          mainOnHand: 34,
          secondaryOnHand: 14,
          attributes: { Size: 'Large', Color: 'Anthracite' },
          isDefault: true,
        },
        {
          sku: 'NA-MAT-LG-ASH',
          price: '58.00',
          costPrice: '21.00',
          barcode: '890200000202',
          mainOnHand: 22,
          secondaryOnHand: 9,
          attributes: { Size: 'Large', Color: 'Ash Gray' },
        },
      ],
    },
    {
      vendorId: nordicHome.id,
      categoryId: lighting.id,
      title: 'Architect Linear Desk Lamp',
      description:
        'CRI 97+ asymmetric LED task lamp with stepless dimming and brass rotary dial.',
      basePrice: '165.00',
      images: ['/static/seed-walnut-riser.jpg'],
      variants: [
        {
          sku: 'NA-LAMP-MATBLK',
          price: '165.00',
          compareAtPrice: '195.00',
          costPrice: '66.00',
          barcode: '890200000301',
          mainOnHand: 12,
          secondaryOnHand: 5,
          attributes: { Finish: 'Matte Black' },
          isDefault: true,
        },
        {
          sku: 'NA-LAMP-BRASS',
          price: '185.00',
          costPrice: '78.00',
          barcode: '890200000302',
          mainOnHand: 3,
          secondaryOnHand: 1,
          reorderPoint: 5,
          attributes: { Finish: 'Brushed Brass' },
        },
      ],
    },
    {
      vendorId: nordicHome.id,
      categoryId: audio.id,
      title: 'Klang Studio Bookshelf Speakers (Pair)',
      description:
        'Active birch-ply studio monitors with ribbon tweeters and USB-C DAC input.',
      basePrice: '420.00',
      images: ['/static/seed-bookshelf-speakers.jpg'],
      variants: [
        {
          sku: 'NA-SPK-BIRCH',
          price: '420.00',
          compareAtPrice: '480.00',
          costPrice: '210.00',
          barcode: '890200000401',
          mainOnHand: 7,
          secondaryOnHand: 3,
          reorderPoint: 5,
          attributes: { Material: 'Birch', Finish: 'Natural' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: nordicHome.id,
      categoryId: audio.id,
      title: 'Aural Reference Open-Back Headphones',
      description:
        'Planar magnetic reference headphones with lambskin earpads and detachable balanced cable.',
      basePrice: '349.00',
      images: ['/static/seed-headphones.jpg'],
      variants: [
        {
          sku: 'NA-HP-REF-SLV',
          price: '349.00',
          costPrice: '168.00',
          barcode: '890200000501',
          mainOnHand: 10,
          secondaryOnHand: 4,
          attributes: { Finish: 'Anodized Silver' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: nordicHome.id,
      categoryId: deskAccessories.id,
      title: 'Machined Aluminum Laptop Stand',
      description:
        'CNC-milled 6061 aluminum stand with silicone grip pads and cable passthrough.',
      basePrice: '89.00',
      images: ['/static/seed-laptop-stand.jpg'],
      variants: [
        {
          sku: 'NA-LSTAND-SLV',
          price: '89.00',
          compareAtPrice: '105.00',
          costPrice: '34.00',
          barcode: '890200000601',
          mainOnHand: 26,
          secondaryOnHand: 11,
          attributes: { Finish: 'Silver' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: nordicHome.id,
      categoryId: lighting.id,
      title: 'Opal Glass Ambient Table Globe',
      description:
        'Mouth-blown matte opal glass diffuser on a turned travertine base.',
      basePrice: '128.00',
      images: ['/static/seed-desk-mat.jpg'],
      variants: [
        {
          sku: 'NA-GLOBE-TRAV',
          price: '128.00',
          costPrice: '51.00',
          barcode: '890200000701',
          mainOnHand: 15,
          secondaryOnHand: 5,
          attributes: { Material: 'Travertine' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: nordicHome.id,
      categoryId: deskAccessories.id,
      title: 'Modular Catchall Valet Tray',
      description:
        'Milled solid oak desktop organizer for keys, pens, and everyday carry.',
      basePrice: '42.00',
      images: ['/static/seed-walnut-riser.jpg'],
      variants: [
        {
          sku: 'NA-TRAY-OAK',
          price: '42.00',
          costPrice: '14.00',
          barcode: '890200000801',
          mainOnHand: 45,
          secondaryOnHand: 18,
          attributes: { Material: 'White Oak' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: nordicHome.id,
      categoryId: deskAccessories.id,
      title: 'Tactile Mechanical Keyboard 75%',
      description:
        'Gasket-mounted aluminum 75% mechanical keyboard with hot-swap switches and PBT keycaps.',
      basePrice: '219.00',
      images: ['/static/seed-mech-keyboard.jpg'],
      variants: [
        {
          sku: 'NA-KB75-GRAPH',
          price: '219.00',
          compareAtPrice: '249.00',
          costPrice: '98.00',
          barcode: '890200000901',
          mainOnHand: 13,
          secondaryOnHand: 5,
          attributes: { Color: 'Graphite' },
          isDefault: true,
        },
      ],
    },
    {
      vendorId: nordicHome.id,
      categoryId: lighting.id,
      title: 'Monitor Light Bar Pro',
      description:
        'Glare-free screenbar with wireless desktop puck controller and auto-ambient sensor.',
      basePrice: '112.00',
      images: ['/static/seed-light-bar.jpg'],
      variants: [
        {
          sku: 'NA-BAR-PRO-BLK',
          price: '112.00',
          compareAtPrice: '129.00',
          costPrice: '44.00',
          barcode: '890200001001',
          mainOnHand: 21,
          secondaryOnHand: 9,
          attributes: { Finish: 'Matte Black' },
          isDefault: true,
        },
      ],
    },
  ];

  const createdProductIdsByVendor = new Map<string, string[]>();
  const variantBySku = new Map<string, { id: string; vendorId: string }>();

  for (const spec of productsSpec) {
    const firstVariant = spec.variants[0];
    if (!firstVariant) {
      throw new Error(`Seed product "${spec.title}" has no variants`);
    }
    const firstSku = firstVariant.sku;
    const existingVariant = await prisma.productVariant.findUnique({
      where: {
        vendorId_sku: {
          vendorId: spec.vendorId,
          sku: firstSku,
        },
      },
      include: { product: { include: { variants: true } } },
    });

    let productId: string;
    if (existingVariant) {
      productId = existingVariant.productId;
      const existingSkuToId = new Map<string, string>();
      for (const v of existingVariant.product.variants) {
        variantBySku.set(`${spec.vendorId}:${v.sku}`, {
          id: v.id,
          vendorId: spec.vendorId,
        });
        existingSkuToId.set(v.sku, v.id);
      }

      // Sync product images so updated seed photography is reflected idempotently
      if (spec.images.length > 0) {
        await prisma.productImage.deleteMany({ where: { productId } });
        await prisma.productImage.createMany({
          data: spec.images.map((imgSpec, idx) => {
            const url = typeof imgSpec === 'string' ? imgSpec : imgSpec.url;
            const variantId =
              typeof imgSpec === 'string' || !imgSpec.variantSku
                ? null
                : (existingSkuToId.get(imgSpec.variantSku) ?? null);
            return { productId, url, variantId, order: idx };
          }),
        });
      }
    } else {
      const product = await prisma.product.create({
        data: {
          vendorId: spec.vendorId,
          categoryId: spec.categoryId,
          title: spec.title,
          description: spec.description,
          specifications: spec.specifications ?? null,
          status: ProductStatus.published,
          basePrice: new Prisma.Decimal(spec.basePrice),
          variants: {
            create: spec.variants.map((v) => ({
              sku: v.sku,
              price: new Prisma.Decimal(v.price),
              compareAtPrice: v.compareAtPrice
                ? new Prisma.Decimal(v.compareAtPrice)
                : null,
              costPrice: new Prisma.Decimal(v.costPrice),
              barcode: v.barcode,
              trackInventory: true,
              stock: v.mainOnHand + v.secondaryOnHand,
              attributes: v.attributes,
              isDefault: v.isDefault ?? false,
            })),
          },
        },
        include: { variants: true },
      });
      productId = product.id;

      const createdSkuToId = new Map(
        product.variants.map((v) => [v.sku, v.id]),
      );
      if (spec.images.length > 0) {
        await prisma.productImage.createMany({
          data: spec.images.map((imgSpec, idx) => {
            const url = typeof imgSpec === 'string' ? imgSpec : imgSpec.url;
            const variantId =
              typeof imgSpec === 'string' || !imgSpec.variantSku
                ? null
                : (createdSkuToId.get(imgSpec.variantSku) ?? null);
            return { productId, url, variantId, order: idx };
          }),
        });
      }

      const mainWhId =
        spec.vendorId === demoStore.id ? demoMainWh.id : nordicMainWh.id;
      const secWhId =
        spec.vendorId === demoStore.id ? demoWestWh.id : nordicEastWh.id;

      for (const vSpec of spec.variants) {
        const createdVariant = product.variants.find(
          (v) => v.sku === vSpec.sku,
        );
        if (!createdVariant) continue;
        variantBySku.set(`${spec.vendorId}:${createdVariant.sku}`, {
          id: createdVariant.id,
          vendorId: spec.vendorId,
        });

        await prisma.inventoryLevel.createMany({
          data: [
            {
              vendorId: spec.vendorId,
              variantId: createdVariant.id,
              warehouseId: mainWhId,
              onHand: vSpec.mainOnHand,
              reserved: 0,
              incoming: 0,
              reorderPoint: vSpec.reorderPoint ?? 5,
              reorderQty: 20,
            },
            {
              vendorId: spec.vendorId,
              variantId: createdVariant.id,
              warehouseId: secWhId,
              onHand: vSpec.secondaryOnHand,
              reserved: 0,
              incoming: 0,
              reorderPoint: vSpec.reorderPoint ?? 5,
              reorderQty: 15,
            },
          ],
          skipDuplicates: true,
        });

        if (vSpec.mainOnHand > 0) {
          await prisma.stockMovement.create({
            data: {
              vendorId: spec.vendorId,
              variantId: createdVariant.id,
              warehouseId: mainWhId,
              actorId:
                spec.vendorId === demoStore.id
                  ? vendorOwner1.id
                  : vendorOwner2.id,
              changeOnHand: vSpec.mainOnHand,
              changeReserved: 0,
              balanceAfter: vSpec.mainOnHand,
              unitCost: new Prisma.Decimal(vSpec.costPrice),
              reason: StockMovementReason.correction,
              referenceType: StockMovementReferenceType.manual,
              note: 'Initial seed opening balance',
            },
          });
        }
      }
    }

    const list = createdProductIdsByVendor.get(spec.vendorId) ?? [];
    list.push(productId);
    createdProductIdsByVendor.set(spec.vendorId, list);
  }
  console.log(
    `Seeded ${productsSpec.length} products with variants & multi-warehouse InventoryLevels.`,
  );

  // ── 7. Storefront Sections for Both Vendors ──────────────────────────────
  const demoProductIds = createdProductIdsByVendor.get(demoStore.id) ?? [];
  const nordicProductIds = createdProductIdsByVendor.get(nordicHome.id) ?? [];

  await prisma.storeSection.deleteMany({
    where: { vendorId: { in: [demoStore.id, nordicHome.id] } },
  });

  await prisma.storeSection.createMany({
    data: [
      {
        vendorId: demoStore.id,
        type: StoreSectionType.hero,
        order: 0,
        isVisible: true,
        config: {
          title: 'Next-Gen Technology & Apparel',
          subtitle:
            'Flagship smartphones, collector consoles, and heavyweight basics.',
          layout: 'centered',
          backgroundType: 'color',
          buttonText: 'Shop All Products',
          buttonLink: '/products',
        },
      },
      {
        vendorId: demoStore.id,
        type: StoreSectionType.hot_deals,
        order: 1,
        title: 'Flash Deals',
        isVisible: true,
        config: { limit: 4, layout: 'grid' },
      },
      {
        vendorId: demoStore.id,
        type: StoreSectionType.product_shelf,
        order: 2,
        title: 'Featured Electronics',
        isVisible: true,
        config: {
          productIds: demoProductIds.slice(2, 6),
          layout: 'grid',
          showPrices: true,
          showRatings: true,
          showAddToCart: true,
        },
      },
      {
        vendorId: demoStore.id,
        type: StoreSectionType.testimonials,
        order: 3,
        isVisible: true,
        config: {
          testimonials: [
            {
              name: 'Jane Doe',
              content:
                'Fast shipping and spotless packaging on my iPhone 13 Pro.',
              rating: 5,
            },
            {
              name: 'Marcus Chen',
              content:
                'The heavyweight crewneck tees hold their shape after dozens of washes.',
              rating: 5,
            },
          ],
          layout: 'carousel',
        },
      },
      {
        vendorId: nordicHome.id,
        type: StoreSectionType.hero,
        order: 0,
        isVisible: true,
        config: {
          title: 'Calm Objects for Focused Work',
          subtitle:
            'Solid walnut risers, wool felt desk mats, and CRI 97 studio lighting.',
          layout: 'centered',
          backgroundType: 'color',
          buttonText: 'Explore Collection',
          buttonLink: '/products',
        },
      },
      {
        vendorId: nordicHome.id,
        type: StoreSectionType.product_shelf,
        order: 1,
        title: 'Workspace Essentials',
        isVisible: true,
        config: {
          productIds: nordicProductIds.slice(0, 4),
          layout: 'grid',
          showPrices: true,
          showRatings: true,
          showAddToCart: true,
        },
      },
    ],
  });
  console.log('Seeded storefront sections for both vendors.');

  // ── 8. Suppliers & Sample Purchase Orders ────────────────────────────────
  let demoSupplier = await prisma.supplier.findFirst({
    where: { vendorId: demoStore.id, name: 'Pacific Electronics Distribution' },
  });
  if (!demoSupplier) {
    demoSupplier = await prisma.supplier.create({
      data: {
        vendorId: demoStore.id,
        name: 'Pacific Electronics Distribution',
        contactName: 'Hannah Lin',
        email: 'orders@pacificelec.example',
        phone: '+1 415 555 0192',
        leadTimeDays: 7,
        paymentTerms: 'Net 30',
        isActive: true,
      },
    });
  }

  let nordicSupplier = await prisma.supplier.findFirst({
    where: { vendorId: nordicHome.id, name: 'Willamette Hardwood Craft' },
  });
  if (!nordicSupplier) {
    nordicSupplier = await prisma.supplier.create({
      data: {
        vendorId: nordicHome.id,
        name: 'Willamette Hardwood Craft',
        contactName: 'Erik Lindqvist',
        email: 'supply@willamettewood.example',
        phone: '+1 503 555 0148',
        leadTimeDays: 14,
        paymentTerms: 'Net 15',
        isActive: true,
      },
    });
  }

  const iphoneVariant = variantBySku.get(`${demoStore.id}:IPHONE13-128-GREEN`);
  if (iphoneVariant) {
    await prisma.purchaseOrder.upsert({
      where: {
        vendorId_poNumber: { vendorId: demoStore.id, poNumber: 'PO-2026-0001' },
      },
      update: {},
      create: {
        vendorId: demoStore.id,
        supplierId: demoSupplier.id,
        warehouseId: demoMainWh.id,
        poNumber: 'PO-2026-0001',
        status: PurchaseOrderStatus.ordered,
        expectedAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        notes: 'Q4 replenishment batch for flagship smartphones',
        totalCost: new Prisma.Decimal('7200.00'),
        createdById: vendorOwner1.id,
        items: {
          create: [
            {
              variantId: iphoneVariant.id,
              quantityOrdered: 10,
              quantityReceived: 0,
              unitCost: new Prisma.Decimal('720.00'),
            },
          ],
        },
      },
    });

    await prisma.inventoryLevel.updateMany({
      where: {
        variantId: iphoneVariant.id,
        warehouseId: demoMainWh.id,
      },
      data: { incoming: 10 },
    });
  }

  const riserVariant = variantBySku.get(`${nordicHome.id}:NA-RISER-WAL-46`);
  if (riserVariant) {
    await prisma.purchaseOrder.upsert({
      where: {
        vendorId_poNumber: { vendorId: nordicHome.id, poNumber: 'PO-NA-0001' },
      },
      update: {},
      create: {
        vendorId: nordicHome.id,
        supplierId: nordicSupplier.id,
        warehouseId: nordicMainWh.id,
        poNumber: 'PO-NA-0001',
        status: PurchaseOrderStatus.draft,
        notes: 'Upcoming walnut shelf production run',
        totalCost: new Prisma.Decimal('1480.00'),
        createdById: vendorOwner2.id,
        items: {
          create: [
            {
              variantId: riserVariant.id,
              quantityOrdered: 20,
              quantityReceived: 0,
              unitCost: new Prisma.Decimal('74.00'),
            },
          ],
        },
      },
    });
  }
  console.log('Seeded suppliers & sample purchase orders.');

  // ── 9. Coupons ───────────────────────────────────────────────────────────
  await prisma.coupon.upsert({
    where: { vendorId_code: { vendorId: demoStore.id, code: 'WELCOME10' } },
    update: {},
    create: {
      vendorId: demoStore.id,
      code: 'WELCOME10',
      type: CouponType.percentage,
      value: new Prisma.Decimal('10.00'),
      minSubtotal: new Prisma.Decimal('50.00'),
      maxUses: 100,
      isActive: true,
    },
  });

  await prisma.coupon.upsert({
    where: { vendorId_code: { vendorId: nordicHome.id, code: 'STUDIO20' } },
    update: {},
    create: {
      vendorId: nordicHome.id,
      code: 'STUDIO20',
      type: CouponType.fixed,
      value: new Prisma.Decimal('20.00'),
      minSubtotal: new Prisma.Decimal('120.00'),
      maxUses: 50,
      isActive: true,
    },
  });
  console.log('Seeded coupons.');

  // ── 10. Buyer Saved Addresses ────────────────────────────────────────────
  const existingAddress = await prisma.address.findFirst({
    where: { userId: buyer.id, label: 'Home' },
  });
  if (!existingAddress) {
    await prisma.address.create({
      data: {
        userId: buyer.id,
        label: 'Home',
        fullName: 'Jane Buyer',
        phone: '+1 555 0100',
        line1: '123 Main Street',
        city: 'Springfield',
        state: 'IL',
        postalCode: '62701',
        country: 'US',
        isDefault: true,
      },
    });
  }
  console.log('Seeded buyer address.');

  console.log('Seeded buyer address.');

  // ── 11. Realistic Historical Orders for ERP & Platform Analytics ─────────
  const existingOrderCount = await prisma.order.count();
  if (existingOrderCount === 0) {
    const buyerAddr = await prisma.address.findFirst({
      where: { userId: buyer.id },
    });
    const addrSnapshot = {
      fullName: buyerAddr?.fullName ?? 'Jane Buyer',
      phone: buyerAddr?.phone ?? '+1 555 0100',
      line1: buyerAddr?.line1 ?? '123 Main Street',
      city: buyerAddr?.city ?? 'Springfield',
      state: buyerAddr?.state ?? 'IL',
      postalCode: buyerAddr?.postalCode ?? '62701',
      country: buyerAddr?.country ?? 'US',
    };

    const skuPricing = new Map<string, { price: number; cost: number }>();
    for (const p of productsSpec) {
      for (const v of p.variants) {
        skuPricing.set(`${p.vendorId}:${v.sku}`, {
          price: Number(v.price),
          cost: Number(v.costPrice),
        });
      }
    }

    const sampleOrders: Array<{
      daysAgo: number;
      vendorId: string;
      warehouseId: string;
      shippingFee: number;
      status: OrderStatus;
      paymentStatus: PaymentStatus;
      items: Array<{ sku: string; qty: number }>;
    }> = [
      // Demo Store orders across the last 28 days
      {
        daysAgo: 27,
        vendorId: demoStore.id,
        warehouseId: demoMainWh.id,
        shippingFee: 4.99,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'IPHONE13-128-GREEN', qty: 1 },
          { sku: 'DOCK-GAN-SLV', qty: 1 },
        ],
      },
      {
        daysAgo: 24,
        vendorId: demoStore.id,
        warehouseId: demoMainWh.id,
        shippingFee: 4.99,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'PULSE-EAR-BLK', qty: 2 },
          { sku: 'TSHIRT-S-WHITE', qty: 3 },
        ],
      },
      {
        daysAgo: 21,
        vendorId: demoStore.id,
        warehouseId: demoWestWh.id,
        shippingFee: 4.99,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'PIXEL9P-256-OBS', qty: 1 },
          { sku: 'JACKET-M-SLATE', qty: 1 },
        ],
      },
      {
        daysAgo: 18,
        vendorId: demoStore.id,
        warehouseId: demoMainWh.id,
        shippingFee: 4.99,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'GAMEPAD-PRO-BLK', qty: 2 },
          { sku: 'HOODIE-M-CHAR', qty: 1 },
        ],
      },
      {
        daysAgo: 15,
        vendorId: demoStore.id,
        warehouseId: demoMainWh.id,
        shippingFee: 4.99,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'IPHONE13-256-PURPLE', qty: 1 },
          { sku: 'PULSE-EAR-BLK', qty: 1 },
        ],
      },
      {
        daysAgo: 12,
        vendorId: demoStore.id,
        warehouseId: demoWestWh.id,
        shippingFee: 4.99,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'SHIRT-M-WHITE', qty: 2 },
          { sku: 'HENLEY-L-OAT', qty: 2 },
        ],
      },
      {
        daysAgo: 10,
        vendorId: demoStore.id,
        warehouseId: demoMainWh.id,
        shippingFee: 4.99,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'PIXEL9P-512-POR', qty: 1 },
          { sku: 'DOCK-GAN-SLV', qty: 2 },
        ],
      },
      {
        daysAgo: 8,
        vendorId: demoStore.id,
        warehouseId: demoMainWh.id,
        shippingFee: 4.99,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'PS3-STANDARD', qty: 1 },
          { sku: 'GAMEPAD-PRO-BLK', qty: 2 },
        ],
      },
      {
        daysAgo: 6,
        vendorId: demoStore.id,
        warehouseId: demoWestWh.id,
        shippingFee: 4.99,
        status: OrderStatus.shipped,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'JACKET-L-SLATE', qty: 2 },
          { sku: 'HOODIE-M-CHAR', qty: 1 },
        ],
      },
      {
        daysAgo: 4,
        vendorId: demoStore.id,
        warehouseId: demoMainWh.id,
        shippingFee: 4.99,
        status: OrderStatus.shipped,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'IPHONE13-128-GREEN', qty: 1 },
          { sku: 'TSHIRT-M-WHITE', qty: 4 },
        ],
      },
      {
        daysAgo: 3,
        vendorId: demoStore.id,
        warehouseId: demoMainWh.id,
        shippingFee: 4.99,
        status: OrderStatus.packed,
        paymentStatus: PaymentStatus.paid,
        items: [{ sku: 'PULSE-EAR-BLK', qty: 3 }],
      },
      {
        daysAgo: 2,
        vendorId: demoStore.id,
        warehouseId: demoMainWh.id,
        shippingFee: 4.99,
        status: OrderStatus.processing,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'PIXEL9P-256-OBS', qty: 1 },
          { sku: 'DOCK-GAN-SLV', qty: 1 },
        ],
      },
      {
        daysAgo: 1,
        vendorId: demoStore.id,
        warehouseId: demoMainWh.id,
        shippingFee: 4.99,
        status: OrderStatus.confirmed,
        paymentStatus: PaymentStatus.pending,
        items: [
          { sku: 'GAMEPAD-PRO-BLK', qty: 1 },
          { sku: 'HENLEY-L-OAT', qty: 2 },
        ],
      },
      // Nordic Atelier orders across the last 26 days
      {
        daysAgo: 26,
        vendorId: nordicHome.id,
        warehouseId: nordicMainWh.id,
        shippingFee: 6.5,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'NA-RISER-WAL-46', qty: 1 },
          { sku: 'NA-MAT-LG-ANTH', qty: 1 },
        ],
      },
      {
        daysAgo: 20,
        vendorId: nordicHome.id,
        warehouseId: nordicMainWh.id,
        shippingFee: 6.5,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'NA-SPK-BIRCH', qty: 1 },
          { sku: 'NA-LSTAND-SLV', qty: 2 },
        ],
      },
      {
        daysAgo: 14,
        vendorId: nordicHome.id,
        warehouseId: nordicEastWh.id,
        shippingFee: 6.5,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'NA-KB75-GRAPH', qty: 2 },
          { sku: 'NA-LAMP-MATBLK', qty: 1 },
        ],
      },
      {
        daysAgo: 9,
        vendorId: nordicHome.id,
        warehouseId: nordicMainWh.id,
        shippingFee: 6.5,
        status: OrderStatus.delivered,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'NA-HP-REF-SLV', qty: 1 },
          { sku: 'NA-BAR-PRO-BLK', qty: 1 },
        ],
      },
      {
        daysAgo: 5,
        vendorId: nordicHome.id,
        warehouseId: nordicMainWh.id,
        shippingFee: 6.5,
        status: OrderStatus.shipped,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'NA-RISER-OAK-46', qty: 1 },
          { sku: 'NA-GLOBE-TRAV', qty: 1 },
        ],
      },
      {
        daysAgo: 2,
        vendorId: nordicHome.id,
        warehouseId: nordicMainWh.id,
        shippingFee: 6.5,
        status: OrderStatus.processing,
        paymentStatus: PaymentStatus.paid,
        items: [
          { sku: 'NA-LSTAND-SLV', qty: 2 },
          { sku: 'NA-TRAY-OAK', qty: 2 },
        ],
      },
    ];

    const nowMs = Date.now();
    for (const ord of sampleOrders) {
      const createdAt = new Date(nowMs - ord.daysAgo * 24 * 60 * 60 * 1000);
      const resolvedItems = ord.items
        .map((it) => {
          const ref = variantBySku.get(`${ord.vendorId}:${it.sku}`);
          const pricing = skuPricing.get(`${ord.vendorId}:${it.sku}`);
          if (!ref || !pricing) return null;
          return {
            productVariantId: ref.id,
            warehouseId: ord.warehouseId,
            quantity: it.qty,
            unitPriceAtPurchase: new Prisma.Decimal(pricing.price.toFixed(2)),
            unitCostAtPurchase: new Prisma.Decimal(pricing.cost.toFixed(2)),
            lineSubtotal: pricing.price * it.qty,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (resolvedItems.length === 0) continue;
      const subtotalNum = resolvedItems.reduce(
        (sum, it) => sum + it.lineSubtotal,
        0,
      );
      const totalNum = subtotalNum + ord.shippingFee;

      const session = await prisma.checkoutSession.create({
        data: {
          userId: buyer.id,
          addressId: buyerAddr?.id ?? null,
          paymentMethod: PaymentMethod.cod,
          shippingAddressSnapshot: addrSnapshot,
          createdAt,
        },
      });

      await prisma.order.create({
        data: {
          checkoutSessionId: session.id,
          vendorId: ord.vendorId,
          userId: buyer.id,
          status: ord.status,
          paymentMethod: PaymentMethod.cod,
          paymentStatus: ord.paymentStatus,
          subtotal: new Prisma.Decimal(subtotalNum.toFixed(2)),
          shippingFee: new Prisma.Decimal(ord.shippingFee.toFixed(2)),
          discountAmount: new Prisma.Decimal('0.00'),
          total: new Prisma.Decimal(totalNum.toFixed(2)),
          shippingAddressSnapshot: addrSnapshot,
          createdAt,
          updatedAt: createdAt,
          items: {
            create: resolvedItems.map((it) => ({
              productVariantId: it.productVariantId,
              warehouseId: it.warehouseId,
              quantity: it.quantity,
              unitPriceAtPurchase: it.unitPriceAtPurchase,
              unitCostAtPurchase: it.unitCostAtPurchase,
            })),
          },
          statusHistory: {
            create: [{ status: ord.status, changedAt: createdAt }],
          },
        },
      });
    }
    console.log(`Seeded ${sampleOrders.length} realistic historical orders.`);
  }

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
