import { createRouter, createWebHashHistory } from 'vue-router'
import WorkbenchView from './views/WorkbenchView.vue'
import ScrapView from './views/ScrapView.vue'
import NotebookView from './views/NotebookView.vue'
import BinderView from './views/BinderView.vue'
import VignetteView from './views/VignetteView.vue'
import VerseView from './views/VerseView.vue'
import VerseComposerView from './views/VerseComposerView.vue'
import VerseReadView from './views/VerseReadView.vue'
import VerseCardsView from './views/VerseCardsView.vue'
import LoomView from './views/LoomView.vue'
import LoomWeaveView from './views/LoomWeaveView.vue'
import FableView from './views/FableView.vue'
import CollageView from './views/CollageView.vue'
import CollageStudioView from './views/CollageStudioView.vue'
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
  { path: '/verse', component: VerseView, meta: { title: 'verse.title' } },
  { path: '/verse/new', component: VerseComposerView, meta: { title: 'verse.composeNew' } },
  { path: '/verse/cards', component: VerseCardsView, meta: { title: 'verse.cardsTitle' } },
  { path: '/verse/:id', component: VerseReadView, props: true, meta: { title: 'verse.title' } },
  { path: '/verse/:id/edit', component: VerseComposerView, props: true, meta: { title: 'verse.composeEdit' } },
  { path: '/loom', component: LoomView, meta: { title: 'loom.title' } },
  { path: '/loom/new', component: LoomWeaveView, meta: { title: 'loom.newTitle' } },
  { path: '/loom/:id', component: FableView, props: true, meta: { title: 'loom.title' } },
  { path: '/collage', component: CollageView, meta: { title: 'collage.title' } },
  { path: '/collage/:id', component: CollageStudioView, props: true, meta: { title: 'collage.title' } },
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
