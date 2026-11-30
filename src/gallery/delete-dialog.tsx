import { Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface DeleteDialogProps {
  names: readonly string[];
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirms moving screenshots to the Recycle Bin / Trash. */
export function DeleteDialog({
  names,
  onCancel,
  onConfirm,
}: DeleteDialogProps) {
  const count = names.length;
  const what =
    count === 1 ? `“${names[0]}”` : `${count.toLocaleString()} screenshots`;

  return (
    <AlertDialog onOpenChange={(open) => !open && onCancel()} open={count > 0}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Move {what} to the trash?</AlertDialogTitle>
          <AlertDialogDescription>
            You can restore {count === 1 ? "it" : "them"} from the Recycle Bin
            (Windows) or Trash (macOS).
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} variant="destructive">
            <Trash2 />
            Move to trash
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
