# PropManager

PropManager helps tenants in commercial buildings report a maintenance issue and see who is handling it. A tenant can submit a request from a phone, see the assigned technician and response deadline, and follow the work through completion. The property manager uses a laptop dashboard to spot overdue requests, assign work and record how each issue was resolved.

[Open the live demo](https://propmanager-one.vercel.app) · [Run the rule tests](https://propmanager-one.vercel.app/tests.html)

## How a request moves through the portal

1. **Report.** The tenant saves their name and unit once, then submits a description, category and priority.
2. **Dispatch.** The portal finds available technicians with the matching trade and assigns the one with the fewest open jobs. If nobody matches, the request appears in the manager’s **Unassigned** queue.
3. **Follow up.** The tenant can check the technician, response target and activity timeline, or add a comment. The manager can filter overdue work, reassign a request or mark it in progress.
4. **Complete.** The manager records a completion note. The tenant can read the outcome, and the dispatch log retains the assignment history.

## Try it in three minutes

In the same browser, choose **Property manager → Technicians** and add a technician whose trade is **HVAC**. Switch to **Tenant**, save a name and room, and submit a **High** priority HVAC request. Open its detail to see the technician and the response target four hours from submission. Switch back to the manager dashboard, complete the request with a note, then return to the tenant view to read it.

## Run locally

Open `propmanager/index.html` in a browser. The app uses HTML, CSS, plain JavaScript and Bootstrap 5.3 from a CDN. It runs directly from the project folder with no installation or build step.

Requests, profiles and technicians are saved in the current browser’s local storage. The role switch demonstrates tenant and manager workflows. Separate devices have separate records, and technicians receive no external notifications.

For the data model, dispatch rules, test cases and demo checklist, see the [project guide](propmanager/README.md).

## Team

**Anish Kumar Yemme** and **Shankar Pattar** built PropManager as a one-month on-the-job training project to explore how commercial properties can track maintenance from the first report to the final repair.
