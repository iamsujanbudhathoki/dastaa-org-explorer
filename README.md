# dastaa-org-explorer

Interactive preview of the DASTAA hierarchical workspace, role delegation, and access control architecture.

## Recent Additions
- **V2.0 PRD Static Prototype (`public/v2/`)**:
  - **UI Version & Domain Context Switcher (`public/switcher.js`)**: Floating bottom-right selector switching between `V1` / `V2` and `Health` (default) / `Education` domain examples across all V2 screens.
  - **4 Dashboard Types (`default`, `individual_scoped`, `view_analytics`, `impact`)**: Superadmin `Updates & Progress` + `Impact / Donor` invite (`view-only`, no navbar), Root-only `Analytics-Only` (`view_analytics`, no navbar), user-personalizable `Default Dashboard` (Default Homepage vs. Self-Built Dashboard), and leaf-only `Individual Scoped Dashboard` (`allow_subtree = false`, immediate-parent multi-project scopes mapping Project -> Assessment Output Graph [View-Only With/Without Score, non-runnable] -> Scorecard -> optional Adaptation Plan, with modules unlocking Export/Import Model and Duplicate Scorecard/Adaptation Plan into a selected or newly created own project).
- **Invite Users Modal (`UsersTab`)**: Multi-email invitations with target workspace selector, role assignment, granular permission checkboxes, child-isolated project assignment (`assignedProjectIds`), and 4 Dashboard Type cards (`Default Dashboard`, `Overall Summary Dashboard`, `Donor Dashboard`, `Analytics Only Dashboard`).
- **Superadmin Approvals (`SuperadminApproveTab`)**: Workspace approval workflow with dashboard module assignment (`Data Catalogue` enabled by default for every user).
