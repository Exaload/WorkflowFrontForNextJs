// Every visible string of the library. A host passes its own object (or a spread of
// `frLabels` / `enLabels` with a few overrides) to `WorkflowsProvider`.

import type { Capability } from './contract/manifest.ts'
import type { RunEventType, RunStatus, VersionAuthor, VersionState } from './contract/workflow.ts'
import type { ConnectError, IssueSayer } from './model/graphOps.ts'

export interface CronLabels {
    everyMinute: string
    everyMinutes: (n: number) => string
    hourly: (minute: number) => string
    daily: (time: string) => string
    weekly: (days: string, time: string) => string
    monthly: (day: number, time: string) => string
    custom: string
    invalid: string
    /** Sunday first, as cron numbers them. */
    dayNames: string[]
    joinDays: (names: string[]) => string
}

export interface WorkflowLabels {
    /** BCP 47 tag used for dates and relative times. */
    locale: string
    loading: string
    retry: string
    close: string
    /** Back link above the editor and run titles. */
    back: string
    /** Tooltip and accessible name of the clickable workflow title. */
    renameWorkflow: string
    errorGeneric: string
    agent: string

    // List
    listEmpty: string
    listEmptyHint: string
    newWorkflow: string
    newWorkflowName: string
    showArchived: string
    statusLive: string
    statusDraft: string
    statusAgentDraft: (agent: string) => string
    statusDisabled: string
    statusArchived: string
    enableToggle: (name: string) => string
    enableNeedsLive: string
    lastRun: string
    neverRun: string
    searchWorkflows: string
    filterLabel: string
    filterAll: string
    filterActive: string
    filterReview: string
    filterArchived: string
    noMatch: string
    /** The button at the foot of a workflow card that opens the editor. */
    editWorkflow: string
    workflowCount: (n: number) => string
    /** Accessible name of the step icons drawn on a card. */
    stepsLabel: string
    triggerNone: string

    // Editor toolbar and review
    saveDraft: string
    saved: string
    unsaved: string
    check: string
    checkOk: string
    dryRun: string
    promote: string
    promoted: string
    promoteBlocked: string
    versions: string
    discardDraft: string
    discarded: string
    reviewTitle: (agent: string) => string
    diffAdded: (n: number) => string
    diffRemoved: (n: number) => string
    diffChanged: (n: number) => string
    diffWires: (n: number) => string
    diffNothing: string
    diffNew: (n: number) => string
    validatorReport: string
    noIssues: string
    issueError: string
    issueWarning: string
    issueMessage: IssueSayer

    // Palette and canvas
    paletteTitle: string
    paletteSearch: string
    paletteEmpty: string
    unavailable: string
    zoomIn: string
    zoomOut: string
    fitView: string
    autoLayout: string
    canvasEmpty: string
    removeWire: string
    /** Tooltip of a dashed wire drawn for a `{{ nodes.<id>... }}` reference. */
    referenceWire: string
    nodeIssues: (n: number) => string
    unknownNode: string
    connectErrors: Record<ConnectError, string>

    // Step form
    stepName: string
    deleteStep: string
    insertRef: string
    refHint: string
    refTrigger: string
    refRunId: string
    refRunStarted: string
    selectStepHint: string
    requiredField: string
    /** Help under a field whose input port is wired (short field, then long text). */
    wireFills: string
    wireAppends: string
    choose: string
    capabilityNames: Record<Capability, string>
    /** Plain name of an ability such as `gmail.send`; unknown ones come back as written. */
    abilityName: (ability: string) => string
    credentialNone: string
    credentialManage: string
    credentialReconnect: string
    credentialMissing: string
    /** Warning under an account that lacks what the step needs; `abilities` is a joined list of names. */
    credentialLacks: (abilities: string) => string
    cron: CronLabels

    // Step list (narrow screens)
    stepsTitle: string
    stepsEmpty: string
    addStep: string
    editStep: string
    stepNumber: (n: number) => string
    receives: string
    receivesNothing: string
    noInputs: string
    addSource: string
    removeSource: (name: string) => string
    stepFrom: (step: string, port: string) => string
    /** Step list line for a reference: this step reads the results of `step`. */
    usesStep: (step: string) => string

    // Runs
    runStatus: Record<RunStatus, string>
    runEvent: Record<RunEventType, string>
    runTrigger: (trigger: string) => string
    /** Shown after "Started by" for the `manual` and `dry_run` triggers. */
    runManual: string
    runTriggerDry: string
    runDry: string
    runDuration: (seconds: number) => string
    runCancel: string
    runLive: string
    runOutputs: string
    runNoEvents: string
    runGroupRun: string
    runsEmpty: string
    loadMore: string
    jsonEmpty: string
    jsonItems: (n: number) => string

    // Versions
    versionNumber: (n: number) => string
    versionState: Record<VersionState, string>
    versionAuthor: Record<VersionAuthor, string>
    versionNoNote: string
    versionRestore: string
    versionRestored: string
    versionsEmpty: string
}

/** `drive.read` becomes "Drive (read)": known services and verbs are translated, others stay as written. */
function abilityNamer(services: Record<string, string>, verbs: Record<string, string>): (ability: string) => string {
    return (ability) => {
        const [service, verb] = ability.split('.', 2)
        if (!service || !verb) return ability
        return `${services[service] ?? service} (${verbs[verb] ?? verb})`
    }
}

export const frLabels: WorkflowLabels = {
    locale: 'fr-FR',
    loading: 'Chargement…',
    retry: 'Réessayer',
    close: 'Fermer',
    back: 'Workflows',
    renameWorkflow: 'Renommer le workflow',
    errorGeneric: 'Une erreur est survenue.',
    agent: 'Loïc',

    listEmpty: 'Aucun workflow pour l’instant.',
    listEmptyHint: 'Crée ton premier workflow : un déclencheur, quelques étapes, et il tourne tout seul.',
    newWorkflow: 'Nouveau workflow',
    newWorkflowName: 'Nouveau workflow',
    showArchived: 'Afficher les archivés',
    statusLive: 'En service',
    statusDraft: 'Brouillon en attente',
    statusAgentDraft: (agent) => `Brouillon de ${agent} à relire`,
    statusDisabled: 'Désactivé',
    statusArchived: 'Archivé',
    enableToggle: (name) => `Activer ${name}`,
    enableNeedsLive: 'Mets d’abord un brouillon en service pour l’activer.',
    lastRun: 'Dernière exécution',
    neverRun: 'Jamais exécuté',
    searchWorkflows: 'Chercher un workflow',
    filterLabel: 'Filtrer les workflows',
    filterAll: 'Tous',
    filterActive: 'Actifs',
    filterReview: 'À relire',
    filterArchived: 'Archivés',
    noMatch: 'Aucun workflow ne correspond.',
    editWorkflow: 'Modifier',
    workflowCount: (n) => (n > 1 ? `${n} workflows` : `${n} workflow`),
    stepsLabel: 'Étapes',
    triggerNone: 'Aucun déclencheur',

    saveDraft: 'Enregistrer le brouillon',
    saved: 'Brouillon enregistré.',
    unsaved: 'Modifications non enregistrées',
    check: 'Vérifier',
    checkOk: 'Aucun problème trouvé.',
    dryRun: 'Essai à blanc',
    promote: 'Mettre en service',
    promoted: 'Le workflow est en service.',
    promoteBlocked: 'Corrige les erreurs avant de mettre en service.',
    versions: 'Versions',
    discardDraft: 'Écarter le brouillon',
    discarded: 'Brouillon écarté.',
    reviewTitle: (agent) => `${agent} a écrit un brouillon`,
    diffAdded: (n) => (n === 1 ? '1 étape ajoutée' : `${n} étapes ajoutées`),
    diffRemoved: (n) => (n === 1 ? '1 étape retirée' : `${n} étapes retirées`),
    diffChanged: (n) => (n === 1 ? '1 étape modifiée' : `${n} étapes modifiées`),
    diffWires: (n) => (n === 1 ? '1 lien changé' : `${n} liens changés`),
    diffNothing: 'Aucune différence avec la version en service.',
    diffNew: (n) => (n === 1 ? 'Première version : 1 étape' : `Première version : ${n} étapes`),
    validatorReport: 'Rapport du vérificateur',
    noIssues: 'Aucun problème trouvé.',
    issueError: 'Erreur',
    issueWarning: 'Avertissement',
    issueMessage: (code, detail) => {
        switch (code) {
            case 'unknown_type': return 'Type d’étape inconnu ou version non prise en charge'
            case 'missing_input': return `L’entrée “${detail.port}” n’est pas reliée`
            case 'missing_config': return `Le réglage “${detail.field}” est vide`
            case 'cycle': return 'Les étapes forment une boucle'
            case 'no_trigger': return 'Il manque un déclencheur'
            case 'many_triggers': return 'Un seul déclencheur est permis'
            case 'unknown_credential': return 'Le compte choisi n’est plus relié'
        }
    },

    paletteTitle: 'Étapes',
    paletteSearch: 'Chercher une étape',
    paletteEmpty: 'Aucune étape ne correspond.',
    unavailable: 'Indisponible',
    zoomIn: 'Zoomer',
    zoomOut: 'Dézoomer',
    fitView: 'Tout voir',
    autoLayout: 'Ranger les étapes',
    canvasEmpty: 'Choisis un déclencheur dans la liste pour commencer.',
    removeWire: 'Retirer ce lien',
    referenceWire: 'référence',
    nodeIssues: (n) => (n === 1 ? '1 problème' : `${n} problèmes`),
    unknownNode: 'Étape inconnue',
    connectErrors: {
        type_mismatch: 'Ces deux ports ne sont pas du même type.',
        same_node: 'Une étape ne peut pas se relier à elle-même.',
        occupied: 'Cette entrée est déjà reliée.',
        cycle: 'Ce lien ferait tourner les étapes en boucle.',
        unknown_port: 'Ce port n’existe pas.',
    },

    stepName: 'Nom de l’étape',
    deleteStep: 'Supprimer l’étape',
    insertRef: 'Insérer une valeur',
    refHint: 'Tu peux écrire {{ … }} pour utiliser une valeur d’une étape précédente.',
    refTrigger: 'Ce qui a lancé l’exécution',
    refRunId: 'Identifiant de l’exécution',
    refRunStarted: 'Début de l’exécution',
    selectStepHint: 'Sélectionne une étape pour la régler.',
    requiredField: 'requis',
    wireFills: 'Laisse vide : l\'étape reliée remplit ce champ.',
    wireAppends: 'Ce que donne l\'étape reliée s\'ajoute à la suite.',
    choose: 'Choisir…',
    capabilityNames: {
        reads_private: 'Lit tes données privées',
        writes_public: 'Publie en public',
        sends_message: 'Envoie un message',
        device_local: 'Agit sur ton appareil',
        network: 'Appelle internet',
        llm: 'Utilise un modèle de langage',
        code: 'Exécute du code',
    },
    abilityName: abilityNamer(
        { drive: 'Drive', gmail: 'Gmail', calendar: 'Agenda', contacts: 'Contacts', icloud: 'iCloud', device: 'Appareil' },
        { read: 'lecture', write: 'écriture', send: 'envoi', delete: 'suppression', run: 'exécution' },
    ),
    credentialNone: 'Aucun compte relié.',
    credentialManage: 'Gérer mes comptes',
    credentialReconnect: 'à reconnecter',
    credentialMissing: 'Compte introuvable',
    credentialLacks: (abilities) => `Ce compte ne permet pas : ${abilities}`,
    cron: {
        everyMinute: 'Toutes les minutes',
        everyMinutes: (n) => `Toutes les ${n} minutes`,
        hourly: (minute) => (minute === 0 ? 'Toutes les heures pile' : `Toutes les heures, à la minute ${minute}`),
        daily: (time) => `Tous les jours à ${time}`,
        weekly: (days, time) => `Chaque ${days} à ${time}`,
        monthly: (day, time) => `Le ${day} de chaque mois à ${time}`,
        custom: 'Planning personnalisé',
        invalid: 'Planning invalide : il faut 5 champs (minute, heure, jour, mois, jour de la semaine).',
        dayNames: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
        joinDays: (names) => (names.length < 2
            ? names.join('')
            : `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`),
    },

    stepsTitle: 'Étapes',
    stepsEmpty: 'Aucune étape pour l’instant.',
    addStep: 'Ajouter une étape',
    editStep: 'Régler',
    stepNumber: (n) => `Étape ${n}`,
    receives: 'Reçoit',
    receivesNothing: 'Rien',
    noInputs: 'Cette étape ne reçoit rien.',
    addSource: 'Ajouter une source',
    removeSource: (name) => `Retirer ${name}`,
    stepFrom: (step, port) => `${step} : ${port}`,
    usesStep: (step) => `Utilise les résultats de ${step}`,

    runStatus: {
        queued: 'En attente',
        running: 'En cours',
        waiting: 'En pause',
        succeeded: 'Réussie',
        failed: 'Échouée',
        cancelled: 'Arrêtée',
    },
    runEvent: {
        run_started: 'Exécution lancée',
        node_started: 'Étape démarrée',
        node_output: 'Résultat',
        node_failed: 'Étape échouée',
        node_skipped: 'Étape ignorée',
        node_waiting: 'Étape en pause',
        log: 'Message',
        run_succeeded: 'Exécution réussie',
        run_failed: 'Exécution échouée',
        run_cancelled: 'Exécution arrêtée',
    },
    runTrigger: (trigger) => `Lancée par ${trigger}`,
    runManual: 'à la main',
    runTriggerDry: 'essai à blanc',
    runDry: 'Essai à blanc',
    runDuration: (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`),
    runCancel: 'Arrêter l’exécution',
    runLive: 'Mise à jour en direct',
    runOutputs: 'Résultats',
    runNoEvents: 'Rien à afficher pour l’instant.',
    runGroupRun: 'Exécution',
    runsEmpty: 'Aucune exécution.',
    loadMore: 'Voir plus',
    jsonEmpty: 'vide',
    jsonItems: (n) => (n === 1 ? '1 élément' : `${n} éléments`),

    versionNumber: (n) => `Version ${n}`,
    versionState: { draft: 'Brouillon', live: 'En service', superseded: 'Remplacée' },
    versionAuthor: { user: 'toi', agent: 'Loïc' },
    versionNoNote: 'Sans note',
    versionRestore: 'Restaurer en brouillon',
    versionRestored: 'Brouillon créé à partir de cette version.',
    versionsEmpty: 'Aucune version.',
}

export const enLabels: WorkflowLabels = {
    locale: 'en-GB',
    loading: 'Loading…',
    retry: 'Try again',
    close: 'Close',
    back: 'Workflows',
    renameWorkflow: 'Rename the workflow',
    errorGeneric: 'Something went wrong.',
    agent: 'Loïc',

    listEmpty: 'No workflows yet.',
    listEmptyHint: 'Create your first workflow: a trigger, a few steps, and it runs by itself.',
    newWorkflow: 'New workflow',
    newWorkflowName: 'New workflow',
    showArchived: 'Show archived',
    statusLive: 'Live',
    statusDraft: 'Draft waiting',
    statusAgentDraft: (agent) => `Draft from ${agent} to review`,
    statusDisabled: 'Disabled',
    statusArchived: 'Archived',
    enableToggle: (name) => `Enable ${name}`,
    enableNeedsLive: 'Put a draft live before enabling it.',
    lastRun: 'Last run',
    neverRun: 'Never ran',
    searchWorkflows: 'Search workflows',
    filterLabel: 'Filter workflows',
    filterAll: 'All',
    filterActive: 'Active',
    filterReview: 'To review',
    filterArchived: 'Archived',
    noMatch: 'No workflow matches.',
    editWorkflow: 'Edit',
    workflowCount: (n) => (n === 1 ? '1 workflow' : `${n} workflows`),
    stepsLabel: 'Steps',
    triggerNone: 'No trigger',

    saveDraft: 'Save draft',
    saved: 'Draft saved.',
    unsaved: 'Unsaved changes',
    check: 'Check',
    checkOk: 'No problem found.',
    dryRun: 'Dry run',
    promote: 'Go live',
    promoted: 'The workflow is live.',
    promoteBlocked: 'Fix the errors before going live.',
    versions: 'Versions',
    discardDraft: 'Discard draft',
    discarded: 'Draft discarded.',
    reviewTitle: (agent) => `${agent} wrote a draft`,
    diffAdded: (n) => (n === 1 ? '1 step added' : `${n} steps added`),
    diffRemoved: (n) => (n === 1 ? '1 step removed' : `${n} steps removed`),
    diffChanged: (n) => (n === 1 ? '1 step changed' : `${n} steps changed`),
    diffWires: (n) => (n === 1 ? '1 wire changed' : `${n} wires changed`),
    diffNothing: 'No difference from the live version.',
    diffNew: (n) => (n === 1 ? 'First version: 1 step' : `First version: ${n} steps`),
    validatorReport: 'Validator report',
    noIssues: 'No problem found.',
    issueError: 'Error',
    issueWarning: 'Warning',
    issueMessage: (code, detail) => {
        switch (code) {
            case 'unknown_type': return 'Unknown step type or unsupported version'
            case 'missing_input': return `Input “${detail.port}” is not wired`
            case 'missing_config': return `Setting “${detail.field}” is empty`
            case 'cycle': return 'The steps loop back on themselves'
            case 'no_trigger': return 'A trigger is missing'
            case 'many_triggers': return 'Only one trigger is allowed'
            case 'unknown_credential': return 'The chosen account is no longer connected'
        }
    },

    paletteTitle: 'Steps',
    paletteSearch: 'Search steps',
    paletteEmpty: 'No step matches.',
    unavailable: 'Unavailable',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fitView: 'Fit to screen',
    autoLayout: 'Arrange steps',
    canvasEmpty: 'Pick a trigger from the list to start.',
    removeWire: 'Remove this wire',
    referenceWire: 'reference',
    nodeIssues: (n) => (n === 1 ? '1 problem' : `${n} problems`),
    unknownNode: 'Unknown step',
    connectErrors: {
        type_mismatch: 'These two ports are not the same type.',
        same_node: 'A step cannot connect to itself.',
        occupied: 'This input is already wired.',
        cycle: 'This wire would make the steps loop.',
        unknown_port: 'This port does not exist.',
    },

    stepName: 'Step name',
    deleteStep: 'Delete step',
    insertRef: 'Insert a value',
    refHint: 'Write {{ … }} to use a value from an earlier step.',
    refTrigger: 'What started the run',
    refRunId: 'Run id',
    refRunStarted: 'Run start time',
    selectStepHint: 'Select a step to edit it.',
    requiredField: 'required',
    wireFills: 'Leave empty: the linked step fills this field.',
    wireAppends: 'What the linked step gives is added after this text.',
    choose: 'Choose…',
    capabilityNames: {
        reads_private: 'Reads your private data',
        writes_public: 'Posts publicly',
        sends_message: 'Sends a message',
        device_local: 'Acts on your device',
        network: 'Calls the internet',
        llm: 'Uses a language model',
        code: 'Runs code',
    },
    abilityName: abilityNamer(
        { drive: 'Drive', gmail: 'Gmail', calendar: 'Calendar', contacts: 'Contacts', icloud: 'iCloud', device: 'Device' },
        { read: 'read', write: 'write', send: 'send', delete: 'delete', run: 'run' },
    ),
    credentialNone: 'No account connected.',
    credentialManage: 'Manage my accounts',
    credentialReconnect: 'reconnect needed',
    credentialMissing: 'Account not found',
    credentialLacks: (abilities) => `This account does not allow: ${abilities}`,
    cron: {
        everyMinute: 'Every minute',
        everyMinutes: (n) => `Every ${n} minutes`,
        hourly: (minute) => (minute === 0 ? 'Every hour on the hour' : `Every hour at minute ${minute}`),
        daily: (time) => `Every day at ${time}`,
        weekly: (days, time) => `Every ${days} at ${time}`,
        monthly: (day, time) => `On day ${day} of every month at ${time}`,
        custom: 'Custom schedule',
        invalid: 'Invalid schedule: it needs 5 fields (minute, hour, day, month, weekday).',
        dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        joinDays: (names) => (names.length < 2
            ? names.join('')
            : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`),
    },

    stepsTitle: 'Steps',
    stepsEmpty: 'No steps yet.',
    addStep: 'Add a step',
    editStep: 'Edit',
    stepNumber: (n) => `Step ${n}`,
    receives: 'Receives',
    receivesNothing: 'Nothing',
    noInputs: 'This step receives nothing.',
    addSource: 'Add a source',
    removeSource: (name) => `Remove ${name}`,
    stepFrom: (step, port) => `${step}: ${port}`,
    usesStep: (step) => `Uses the results of ${step}`,

    runStatus: {
        queued: 'Queued',
        running: 'Running',
        waiting: 'Paused',
        succeeded: 'Succeeded',
        failed: 'Failed',
        cancelled: 'Stopped',
    },
    runEvent: {
        run_started: 'Run started',
        node_started: 'Step started',
        node_output: 'Result',
        node_failed: 'Step failed',
        node_skipped: 'Step skipped',
        node_waiting: 'Step paused',
        log: 'Message',
        run_succeeded: 'Run succeeded',
        run_failed: 'Run failed',
        run_cancelled: 'Run stopped',
    },
    runTrigger: (trigger) => `Started by ${trigger}`,
    runManual: 'hand',
    runTriggerDry: 'a dry run',
    runDry: 'Dry run',
    runDuration: (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`),
    runCancel: 'Stop the run',
    runLive: 'Updating live',
    runOutputs: 'Results',
    runNoEvents: 'Nothing to show yet.',
    runGroupRun: 'Run',
    runsEmpty: 'No runs.',
    loadMore: 'Show more',
    jsonEmpty: 'empty',
    jsonItems: (n) => (n === 1 ? '1 item' : `${n} items`),

    versionNumber: (n) => `Version ${n}`,
    versionState: { draft: 'Draft', live: 'Live', superseded: 'Replaced' },
    versionAuthor: { user: 'you', agent: 'Loïc' },
    versionNoNote: 'No note',
    versionRestore: 'Restore as draft',
    versionRestored: 'Draft created from this version.',
    versionsEmpty: 'No versions.',
}

/** `frLabels` with "vous" for the reader: only the strings that address them differ. */
export const frLabelsFormal: WorkflowLabels = {
    ...frLabels,
    listEmptyHint: 'Créez votre premier workflow : un déclencheur, quelques étapes, et il tourne tout seul.',
    enableNeedsLive: 'Mettez d’abord un brouillon en service pour l’activer.',
    promoteBlocked: 'Corrigez les erreurs avant de mettre en service.',
    canvasEmpty: 'Choisissez un déclencheur dans la liste pour commencer.',
    refHint: 'Vous pouvez écrire {{ … }} pour utiliser une valeur d’une étape précédente.',
    selectStepHint: 'Sélectionnez une étape pour la régler.',
    capabilityNames: {
        ...frLabels.capabilityNames,
        reads_private: 'Lit vos données privées',
        device_local: 'Agit sur votre appareil',
    },
    versionAuthor: { ...frLabels.versionAuthor, user: 'vous' },
}

/** The label set for a language; `formal` picks "vous" over "tu" in French (English has one form). */
export function labelsFor(lang: 'fr' | 'en', formal: boolean): WorkflowLabels {
    if (lang === 'en') return enLabels
    return formal ? frLabelsFormal : frLabels
}
