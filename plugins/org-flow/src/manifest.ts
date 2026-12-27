import type { PaperclipPluginManifestV1 } from "@paperclipai/plugin-sdk";
import { INSTANCE_CONFIG_SCHEMA } from "./worker/settings.js";
import { REPORT_PROGRESS_TOOL } from "./worker/tool.js";

const manifest: PaperclipPluginManifestV1 = {
  id: "franciuto.org-flow",
  apiVersion: 1,
  version: "1.8.1",
  displayName: "Org Flow",
  description:
    "Live org chart of the team: who is working on what, how far each task is, who it is handed to, and what is waiting for you. The page, dashboard card and menu can be shown in English or Vietnamese (Settings → Language). Includes the report_progress tool for agents.",
  author: "franciuto",
  categories: ["ui"],
  capabilities: [
    "events.subscribe",
    "agents.read",
    "issues.read",
    "issue.subtree.read",
    "issue.documents.read",
    "plugin.state.read",
    "plugin.state.write",
    "agent.tools.register",
    "ui.page.register",
    "ui.sidebar.register",
    "ui.dashboardWidget.register",
    "ui.action.register",
  ],
  entrypoints: {
    worker: "./dist/worker.js",
    ui: "./dist/ui",
  },
  instanceConfigSchema: INSTANCE_CONFIG_SCHEMA as unknown as Record<string, unknown>,
  tools: [
    {
      name: REPORT_PROGRESS_TOOL.name,
      displayName: REPORT_PROGRESS_TOOL.displayName,
      description: REPORT_PROGRESS_TOOL.description,
      parametersSchema: REPORT_PROGRESS_TOOL.parametersSchema as unknown as Record<string, unknown>,
    },
  ],
  ui: {
    slots: [
      {
        type: "page",
        id: "org-flow-page",
        displayName: "Org Flow",
        exportName: "OrgFlowPage",
        routePath: "org-flow",
      },
      {
        type: "sidebar",
        id: "org-flow-link",
        displayName: "Org Flow",
        exportName: "OrgFlowSidebarLink",
      },
      {
        type: "dashboardWidget",
        id: "org-flow-widget",
        displayName: "Org Flow",
        exportName: "OrgFlowDashboardWidget",
      },
      {
        type: "appShellOverlay",
        id: "org-flow-menu",
        displayName: "Flow",
        exportName: "OrgFlowMenuEntry",
      },
      {
        type: "globalToolbarButton",
        id: "org-flow-toolbar",
        displayName: "Flow",
        exportName: "OrgFlowToolbarButton",
      },
    ],
  },
};

export default manifest;
