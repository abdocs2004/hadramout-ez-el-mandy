export const Btn = ({ busy, children, disabled, ...p }) => <button {...p} disabled={busy || disabled}>{busy ? <span className="spin" /> : children}</button>;
export const F = ({ label, as: Tag = 'input', hint, children, ...p }) => (
  <div className="form-row">
    <label htmlFor={p.id}>{label}</label>
    <Tag className="field" {...p}>{children}</Tag>
    {hint && <div className="hint">{hint}</div>}
  </div>
);
export const Svg = ({ html }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
