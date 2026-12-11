// Debug GUI across the worker boundary. The render side declares controls with a small
// subset of the Tweakpane API, and the page builds the real pane from the messages.
// Options must survive structured clone: no `format` function. A binding does not follow
// a value changed by the render side, the page only sends its own edits.

import { addGuiCopyButton } from './guiCopyButton.js'




// Render side: webgl.$gui
export function createGuiBridge(post) {
    const entries = new Map()
    let uid = 0

    // Every folder copy button, so one export can dump the values of all folders
    const snippets = []

    // The page has the clipboard: the snippet goes back as an event, main.js writes it
    function postCopy(text) {
        post({ type: 'event', name: 'gui:copy', detail: text })
    }

    function control(entry) {
        return {
            on(event, fn) {
                entry.listeners.push(fn)
                return this
            }
        }
    }

    function createFolder(parentId, title = 'Root') {
        return {
            addFolder({ title, expanded = false }) {
                const id = ++uid
                post({ type: 'gui', op: 'folder', id, parentId, title, expanded })
                return createFolder(id, title)
            },

            // Copy icon in the folder title bar, buildSnippet returns the text to copy
            addCopyButton(buildSnippet) {
                const id = ++uid
                snippets.push({ title, buildSnippet })
                entries.set(id, { listeners: [ () => postCopy(buildSnippet()) ] })
                post({ type: 'gui', op: 'copy', id, parentId })
            },

            addButton({ title }) {
                const id = ++uid
                const entry = { listeners: [] }
                entries.set(id, entry)
                post({ type: 'gui', op: 'button', id, parentId, title })
                return control(entry)
            },

            addBinding(target, key, options = {}) {
                const id = ++uid
                const entry = { target, key, listeners: [] }
                entries.set(id, entry)
                post({ type: 'gui', op: 'binding', id, parentId, key, value: target[key], options })
                return control(entry)
            },
        }
    }

    const root = createFolder(0)

    root.copyAll = () => {
        const text = snippets
            .map(({ title, buildSnippet }) => '// ' + title + '\n' + buildSnippet())
            .join('\n\n')
        postCopy(text)
    }

    root.dispatch = (id, value) => {
        const entry = entries.get(id)
        if (!entry) return
        if (entry.target) entry.target[entry.key] = value
        for (let i = 0; i < entry.listeners.length; i++) entry.listeners[i]({ value })
    }

    return root
}




// Page side: builds the pane under `page` and sends the edits back as 'guiEvent'
export function createGuiHost(send, page) {
    const folders = new Map([[0, page]])

    return function handle(message) {
        const parent = folders.get(message.parentId) ?? page
        const { id } = message

        if (message.op === 'folder') {
            folders.set(id, parent.addFolder({ title: message.title, expanded: message.expanded }))
        } else if (message.op === 'button') {
            parent.addButton({ title: message.title })
                .on('click', () => send({ type: 'guiEvent', id }))
        } else if (message.op === 'copy') {
            addGuiCopyButton(parent, () => send({ type: 'guiEvent', id }))
        } else if (message.op === 'binding') {
            const state = { [message.key]: message.value }
            parent.addBinding(state, message.key, message.options)
                .on('change', event => send({ type: 'guiEvent', id, value: event.value }))
        }
    }
}
