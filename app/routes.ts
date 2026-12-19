import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("tasks", "routes/tasks.tsx"),
  route("login", "routes/login.tsx"),
  route("logout", "routes/logout.ts"),
] satisfies RouteConfig;
