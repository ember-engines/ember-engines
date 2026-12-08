# Spike: v2 engines, with and without compat

What a v2 engine and its runtime need so that an app runs them without
`@embroider/compat`, and so that a compat app can run the same engines during
a migration. Tested on ember-source 7.5.0-beta.4, @embroider/core 4.6.10,
@embroider/router 4.0.1 (patched, see below),
@embroider/vite 1.8, Vite 8.3, Babel 8.

A production build of `host` runs at <https://aklkv.github.io/ember-engines/>. It
lists each engine chunk as it loads.

| Package | What it is |
| --- | --- |
| `runtime/` | The runtime pieces of v1 ember-engines, reworked for v2:<br>• `./engine` is an `Engine` base class that applies the host/engine contract (see below) without patching Ember;<br>• a Glimmer `<LinkToExternal>`;<br>• `./services/router`, the engine's router service;<br>• `./vite`, with the host plugin `engines()` (registration);<br>• `./test-support`, with `setupEngine` and `loadEngine`. |
| `blog/` | A v2 lazy engine built with tsdown + `@nullvoxpopuli/ember-rolldown`. It has Sass, query params and three external routes, is mounted twice, and has its own isolation app (`demo-app/`, `tests/`). |
| `comments/` | A v2 lazy engine mounted inside `blog`, built with rollup + `@embroider/addon-dev` (its `importMetaGlob()`), with plain CSS. |
| `shop/` | A v2 eager engine (routable, no `lazy-engine`), bundled with the host. |
| `widget/` | A v2 routeless engine, rendered with `{{mount "widget"}}`. |
| `ui-kit/` | A v2 addon whose component looks up its service by name, as many design-system components do. |
| `host/` | The no-compat app: Vite, Ember's built-in strict resolver, no initializers. |
| `host-compat/` | A compat app (ember-cli + `@embroider/compat`) running the same engines, with v1 `ember-engines` installed and a v1 engine (`classic`) mounted next to the v2 ones, the way an app looks mid-migration. |
| `classic/` | A v1 lazy engine as most apps have them today: a classic addon with loose-mode `.hbs`, `buildRoutes` and `loadInitializers`. Only `host-compat` mounts it. |
| `suite/` | ember-engines' own tests and fixture engines (`ember-blog`, `eager-blog`, `ember-chat`, `common-components`) moved to v2, run by the dummy app in a no-compat host (`suite/host`) and a compat host without v1 ember-engines (`suite/host-compat`). See [ember-engines' own suite](#ember-engines-own-suite). |

```sh
pnpm install
pnpm build:addons
pnpm --filter host test           # the acceptance suite, no compat
pnpm --filter host-compat test    # the same suite plus a v1 engine, compat
pnpm --filter blog test           # blog in isolation, from source
pnpm --filter host build && pnpm check:dist
pnpm test:node                    # the host's dev server serves public-assets
pnpm test:suite                   # ember-engines' own tests, both hosts
pnpm demo:no-registration         # shows mounts failing without host registration
pnpm --filter host start          # dev server; workspace engines served from src
```

CI (`.github/workflows/spike-no-compat.yml`) runs all of these except the dev
server: the suite on Node 24 with ember-source 7.2.1, 7.4.2 and the 7.5 beta,
the rest on Node 24 and 26 with the beta.

## What it shows

- `host` and `host-compat` run the same 19 acceptance tests and 6 runtime
  tests. The compat copies are generated from `host/tests`, so the two can't
  drift. The tests cover:
  - JS and CSS loading lazily;
  - a host `LinkTo` into an inner engine route before load;
  - host services through `dependencies.services`;
  - Sass;
  - an addon service looked up by name;
  - `<LinkToExternal>` with per-engine bindings, `@model(s)`, `@query`,
    `@replace`, `@current-when`, href and active state, a model that hasn't
    loaded, and `target="_blank"`, plus one rendered by the host itself;
  - an engine's `public-assets` in the build (`runtime/node-tests` covers the
    dev server, with and without a base path);
  - the engine's router service and `transitionToExternal`;
  - sticky query params in a lazy engine;
  - multi-mount;
  - a nested engine;
  - an eager routable engine, loaded at boot;
  - a routeless engine rendered with `{{mount}}`, with host services;
  - contract failures (a missing service or external route), which leave
    nothing registered and are final;
  - an engine's route listeners going away with the engine.
- `host-compat` also mounts `classic`, a v1 lazy engine, next to the v2 ones.
  Four more tests (`host-compat/tests/acceptance/mixed-engines-test.js`) check
  that it loads lazily, that it and the v2 engines share the host's service
  instance, and that it links into a v2 engine and back through external
  routes. So an app can move one engine at a time, and drop compat once the
  last v1 engine is gone.
- `blog`'s isolation app passes 17/17, from source against a fake host. Four
  cover `setupEngine` and ten the engine's router service.
- `check:dist` asserts the build output:
  - no published engine dist contains `import.meta.glob` (RFC 939) or a
    `.scss` import;
  - nothing loaded at boot (`index.html` and its static imports) holds engine
    code or CSS;
  - each engine is its own lazy JS chunk and CSS file;
  - the engine contract's errors are still there in production.
- Both engine builds pass the same suites. tsdown + ember-rolldown needs no
  custom plugins, Sass included. rollup + addon-dev needs `addon.importMetaGlob()`
  (addon-dev 8.6, from embroider-build/embroider#2871); its CSS is plain, as
  addon-dev doesn't compile Sass.
- Dev (manual, not in CI): `host` resolves workspace engines to `src` through
  a custom `workspace-source` export condition, enabled only for `vite serve`.
  Engine edits are served without a rebuild, and Sass edits hot-swap.

## Not covered yet

Missing, and needed before a release:

- Public API. The runtime uses four private Ember APIs. The base class calls
  `Engine#ensureInitializers()` and passes `base` to `EngineInstance.create()`,
  as Ember's own `buildInstance` does. The router service and
  `<LinkToExternal>` read an engine instance's `mountPoint`. test-support calls
  `buildChildEngineInstance()`. Each needs a public replacement, or a promise
  from Ember that it won't change.
- Types. The runtime is JavaScript and ships no declarations.
- `<LinkToExternal>` doesn't implement `@disabled`, `@activeClass`, the loading
  and transitioning classes, or `@preventDefault`.
- Lazy routeless engines. A routeless engine loads with the host (see
  [Engine types](#engine-types)). v1 apps get lazy ones from ember-lazy-mount,
  which ember-engines/ember-engines#887 would bring into ember-engines. In v2,
  a component could call the engine's loader before it renders `{{mount}}`.
- A migration guide or codemod. The closest are `classic/` next to the v2
  engines and the suite port's list of changes below.

Not tried, so they may or may not work:

- FastBoot. Neither host renders on the server.
- Builds without Vite: classic ember-cli with ember-auto-import, and
  `@embroider/webpack`.
- Nesting across versions. `classic` is mounted next to the v2 engines, not
  inside one or around one.
- In-repo engines (`lib/`). Every engine here is a workspace package.
- `{{mount}}` with a `model`.
- An addon that two engines use ending up once, in a shared chunk.
  `check:dist` checks each engine's own chunk, not what they share.

Ember before 7.2 isn't a goal. v1 supports 3.28 and later, so apps in between
stay on v1 until they upgrade.

## ember-engines' own suite

`suite/` moves v1's fixture engines to v2 and runs 59 of ember-engines' 61
tests against them in both hosts. Ported tests are unchanged wherever v2 allows.
On ember-source 7.2.1 and 7.4.2, both hosts pass everything but the one test v1
also skips before 7.5. On 7.5.0-beta.4, both fail the same three tests v1 fails
there, for the same upstream reasons: the Route Manager renders early
(emberjs/ember.js#21862, #21864), and `currentRouteInfos` is read before routing
starts (#21849, fixed on canary). CI runs all three. On beta,
`scripts/test-suite-host.mjs` passes only if exactly the tests in
`suite/known-failures/ember-7.5-beta.txt` fail, so a new failure, or one of
those three starting to pass, turns it red. v1's own beta scenario is red for
the same three.

The engines do what v1's did, in today's idioms: components and route
templates are `.gjs` with explicit imports, route templates read `@model` and
`@controller`, and the JS uses native promises instead of RSVP, tracked
properties instead of `set()`, and arrow functions instead of `@action`. The
initializers stay because tests check that they run. The controllers keep the
state and actions their route templates use, which also covers the test that
calls `transitionToExternal` from an engine's controller. One template isn't
`.gjs`: before Ember 7.5, `{{mount}}` needs a routeless engine's application
template to be a template, not a component (emberjs/ember.js#21807), so
ember-chat's is a strict-mode `precompileTemplate()` until 7.5 is the oldest
supported version. What else changed:

- `engine.js` extends the runtime's `Engine`. It lists its modules with
  `import.meta.glob` instead of setting `Resolver` and `modulePrefix`, and it
  sets `engineName`. `loadInitializers()` becomes explicit `initializer()` and
  `instanceInitializer()` calls, because the strict resolver doesn't look for
  initializers.
- `routes.js` is a plain function instead of `buildRoutes()`.
- `package.json` has v2 metadata (`lazy-engine`, `implicit-modules`) and
  exports, and the packages build with rollup + addon-dev. ember-resolver,
  ember-load-initializers and ember-engines-router-service go, and so does
  ember-blog's dependency on common-components, which it never used.
- v1 merged some components in through `app/` trees. ember-chat's template now
  imports common-components' `SpanishGreeting`, and ember-blog re-exports the
  runtime's `LinkToExternal` for the tests that look it up by name.

The dummy app becomes `suite/host`, with its templates, controllers, routes,
services and components unchanged. `app.js` lists its modules and engines like
`host/` does, so `resolver.js` and `loadInitializers()` go, the config moves to
`app/config/environment.js`, and Vite's `index.html` replaces ember-cli's. It
gains a `LinkToExternal` re-export, which v1 merged in from ember-engines'
`app/` tree. `suite/host-compat` runs the same app and tests through
`@embroider/compat` with ember-resolver; `scripts/sync-suite-host-compat.mjs`
copies them over and tags its test modules "(compat host)".

The first version of this port kept v1's loose-mode `.hbs`. That works in both
hosts, but compat also needed the engines to export `./*`: it resolves a v2
engine's loose-mode invocations inside the engine package, probing paths such
as `ember-blog/templates/components/hello-name`, and fails the build on any
path the package doesn't export. embroider-build/embroider#2881 would fix that.

Of the 59 tests, 43 are unchanged or only import `setupEngine` from
`ember-engines-runtime/test-support`, which loads a lazy engine in either host.
Those 43 include all of routable-engine-demo: router `reopen`, `importSync` of
the initializers, loading and error substates, multi-mount and
`resetNamespace`. Sixteen changed:

- The seven `@classiconly` lazy-engine tests stubbed ember-asset-loader.
  `tests/helpers/engine-loads.js` wraps each lazy engine's loader instead: the
  strict resolver's in the no-compat host, compat's bundle in the compat host.
  Each check of three asset URLs becomes a check of which engines loaded, and a
  failed load rejects with the test's error, not `BundleLoadError`. With
  ember-blog made eager, all seven fail.
- The five `EngineInstance` unit tests build their app with `modules` and the
  runtime's `Engine`. v1 deprecated an engine taking the host's `router`
  service. v2 allows it, so that test now checks the engine gets the host's.
- The four `link-to-external` tests bound `home` on the app instance, which v2
  doesn't patch. The two unit tests render in ember-blog with `setupEngine`,
  where the host binds `home` to the same route. The two that render a
  component stay in the app, where that component lives, and link to
  `application`, where `home` pointed. v2's `<LinkToExternal>` is a Glimmer
  component, so the curly form passes `route` by name.

Two are gone: the deprecation test for `engineResolverFor()` and the test for
the `engines` initializer. v2 has neither.

## The engine base class

`ember-engines-runtime/engine` replaces v1's `EngineInstance.reopen` patch:

- `Engine#buildInstance` is public, so the base class returns an
  `EngineInstance` subclass.
- That subclass wires the contract in the public `boot()`, after Ember sets the
  parent and before anything in the engine is looked up.
- Nothing global is patched, so it works with or without v1 ember-engines in
  the same app.
- Engines set `engineName`, because Ember doesn't pass the name to
  `buildInstance`.
- An engine that needs nothing leaves out `dependencies`, and its host needs
  no `engines` entry for it.
- A host shares its WarpDrive store under its own name, `services: ['store']`,
  because code in the engine injects it as `store`. The store belongs to the
  host: legacy WarpDrive resolves `Model` classes through the store's owner,
  so models defined in an engine aren't found. With schemas that goes away: an
  engine registers its own on the shared store.
- Its `buildInstance` calls `ensureInitializers()` first, as Ember's does, so
  an engine's initializers still run. The call goes away with initializers.
- A missing service or external route throws, in production too. v1 asserted,
  so a production build failed later and further from the cause. Everything is
  checked before anything is registered. A failed boot is final: later calls
  to `boot()` throw the same error, as Ember's boot promise stays rejected.
- It registers the engine's `service:router` when the instance boots, unless
  the engine ships its own or takes the host's through
  `dependencies.services`. That's ember-engines-router-service's API folded
  in (`transitionTo`, `*External` methods, `currentRouteName`,
  `externalRouter`, route events), at about 200 lines instead of 256: a native
  service that delegates to the host's router, with no `Engine.reopen`, no
  mixins and no private contract between two packages. Route event listeners
  live on the engine's router service, which passes the host's events on, so
  they go when the engine is destroyed, and `has()` reports the engine's own.
  `rootApplication` and `getExternalRouteName()` are gone.

`<LinkToExternal>` covers `@route`, `@model`, `@models`, `@query`, `@replace`,
`@current-when` (external route names, as in v1), models that haven't loaded,
`target`, href and the `active` class. Without a mount point it takes `@route`
as a host route, like v1: in the host, so a design-system link shared by host
and engines renders in both, and in a routeless engine, whose `externalRoutes`
it therefore ignores, also like v1. Before the first transition, a route that
needs params gives no URL, as Ember's routing service does for `<LinkTo>`. What
it doesn't implement is under [Not covered yet](#not-covered-yet).

## Testing an engine

`ember-engines-runtime/test-support` keeps v1's API. `setupEngine(hooks,
'name')` boots the engine before each test and sets `this.engine`: look its
routes, controllers and services up there, and render its components with
`render(template, { owner: this.engine })`. `loadEngine('name')` does the same
for one engine, loading a lazy engine first the way `@embroider/router` does.

What changes from v1: no `service:asset-loader` and no AMD `require`. A lazy
engine is a loader in the app's `modules` until it's loaded: `loadEngine` asks
the resolver for it, calls it, and passes the module to the resolver's
`addModules`. That happens before any registry lookup for the engine, because
the registry would cache the loader as the engine.

## What a no-compat app has to do today

1. **Register engines and route maps.** `@embroider/core` emits
   `window._embroiderEngineBundles_` (and `_embroiderRouteBundles_` for
   `splitAtRoutes`) only inside `@embroider/virtual/compat-modules`, which a
   strict-resolver app doesn't import. `runtime/vite.mjs` generates `modules`
   entries from package metadata instead, with keys `./engines/<name>` and
   `./route-maps/<name>`. A lazy engine's entry is a loader,
   `() => import('blog/engine')`, so there's no global. When the app's own
   package is an engine (an engine's demo app and tests), the plugin registers
   it from `src/`, eagerly, so a demo app spreads the same `modules` as any
   host.
   `pnpm demo:no-registration` shows the failure without it. Filed as
   embroider-build/embroider#2863, which waits on Embroider's config file
   support.
2. **Use `@embroider/router` 4.0 or later.** 3.x only enables lazy loading
   when the macros global config has `@embroider/core: { active: true }`, which
   only compat sets. embroider-build/embroider#2848 removed that gate, and 4.0.0
   is the first release without it. 4.0.1 also recovers when a bundle fails to
   load (embroider-build/embroider#2870). To load engines registered as
   loaders, `patches/` applies embroider-build/embroider#2879, which adds a
   fallback to its `lazyEngine()`: when the global has no bundle for an
   engine, it asks the resolver for `engine:<name>`, and a function without a
   prototype (an Engine class always has one) is a loader it calls on the
   engine's first visit. Calling that loader early is all a prefetch needs.
   Compat apps keep using the global.
3. **Register nested routable engines on the host.** Ember's router builds
   every routable engine instance from the root owner. The plugin finds them
   through the engines' dependencies.
4. **List addon services resolved by name** in the app's and each engine's
   `modules`. Nothing merges `app-js` any more. A missing entry fails silently
   (empty render).
5. **Add `assets()` from `@embroider/vite`.** It serves and copies v2 addons'
   `public-assets`, such as an engine's images. `classicEmberSupport()`
   includes it, so a compat app has it already; a no-compat app adds it to its
   Vite plugins. Without it, an engine's images get the app's `index.html`.

## Engine types

| Type | `package.json` | Loads |
| --- | --- | --- |
| Lazy, routable | `lazy-engine: true`, exports `./routes` and `./engine`, `implicit-modules: ["./routes.js"]` | Its own JS and CSS, when one of its routes is entered (`@embroider/router`) |
| Eager, routable | Exports `./routes` and `./engine`, `implicit-modules: ["./routes.js"]`, no `lazy-engine` | With the host, at boot |
| Routeless | Exports only `./engine`, no `lazy-engine` | With the host, at boot; rendered with `{{mount "name"}}` |

- A routeless engine can't be lazy: nothing routes into it, so nothing would
  load it. `runtime/vite.mjs` rejects a lazy engine without `./routes`.
- A routeless engine's application template is a `.gjs` `<template>`
  (`widget/src/templates/application.gjs`), which needs Ember 7.5
  (emberjs/ember.js#21807). Before that, `{{mount}}` called it as a template
  factory, so it had to be a `precompileTemplate()`. That's why `widget`
  requires `ember-source >= 7.5.0-beta.4`. The other engines should work from
  7.2, the runtime's floor: CI runs the suite on 7.2.1 and 7.4.2, but the
  spike's own engines only on the beta.
- Laziness is static. v1 apps often turned lazy loading off in development
  (`lazyLoading.enabled = EMBER_ENV !== 'development'` in the engine's
  `index.js`). `lazy-engine` is package metadata, so an engine is lazy, or
  eager, in every environment, and development and tests behave like
  production.

## What an engine package needs

- Keyword `ember-engine`, `ember-addon.lazy-engine: true`, and
  `implicit-modules: ["./routes.js"]` for compat apps.
- Exports for `./engine`, `./engine.js`, `./routes` and `./routes.js` (compat
  imports `routes.js`).
- `routes.js` default-exports the route map as a plain function. Compat apps
  need ember-resolver 13.3 or later for that; older versions only accept a map
  wrapped in v1's `buildRoutes`.
- `engine.js` extends `ember-engines-runtime/engine`, sets `engineName`, and
  declares `modules = import.meta.glob(...)`, expanded at build time.
- Styles imported from `engine.js`, compiled at build time. Sass works when
  the build compiles it, as tsdown does.
- Optionally, a `workspace-source` condition for monorepo dev. Don't use the
  standard `development` condition: every consumer's dev server would then
  compile the engine's source.
- Declarations only if the engine is published. An app's private engines
  (workspace packages nobody installs) can skip them; in one app that was
  about three quarters of each engine's build time. Hosts and engines that
  import another engine can type-check its source through the same custom
  condition (`"customConditions": ["workspace-source"]` in `tsconfig.json`).
