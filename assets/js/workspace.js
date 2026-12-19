document.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('[data-workspace]')
  if (!root) return

  const links = Array.from(root.querySelectorAll('[data-workspace-link]'))
  const panels = Array.from(root.querySelectorAll('[data-workspace-panel]'))
  const title = root.querySelector('[data-workspace-title]')
  const eyebrow = root.querySelector('[data-workspace-eyebrow]')
  const nav = root.querySelector('[data-workspace-nav]')
  const menuToggle = root.querySelector('[data-workspace-menu-toggle]')
  const main = root.querySelector('.workspace-main')

  const first = panels[0]?.dataset.workspacePanel || 'dashboard'
  const validIds = new Set(panels.map((panel) => panel.dataset.workspacePanel))

  const setMenu = (open) => {
    nav?.classList.toggle('hidden', !open)
    menuToggle?.setAttribute('aria-expanded', String(open))
  }

  const activate = (requested) => {
    const id = validIds.has(requested) ? requested : first
    panels.forEach((panel) => { panel.hidden = panel.dataset.workspacePanel !== id })
    links.forEach((link) => {
      const active = link.dataset.workspaceLink === id || (link.classList.contains('workspace-nav-link') && link.dataset.workspaceLink === 'cursos' && /^(editar|contenido)-/.test(id))
      link.classList.toggle('is-active', active)
      link.setAttribute('aria-current', active ? 'page' : 'false')
    })

    const activePanel = panels.find((panel) => panel.dataset.workspacePanel === id)
    if (title && activePanel?.dataset.title) title.textContent = activePanel.dataset.title
    if (eyebrow && activePanel?.dataset.eyebrow) eyebrow.textContent = activePanel.dataset.eyebrow

    if (main) main.scrollTop = 0
    if (window.innerWidth < 1024) setMenu(false)
  }

  links.forEach((link) => link.addEventListener('click', (event) => {
    const id = link.dataset.workspaceLink
    if (!validIds.has(id) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (location.hash !== '#' + id) location.hash = id
    else activate(id)
  }))

  menuToggle?.addEventListener('click', () => setMenu(nav?.classList.contains('hidden')))
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && window.innerWidth < 1024 && nav && !nav.classList.contains('hidden')) {
      setMenu(false)
      menuToggle?.focus()
    }
  })

  window.addEventListener('hashchange', () => activate(location.hash.replace('#', '')))
  activate(location.hash.replace('#', '') || first)

  /* Dashboard del estudiante: selección de cursos renderizados por PHP. */
  const dashboard = root.querySelector('[data-student-dashboard]')
  if (dashboard) {
    const courseButtons = Array.from(dashboard.querySelectorAll('[data-dashboard-course]'))
    const search = dashboard.querySelector('[data-dashboard-search]')
    const empty = dashboard.querySelector('[data-dashboard-empty]')
    const focus = (key) => dashboard.querySelector(`[data-dashboard-focus-${key}]`)

    const selectCourse = (button) => {
      if (!button) return
      courseButtons.forEach((item) => item.classList.toggle('is-current', item === button))
      const data = button.dataset

      if (focus('title')) focus('title').textContent = data.courseTitle || ''
      if (focus('category')) focus('category').textContent = data.courseCategory || ''
      if (focus('level')) focus('level').textContent = data.courseLevel || ''
      if (focus('next')) focus('next').textContent = data.courseNext || ''
      if (focus('description')) focus('description').textContent = data.courseDescription || ''
      if (focus('progress')) focus('progress').textContent = `${data.courseProgress || 0}%`
      if (focus('progress-bar')) focus('progress-bar').style.width = `${data.courseProgress || 0}%`
      if (focus('link')) focus('link').setAttribute('href', data.courseHref || '#')

      const image = focus('image')
      if (image) {
        image.src = data.courseImage || image.src
        image.alt = data.courseTitle || ''
      }

      const firstLessonTitle = dashboard.querySelector('[data-dashboard-lesson-list] strong')
      if (firstLessonTitle) firstLessonTitle.textContent = data.courseNext || 'Continúa donde te quedaste'
    }

    courseButtons.forEach((button) => button.addEventListener('click', () => selectCourse(button)))

    search?.addEventListener('input', () => {
      const term = search.value.trim().toLocaleLowerCase('es')
      let visible = 0
      courseButtons.forEach((button) => {
        const haystack = `${button.dataset.courseTitle || ''} ${button.dataset.courseCategory || ''} ${button.dataset.courseLevel || ''}`.toLocaleLowerCase('es')
        const match = term === '' || haystack.includes(term)
        button.hidden = !match
        if (match) visible += 1
      })
      if (empty) empty.classList.toggle('hidden', visible !== 0)
    })
  }

  /* Mensajes: los datos PHP se renderizan con JS normal, sin Vue ni API. */
  root.querySelectorAll('[data-messages-panel]').forEach((panel) => {
    const thread = panel.querySelector('[data-message-thread]')
    const buttons = Array.from(panel.querySelectorAll('[data-conversation-button]'))
    const dataNode = panel.querySelector('[data-conversation-data]')
    if (!thread || !dataNode) return

    let conversations = []
    try {
      conversations = JSON.parse(dataNode.textContent || '[]')
    } catch {
      conversations = []
    }

    const state = new Map(conversations.map((conversation) => [String(conversation.id), {
      ...conversation,
      messages: Array.isArray(conversation.messages) ? [...conversation.messages] : [],
    }]))

    let activeId = String(buttons.find((button) => button.classList.contains('is-selected'))?.dataset.conversationId || conversations[0]?.id || '')
    const stream = thread.querySelector('[data-message-stream]')
    const nameNode = thread.querySelector('[data-thread-name]')
    const courseNode = thread.querySelector('[data-thread-course]')
    const avatarNode = thread.querySelector('[data-thread-avatar]')
    const avatarImageNode = thread.querySelector('[data-thread-avatar-image]')

    const formatDate = (date) => {
      if (!date) return ''
      const parsed = new Date(`${date}T12:00:00`)
      if (Number.isNaN(parsed.getTime())) return date
      return new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).format(parsed)
    }

    const renderMessages = (conversation) => {
      if (!stream || !conversation) return
      stream.replaceChildren()

      conversation.messages.forEach((message) => {
        const article = document.createElement('article')
        article.className = `max-w-[82%] p-4 text-sm leading-6 ${message.from === 'me' ? 'ml-auto bg-aula-green-dark text-white' : 'bg-white/[0.05] text-white/75'}`

        const text = document.createElement('p')
        text.textContent = message.text || ''
        const meta = document.createElement('span')
        meta.className = 'mt-2 block text-[10px] uppercase tracking-[0.08em] text-white/35'
        meta.textContent = message.time === 'Ahora' ? 'Ahora' : `${formatDate(message.date)} · ${message.time || ''}`

        article.append(text, meta)
        stream.appendChild(article)
      })

      requestAnimationFrame(() => { stream.scrollTop = stream.scrollHeight })
    }

    const selectConversation = (id) => {
      const conversation = state.get(String(id))
      if (!conversation) return
      activeId = String(id)
      buttons.forEach((button) => button.classList.toggle('is-selected', button.dataset.conversationId === activeId))
      if (nameNode) nameNode.textContent = conversation.participant || 'Conversación'
      if (courseNode) courseNode.textContent = conversation.course || ''
      if (conversation.avatarUrl) {
        if (avatarImageNode) {
          avatarImageNode.src = conversation.avatarUrl
          avatarImageNode.alt = `Foto de ${conversation.participant || 'perfil'}`
          avatarImageNode.classList.remove('hidden')
        }
        avatarNode?.classList.add('hidden')
      } else {
        avatarImageNode?.classList.add('hidden')
        if (avatarNode) {
          avatarNode.textContent = conversation.avatar || 'AG'
          avatarNode.classList.remove('hidden')
        }
      }
      renderMessages(conversation)
    }

    const form = thread.querySelector('[data-message-form]')
    const courseInput = form?.querySelector('[data-message-course-id]')

    const originalSelectConversation = selectConversation
    const selectConversationWithCourse = (id) => {
      originalSelectConversation(id)
      const conversation = state.get(String(id))
      if (courseInput && conversation?.courseId) {
        courseInput.value = String(conversation.courseId)
      }
    }

    buttons.forEach((button) => {
      button.addEventListener('click', () => selectConversationWithCourse(button.dataset.conversationId))
    })

    if (activeId) selectConversationWithCourse(activeId)
  })
})

document.querySelectorAll('[data-course-filter-toolbar]').forEach(toolbar => {
  const panel = toolbar.closest('[data-workspace-panel]');
  const search = toolbar.querySelector('[data-course-search]');
  const status = toolbar.querySelector('[data-course-status]');
  const items = Array.from(panel.querySelectorAll('[data-course-filter-item]'));
  const normalize = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const apply = () => {
    const query = normalize(search.value);
    items.forEach(item => {
      item.hidden = !(normalize(item.dataset.courseSearchText).includes(query) &&
        (status.value === 'all' || item.dataset.courseStatus === status.value));
    });
    panel.querySelectorAll('[data-course-group]').forEach(heading => {
      heading.hidden = !items.some(item => !item.hidden &&
        (heading.dataset.courseGroup === 'catalog' ? item.dataset.courseStatus === 'catalog' : item.dataset.courseStatus !== 'catalog'));
    });
    panel.querySelector('[data-course-no-results]').hidden = items.some(item => !item.hidden);
  };
  search.addEventListener('input', apply);
  status.addEventListener('change', apply);
  apply();
});
