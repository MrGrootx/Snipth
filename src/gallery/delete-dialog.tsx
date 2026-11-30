import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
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
import { usePlatformLabels } from "@/hooks/use-platform";

interface DeleteDialogProps {
  names: readonly string[];
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteDialog({
  names,
  onCancel,
  onConfirm,
}: DeleteDialogProps) {
  const { t } = useTranslation();
  const { trash } = usePlatformLabels();
  // Callers clear `names` to close the dialog; keep showing the last list
  // during the closing animation instead of "Move 0 screenshots…".
  const [shown, setShown] = useState(names);
  if (names.length > 0 && names !== shown) {
    setShown(names);
  }
  const count = shown.length;

  return (
    <AlertDialog
      onOpenChange={(open) => !open && onCancel()}
      open={names.length > 0}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("deleteDialog.title", { count, name: shown[0], trash })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("deleteDialog.description", { count, trash })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} variant="destructive">
            <Trash2 />
            {t("recent.delete", { trash })}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
