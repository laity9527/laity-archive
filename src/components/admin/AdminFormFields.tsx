/**
 * 文件：src/components/admin/AdminFormFields.tsx
 * 描述：后台表单通用字段——统一必填标记、aria-invalid/describedby 与字段级错误定位；
 *       复用 globals.css 既有 ui-field/ui-field-label/ui-input 类，不新增色值与圆角。
 * 作者：张磊
 * 创建日期：2026-12-08
 * 修改记录：
 * - 2026-12-08: 初始创建（批次3）——替换 projects 本地 Field/Select 与四个列表内联表单。
 */
import type { ReactNode } from "react";

/** 与 projects 页既有字段级错误提示 id 一致；动作层错误码与校验语义未改 */
const ERROR_ID = "form-error";

export function AdminField({
  label,
  name,
  defaultValue,
  placeholder,
  required,
  maxLength,
  minLength,
  pattern,
  type,
  invalid,
  className,
  hint,
}: {
  label: string;
  name: string;
  defaultValue?: string | number;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  type?: string;
  invalid?: boolean;
  className?: string;
  hint?: ReactNode;
}) {
  return (
    <label className={className ?? "ui-field"}>
      <span className="ui-field-label">
        {label}
        {required ? <span className="ml-0.5" aria-hidden="true">*</span> : null}
      </span>
      <input
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        pattern={pattern}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? ERROR_ID : undefined}
        className="ui-input"
      />
      {hint ? <span className="mt-1 font-sans text-xs text-ink-soft">{hint}</span> : null}
    </label>
  );
}

export function AdminSelect({
  label,
  name,
  options,
  defaultValue,
  labelMap = (value: string) => value,
}: {
  label: string;
  name: string;
  options: readonly string[];
  defaultValue: string;
  labelMap?: (value: string) => string;
}) {
  return (
    <label className="ui-field">
      <span className="ui-field-label">{label}</span>
      <select id={name} name={name} defaultValue={defaultValue} className="ui-input">
        {options.map((option) => (
          <option key={option} value={option}>{labelMap(option)}</option>
        ))}
      </select>
    </label>
  );
}
