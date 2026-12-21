import { PackageCheck, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';

const VALUE_PROPS = [
  {
    icon: ShoppingBag,
    title: 'One Unified Cart',
    description: 'Combine items from multiple independent vendors into a single checkout.',
  },
  {
    icon: PackageCheck,
    title: 'Live Warehouse Stock',
    description: 'Inventory is verified in real time and reserved atomically at purchase.',
  },
  {
    icon: Truck,
    title: 'Tracked Fulfillment',
    description: 'Every vendor order ships with carrier tracking and status milestones.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Reviews Only',
    description: 'Ratings come strictly from buyers with confirmed order items.',
  },
] as const;

export function ValuePropsBar() {
  return (
    <section
      aria-label="Marketplace guarantees"
      className="border-t border-border bg-card"
    >
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {VALUE_PROPS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
