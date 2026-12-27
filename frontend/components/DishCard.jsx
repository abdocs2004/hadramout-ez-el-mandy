import { openDish, quickAdd } from '@/client/app.js';
import { emojiFor, img } from '@/client/ui.js';

export default function DishCard({ item: it, category: cat }) {
  const sale = it.on_sale;
  const open = () => openDish(it.id);
  return (
    <article className={`dish ${it.is_available ? '' : 'na'}`}>
      <div className="art" role="button" tabIndex={0} aria-label={it.name} onClick={open} onKeyDown={(e) => e.key === 'Enter' && open()}>
        {sale ? <span className="tag">{it.sale_label || 'عرض'}</span> : it.is_featured ? <span className="tag gold">⭐ مميز</span> : null}
        {!it.is_available && <span className="tag off">غير متاح</span>}
        {it.image_url ? (
          <img className="photo" loading="lazy" src={img(it.image_url, 500)} alt={it.name} />
        ) : (
          <><img className="ph" src="/img/logo-gold.png" alt="" /><span className="emo">{emojiFor(cat.name)}</span></>
        )}
      </div>
      <div className="body">
        <h3>{it.name}</h3>
        <p className="d">{it.description || ''}</p>
        <div className="foot">
          {it.price_from != null && (
            <div className={`price ${sale ? 'sale' : ''}`}>
              {it.variants.length > 1 && <small>من </small>}
              {sale && <del>{it.original_from}</del>}
              {it.price_from} <small>ج</small>
            </div>
          )}
          <button className="add" aria-label={`أضف ${it.name}`} onClick={(e) => quickAdd(it.id, e.currentTarget)}>+</button>
        </div>
      </div>
    </article>
  );
}
