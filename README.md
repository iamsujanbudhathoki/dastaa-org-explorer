# dastaa-org-explorer

Interactive preview of the DASTAA hierarchical workspace, role delegation, and access control architecture.

## Recent Additions
- **V2.0 PRD Static Prototype (`public/v2/`)**:
  - **UI Version & Domain Context Switcher (`public/switcher.js`)**: Floating bottom-right selector switching between `V1` / `V2` and `Health` (default) / `Education` domain examples across all V2 screens.
  - **4 Dashboard Types (`default`, `individual_scoped`, `view_analytics`, `impact`)**: Superadmin `Updates & Progress` + `Impact / Donor` invite (`view-only`, no navbar), Root-only `Analytics-Only` (`view_analytics`, no navbar), user-personalizable `Default Dashboard` (Default Homepage vs. Self-Built Dashboard), and leaf-only `Individual Scoped Dashboard` (`allow_subtree = false`, immediate-parent multi-project scopes mapping Project -> Assessment Output Graph [View-Only With/Without Score, non-runnable] -> Scorecard -> optional Adaptation Plan, with modules unlocking Export/Import Model and Duplicate Scorecard/Adaptation Plan into a selected or newly created own project).
  - **Versioned Three.js 3D Database Table & Row Visualizers (`/v1/visualize`, `/v2/visualize`, `/v3/visualize` + `public/db-flow-3d.js`)**: Interactive 3D Three.js live data-flow topology (glowing table cylinders, curved FK tubes, real-time animated packet bursts & pulse rings on every DB insert, drag-orbit & zoom) synchronized with live database tables:
    - `/v1/visualize`: Classic RBAC (`core_role`, `core_workspacemodule`, flat `core_workspaceuser`, `core_projectuser`, `core_projectmodulemapping`).
    - `/v2/visualize`: Multi-Level Modular IAM (`WorkspaceUser.path`, `allow_subtree`, `WPMPMTU` — no `core_role` and no Dashboard Types).
    - `/v3/visualize` (also reachable at `/visualize`): 4 Dashboard Types + `WorkspaceUserDataScope` multi-project repeater + `WorkspaceImpactUpdate` + `Own Project -> Own Assessment` scorecard duplication.
    - Floating PRD Version dropdown (`public/switcher.js`) switches seamlessly across **V1**, **V2**, and **V3**.
- **Invite Users Modal (`UsersTab`)**: Multi-email invitations with target workspace selector, role assignment, granular permission checkboxes, child-isolated project assignment (`assignedProjectIds`), and 4 Dashboard Type cards (`Default Dashboard`, `Overall Summary Dashboard`, `Donor Dashboard`, `Analytics Only Dashboard`).
- **Superadmin Approvals (`SuperadminApproveTab`)**: Workspace approval workflow with dashboard module assignment (`Data Catalogue` enabled by default for every user).
