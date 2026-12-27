import { api } from '@/client/api.js';
import { money, num } from '@/client/ui.js';
import { Empty, Loading, useLoad } from './ui';

const OPEN = { new: 'جديد', no_answer: 'لم يرد', confirmed: 'مؤكد', preparing: 'قيد التجهيز', out_for_delivery: 'في الطريق', ready_for_pickup: 'جاهز للاستلام' };

function Kpi({ icon, label, go, alert, children }) {
  return (
    <div className={`kpi ${alert ? 'alert-k' : ''}`} style={go ? { cursor: 'pointer' } : undefined} onClick={go ? () => (location.hash = go) : undefined}>
      <span className="e">{icon}</span><div className="l">{label}</div>{children}
    </div>
  );
}

export default function Dashboard() {
  const { data: s, error } = useLoad(() => api.get('/admin/stats'));
  if (!s) return <Loading error={error} />;
  const max = Math.max(1, ...s.daily.map((d) => d.revenue));
  const open = Object.entries(s.open_by_status);
  return (
    <>
      <div className="kpis">
        <Kpi icon="☎️" label="طلبات تنتظر اتصالك" go="#/orders" alert={!!s.pending_calls}><div className="v">{s.pending_calls}</div></Kpi>
        <Kpi icon="🧾" label="طلبات اليوم"><div className="v">{s.today.orders}</div></Kpi>
        <Kpi icon="💰" label="إيراد اليوم"><div className="v">{num(s.today.revenue)} <small style={{ fontSize: '1rem' }}>ج</small></div></Kpi>
        <Kpi icon="🔥" label="طلبات جارية"><div className="v">{open.reduce((a, [, v]) => a + v, 0)}</div></Kpi>
        <Kpi icon="📅" label="حجوزات جديدة" go="#/reservations"><div className="v">{s.new_reservations}</div></Kpi>
        <Kpi icon="👥" label="العملاء" go="#/customers"><div className="v">{s.customers}</div><small style={{ color: 'var(--ok)', fontWeight: 700 }}>+{s.new_customers_7d} هذا الأسبوع</small></Kpi>
      </div>
      <div className="tw:grid tw:grid-cols-[2fr_1fr] tw:gap-[1.2rem] tw:max-[901px]:grid-cols-1">
        <div className="panel">
          <h3>الإيراد آخر 14 يوم</h3>
          <div className="chart">
            {s.daily.map((d) => (
              <div key={d.date} className="b" title={`${d.orders} طلب — ${money(d.revenue)}`}>
                <span className="v">{d.revenue ? Math.round(d.revenue / 100) / 10 + 'k' : ''}</span>
                <div className="bar" style={{ height: `${Math.max(2, (d.revenue / max) * 100)}%` }} /><span>{d.date.slice(8)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="panel">
          <h3>الأكثر مبيعًا (30 يوم)</h3>
          {s.top_items.length ? <ul className="toplist">{s.top_items.map((t, i) => <li key={t.name}><span>{i + 1}. {t.name}</span><b>{t.qty}×</b></li>)}</ul> : <Empty>لا توجد بيانات بعد</Empty>}
        </div>
      </div>
      <div className="panel">
        <h3>الطلبات الجارية حسب الحالة</h3>
        <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
          {open.length ? open.map(([k, v]) => <span key={k} className={`status s-${k}`}>{OPEN[k]}: {v}</span>) : <span style={{ color: 'var(--muted)' }}>لا توجد طلبات جارية 🎉</span>}
        </div>
      </div>
    </>
  );
}
