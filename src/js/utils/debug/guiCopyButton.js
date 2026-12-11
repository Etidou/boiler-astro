// Copy icon in the title bar of a Tweakpane folder. The title bar has overflow hidden and an
// absolute chevron: the button must be an absolute <div>, not an in-flow element.
const ICON_ATTRS = 'width="11" height="11" viewBox="0 0 24 24" fill="none" '
    + 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'

const COPY_ICON = '<svg ' + ICON_ATTRS + '>'
    + '<rect x="9" y="9" width="12" height="12" rx="2"/>'
    + '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>'

const CHECK_ICON = '<svg ' + ICON_ATTRS + '><polyline points="20 6 9 17 4 12"/></svg>'

const CHECK_DURATION = 1000




export function addGuiCopyButton(folder, onClick) {
    const titleBar = folder.element.querySelector('.tp-fldv_b')
    if (!titleBar) return

    const button = document.createElement('div')
    button.innerHTML = COPY_ICON
    button.title = 'Copy config'
    Object.assign(button.style, {
        position: 'absolute',
        top: '0',
        bottom: '0',
        // Clears the chevron zone: usz square + 4px gap + horizontal padding
        right: 'calc(4px + var(--cnt-usz) + var(--cnt-hp))',
        display: 'flex',
        alignItems: 'center',
        padding: '0 4px',
        opacity: '0.6',
        cursor: 'pointer',
        pointerEvents: 'auto',
        zIndex: '10',
    })

    button.addEventListener('mouseenter', () => { button.style.opacity = '1' })
    button.addEventListener('mouseleave', () => { button.style.opacity = '0.6' })

    // Capture, and no propagation: a click on the title bar also folds the folder
    button.addEventListener('click', event => {
        event.stopPropagation()
        event.stopImmediatePropagation()
        event.preventDefault()
        onClick()
        button.innerHTML = CHECK_ICON
        setTimeout(() => { button.innerHTML = COPY_ICON }, CHECK_DURATION)
    }, { capture: true })

    titleBar.appendChild(button)
}
