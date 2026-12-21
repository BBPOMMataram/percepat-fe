"use client";

import type { TmsDetailField, TmsDetailListRow, TmsDetailValue } from "../services/rhpkApiService";

/**
 * Satu isian rincian TMS/TMK sesuai definisi dari server (config siproval.tms_detail):
 * teks (satu baris / multiline), pilihan ("select"), atau daftar baris ("list", mis. temuan pada label).
 * Mode baca (editable=false) menampilkan nilainya saja.
 */

type Props = {
  field: TmsDetailField;
  value: TmsDetailValue | undefined;
  editable: boolean;
  onChange: (value: TmsDetailValue) => void;
};

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#005baa] focus:outline-none";

export const emptyListRow = (fields: TmsDetailField[] = []): TmsDetailListRow =>
  Object.fromEntries(fields.map((f) => [f.key, ""]));

/** Nilai kosong untuk satu isian: daftar berisi satu baris kosong, selain itu teks kosong */
export const emptyFieldValue = (field: TmsDetailField): TmsDetailValue =>
  field.type === "list" ? [emptyListRow(field.item_fields)] : "";

const asText = (value: TmsDetailValue | undefined) => (typeof value === "string" ? value : "");
const asList = (value: TmsDetailValue | undefined) => (Array.isArray(value) ? value : []);

function FieldLabel({ field }: { field: TmsDetailField }) {
  return (
    <span className="mb-1 block text-sm font-semibold text-slate-800">
      {field.label}
      {field.required && <span className="text-red-600"> *</span>}
    </span>
  );
}

function TextInput({ field, value, editable, onChange }: Props) {
  const text = asText(value);
  if (!editable) {
    return <span className="block min-h-[1.5rem] whitespace-pre-wrap text-sm text-slate-800">{text || "-"}</span>;
  }
  if (field.type === "select") {
    return (
      <select value={text} onChange={(e) => onChange(e.target.value)} className={`${inputClass} h-11 bg-white`}>
        <option value="">Pilih…</option>
        {(field.options || []).map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  }
  return field.multiline ? (
    <textarea
      value={text}
      onChange={(e) => onChange(e.target.value)}
      rows={2}
      maxLength={field.max}
      placeholder={field.placeholder}
      className={`${inputClass} py-2`}
    />
  ) : (
    <input
      value={text}
      onChange={(e) => onChange(e.target.value)}
      maxLength={field.max}
      placeholder={field.placeholder}
      className={`${inputClass} h-11`}
    />
  );
}

function ListInput({ field, value, editable, onChange }: Props) {
  const rows = asList(value);
  const subFields = field.item_fields || [];
  const itemLabel = field.item_label || "Baris";
  const canAdd = !field.max_items || rows.length < field.max_items;

  const update = (index: number, key: string, next: string) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, [key]: next } : r)));

  if (!editable && rows.length === 0) {
    return <span className="block text-sm text-slate-800">-</span>;
  }

  return (
    <div className="space-y-3">
      {field.help && editable && <p className="text-xs text-slate-600">{field.help}</p>}
      {rows.map((row, i) => (
        <div key={i} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
              {itemLabel} {i + 1}
            </span>
            {editable && (
              <button
                type="button"
                onClick={() => onChange(rows.filter((_, idx) => idx !== i))}
                className="text-xs font-semibold text-red-700 hover:underline"
              >
                Hapus
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {subFields.map((sf) => (
              <label key={sf.key} className={`block ${sf.multiline ? "sm:col-span-2" : ""}`}>
                <FieldLabel field={sf} />
                <TextInput field={sf} value={row[sf.key]} editable={editable} onChange={(v) => update(i, sf.key, asText(v))} />
              </label>
            ))}
          </div>
        </div>
      ))}
      {editable && canAdd && (
        <button
          type="button"
          onClick={() => onChange([...rows, emptyListRow(subFields)])}
          className="h-10 w-full rounded-lg border border-dashed border-[#005baa] text-sm font-semibold text-[#005baa] hover:bg-[#005baa]/5"
        >
          + Tambah {itemLabel.toLowerCase()}
        </button>
      )}
    </div>
  );
}

export default function TmsDetailFieldInput(props: Props) {
  const { field } = props;
  if (field.type === "list") {
    return (
      <div className="sm:col-span-2">
        <FieldLabel field={field} />
        <ListInput {...props} />
      </div>
    );
  }
  return (
    <label className={`block ${field.multiline ? "sm:col-span-2" : ""}`}>
      <FieldLabel field={field} />
      <TextInput {...props} />
    </label>
  );
}
