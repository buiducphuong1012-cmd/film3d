import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, useRouteError } from "react-router";
// Dùng chung một file CSS với bản cũ. Chuyển hẳn sang đây khi xoá thư mục frontend/
import "../../frontend/assets/css/app.css";
import { Layout } from "./components/Layout";
import { Message, PageSkeleton } from "./components/States";
import { CATEGORIES, TOP_VIEWED } from "./lib/paths";
import { AccountPage } from "./pages/AccountPage";
import { CategoryPage, loadCategory, loadSchedule, SchedulePage } from "./pages/CategoryPage";
import { HomePage, loadHome } from "./pages/HomePage";
import { loadMovie, MoviePage } from "./pages/MoviePage";
import { loadSearch, SearchPage } from "./pages/SearchPage";
import { loadWatch, WatchPage } from "./pages/WatchPage";

function LoadError() {
  const error = useRouteError();
  useEffect(() => console.error(error), [error]);
  return <Message>Không tải được dữ liệu. Kiểm tra lại máy chủ.</Message>;
}

// Đường dẫn phải khớp với PAGES trong backend/app/main.py
const router = createBrowserRouter([
  {
    Component: Layout,
    children: [
      {
        HydrateFallback: PageSkeleton, // ở đây để đầu trang, chân trang hiện ngay trong lúc chờ
        ErrorBoundary: LoadError,
        children: [
          { path: "/", loader: loadHome, Component: HomePage },
          { path: "/lich-chieu", loader: loadSchedule, Component: SchedulePage },
          ...CATEGORIES.filter((c) => c.path !== "/lich-chieu").map((c) => ({ path: c.path, loader: loadCategory, Component: CategoryPage })),
          { path: TOP_VIEWED, loader: loadCategory, Component: CategoryPage },
          { path: "/tim-kiem", loader: loadSearch, Component: SearchPage },
          { path: "/phim/:slug", loader: loadMovie, Component: MoviePage },
          { path: "/xem/:slug/*", loader: loadWatch, Component: WatchPage },
          { path: "/tai-khoan/*", Component: AccountPage },
          { path: "/thong-bao", Component: AccountPage },
          { path: "*", element: <Message>Không tìm thấy trang.</Message> },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
