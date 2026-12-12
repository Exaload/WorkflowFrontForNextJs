# CHANGELOG
> feat(editor): rename from title, palette fixes

- editor title is a button that turns into a field: enter or blur saves through `updateWorkflow`, escape cancels
- breadcrumb "/" moved onto the title so the back link hover no longer underlines it
- step search sits on a solid band while the list scrolls under it
- step rows hover with a plain tint (`--wf-hover`, default `--exa-tint-2`), no border
