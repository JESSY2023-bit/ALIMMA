import { useEffect, useRef } from "react";
import { Icon } from "../ui";
import { sanitizeHtml } from "../../utils/adminUtils";

const TOOLS = [
  { cmd: "bold", icon: "format_bold", label: "Gras" },
  { cmd: "italic", icon: "format_italic", label: "Italique" },
  { cmd: "h2", icon: "title", label: "Titre de section" },
  { cmd: "insertUnorderedList", icon: "format_list_bulleted", label: "Liste à puces" },
  { cmd: "insertOrderedList", icon: "format_list_numbered", label: "Liste numérotée" },
  { cmd: "link", icon: "link", label: "Insérer un lien" },
  { cmd: "undo", icon: "undo", label: "Annuler" },
  { cmd: "redo", icon: "redo", label: "Rétablir" },
];

/**
 * Éditeur de texte riche léger (contentEditable). value / onChange : HTML assaini.
 * ⚠️ Assainissez aussi le HTML côté serveur et à l’affichage public.
 */
export default function RichTextEditor({ value, onChange, label = "Contenu du document" }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (el && sanitizeHtml(el.innerHTML) !== value) el.innerHTML = sanitizeHtml(value);
  }, [value]);

  const run = (cmd) => {
    ref.current?.focus();
    if (cmd === "h2") {
      const isH2 = document.queryCommandValue("formatBlock").toLowerCase() === "h2";
      document.execCommand("formatBlock", false, isH2 ? "p" : "h2");
    } else if (cmd === "link") {
      const url = window.prompt("Adresse du lien (https://…)");
      if (url && /^(https?:\/\/|mailto:|\/)/i.test(url.trim())) document.execCommand("createLink", false, url.trim());
    } else document.execCommand(cmd, false);
    onChange(sanitizeHtml(ref.current.innerHTML));
  };

  return (
    <div className="adm-editor">
      <div className="adm-editor__bar" role="toolbar" aria-label="Mise en forme">
        {TOOLS.map((t) => (
          <button key={t.cmd} type="button" aria-label={t.label} title={t.label} onMouseDown={(e) => e.preventDefault()} onClick={() => run(t.cmd)}>
            <Icon name={t.icon} size={20} />
          </button>
        ))}
      </div>
      <div ref={ref} className="adm-editor__area" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={label}
        onInput={() => onChange(sanitizeHtml(ref.current.innerHTML))} />
    </div>
  );
}
