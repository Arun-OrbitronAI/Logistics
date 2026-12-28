import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("dashboard", "routes/dashboard.tsx"),
  route("states", "routes/states.tsx"),
  route("tasks", "routes/tasks.tsx"),
  route("login", "routes/login.tsx"),
  route("logout", "routes/logout.ts"),
  route("api/dashboard", "routes/api.dashboard.ts"),
  route("api/widgets/:widgetId", "routes/api.widgets.$widgetId.ts"),
] satisfies RouteConfig;
