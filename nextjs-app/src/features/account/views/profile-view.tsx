import Link from 'next/link';
import {
  Bell,
  ChevronRight,
  Heart,
  Mail,
  MapPin,
  Package,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';

import type { SessionUser } from '@/shared/auth/session';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { PageHeader } from '@/shared/ui/page-header';

export interface ProfileViewProps {
  readonly user: SessionUser;
  readonly ordersCount: number;
  readonly addressesCount: number;
  readonly unreadNotifications: number;
}

function formatRoleLabel(role: string): string {
  return role
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function ProfileView({
  user,
  ordersCount,
  addressesCount,
  unreadNotifications,
}: ProfileViewProps) {
  const quickLinks = [
    {
      href: '/account/orders',
      title: 'Orders & Returns',
      description: `${ordersCount} ${ordersCount === 1 ? 'order' : 'orders'} placed`,
      icon: Package,
    },
    {
      href: '/account/addresses',
      title: 'Saved Addresses',
      description: `${addressesCount} ${addressesCount === 1 ? 'address' : 'addresses'} saved`,
      icon: MapPin,
    },
    {
      href: '/account/notifications',
      title: 'Notifications',
      description:
        unreadNotifications > 0
          ? `${unreadNotifications} unread`
          : 'All caught up',
      icon: Bell,
    },
    {
      href: '/account/wishlist',
      title: 'Wishlist',
      description: 'Manage your saved items',
      icon: Heart,
    },
    {
      href: '/account/become-vendor',
      title: 'Sell on MTEcom',
      description: 'Apply or check your vendor status',
      icon: Store,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personal Information"
        description="Manage your buyer account details and jump to your orders, addresses, and notifications."
      />

      <Card className="rounded-2xl border-border bg-card">
        <CardHeader className="border-b border-border/60 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="size-4 text-primary" />
              Account Details
            </CardTitle>
            <Badge variant="secondary" className="gap-1.5 font-medium">
              <ShieldCheck className="size-3.5 text-primary" />
              {formatRoleLabel(user.platformRole)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-5 pt-5 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
              Full Name
            </p>
            <p className="text-sm font-semibold text-foreground">
              {user.name || 'Not set'}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
              Email Address
            </p>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Mail className="size-3.5 text-muted-foreground" />
              {user.email}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
              Account Role
            </p>
            <p className="text-sm font-medium text-foreground">
              {formatRoleLabel(user.platformRole)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
              Member ID
            </p>
            <p className="font-mono text-xs text-muted-foreground">{user.id}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group flex items-center justify-between rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/30"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground group-hover:text-primary">
                    {item.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </div>
              <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
