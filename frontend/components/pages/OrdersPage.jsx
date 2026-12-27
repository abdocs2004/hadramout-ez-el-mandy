'use client';

import { fmtDate, money, PAY, STATUS, TYPE } from '@/client/ui.js';
import { Button, cardClass, Page, PageTitle } from '@/components/ui';

export default function OrdersPage({ orders }) {
  return (
    <Page>
      <PageTitle>طلباتي</PageTitle>
      {orders.length ? (
        <div className="tw:mt-4 tw:grid tw:gap-[.8rem]">
          {orders.map((o) => (
            <a key={o.code} href={`/orders/${o.code}`} className={`${cardClass} tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-4`}>
              <div>
                <b>{o.code}</b> <span className={`status s-${o.status}`}>{STATUS[o.status]}</span>
                <div className="tw:text-[length:.9rem] tw:text-[color:var(--muted)]">{fmtDate(o.created_at)} · {TYPE[o.type]}</div>
              </div>
              <div className="tw:text-end">
                <b>{money(o.total)}</b>
                <div className="tw:text-[length:.85rem] tw:text-[color:var(--muted)]">
                  {o.delivery_fee == null && o.type === 'delivery' ? 'بدون التوصيل' : PAY[o.payment_status]}
                </div>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <div className="tw:px-4 tw:py-12 tw:text-center tw:text-[color:var(--muted)]">
          <div className="tw:text-[length:3.5rem]">🧾</div>
          <h3>لسه ماطلبتش حاجة</h3>
          <p className="tw:mt-4"><Button href="/menu">اطلب دلوقتي</Button></p>
        </div>
      )}
    </Page>
  );
}
