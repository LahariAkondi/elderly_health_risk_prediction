import { forwardRef, useId, useState } from "react";
import { Check, ChevronDown, Plus, X } from "lucide-react";

const INPUT =
  "h-10 w-full rounded-control border bg-surface px-3 text-[14px] text-ink transition-[border-color,box-shadow] duration-150 " +
  "placeholder:text-ink-3 hover:border-line-strong focus:outline-none focus:ring-3 disabled:bg-sunken disabled:text-ink-3";
const INPUT_OK = "border-line focus:border-brand focus:ring-brand/15";
const INPUT_ERR = "border-risk-high/70 focus:border-risk-high focus:ring-risk-high/15";

/**
 * Label + control + hint + error. `children` is a render function receiving the
 * aria props the control must spread, so every input is labelled and described.
 */
export function Field({ label, hint, error, optional, className = "", children, as = "div" }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errId = `${id}-err`;
  const describedBy = [hint && hintId, error && errId].filter(Boolean).join(" ") || undefined;
  const Tag = as;
  const isGroup = as === "fieldset";

  return (
    <Tag className={`min-w-0 ${className}`}>
      {isGroup ? (
        <legend className="mb-1.5 text-[13px] font-medium text-ink">
          {label}
          {optional && <span className="ml-1 font-normal text-ink-3">(optional)</span>}
        </legend>
      ) : (
        <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-ink">
          {label}
          {optional && <span className="ml-1 font-normal text-ink-3">(optional)</span>}
        </label>
      )}
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-[12.5px] text-ink-3">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="mt-1.5 text-[12.5px] font-medium text-risk-high-ink">
          {error}
        </p>
      )}
    </Tag>
  );
}

export const TextInput = forwardRef(function TextInput({ suffix, invalid, className = "", ...rest }, ref) {
  const bad = invalid ?? rest["aria-invalid"];
  return (
    <div className="relative">
      <input
        ref={ref}
        className={`${INPUT} ${bad ? INPUT_ERR : INPUT_OK} ${suffix ? "pr-16" : ""} ${className}`}
        {...rest}
      />
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[13px] text-ink-3">{suffix}</span>
      )}
    </div>
  );
});

export const Select = forwardRef(function Select({ options, placeholder, className = "", ...rest }, ref) {
  const bad = rest["aria-invalid"];
  return (
    <div className="relative">
      <select
        ref={ref}
        className={`${INPUT} ${bad ? INPUT_ERR : INPUT_OK} appearance-none pr-9 ${rest.value === "" ? "text-ink-3" : ""} ${className}`}
        {...rest}
      >
        {placeholder != null && (
          <option value="" disabled={rest.required}>
            {placeholder}
          </option>
        )}
        {options.map((o) => {
          const value = typeof o === "string" ? o : o.value;
          const label = typeof o === "string" ? o : o.label ?? o.value;
          return (
            <option key={value} value={value} className="text-ink">
              {label}
            </option>
          );
        })}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
    </div>
  );
});

export const Textarea = forwardRef(function Textarea({ className = "", ...rest }, ref) {
  const bad = rest["aria-invalid"];
  return (
    <textarea
      ref={ref}
      className={`${INPUT} ${bad ? INPUT_ERR : INPUT_OK} h-auto min-h-[92px] resize-y py-2.5 leading-relaxed ${className}`}
      {...rest}
    />
  );
});

/**
 * Single-choice radio cards. `options`: [{ value, label?, hint? }].
 * Rendered inside a <Field as="fieldset">; `name` groups the radios.
 */
export function ChoiceGroup({ name, options, value, onChange, onBlur, columns = 3, invalid, describedBy }) {
  const cols = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-2 sm:grid-cols-4" }[columns];
  return (
    <div className={`grid gap-2 ${cols}`} role="radiogroup" aria-describedby={describedBy} aria-invalid={invalid || undefined}>
      {options.map((o) => {
        const checked = value === o.value;
        return (
          <label
            key={o.value}
            className={`relative flex cursor-pointer flex-col rounded-control border px-3 py-2.5 transition-[border-color,background-color,box-shadow] duration-150 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-brand/20 ${
              checked
                ? "border-brand bg-brand-soft/60 ring-1 ring-brand"
                : invalid
                  ? "border-risk-high/60 bg-surface hover:border-risk-high"
                  : "border-line bg-surface hover:border-line-strong"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={checked}
              onChange={() => onChange(o.value)}
              onBlur={onBlur}
              className="sr-only"
            />
            <span className="flex items-center justify-between gap-2">
              <span className={`text-[13.5px] font-medium ${checked ? "text-brand-ink" : "text-ink"}`}>{o.label ?? o.value}</span>
              {checked && <Check className="size-4 shrink-0 text-brand" aria-hidden="true" />}
            </span>
            {o.hint && <span className="mt-0.5 text-[12px] leading-snug text-ink-3">{o.hint}</span>}
          </label>
        );
      })}
    </div>
  );
}

/** Accessible on/off switch with a visible label and description. */
export function Switch({ checked, onChange, label, description }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 rounded-control border border-line bg-surface px-3.5 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-[13.5px] font-medium text-ink">
          {label}
        </label>
        {description && <p className="mt-0.5 text-[12.5px] text-ink-3">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition-colors duration-150 ${checked ? "bg-brand" : "bg-line-strong"}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? "translate-x-4" : ""
          }`}
        />
      </button>
    </div>
  );
}

/**
 * Free-text tag list (e.g. medications). `onChange` receives an updater function (cur => next). Enter or comma adds; Backspace on an
 * empty input removes the last tag. Duplicates (case-insensitive) are ignored.
 */
export function TagInput({ id, values, onChange, placeholder, suggestions = [], maxLength = 60, ...aria }) {
  const [draft, setDraft] = useState("");
  const listId = `${id}-suggestions`;

  function add(raw) {
    const v = raw.trim().replace(/\s+/g, " ").slice(0, maxLength);
    if (!v) return;
    onChange((cur) => (cur.some((x) => x.toLowerCase() === v.toLowerCase()) ? cur : [...cur, v]));
    setDraft("");
  }

  return (
    <div
      className={`flex min-h-10 flex-wrap items-center gap-1.5 rounded-control border bg-surface px-2 py-1.5 transition-[border-color,box-shadow] duration-150 focus-within:ring-3 ${
        aria["aria-invalid"] ? INPUT_ERR : `${INPUT_OK} focus-within:border-brand focus-within:ring-brand/15 hover:border-line-strong`
      }`}
    >
      {values.map((v) => (
        <span key={v} className="inline-flex h-7 items-center gap-1 rounded-[6px] bg-sunken pr-1 pl-2 text-[13px] text-ink ring-1 ring-line">
          {v}
          <button
            type="button"
            onClick={() => onChange((cur) => cur.filter((x) => x !== v))}
            className="grid size-5 place-items-center rounded text-ink-3 hover:bg-line hover:text-ink"
            aria-label={`Remove ${v}`}
          >
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      <input
        id={id}
        list={suggestions.length ? listId : undefined}
        value={draft}
        onChange={(e) => {
          const v = e.target.value;
          if (v.endsWith(",")) add(v.slice(0, -1));
          else setDraft(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && values.length) {
            onChange((cur) => cur.slice(0, -1));
          }
        }}
        onBlur={() => add(draft)}
        placeholder={values.length ? "" : placeholder}
        className="h-7 min-w-[140px] flex-1 bg-transparent px-1 text-[14px] text-ink placeholder:text-ink-3 focus:outline-none"
        {...aria}
      />
      {suggestions.length > 0 && (
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </div>
  );
}

/** Toggle chips for common conditions plus a free-text "add other" input. `onChange` receives an updater (cur => next). */
export function ConditionPicker({ id, common, values, onChange, ...aria }) {
  const [draft, setDraft] = useState("");
  const custom = values.filter((v) => !common.includes(v));
  const toggle = (c) => onChange((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));

  function addCustom() {
    const v = draft.trim().replace(/\s+/g, " ").slice(0, 60);
    if (v) onChange((cur) => (cur.some((x) => x.toLowerCase() === v.toLowerCase()) ? cur : [...cur, v]));
    setDraft("");
  }

  return (
    <div>
      <ul className="flex flex-wrap gap-1.5" aria-label="Common conditions">
        {[...common, ...custom].map((c) => {
          const on = values.includes(c);
          return (
            <li key={c}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(c)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors duration-150 ${
                  on
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"
                }`}
              >
                {on && <Check className="size-3.5" aria-hidden="true" />}
                {c}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex max-w-sm gap-2">
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addCustom();
            }
          }}
          placeholder="Add another condition"
          className={`${INPUT} ${INPUT_OK} h-9 text-[13.5px]`}
          {...aria}
        />
        <button
          type="button"
          onClick={addCustom}
          disabled={!draft.trim()}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control border border-line-strong bg-surface px-3 text-[13.5px] font-medium text-ink hover:bg-sunken disabled:opacity-50"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add
        </button>
      </div>
    </div>
  );
}
