/**
 * Org Flow UI entry. The host loads this module and mounts the exported components in the
 * slots declared by the manifest:
 * - `OrgFlowPage`            → page slot (routePath "org-flow")
 * - `OrgFlowSidebarLink`     → sidebar slot
 * - `OrgFlowDashboardWidget` → dashboardWidget slot
 * - `OrgFlowMenuEntry`       → appShellOverlay slot, drawn in the left menu (AMC addition)
 * - `OrgFlowToolbarButton`   → globalToolbarButton slot, its fallback (AMC addition)
 */
export { OrgFlowPage } from "./components/Page.js";
export { OrgFlowDashboardWidget, OrgFlowSidebarLink } from "./components/Widget.js";
export { OrgFlowMenuEntry, OrgFlowToolbarButton } from "./components/Menu.js";
