# CHANGELOG
> feat(editor): floating panels over the canvas

- editor on wide screens: canvas fills the editor, toolbar, step list, messages and step form float over it, each docking in from its edge
- one-row toolbar with a breadcrumb back link, publish action last
- side panels scroll inside `.wf-side-scroll`, so a host frame stays put; thin scrollbars shown on hover, no horizontal overflow
- step search stays pinned while the step list scrolls
- step form panel sized to its content
- fit view keeps the steps clear of panels marked `data-wf-avoid`
- canvas tools centered at the bottom
