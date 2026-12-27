// مكوّنات مشتركة بـ Tailwind (مطابقة لنظام التصميم في styles/components/site.css)
const cx = (...c) => c.filter(Boolean).join(' ');

export function Page({ width, className, children }) {
  return (
    <div
      className={cx('tw:mx-auto tw:min-h-[60vh] tw:w-[min(1200px,100%_-_32px)] tw:pb-16 tw:pt-[2.2rem]', className)}
      style={width ? { maxWidth: width } : undefined}
    >
      {children}
    </div>
  );
}

export function PageTitle({ className = 'tw:text-[length:clamp(1.8rem,4vw,2.6rem)]', children }) {
  return <h1 className={cx('tw:mb-[.4rem] tw:font-[family-name:var(--font-d)] tw:text-[color:var(--b800)]', className)}>{children}</h1>;
}

export function Eyebrow({ children }) {
  return <span className="tw:inline-block tw:text-[length:.95rem] tw:font-extrabold tw:tracking-[.06em] tw:text-[color:var(--gold3)]">{children}</span>;
}

export const cardClass =
  'tw:rounded-[var(--r)] tw:border tw:border-solid tw:border-[color:var(--line)] tw:bg-[var(--paper)] tw:p-[1.4rem] tw:shadow-[0_4px_16px_rgba(74,38,22,.05)]';

export function Card({ as: Tag = 'div', className, ...props }) {
  return <Tag className={cx(cardClass, className)} {...props} />;
}

const BTN =
  'tw:relative tw:isolate tw:inline-flex tw:items-center tw:justify-center tw:gap-2 tw:whitespace-nowrap tw:rounded-full tw:font-bold ' +
  'tw:bg-[linear-gradient(135deg,var(--ember2),var(--ember))] tw:text-white tw:shadow-[0_8px_22px_rgba(217,83,30,.35)] ' +
  'tw:[transition:transform_.2s,box-shadow_.2s,background_.2s,filter_.2s] tw:hover:-translate-y-0.5 tw:hover:shadow-[0_12px_30px_rgba(217,83,30,.45)] tw:hover:saturate-[1.1] tw:active:scale-[.97] ' +
  'tw:disabled:pointer-events-none tw:disabled:opacity-55';

export function Button({ href, size = 'md', block, loading, className, children, ...props }) {
  const sizes = { md: 'tw:px-[1.6rem] tw:py-[.8rem] tw:text-[length:1rem]', lg: 'tw:px-[2.2rem] tw:py-4 tw:text-[length:1.1rem]' };
  const classes = cx(BTN, sizes[size], block && 'tw:w-full', className);
  // الروابط <a> عادية: راوتر الموقع بيلتقط الضغطة
  if (href) return <a href={href} className={classes} {...props}>{children}</a>;
  return (
    <button className={classes} disabled={loading} {...props}>
      {loading ? <span className="tw:h-[1em] tw:w-[1em] tw:animate-spin tw:rounded-full tw:border-2 tw:border-solid tw:border-current tw:border-t-transparent" /> : children}
    </button>
  );
}

const FIELD =
  'tw:w-full tw:rounded-xl tw:border-[1.5px] tw:border-solid tw:border-[color:var(--line)] tw:bg-white tw:px-4 tw:py-3 tw:outline-none tw:[transition:border_.2s,box-shadow_.2s] ' +
  'tw:focus:border-[color:var(--gold)] tw:focus:shadow-[0_0_0_4px_rgba(217,164,65,.2)]';

export function Field({ label, id, as: Tag = 'input', ...props }) {
  return (
    <div className="tw:mb-4">
      <label htmlFor={id} className="tw:mb-[.3rem] tw:block tw:text-[length:.95rem] tw:font-bold tw:text-[color:var(--b700)]">{label}</label>
      <Tag id={id} name={id} className={FIELD} {...props} />
    </div>
  );
}

export function Grid2({ className, children }) {
  return <div className={cx('tw:grid tw:grid-cols-2 tw:gap-4 tw:max-[641px]:grid-cols-1', className)}>{children}</div>;
}

export function ErrorMessage({ children }) {
  return <div role="alert" className="tw:my-[.4rem] tw:text-[length:.9rem] tw:font-bold tw:text-[color:var(--bad)]">{children}</div>;
}
