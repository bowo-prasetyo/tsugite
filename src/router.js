import { createRouter, createWebHashHistory } from 'vue-router'
import WorkbenchView from './views/WorkbenchView.vue'
import ScrapView from './views/ScrapView.vue'
import NotebookView from './views/NotebookView.vue'
import BinderView from './views/BinderView.vue'
import VignetteView from './views/VignetteView.vue'
import SettingsView from './views/SettingsView.vue'
import EngawaView from './views/EngawaView.vue'
import AboutView from './views/AboutView.vue'
import NotFoundView from './views/NotFoundView.vue'

// Hash history works on GitHub Pages without server-side rewrites.
export const routes = [
  { path: '/', component: WorkbenchView, meta: { title: 'workbench.title' } },
  { path: '/scrap/:id', component: ScrapView, props: true, meta: { title: 'scrap.editTitle' } },
  { path: '/notebook', component: NotebookView, meta: { title: 'notebook.title' } },
  { path: '/notebook/new', component: BinderView, meta: { title: 'binder.titleNew' } },
  { path: '/notebook/:id', component: VignetteView, props: true, meta: { title: 'notebook.vignettes' } },
  { path: '/notebook/:id/edit', component: BinderView, props: true, meta: { title: 'binder.titleEdit' } },
  { path: '/engawa', component: EngawaView, meta: { title: 'engawa.title' } },
  { path: '/settings', component: SettingsView, meta: { title: 'settings.title' } },
  { path: '/about', component: AboutView, meta: { title: 'about.title' } },
  { path: '/:pathMatch(.*)*', component: NotFoundView, meta: { title: 'notFound.title' } },
]

export function createAppRouter() {
  return createRouter({
    history: createWebHashHistory(),
    routes,
    scrollBehavior: () => ({ top: 0 }),
  })
}
