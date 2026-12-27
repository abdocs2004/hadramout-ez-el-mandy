# حضرموت عز المندي

Next.js (React + Tailwind v4) + Node.js / Express + MySQL

## التشغيل
المتطلبات: Node.js 20+ و MySQL شغال.

```bash
# ترمنال 1
cd backend
npm install
cp .env.example .env   # لو مفيش .env، وظبط DB_PASSWORD و JWT_SECRET
npm run db:setup       # أول مرة فقط
npm start              # http://localhost:3000

# ترمنال 2
cd frontend
npm install
cp .env.example .env.local
npm run dev            # http://localhost:5173   (لوحة التحكم /admin)
```
للإنتاج: `npm run build` ثم `npm start` داخل frontend.
في `backend/.env` خلي `BASE_URL=http://localhost:5173` و `SERVE_FRONTEND=false`.

## الهيكلة
```
frontend/
  app/               مسارات Next.js + بروكسي /api و /dev
  components/ui/     مكونات مشتركة (Button, Field, Card ...)
  components/pages/  صفحات React/JSX
  client/            راوتر الموقع والحالة والاتصال بالـ API
  lib/               بروكسي الـ API وأدوات الأدمن
  styles/            Tailwind (المداخل + كلاسات المكوّنات)
backend/server/
  routes/            auth, public
  routes/admin/      ملف لكل مورد (orders, menu, team ...)
  services/          منطق الطلبات والمنيو والإيميلات
  middleware/ lib/ db/
```

## الواجهة: JSX + Tailwind v4
- كل صفحات الموقع ولوحة التحكم مكوّنات React.
- التنسيق كله عن طريق Tailwind بطريقتين:
  - classes مباشرة (بالبادئة `tw:`) في `components/ui` وبعض الصفحات.
  - كلاسات مكوّنات مكتوبة بـ `@apply` في `styles/components/` لباقي الشاشات.
- `styles/site.css` مدخل الموقع، و `styles/admin.css` مدخل لوحة التحكم.
- راوتر الموقع (`client/app.js`) والنوافذ والتنبيهات (`client/ui.js`) JavaScript عادي.

## REST API
الردود JSON، والأخطاء بالشكل `{ "error": "..." }`، والجلسة في كوكي HttpOnly.
بعض المسارات أوامر وليست موارد REST خالصة (مثل `/orders/:id/confirm`) وتركت كما هي.

### عام
| Method | Path |
|---|---|
| GET | `/api/health` |
| GET | `/api/settings` |
| GET | `/api/menu` |
| GET | `/api/reviews` |
| POST | `/api/quote` |
| POST | `/api/contact` |
| POST | `/api/reservations` |
| GET | `/api/my/reservations` |
| POST | `/api/orders` |
| GET | `/api/orders` |
| GET | `/api/orders/:code` |
| POST | `/api/orders/:code/cancel` |
| POST | `/api/orders/:code/review` |

### المصادقة
| Method | Path |
|---|---|
| POST | `/api/auth/register` |
| POST | `/api/auth/login` |
| POST | `/api/auth/logout` |
| GET | `/api/auth/me` |
| POST | `/api/auth/verify-email` |
| POST | `/api/auth/resend-verification` |
| POST | `/api/auth/forgot-password` |
| POST | `/api/auth/reset-password` |
| PATCH | `/api/auth/profile` |
| POST | `/api/auth/change-password` |
| DELETE | `/api/auth/account` |
| GET | `/api/auth/addresses` |
| POST | `/api/auth/addresses` |
| PUT | `/api/auth/addresses/:id` |
| DELETE | `/api/auth/addresses/:id` |
| GET | `/api/auth/google/status` |
| GET | `/api/auth/google` |
| GET | `/api/auth/google/callback` |

### الإدارة (أدمن فقط)
| Method | Path |
|---|---|
| GET, POST | `/api/admin/coupons` |
| PUT, DELETE | `/api/admin/coupons/:id` |
| GET, POST | `/api/admin/banners` |
| PUT, DELETE | `/api/admin/banners/:id` |
| GET, POST | `/api/admin/reviews` |
| PUT, DELETE | `/api/admin/reviews/:id` |
| GET | `/api/admin/customers` |
| GET | `/api/admin/customers/:id` |
| PATCH | `/api/admin/customers/:id` |
| GET | `/api/admin/menu` |
| POST | `/api/admin/categories` |
| PUT | `/api/admin/categories/:id` |
| DELETE | `/api/admin/categories/:id` |
| POST | `/api/admin/items` |
| PUT | `/api/admin/items/:id` |
| PATCH | `/api/admin/items/:id/availability` |
| DELETE | `/api/admin/items/:id` |
| POST | `/api/admin/reorder` |
| GET | `/api/admin/messages` |
| PATCH | `/api/admin/messages/:id` |
| DELETE | `/api/admin/messages/:id` |
| GET | `/api/admin/audit` |
| GET | `/api/admin/emails` |
| GET | `/api/admin/orders` |
| GET | `/api/admin/orders/:id` |
| POST | `/api/admin/orders/:id/confirm` |
| POST | `/api/admin/orders/:id/status` |
| POST | `/api/admin/orders/:id/payment-received` |
| PATCH | `/api/admin/orders/:id` |
| POST | `/api/admin/orders/:id/call` |
| GET | `/api/admin/reservations` |
| PATCH | `/api/admin/reservations/:id` |
| GET | `/api/admin/settings` |
| PUT | `/api/admin/settings` |
| GET | `/api/admin/stats` |
| GET | `/api/admin/stream` |
| GET | `/api/admin/admins` |
| POST | `/api/admin/admins` |
| DELETE | `/api/admin/admins/:id` |
| POST | `/api/admin/upload-signature` |
| GET | `/api/admin/upload-status` |

## الاختبارات
```bash
cd backend && npm test
```
