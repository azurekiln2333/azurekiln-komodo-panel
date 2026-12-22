# Implementation

| Owner | Files under `web/src` |
|---|---|
| pK | `ui`, `styles`, `components/common`, `components/shell`, `components/config`, `resources/shared`, `pages/resources`, `App.vue`; guard test |
| pN | `resources/{stack,server,deployment}`, `components/docker`, `pages/{docker,containers,stack-service}` |
| pM | `resources/{build,builder,repo,sync,procedure,action,alerter,swarm}`, `components/swarm`, `pages/swarm` |
| pP | `pages/{dashboard,settings,auth,profile,alerts,updates,schedules,terminals,user,stats}`, `components/{alerts,updates,terminal,permissions,user,credentials}`; then the browser check |

1. The four owners fix their files in parallel.
2. The coordinator reviews the diffs and commits by area.
3. pP checks all pages in a browser; owners fix what it finds.
4. Run the checks one at a time, then push once, open the PR, follow CI, merge and follow the image release.
