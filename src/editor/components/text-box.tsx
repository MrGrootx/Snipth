import type { KeyboardEvent } from "react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useEditor, useEditorStore } from "../editor-store";
import { metrics, TEXT_FONT_FAMILY, TEXT_LINE_HEIGHT } from "../shapes";

export function TextBox() {
  const { t } = useTranslation();
  const store = useEditorStore();
  const draft = useEditor((state) => state.textDraft);
  const brush = useEditor((state) => state.brush);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const isOpen = draft !== null;

  useEffect(() => {
    if (isOpen) {
      fieldRef.current?.focus();
    }
  }, [isOpen]);

  if (!draft) {
    return null;
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      store.cancelText();
    } else if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      store.commitText();
    }
  };

  const color = draft.edit?.color ?? brush.color;
  const fontSize = metrics.fontSize(draft.edit?.size ?? brush.size);

  return (
    <textarea
      aria-label={t("editor.textLabel")}
      className="outline-primary absolute m-0 resize-none overflow-hidden border-0 bg-transparent p-0 whitespace-pre outline-1 outline-dashed placeholder:text-white/40"
      onBlur={() => store.commitText()}
      onChange={(event) => store.setTextValue(event.target.value)}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => event.stopPropagation()}
      placeholder={t("editor.textPlaceholder")}
      ref={fieldRef}
      rows={1}
      spellCheck={false}
      style={{
        caretColor: color,
        color,
        fieldSizing: "content",
        font: `600 ${fontSize}px ${TEXT_FONT_FAMILY}`,
        left: draft.at.x,
        lineHeight: TEXT_LINE_HEIGHT,
        minWidth: fontSize,
        top: draft.at.y,
      }}
      value={draft.value}
    />
  );
}
