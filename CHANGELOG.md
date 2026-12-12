# CHANGELOG
> feat(editor): fields filled by a wired input

- `ConfigField.input` names the input port that fills the field
- local validation no longer reports an empty required field whose input is wired
- config form hides "requis" on a wired field and says the linked step fills it or adds to it
