import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import { useEffect } from "react";
import {
  Bold, Italic, UnderlineIcon, Strikethrough,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Undo, Redo, Minus,
} from "lucide-react";

interface Props {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
}

const ToolBtn = ({ onClick, active, title, children }: { onClick: () => void; active?: boolean; title: string; children: React.ReactNode }) => (
  <button
    type="button"
    onMouseDown={e => { e.preventDefault(); onClick(); }}
    title={title}
    className={`p-1.5 rounded transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
  >
    {children}
  </button>
);

const Divider = () => <div className="w-px h-5 bg-border mx-0.5" />;

export default function RichTextEditor({ value, onChange, placeholder, minHeight = 200 }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextStyle,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: value || "",
    onUpdate({ editor }) { onChange(editor.getHTML()); },
    editorProps: {
      attributes: {
        class: "prose prose-sm max-w-none focus:outline-none px-4 py-3",
        style: `min-height: ${minHeight}px`,
      },
    },
  });

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const currentHTML = editor.getHTML();
    if (currentHTML !== value) {
      editor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [value]);

  if (!editor) return null;

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-background focus-within:ring-2 focus-within:ring-primary/30">
      {/* Toolbar */}
      <div className="flex items-center flex-wrap gap-0.5 px-2 py-1.5 border-b border-border bg-muted/40">
        {/* Undo/Redo */}
        <ToolBtn title="Отменить" onClick={() => editor.chain().focus().undo().run()}><Undo size={14} /></ToolBtn>
        <ToolBtn title="Повторить" onClick={() => editor.chain().focus().redo().run()}><Redo size={14} /></ToolBtn>
        <Divider />

        {/* Headings */}
        <select
          onMouseDown={e => e.preventDefault()}
          onChange={e => {
            const v = e.target.value;
            if (v === "p") editor.chain().focus().setParagraph().run();
            else if (v === "h1") editor.chain().focus().toggleHeading({ level: 1 }).run();
            else if (v === "h2") editor.chain().focus().toggleHeading({ level: 2 }).run();
            else if (v === "h3") editor.chain().focus().toggleHeading({ level: 3 }).run();
          }}
          value={
            editor.isActive("heading", { level: 1 }) ? "h1" :
            editor.isActive("heading", { level: 2 }) ? "h2" :
            editor.isActive("heading", { level: 3 }) ? "h3" : "p"
          }
          className="text-xs px-1.5 py-1 border border-border rounded bg-background hover:bg-muted cursor-pointer"
        >
          <option value="p">Абзац</option>
          <option value="h1">Заголовок 1</option>
          <option value="h2">Заголовок 2</option>
          <option value="h3">Заголовок 3</option>
        </select>
        <Divider />

        {/* Text style */}
        <ToolBtn title="Жирный (Ctrl+B)" onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive("bold")}><Bold size={14} /></ToolBtn>
        <ToolBtn title="Курсив (Ctrl+I)" onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive("italic")}><Italic size={14} /></ToolBtn>
        <ToolBtn title="Подчёркнутый (Ctrl+U)" onClick={() => editor.chain().focus().toggleUnderline().run()} active={editor.isActive("underline")}><UnderlineIcon size={14} /></ToolBtn>
        <ToolBtn title="Зачёркнутый" onClick={() => editor.chain().focus().toggleStrike().run()} active={editor.isActive("strike")}><Strikethrough size={14} /></ToolBtn>
        <Divider />

        {/* Alignment */}
        <ToolBtn title="По левому краю" onClick={() => editor.chain().focus().setTextAlign("left").run()} active={editor.isActive({ textAlign: "left" })}><AlignLeft size={14} /></ToolBtn>
        <ToolBtn title="По центру" onClick={() => editor.chain().focus().setTextAlign("center").run()} active={editor.isActive({ textAlign: "center" })}><AlignCenter size={14} /></ToolBtn>
        <ToolBtn title="По правому краю" onClick={() => editor.chain().focus().setTextAlign("right").run()} active={editor.isActive({ textAlign: "right" })}><AlignRight size={14} /></ToolBtn>
        <ToolBtn title="По ширине" onClick={() => editor.chain().focus().setTextAlign("justify").run()} active={editor.isActive({ textAlign: "justify" })}><AlignJustify size={14} /></ToolBtn>
        <Divider />

        {/* Lists */}
        <ToolBtn title="Маркированный список" onClick={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive("bulletList")}><List size={14} /></ToolBtn>
        <ToolBtn title="Нумерованный список" onClick={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive("orderedList")}><ListOrdered size={14} /></ToolBtn>
        <Divider />

        {/* Misc */}
        <ToolBtn title="Горизонтальная линия" onClick={() => editor.chain().focus().setHorizontalRule().run()}><Minus size={14} /></ToolBtn>
        <ToolBtn title="Очистить форматирование" onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}>
          <span className="text-xs font-bold">A</span>
        </ToolBtn>
      </div>

      {/* Content area */}
      <div className="relative">
        {!editor.getText() && placeholder && (
          <div className="absolute top-3 left-4 text-muted-foreground text-sm pointer-events-none select-none">{placeholder}</div>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
