# CHANGELOG
> feat(list): workflow cards with step chain

- `WorkflowList` renders one card per workflow: name and switch, description, status chips, step chain, edit button and last run
- `intro` prop puts the host's text beside the create button and the workflow count; search and filters sit below
- `WorkflowSummary.stepTypes` (optional, flow order) feeds the chain, trigger tile in the accent, past 8 steps a count
- labels `editWorkflow`, `workflowCount`, `stepsLabel` replace the table column labels
