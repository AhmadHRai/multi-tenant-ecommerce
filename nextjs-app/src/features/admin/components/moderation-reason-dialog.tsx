'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';

import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';

interface ModerationReasonDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly confirmVariant?: 'default' | 'destructive';
  readonly reasonLabel?: string;
  readonly reasonPlaceholder?: string;
  readonly required?: boolean;
  readonly presets?: readonly string[];
  readonly warningBanner?: string | null;
  readonly isPending?: boolean;
  readonly onConfirm: (reason: string) => Promise<boolean> | boolean;
}

export function ModerationReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  confirmVariant = 'destructive',
  reasonLabel = 'Moderation Reason',
  reasonPlaceholder = 'Explain why this action is being taken...',
  required = false,
  presets = [],
  warningBanner,
  isPending = false,
  onConfirm,
}: ModerationReasonDialogProps) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (!open) {
      setReason('');
      setTouched(false);
      setIsSubmitting(false);
    }
  }

  const busy = isPending || isSubmitting;
  const trimmed = reason.trim();
  const isMissingRequired = required && trimmed.length === 0;

  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen && busy) return;
    if (!nextOpen) {
      setReason('');
      setTouched(false);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setTouched(true);
    if (isMissingRequired || busy) return;
    setIsSubmitting(true);
    try {
      const ok = await onConfirm(trimmed);
      if (ok) {
        setReason('');
        setTouched(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {warningBanner ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-foreground"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{warningBanner}</span>
            </div>
          ) : null}

          {presets.length > 0 ? (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Quick reasons
              </span>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    disabled={busy}
                    variant={trimmed === preset ? 'secondary' : 'outline'}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => {
                      setReason(preset);
                      setTouched(false);
                    }}
                  >
                    {preset}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="moderation-reason-input">
              {reasonLabel}
              {required ? ' *' : ' (optional)'}
            </Label>
            <Textarea
              id="moderation-reason-input"
              value={reason}
              disabled={busy}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              rows={3}
              maxLength={500}
            />
            {touched && isMissingRequired ? (
              <p className="text-xs text-destructive">
                Please provide a reason before continuing.
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={confirmVariant}
              disabled={busy || (touched && isMissingRequired)}
            >
              {busy ? 'Working...' : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
