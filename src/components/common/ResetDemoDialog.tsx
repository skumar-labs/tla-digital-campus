import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/dialog';
import { useCampusService } from '@/store/hooks';

/** Confirmed reset: replaces every record and activity with a fresh seed and restores default personas. */
export function ResetDemoDialog({
  triggerLabel = 'Reset demo data',
  variant = 'secondary',
  size,
  className,
}: {
  triggerLabel?: string;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
}) {
  const service = useCampusService();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleReset() {
    if (resetting) return;
    setResetting(true);
    try {
      const result = await service.resetDemo();
      if (result.ok) {
        toast.success(result.value.message, {
          description: 'Fresh fictional data was generated around today’s date.',
        });
        setOpen(false);
        navigate('/', { replace: true });
      } else {
        toast.error(result.error.message);
      }
    } catch (thrown) {
      toast.error(thrown instanceof Error ? thrown.message : 'The demo data could not be reset.');
    } finally {
      setResetting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant={variant} size={size} className={className}>
          <RotateCcw aria-hidden />
          {triggerLabel}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>Reset all demo data?</AlertDialogTitle>
        <AlertDialogDescription>
          This removes every change made in this browser (students, classes, requests, homework, payments,
          notifications and activity) and reloads the original fictional data around today’s date. Personas
          return to their defaults. This cannot be undone.
        </AlertDialogDescription>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AlertDialogCancel>Keep my changes</AlertDialogCancel>
          <AlertDialogAction
            destructive
            disabled={resetting}
            onClick={(event) => {
              event.preventDefault();
              void handleReset();
            }}
          >
            Reset demo data
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
