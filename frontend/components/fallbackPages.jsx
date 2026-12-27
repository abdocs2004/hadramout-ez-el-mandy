import { reactPage } from './mountPage';
import { LoadError, NotFound } from './pages/Fallbacks';

export const notFoundPage = () => reactPage({ title: 'الصفحة غير موجودة' }, <NotFound />);
export const errorPage = (message) => reactPage({ title: 'خطأ' }, <LoadError message={message} />);
