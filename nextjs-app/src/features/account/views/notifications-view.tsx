'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Bell, Check, CheckCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/features/account/actions';
import type { NotificationItem } from '@/features/account/types';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageHeader } from '@/shared/ui/page-header';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';

export interface NotificationsViewProps {
  readonly initialNotifications: readonly NotificationItem[];
}

function formatNotificationType(type: string): string {
  return type
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function NotificationsView({
  initialNotifications,
}: NotificationsViewProps) {
  const router = useRouter();
  const [prevInitialNotifications, setPrevInitialNotifications] =
    useState<readonly NotificationItem[]>(initialNotifications);
  const [notifications, setNotifications] =
    useState<readonly NotificationItem[]>(initialNotifications);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [isMarkingAll, startMarkAll] = useTransition();

  if (initialNotifications !== prevInitialNotifications) {
    setPrevInitialNotifications(initialNotifications);
    setNotifications(initialNotifications);
  }

  const unreadItems = notifications.filter((item) => !item.readAt);
  const visibleItems =
    filter === 'unread' ? unreadItems : notifications;

  async function handleMarkRead(id: string) {
    setMarkingId(id);
    try {
      const result = await markNotificationReadAction(id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const now = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, readAt: now } : item))
      );
      router.refresh();
    } finally {
      setMarkingId(null);
    }
  }

  function handleMarkAllRead() {
    const ids = unreadItems.map((item) => item.id);
    if (ids.length === 0) return;

    startMarkAll(async () => {
      const result = await markAllNotificationsReadAction(ids);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const succeededSet = new Set(result.data.succeededIds);
      const now = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((item) =>
          succeededSet.has(item.id) ? { ...item, readAt: now } : item
        )
      );
      if (succeededSet.size < ids.length) {
        toast.warning(
          `Marked ${succeededSet.size} of ${ids.length} notifications as read.`
        );
      } else {
        toast.success('All notifications marked as read.');
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Stay up to date on your orders, shipments, returns, and account activity."
        actions={
          unreadItems.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isMarkingAll}
              onClick={handleMarkAllRead}
              className="gap-1.5"
            >
              {isMarkingAll ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCheck className="size-4" />
              )}
              <span>Mark all read</span>
            </Button>
          ) : null
        }
      />

      <Tabs
        value={filter}
        onValueChange={(value) =>
          setFilter(value === 'unread' ? 'unread' : 'all')
        }
      >
        <TabsList>
          <TabsTrigger value="all">
            All ({notifications.length})
          </TabsTrigger>
          <TabsTrigger value="unread">
            Unread ({unreadItems.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {visibleItems.length === 0 ? (
        <EmptyState
          icon={<Bell className="size-6" />}
          title={
            filter === 'unread'
              ? 'No unread notifications'
              : 'No notifications yet'
          }
          description={
            filter === 'unread'
              ? 'You are all caught up! Switch to All to review earlier updates.'
              : 'Order confirmations, shipping updates, and return decisions will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const isUnread = !item.readAt;
            const isMarking = markingId === item.id;
            const safeLink =
              item.link &&
              item.link.startsWith('/') &&
              !item.link.startsWith('//') &&
              !item.link.startsWith('/\\')
                ? item.link
                : null;

            return (
              <article
                key={item.id}
                className={cn(
                  'flex flex-col gap-3 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-start sm:justify-between',
                  isUnread
                    ? 'border-primary/30 bg-primary/5'
                    : 'border-border bg-card'
                )}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {isUnread ? (
                      <span
                        className="size-2 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                    ) : null}
                    <Badge variant="outline" className="text-[11px]">
                      {formatNotificationType(item.type)}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatTimestamp(item.createdAt)}
                    </span>
                  </div>

                  <p className="text-sm font-medium text-foreground">
                    {item.message}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {safeLink ? (
                    <Button asChild variant="outline" size="sm" className="gap-1.5">
                      <Link href={safeLink}>
                        <span>View</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  ) : null}

                  {isUnread ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isMarking}
                      onClick={() => void handleMarkRead(item.id)}
                      className="gap-1.5 text-xs"
                    >
                      {isMarking ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Check className="size-3.5" />
                      )}
                      <span>Mark read</span>
                    </Button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
