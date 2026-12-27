export function NotFound() {
  return (
    <div className="container notfound">
      <h1>404</h1><h2>الصفحة دي مش موجودة</h2>
      <p style={{ margin: '1rem 0 1.5rem', color: 'var(--muted)' }}>يمكن الرابط اتغير أو اتكتب غلط.</p>
      <a className="btn btn-primary" href="/menu">تصفح المنيو</a>
    </div>
  );
}

export function LoadError({ message }) {
  return (
    <div className="container page"><div className="empty">
      <div className="big">😕</div><h2>تعذر تحميل الصفحة</h2><p>{message}</p>
      <p><button className="btn btn-dark" onClick={() => location.reload()}>إعادة المحاولة</button></p>
    </div></div>
  );
}
