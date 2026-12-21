// 每个页面拿到的是“自己那一层”的路由：页面切换动画里，正在退场的旧页面不会因为全局路由变了而闪成别的内容。
import { createContext, useContext } from 'react';
import type { Route } from './store';

export const RouteContext = createContext<Route>({ page: 'home' });
export const useRoute = () => useContext(RouteContext);
