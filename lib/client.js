/**
 * dsh-local-voice browser half: settings page for the plugin (Plugins → DSH Local Voice) and a
 * shortcut section on the official Voice input bundle's page.
 *
 * API keys are read and written through the stable `credentials` Remote; model and provider
 * switches are volatile plugin configuration written through the stable `settings` Remote. This
 * module imports nothing from Harness Client packages at runtime; controls and styles are local.
 */
window.__ModuleLoader__.load({
  id: 'dsh-local-voice',
  meta() {
    return { stylesheets: { 'client.css': { text: () => CSS } } }
  },
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useId, useMemo, useRef, useState } = React

    const LOCAL_MODELS = [
 {
  "id": "parakeet-ultra",
  "name": "Parakeet TDT 0.6B Ultra (25 European languages, most accurate)",
  "family": "nemo-transducer",
  "sizeMB": 672,
  "languages": 26,
  "translate": false,
  "detectsLanguage": true
 },
 {
  "id": "parakeet-v3",
  "name": "Parakeet TDT 0.6B v3 (25 European languages, fast)",
  "family": "nemo-transducer",
  "sizeMB": 672,
  "languages": 26,
  "translate": false,
  "detectsLanguage": true
 },
 {
  "id": "canary-180m-flash",
  "name": "Canary 180M Flash (English, French, German, Spanish + translation)",
  "family": "canary",
  "sizeMB": 209,
  "languages": 5,
  "translate": true,
  "detectsLanguage": false
 },
 {
  "id": "parakeet-v2",
  "name": "Parakeet TDT 0.6B v2 (English, fast and accurate)",
  "family": "nemo-transducer",
  "sizeMB": 663,
  "languages": 2,
  "translate": false,
  "detectsLanguage": true
 },
 {
  "id": "whisper-small",
  "name": "Whisper Small (99 languages, balanced)",
  "family": "whisper",
  "sizeMB": 377,
  "languages": 101,
  "translate": true,
  "detectsLanguage": true
 },
 {
  "id": "whisper-turbo",
  "name": "Whisper Large v3 Turbo (99 languages, accurate and fast)",
  "family": "whisper",
  "sizeMB": 1038,
  "languages": 101,
  "translate": false,
  "detectsLanguage": true
 },
 {
  "id": "whisper-medium",
  "name": "Whisper Medium (99 languages, accurate)",
  "family": "whisper",
  "sizeMB": 948,
  "languages": 101,
  "translate": true,
  "detectsLanguage": true
 },
 {
  "id": "whisper-large-v3",
  "name": "Whisper Large v3 (99 languages, most accurate, slow)",
  "family": "whisper",
  "sizeMB": 1778,
  "languages": 101,
  "translate": true,
  "detectsLanguage": true
 },
 {
  "id": "whisper-base",
  "name": "Whisper Base (99 languages, light)",
  "family": "whisper",
  "sizeMB": 162,
  "languages": 101,
  "translate": true,
  "detectsLanguage": true
 },
 {
  "id": "whisper-tiny",
  "name": "Whisper Tiny (99 languages, smallest)",
  "family": "whisper",
  "sizeMB": 105,
  "languages": 101,
  "translate": true,
  "detectsLanguage": true
 },
 {
  "id": "moonshine-v2-base-en",
  "name": "Moonshine v2 Base (English only, very fast)",
  "family": "moonshine-v2",
  "sizeMB": 143,
  "languages": 2,
  "translate": false,
  "detectsLanguage": true
 },
 {
  "id": "moonshine-v2-tiny-en",
  "name": "Moonshine v2 Tiny (English only, ultra-light)",
  "family": "moonshine-v2",
  "sizeMB": 46,
  "languages": 2,
  "translate": false,
  "detectsLanguage": true
 },
 {
  "id": "moonshine-base-en",
  "name": "Moonshine Base (English only, very fast)",
  "family": "moonshine",
  "sizeMB": 289,
  "languages": 2,
  "translate": false,
  "detectsLanguage": true
 },
 {
  "id": "omnilingual-300m",
  "name": "Omnilingual ASR 300M (1,600+ languages, no punctuation)",
  "family": "omnilingual",
  "sizeMB": 367,
  "languages": 1,
  "translate": false,
  "detectsLanguage": false
 }
];

const CLOUD_SERVICES = [
 {
  "id": "openai",
  "name": "OpenAI",
  "summary": "OpenAI audio transcription, with GPT-Transcribe and legacy Whisper models.",
  "docs": "https://developers.openai.com/api/docs/guides/speech-to-text",
  "keyUrl": "https://platform.openai.com/api-keys",
  "envRefs": [
   "OPENAI_API_KEY"
  ],
  "defaultModel": "gpt-transcribe",
  "maxMB": 25,
  "models": [
   {
    "id": "gpt-transcribe",
    "name": "GPT-Transcribe",
    "note": "Recommended current model; supports keywords and language hints.",
    "translate": false,
    "deprecated": false
   },
   {
    "id": "gpt-4o-mini-transcribe",
    "name": "GPT-4o mini Transcribe",
    "note": "Legacy lower-cost model (deprecated; shuts down Feb 26, 2027).",
    "translate": false,
    "deprecated": true
   },
   {
    "id": "gpt-4o-transcribe",
    "name": "GPT-4o Transcribe",
    "note": "Legacy model (deprecated; shuts down Feb 26, 2027).",
    "translate": false,
    "deprecated": true
   },
   {
    "id": "whisper-1",
    "name": "Whisper 1",
    "note": "Legacy Whisper model (deprecated; shuts down Feb 26, 2027); the only OpenAI model that translates to English.",
    "translate": true,
    "deprecated": true
   }
  ]
 },
 {
  "id": "google",
  "name": "Google",
  "summary": "Gemini Transcribe models through the Gemini API (AI Studio key).",
  "docs": "https://aistudio.google.com/docs/transcribe",
  "keyUrl": "https://aistudio.google.com/apikey",
  "envRefs": [
   "GEMINI_API_KEY",
   "GOOGLE_API_KEY"
  ],
  "defaultModel": "gemini-transcribe-1",
  "maxMB": 100,
  "models": [
   {
    "id": "gemini-transcribe-1",
    "name": "Gemini Transcribe 1",
    "note": "Recommended; up to 8 hours, 93 languages, custom vocabulary.",
    "translate": false,
    "deprecated": false
   },
   {
    "id": "gemini-3.5-transcribe",
    "name": "Gemini 3.5 Transcribe",
    "note": "Older transcription model; up to 1 hour, 85+ languages.",
    "translate": false,
    "deprecated": false
   }
  ]
 },
 {
  "id": "xai",
  "name": "xAI",
  "summary": "Grok Voice Transcribe through the xAI API.",
  "docs": "https://docs.grok.com/developers/model-capabilities/audio/speech-to-text",
  "keyUrl": "https://console.x.ai/team/default/api-keys",
  "envRefs": [
   "XAI_API_KEY"
  ],
  "defaultModel": "grok-voice-transcribe-2.0",
  "maxMB": 500,
  "models": [
   {
    "id": "grok-voice-transcribe-2.0",
    "name": "Grok Voice Transcribe 2.0",
    "note": "38+ languages, automatic detection, keyterm prompting.",
    "translate": false,
    "deprecated": false
   }
  ]
 },
 {
  "id": "groq",
  "name": "Groq",
  "summary": "Groq Cloud Whisper transcription, tuned for low latency.",
  "docs": "https://console.groq.com/docs/speech-to-text",
  "keyUrl": "https://console.groq.com/keys",
  "envRefs": [
   "GROQ_API_KEY"
  ],
  "defaultModel": "whisper-large-v3-turbo",
  "maxMB": 25,
  "models": [
   {
    "id": "whisper-large-v3-turbo",
    "name": "Whisper Large v3 Turbo",
    "note": "Fastest and cheapest; multilingual transcription.",
    "translate": false,
    "deprecated": false
   },
   {
    "id": "whisper-large-v3",
    "name": "Whisper Large v3",
    "note": "Most accurate; supports English translation.",
    "translate": true,
    "deprecated": false
   }
  ]
 },
 {
  "id": "mistral",
  "name": "Mistral",
  "summary": "Voxtral 3 file transcription through the Mistral API.",
  "docs": "https://docs.mistral.ai/studio/audio/speech-to-text/transcribe-files",
  "keyUrl": "https://console.mistral.ai/api-keys",
  "envRefs": [
   "MISTRAL_API_KEY"
  ],
  "defaultModel": "voxtral-mini-transcribe-3",
  "maxMB": 100,
  "models": [
   {
    "id": "voxtral-mini-transcribe-3",
    "name": "Voxtral Mini Transcribe 3",
    "note": "Fast; supports context bias.",
    "translate": false,
    "deprecated": false
   },
   {
    "id": "voxtral-small-transcribe-3",
    "name": "Voxtral Small Transcribe 3",
    "note": "Highest accuracy; supports context bias.",
    "translate": false,
    "deprecated": false
   }
  ]
 }
];


    const NS = 'localVoice'
    const ROW_NS = 'speech-to-text-local-voice'
    const SPEECH_NS = 'speech-to-text'
    const VOICE_BUNDLE = '@deepseek-ai/dsh-experimental-voice-input-bundle'
    const DEFAULT_LOCAL_MODELS = ['parakeet-v3', 'parakeet-ultra', 'whisper-small', 'whisper-turbo']
    const ALL_REFS = [...new Set(CLOUD_SERVICES.flatMap((service) => service.envRefs))]
    const DEFAULT_CLOUD = Object.fromEntries(CLOUD_SERVICES.map((service) => [service.id, { enabled: true, defaultModel: service.defaultModel }]))

    const STRINGS = {
      en: {
        summary: '{local} local models on · {cloud} cloud services on',
        voiceSettings: 'Voice input settings',
        voiceBundleMissing: 'The official Voice input bundle is off. Providers are configured here, but no voice picker or microphone is available until you enable it.',
        voiceBundleOff: 'Voice input bundle is off',
        activeProvider: 'Active voice provider: {provider}',
        cloudTitle: 'Cloud providers',
        cloudHint: 'Audio is sent to the selected service when you use it. API keys are stored in DSH’s credential store, never in plugin settings.',
        localTitle: 'Local models',
        localHint: 'Models run on the machine running DSH. Each one is downloaded and verified only when you prepare it in Voice input settings.',
        model: 'Model',
        enabled: 'Enabled',
        key: 'API key',
        keyConfigured: 'Configured',
        keyMissing: 'Not configured',
        keySourceFile: 'Saved in DSH',
        keySourceEnv: 'From the environment',
        keySourceOther: 'Available',
        keySave: 'Save key',
        keySaving: 'Saving…',
        keyRemove: 'Remove',
        keyConfirmRemove: 'Confirm removal',
        keyCancel: 'Cancel',
        keyReplace: 'Replace',
        keyPlaceholder: 'Paste your {name} API key',
        keyPastedHint: 'Paste the key only — no quotes, spaces, or NAME=value.',
        keyShow: 'Show key',
        keyHide: 'Hide key',
        keySaved: '{name} API key saved.',
        keyRemoved: '{name} API key removed.',
        keyEmpty: 'Enter an API key first.',
        keyFormat: 'That does not look like a raw API key. Paste it without quotes, spaces, or NAME=value.',
        createKey: 'Get a key',
        docs: 'Documentation',
        recommended: 'Recommended',
        deprecated: 'Deprecated',
        translation: 'Translates to English',
        languageCount: '{n} languages',
        size: '{mb} MB download',
        needsSetup: 'Prepare it in Voice input settings to download it.',
        saveFailed: 'Could not save: {message}',
        conflict: 'Settings changed elsewhere. Reloaded — try again.',
        loadFailed: 'Could not load settings: {message}',
        settingsUnavailable: 'Model settings are not available yet. Enable the DSH Local Voice bundle, then reload.',
        noModels: 'All local models are off. Turn one on to use local recognition.',
        noCloud: 'All cloud providers are off.',
        advancedHint: 'Threads, VAD, custom models, and endpoint overrides are edited in the plugin’s YAML configuration.',
        linkTitle: 'DSH Local Voice',
        linkHint: 'Adds local Whisper, Parakeet, Canary and Moonshine models plus cloud providers (OpenAI, Google, xAI, Grok and more) with your own API keys.',
        openLocalVoice: 'Open DSH Local Voice settings',
        navUnavailable: 'Open Plugins → Installed plugins → DSH Local Voice.',
        loading: 'Loading settings…',
        cloudNoneHint: 'No cloud provider is enabled. Turn one on to send recordings to the cloud.',
        modelList: 'Local models offered in the voice picker',
        autoLanguage: 'Detects language automatically',
        noAutoLanguage: 'Does not detect the language; choose one in Voice input settings'
      },
      fr: {
        summary: '{local} modèles locaux actifs · {cloud} services cloud actifs',
        voiceSettings: 'Réglages de la saisie vocale',
        voiceBundleMissing: 'Le bundle officiel Saisie vocale est désactivé. Les fournisseurs se configurent ici, mais aucun micro ni sélecteur vocal n’est disponible tant qu’il n’est pas activé.',
        voiceBundleOff: 'Bundle Saisie vocale désactivé',
        activeProvider: 'Fournisseur vocal actif : {provider}',
        cloudTitle: 'Fournisseurs cloud',
        cloudHint: 'L’audio est envoyé au service choisi au moment de l’utilisation. Les clés API sont stockées dans le coffre d’identifiants de DSH, jamais dans la configuration du plugin.',
        localTitle: 'Modèles locaux',
        localHint: 'Les modèles s’exécutent sur la machine qui fait tourner DSH. Chacun n’est téléchargé et vérifié qu’au moment de sa préparation dans les réglages de la saisie vocale.',
        model: 'Modèle',
        enabled: 'Activé',
        key: 'Clé API',
        keyConfigured: 'Configurée',
        keyMissing: 'Non configurée',
        keySourceFile: 'Enregistrée dans DSH',
        keySourceEnv: 'Depuis l’environnement',
        keySourceOther: 'Disponible',
        keySave: 'Enregistrer la clé',
        keySaving: 'Enregistrement…',
        keyRemove: 'Supprimer',
        keyConfirmRemove: 'Confirmer la suppression',
        keyCancel: 'Annuler',
        keyReplace: 'Remplacer',
        keyPlaceholder: 'Collez votre clé API {name}',
        keyPastedHint: 'Collez uniquement la clé — sans guillemets, espaces ni NAME=value.',
        keyShow: 'Afficher la clé',
        keyHide: 'Masquer la clé',
        keySaved: 'Clé API {name} enregistrée.',
        keyRemoved: 'Clé API {name} supprimée.',
        keyEmpty: 'Saisissez d’abord une clé API.',
        keyFormat: 'Cela ne ressemble pas à une clé API brute. Collez-la sans guillemets, espaces ni NAME=value.',
        createKey: 'Obtenir une clé',
        docs: 'Documentation',
        recommended: 'Recommandé',
        deprecated: 'Déprécié',
        translation: 'Traduit vers l’anglais',
        languageCount: '{n} langues',
        size: '{mb} Mo à télécharger',
        needsSetup: 'Préparez-le dans les réglages de la saisie vocale pour le télécharger.',
        saveFailed: 'Échec de l’enregistrement : {message}',
        conflict: 'Les réglages ont changé ailleurs. Rechargé — réessayez.',
        loadFailed: 'Impossible de charger les réglages : {message}',
        settingsUnavailable: 'Les réglages de modèles ne sont pas encore disponibles. Activez le bundle DSH Local Voice, puis rechargez.',
        noModels: 'Tous les modèles locaux sont désactivés. Activez-en un pour utiliser la reconnaissance locale.',
        noCloud: 'Tous les fournisseurs cloud sont désactivés.',
        advancedHint: 'Threads, VAD, modèles personnalisés et URL de remplacement se règlent dans la configuration YAML du plugin.',
        linkTitle: 'DSH Local Voice',
        linkHint: 'Ajoute des modèles locaux Whisper, Parakeet, Canary et Moonshine, ainsi que des fournisseurs cloud (OpenAI, Google, xAI, Grok, entre autres) avec vos propres clés API.',
        openLocalVoice: 'Ouvrir les réglages DSH Local Voice',
        navUnavailable: 'Ouvrez Plugins → Plugins installés → DSH Local Voice.',
        loading: 'Chargement des réglages…',
        cloudNoneHint: 'Aucun fournisseur cloud n’est activé. Activez-en un pour envoyer les enregistrements au cloud.',
        modelList: 'Modèles locaux proposés dans le sélecteur vocal',
        autoLanguage: 'Détecte la langue automatiquement',
        noAutoLanguage: 'Ne détecte pas la langue ; choisissez-la dans les réglages de la saisie vocale'
      }
    }

    const CSS = `
.dsh-lv { --lv-gap: 12px; display: flex; flex-direction: column; gap: 28px; font-size: 13px; line-height: 1.5; color: var(--dsw-alias-label-primary); }
.dsh-lv * { box-sizing: border-box; }
.dsh-lv h3 { margin: 0; font-size: 14px; font-weight: 500; line-height: 20px; color: var(--dsw-alias-label-primary); }
.dsh-lv p { margin: 0; }
.dsh-lv-section { display: flex; flex-direction: column; gap: 10px; }
.dsh-lv-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.dsh-lv-pills { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.dsh-lv-pill { display: inline-flex; align-items: center; gap: 5px; border-radius: 999px; padding: 2px 9px; font-size: 11px; line-height: 18px; border: 0.5px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-1); }
.dsh-lv-pill[data-tone='success'] { color: var(--dsw-alias-state-success-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent); }
.dsh-lv-pill[data-tone='warn'] { color: var(--dsw-alias-state-warn-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent); }
.dsh-lv-hint { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.6; }
.dsh-lv-notice { border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent); color: var(--dsw-alias-label-primary); border-radius: var(--dsw-radius-md); padding: 8px 12px; font-size: 12px; }
.dsh-lv-alert { border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent); color: var(--dsw-alias-state-error-primary); border-radius: var(--dsw-radius-md); padding: 8px 12px; font-size: 12px; overflow-wrap: anywhere; }
.dsh-lv-status { color: var(--dsw-alias-state-success-primary); font-size: 12px; }
.dsh-lv-card { display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-layer-2); border: 0.5px solid var(--dsw-alias-border-l1); }
.dsh-lv-card[data-disabled='true'] .dsh-lv-cardBody { opacity: .55; }
.dsh-lv-cardHead { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.dsh-lv-cardTitle { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.dsh-lv-cardTitle strong { font-size: 13px; font-weight: 500; }
.dsh-lv-links { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; }
.dsh-lv-link { color: var(--dsw-alias-brand-primary); text-decoration: none; }
.dsh-lv-link:hover { text-decoration: underline; }
.dsh-lv-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.dsh-lv-row > label { flex: none; width: 64px; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dsh-lv-row > select { flex: 1; min-width: 160px; max-width: 100%; }
.dsh-lv select, .dsh-lv input[type='password'], .dsh-lv input[type='text'] { height: 32px; padding: 0 8px; font-size: 13px; line-height: 22px; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); border: 0.5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); outline: none; font-family: inherit; }
.dsh-lv select:focus-visible, .dsh-lv input:focus-visible, .dsh-lv-btn:focus-visible, .dsh-lv-switch:focus-visible, .dsh-lv-check:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.dsh-lv select:disabled, .dsh-lv input:disabled, .dsh-lv-btn:disabled { opacity: .45; cursor: not-allowed; }
.dsh-lv-keyState { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.dsh-lv-masked { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.dsh-lv-keyForm { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.dsh-lv-keyField { position: relative; flex: 1; min-width: 200px; display: flex; align-items: center; }
.dsh-lv-keyField input { width: 100%; padding-right: 34px; }
.dsh-lv-eye { position: absolute; right: 4px; top: 4px; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.dsh-lv-eye:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.dsh-lv-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.dsh-lv-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; height: 32px; padding: 0 12px; font-size: 12px; font-weight: 500; font-family: inherit; border-radius: var(--dsw-radius-md); border: 0; cursor: pointer; background: transparent; color: var(--dsw-alias-label-primary); white-space: nowrap; }
.dsh-lv-btn[data-variant='primary'] { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
.dsh-lv-btn[data-variant='outline'] { box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l2); }
.dsh-lv-btn[data-variant='outline']:hover:not(:disabled), .dsh-lv-btn[data-variant='ghost']:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-1); }
.dsh-lv-btn[data-variant='danger'] { color: var(--dsw-alias-state-error-primary); box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent); }
.dsh-lv-btn[data-variant='danger']:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent); }
.dsh-lv-btn[data-size='sm'] { height: 28px; padding: 0 9px; font-size: 11px; }
.dsh-lv-switch { position: relative; flex: none; width: 36px; height: 20px; padding: 2px; border: 0; border-radius: 999px; background: var(--dsw-alias-border-l2); cursor: pointer; transition: background 120ms ease; }
.dsh-lv-switch[aria-checked='true'] { background: var(--dsw-alias-brand-primary); }
.dsh-lv-switch:disabled { opacity: .45; cursor: not-allowed; }
.dsh-lv-thumb { display: block; width: 16px; height: 16px; border-radius: 50%; background: var(--dsw-alias-bg-base); transition: transform 120ms ease; }
.dsh-lv-switch[aria-checked='true'] .dsh-lv-thumb { transform: translateX(16px); }
.dsh-lv-models { display: flex; flex-direction: column; border-radius: var(--dsw-radius-md); border: 0.5px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); overflow: hidden; }
.dsh-lv-model { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; cursor: pointer; }
.dsh-lv-model + .dsh-lv-model { border-top: 0.5px solid var(--dsw-alias-border-l1); }
.dsh-lv-model:hover { background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 55%, transparent); }
.dsh-lv-model[data-disabled='true'] { cursor: not-allowed; opacity: .6; }
.dsh-lv-check { flex: none; margin: 1px 0 0; width: 16px; height: 16px; accent-color: var(--dsw-alias-brand-primary); cursor: inherit; }
.dsh-lv-modelBody { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.dsh-lv-modelName { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 13px; font-weight: 500; }
.dsh-lv-meta { display: flex; flex-wrap: wrap; gap: 6px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.dsh-lv-tag { display: inline-flex; align-items: center; border-radius: 999px; padding: 0 7px; font-size: 10px; line-height: 17px; border: 0.5px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); }
.dsh-lv-tag[data-tone='info'] { color: var(--dsw-alias-brand-primary); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, transparent); }
.dsh-lv-tag[data-tone='warn'] { color: var(--dsw-alias-state-warn-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent); }
.dsh-lv-footnote { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.6; }
.dsh-lv-detailSection { padding: 4px 0; }
.dsh-lv-loading { color: var(--dsw-alias-label-secondary); font-size: 12px; }
@media (max-width: 560px) {
  .dsh-lv-row > label { width: 100%; }
  .dsh-lv-cardHead { flex-direction: column; gap: 6px; }
  .dsh-lv-head { align-items: flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-lv-switch, .dsh-lv-thumb { transition: none; }
}
`

    function validateKey(raw) {
      const value = String(raw ?? '').trim()
      if (!value) return 'keyEmpty'
      if (/[\r\n]/.test(value) || /^[A-Za-z_][A-Za-z0-9_]*\s*=/.test(value) || /^["'].*["']$/.test(value)) return 'keyFormat'
      if (!/^[\x21-\x7E]+$/.test(value)) return 'keyFormat'
      return null
    }

    function Switch({ id, checked, onChange, label, disabled }) {
      return h('button', {
        id, type: 'button', role: 'switch', 'aria-checked': checked, 'aria-label': label, disabled,
        className: 'dsh-lv-switch', onClick: () => onChange(!checked)
      }, h('span', { className: 'dsh-lv-thumb', 'aria-hidden': true }))
    }

    function EyeIcon({ hidden }) {
      return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8Z', stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round' }),
        h('circle', { cx: 8, cy: 8, r: 2, stroke: 'currentColor', strokeWidth: 1.3 }),
        hidden ? h('path', { d: 'M2.5 2.5l11 11', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }) : null)
    }

    function useLocalVoiceRemote(ctx) {
      const [state, setState] = useState({
        status: 'loading', error: null, notice: null, config: null, nsAvailable: false,
        speech: null, keys: {}, keysError: null
      })
      const revisionRef = useRef(0)
      const speechRevisionRef = useRef(0)
      const loadingRef = useRef(false)
      const pendingRef = useRef(false)
      const noticeTimer = useRef(undefined)

      const announce = useCallback((text) => {
        if (noticeTimer.current !== undefined) clearTimeout(noticeTimer.current)
        setState((previous) => ({ ...previous, notice: text, error: null }))
        noticeTimer.current = setTimeout(() => { noticeTimer.current = undefined; setState((previous) => ({ ...previous, notice: null })) }, 4500)
      }, [])

      useEffect(() => () => { if (noticeTimer.current !== undefined) clearTimeout(noticeTimer.current) }, [])

      const refresh = useCallback(async () => {
        if (loadingRef.current) { pendingRef.current = true; return }
        loadingRef.current = true
        try {
          const response = await ctx.remote.settings.describe()
          if (!response.ok) {
            setState((previous) => ({ ...previous, status: 'ready', error: response.error.message }))
            return
          }
          const namespaces = response.value.namespaces
          const ours = namespaces.find((entry) => entry.ns === ROW_NS)
          const speech = namespaces.find((entry) => entry.ns === SPEECH_NS)
          if (ours !== undefined) revisionRef.current = ours.revision
          if (speech !== undefined) speechRevisionRef.current = speech.revision
          setState((previous) => ({
            ...previous,
            status: 'ready',
            error: previous.error,
            nsAvailable: ours !== undefined,
            config: ours === undefined ? null : {
              models: Array.isArray(ours.value?.models) ? ours.value.models : DEFAULT_LOCAL_MODELS,
              cloudProviders: ours.value?.cloudProviders ?? DEFAULT_CLOUD,
              revision: ours.revision
            },
            speech: speech === undefined ? null : {
              defaultProvider: speech.value?.defaultProvider,
              language: speech.value?.language,
              revision: speech.revision
            }
          }))
        } catch (failure) {
          setState((previous) => ({ ...previous, status: 'ready', error: failure instanceof Error ? failure.message : String(failure) }))
        } finally {
          loadingRef.current = false
          if (pendingRef.current) { pendingRef.current = false; void refresh() }
        }
      }, [])

      const refreshKeys = useCallback(async () => {
        try {
          const response = await ctx.remote.credentials.describe(ALL_REFS)
          if (!response.ok) {
            setState((previous) => ({ ...previous, keysError: response.error.message }))
            return
          }
          setState((previous) => ({ ...previous, keys: response.value, keysError: null }))
        } catch (failure) {
          setState((previous) => ({ ...previous, keysError: failure instanceof Error ? failure.message : String(failure) }))
        }
      }, [])

      useEffect(() => { void refresh(); void refreshKeys() }, [refresh, refreshKeys])

      const onCredentialEvent = useCallback(() => { void refreshKeys() }, [refreshKeys])
      const onSettingsEvent = useCallback((ns, revision) => {
        if (ns === ROW_NS && revision !== revisionRef.current) void refresh()
        else if (ns === SPEECH_NS && revision !== speechRevisionRef.current) void refresh()
      }, [refresh])

      useEffect(() => ctx.remote.$on('credentials/reference-updated', onCredentialEvent), [ctx, onCredentialEvent])
      useEffect(() => ctx.remote.$on('credentials/record-updated', onCredentialEvent), [ctx, onCredentialEvent])
      useEffect(() => ctx.remote.$on('settings/document-updated', onSettingsEvent), [ctx, onSettingsEvent])

      return { state, setState, refresh, refreshKeys, announce, revisionRef }
    }

    function LocalVoiceSettings(props) {
      const { t, openVoiceSettings, useNavigation } = props
      const navigationAvailable = useNavigation((present) => present)
      const ctx = props.ctx
      const { state, setState, refresh, refreshKeys, announce, revisionRef } = useLocalVoiceRemote(ctx)
      const [busy, setBusy] = useState(null)
      const [cardErrors, setCardErrors] = useState({})
      const [keyDrafts, setKeyDrafts] = useState({})
      const [keyEditing, setKeyEditing] = useState({})
      const [keyReveal, setKeyReveal] = useState({})
      const [confirmRemove, setConfirmRemove] = useState(null)
      const uid = useId()

      const config = state.config
      const models = config?.models ?? DEFAULT_LOCAL_MODELS
      const cloudConfig = config?.cloudProviders ?? DEFAULT_CLOUD
      const editable = state.status === 'ready' && state.nsAvailable
      const cloudEnabled = CLOUD_SERVICES.filter((service) => cloudConfig[service.id]?.enabled !== false).length
      const localEnabled = models.filter((id) => LOCAL_MODELS.some((model) => model.id === id)).length
      const voicePresent = state.speech !== null

      const mutate = useCallback(async (ops, marker) => {
        if (marker !== undefined) setBusy(marker)
        try {
          const response = await ctx.remote.settings.mutate(ROW_NS, ops, revisionRef.current)
          if (response.ok) {
            revisionRef.current = response.value.revision
            setState((previous) => ({
              ...previous,
              nsAvailable: true,
              config: {
                models: Array.isArray(response.value.value?.models) ? response.value.value.models : models,
                cloudProviders: response.value.value?.cloudProviders ?? cloudConfig,
                revision: response.value.revision
              }
            }))
            return true
          }
          if (response.error.code === 'settings/conflict') {
            announce(t('conflict'))
            await refresh()
            return false
          }
          setState((previous) => ({ ...previous, error: t('saveFailed', { message: response.error.message }) }))
          return false
        } catch (failure) {
          setState((previous) => ({ ...previous, error: t('saveFailed', { message: failure instanceof Error ? failure.message : String(failure) }) }))
          return false
        } finally {
          if (marker !== undefined) setBusy(null)
        }
      }, [announce, cloudConfig, models, refresh, setState, t])

      const setCloudEnabled = useCallback(async (service, enabled) => {
        setCardErrors((previous) => ({ ...previous, [service.id]: undefined }))
        await mutate([{ op: 'set', path: ['cloudProviders', service.id, 'enabled'], value: enabled }], `cloud:${service.id}`)
      }, [mutate])

      const setCloudModel = useCallback(async (service, modelId) => {
        setCardErrors((previous) => ({ ...previous, [service.id]: undefined }))
        await mutate([{ op: 'set', path: ['cloudProviders', service.id, 'defaultModel'], value: modelId }], `cloud:${service.id}`)
      }, [mutate])

      const toggleModel = useCallback(async (id, enabled) => {
        const next = enabled ? [...models.filter((entry) => entry !== id), id] : models.filter((entry) => entry !== id)
        await mutate([{ op: 'set', path: ['models'], value: next }], 'models')
      }, [models, mutate])

      const configuredRefs = useCallback((service) => service.envRefs.filter((ref) => state.keys[ref]?.configured), [state.keys])

      const saveKey = useCallback(async (service, event) => {
        event?.preventDefault?.()
        const raw = keyDrafts[service.id] ?? ''
        const problem = validateKey(raw)
        if (problem !== null) {
          setCardErrors((previous) => ({ ...previous, [service.id]: t(problem) }))
          return
        }
        const value = raw.trim()
        setBusy(`key:${service.id}`)
        setCardErrors((previous) => ({ ...previous, [service.id]: undefined }))
        try {
          const response = await ctx.remote.credentials.set(service.envRefs[0], value)
          if (!response.ok) {
            setCardErrors((previous) => ({ ...previous, [service.id]: response.error.message }))
            return
          }
          setKeyDrafts((previous) => ({ ...previous, [service.id]: '' }))
          setKeyEditing((previous) => ({ ...previous, [service.id]: false }))
          setKeyReveal((previous) => ({ ...previous, [service.id]: false }))
          await refreshKeys()
          announce(t('keySaved', { name: service.name }))
        } catch (failure) {
          setCardErrors((previous) => ({ ...previous, [service.id]: failure instanceof Error ? failure.message : String(failure) }))
        } finally {
          setBusy(null)
        }
      }, [announce, ctx, keyDrafts, refreshKeys, t])

      const removeKey = useCallback(async (service) => {
        setBusy(`key:${service.id}`)
        setCardErrors((previous) => ({ ...previous, [service.id]: undefined }))
        try {
          for (const ref of configuredRefs(service)) {
            const response = await ctx.remote.credentials.unset(ref)
            if (!response.ok) {
              setCardErrors((previous) => ({ ...previous, [service.id]: response.error.message }))
              return
            }
          }
          setConfirmRemove(null)
          setKeyEditing((previous) => ({ ...previous, [service.id]: false }))
          await refreshKeys()
          announce(t('keyRemoved', { name: service.name }))
        } catch (failure) {
          setCardErrors((previous) => ({ ...previous, [service.id]: failure instanceof Error ? failure.message : String(failure) }))
        } finally {
          setBusy(null)
        }
      }, [announce, configuredRefs, ctx, refreshKeys, t])

      if (state.status === 'loading') {
        return h('div', { className: 'dsh-lv' }, h('p', { className: 'dsh-lv-loading', role: 'status' }, t('loading')))
      }

      return h('div', { className: 'dsh-lv', 'data-local-voice-settings': true },
        h('div', { className: 'dsh-lv-head' },
          h('div', { className: 'dsh-lv-pills' },
            h('span', { className: 'dsh-lv-pill', 'data-tone': localEnabled > 0 ? 'success' : 'warn' }, t('summary', { local: String(localEnabled), cloud: String(cloudEnabled) })),
            voicePresent
              ? h('span', { className: 'dsh-lv-pill', 'data-tone': 'success' }, t('activeProvider', { provider: String(state.speech?.defaultProvider ?? 'auto') }))
              : h('span', { className: 'dsh-lv-pill', 'data-tone': 'warn' }, t('voiceBundleOff'))),
          h('button', {
            type: 'button', className: 'dsh-lv-btn', 'data-variant': 'outline', disabled: !navigationAvailable,
            onClick: () => openVoiceSettings()
          }, t('voiceSettings'))),
        !voicePresent && h('p', { className: 'dsh-lv-notice', role: 'status' }, t('voiceBundleMissing')),
        state.notice !== null && h('p', { className: 'dsh-lv-status', role: 'status' }, state.notice),
        state.error !== null && h('p', { className: 'dsh-lv-alert', role: 'alert' }, state.error),
        state.keysError !== null && h('p', { className: 'dsh-lv-alert', role: 'alert' }, t('loadFailed', { message: state.keysError })),
        state.status === 'ready' && !state.nsAvailable && h('p', { className: 'dsh-lv-alert', role: 'alert' }, t('settingsUnavailable')),

        h('section', { className: 'dsh-lv-section' },
          h('div', null,
            h('h3', null, t('cloudTitle')),
            h('p', { className: 'dsh-lv-hint' }, t('cloudHint'))),
          cloudEnabled === 0 && h('p', { className: 'dsh-lv-notice' }, t('cloudNoneHint')),
          CLOUD_SERVICES.map((service) => {
            const entry = cloudConfig[service.id] ?? { enabled: true, defaultModel: service.defaultModel }
            const enabled = entry.enabled !== false
            const modelId = service.models.some((model) => model.id === entry.defaultModel) ? entry.defaultModel : service.defaultModel
            const refs = configuredRefs(service)
            const info = refs.length ? state.keys[refs[0]] : undefined
            const editing = keyEditing[service.id] ?? false
            const reveal = keyReveal[service.id] ?? false
            const draft = keyDrafts[service.id] ?? ''
            const error = cardErrors[service.id]
            const keyBusy = busy === `key:${service.id}`
            const switchId = `${uid}-${service.id}-switch`
            const modelIdAttr = `${uid}-${service.id}-model`
            const keyId = `${uid}-${service.id}-key`
            const sourceText = info === undefined ? '' : info.source === 'file' ? t('keySourceFile') : /^env|environment/.test(String(info.source)) ? t('keySourceEnv') : t('keySourceOther')
            return h('div', { key: service.id, className: 'dsh-lv-card', 'data-cloud': service.id, 'data-disabled': !enabled },
              h('div', { className: 'dsh-lv-cardHead' },
                h('div', { className: 'dsh-lv-cardTitle' },
                  h('strong', null, service.name),
                  h('p', { className: 'dsh-lv-hint' }, service.summary),
                  h('div', { className: 'dsh-lv-links' },
                    h('a', { className: 'dsh-lv-link', href: service.keyUrl, target: '_blank', rel: 'noopener noreferrer' }, t('createKey')),
                    h('a', { className: 'dsh-lv-link', href: service.docs, target: '_blank', rel: 'noopener noreferrer' }, t('docs')))),
                h('span', { title: t('enabled') },
                  h('label', { htmlFor: switchId, className: 'dsh-lv-hint', style: { marginRight: 6 } }, t('enabled')),
                  h(Switch, { id: switchId, checked: enabled, label: `${t('enabled')} ${service.name}`, disabled: !editable || busy !== null, onChange: (next) => { void setCloudEnabled(service, next) } }))),
              h('div', { className: 'dsh-lv-cardBody', style: { display: 'flex', flexDirection: 'column', gap: 10 } },
                h('div', { className: 'dsh-lv-row' },
                  h('label', { htmlFor: modelIdAttr }, t('model')),
                  h('select', {
                    id: modelIdAttr, value: modelId, disabled: !editable || busy !== null,
                    onChange: (event) => { void setCloudModel(service, event.target.value) }
                  }, service.models.map((model) => h('option', { key: model.id, value: model.id },
                    `${model.name}${model.deprecated ? ` (${t('deprecated')})` : ''}${model.translate ? ` · ${t('translation')}` : ''}`)))),
                h('p', { className: 'dsh-lv-hint' }, service.models.find((model) => model.id === modelId)?.note ?? ''),
                h('div', { className: 'dsh-lv-keyState' },
                  h('span', { className: 'dsh-lv-pill', 'data-tone': info !== undefined ? 'success' : 'warn' }, info !== undefined ? t('keyConfigured') : t('keyMissing')),
                  info !== undefined && h('span', { className: 'dsh-lv-masked' }, info.masked ?? '••••••••'),
                  sourceText && h('span', null, `· ${sourceText}`),
                  h('span', { className: 'dsh-lv-hint' }, `(${service.envRefs.join(', ')})`)),
                (!info || editing)
                  ? h('form', { className: 'dsh-lv-keyForm', onSubmit: (event) => { void saveKey(service, event) } },
                      h('div', { className: 'dsh-lv-keyField' },
                        h('input', {
                          id: keyId, type: reveal ? 'text' : 'password', value: draft, autoComplete: 'new-password', spellCheck: false,
                          placeholder: t('keyPlaceholder', { name: service.name }), disabled: keyBusy || busy !== null,
                          'aria-label': `${t('key')} ${service.name}`,
                          onChange: (event) => { setKeyDrafts((previous) => ({ ...previous, [service.id]: event.target.value })) }
                        }),
                        h('button', {
                          type: 'button', className: 'dsh-lv-eye', 'aria-label': reveal ? t('keyHide') : t('keyShow'), 'aria-pressed': reveal,
                          onClick: () => { setKeyReveal((previous) => ({ ...previous, [service.id]: !reveal })) }
                        }, h(EyeIcon, { hidden: reveal }))),
                      h('button', { type: 'submit', className: 'dsh-lv-btn', 'data-variant': 'primary', disabled: keyBusy || busy !== null }, keyBusy ? t('keySaving') : t('keySave')),
                      info !== undefined && h('button', {
                        type: 'button', className: 'dsh-lv-btn', 'data-variant': 'ghost', disabled: keyBusy,
                        onClick: () => { setKeyEditing((previous) => ({ ...previous, [service.id]: false })); setKeyDrafts((previous) => ({ ...previous, [service.id]: '' })); setKeyReveal((previous) => ({ ...previous, [service.id]: false })) }
                      }, t('keyCancel')))
                  : h('div', { className: 'dsh-lv-actions' },
                      h('button', {
                        type: 'button', className: 'dsh-lv-btn', 'data-variant': 'outline', 'data-size': 'sm', disabled: keyBusy || busy !== null,
                        onClick: () => { setKeyEditing((previous) => ({ ...previous, [service.id]: true })); setKeyDrafts((previous) => ({ ...previous, [service.id]: '' })) }
                      }, t('keyReplace')),
                      confirmRemove === service.id
                        ? h(React.Fragment, null,
                            h('button', { type: 'button', className: 'dsh-lv-btn', 'data-variant': 'danger', 'data-size': 'sm', disabled: keyBusy, onClick: () => { void removeKey(service) } }, t('keyConfirmRemove')),
                            h('button', { type: 'button', className: 'dsh-lv-btn', 'data-variant': 'ghost', 'data-size': 'sm', disabled: keyBusy, onClick: () => setConfirmRemove(null) }, t('keyCancel')))
                        : h('button', { type: 'button', className: 'dsh-lv-btn', 'data-variant': 'ghost', 'data-size': 'sm', disabled: keyBusy, onClick: () => setConfirmRemove(service.id) }, t('keyRemove'))),
                (!info || editing) && h('p', { className: 'dsh-lv-hint' }, t('keyPastedHint')),
                error !== undefined && error !== '' && h('p', { className: 'dsh-lv-alert', role: 'alert' }, error))
            )
          })),

        h('section', { className: 'dsh-lv-section' },
          h('div', null,
            h('h3', null, t('localTitle')),
            h('p', { className: 'dsh-lv-hint' }, t('localHint'))),
          localEnabled === 0 && h('p', { className: 'dsh-lv-notice' }, t('noModels')),
          h('div', { className: 'dsh-lv-models', role: 'group', 'aria-label': t('modelList') },
            LOCAL_MODELS.map((model) => {
              const checked = models.includes(model.id)
              const id = `${uid}-model-${model.id}`
              return h('label', { key: model.id, className: 'dsh-lv-model', htmlFor: id, 'data-disabled': !editable || busy !== null },
                h('input', {
                  id, type: 'checkbox', className: 'dsh-lv-check', checked, disabled: !editable || busy !== null,
                  onChange: (event) => { void toggleModel(model.id, event.target.checked) }
                }),
                h('span', { className: 'dsh-lv-modelBody' },
                  h('span', { className: 'dsh-lv-modelName' },
                    model.name,
                    model.id === 'parakeet-ultra' && h('span', { className: 'dsh-lv-tag', 'data-tone': 'info' }, t('recommended')),
                    model.translate && h('span', { className: 'dsh-lv-tag' }, t('translation')),
                    model.languages > 50 && h('span', { className: 'dsh-lv-tag', 'data-tone': 'info' }, t('languageCount', { n: String(model.languages) }))),
                  h('span', { className: 'dsh-lv-meta' },
                    h('span', null, t('size', { mb: String(model.sizeMB) })),
                    h('span', null, model.languages <= 2 ? 'auto, en' : t('languageCount', { n: String(model.languages) })),
                    h('span', null, model.detectsLanguage ? t('autoLanguage') : t('noAutoLanguage')),
                    h('span', null, t('needsSetup')))))
            })),

        h('p', { className: 'dsh-lv-footnote' }, t('advancedHint'))))
    }

    function VoiceBundleLink({ subject, t, openLocalVoice, useNavigation }) {
      const navigationAvailable = useNavigation((present) => present)
      if (subject === undefined || subject === null) return null
      if (subject.kind !== 'bundle' && subject.kind !== 'row') return null
      if (subject.pkg?.name !== VOICE_BUNDLE) return null
      return h('section', { className: 'dsh-lv dsh-lv-detailSection' },
        h('div', { className: 'dsh-lv-card' },
          h('div', { className: 'dsh-lv-cardTitle' },
            h('strong', null, t('linkTitle')),
            h('p', { className: 'dsh-lv-hint' }, t('linkHint'))),
          h('div', { className: 'dsh-lv-actions' },
            h('button', {
              type: 'button', className: 'dsh-lv-btn', 'data-variant': 'outline', disabled: !navigationAvailable,
              onClick: () => openLocalVoice()
            }, t('openLocalVoice'))),
          !navigationAvailable && h('p', { className: 'dsh-lv-hint' }, t('navUnavailable'))))
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.settings', 'remote.credentials'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, STRINGS), 'dsh-local-voice: dictionaries')
        const openBundle = (name) => { ctx.get('pluginNavigation')?.openBundle(name) }
        const subscribe = (event, handler) => ctx.remote.$on(event, handler)
        const openVoiceSettings = () => { openBundle(VOICE_BUNDLE) }
        const openLocalVoice = () => { openBundle('dsh-local-voice') }
        // Navigation exists only while the Plugins page declares it (and the Peer may use it); not a hard inject.
        const navigation = {
          value: false,
          listeners: new Set(),
          get: () => navigation.value,
          set(next) {
            if (navigation.value === next) return
            navigation.value = next
            for (const listener of navigation.listeners) listener()
          },
          subscribe(listener) {
            navigation.listeners.add(listener)
            return () => navigation.listeners.delete(listener)
          }
        }
        ctx.inject(['pluginNavigation'], (scope) => {
          scope.effect(() => {
            navigation.set(true)
            return () => navigation.set(false)
          }, 'dsh-local-voice: plugin navigation availability')
        })

        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: 'dsh-local-voice',
          locale: NS,
          inject: () => ({ ctx, subscribe, openVoiceSettings, hooks: { navigation } })
        }, LocalVoiceSettings))

        ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
          name: 'plugins.detail.section',
          id: 'dsh-local-voice-link',
          order: 10,
          locale: NS,
          inject: () => ({ subscribe, openLocalVoice, hooks: { navigation } })
        }, VoiceBundleLink))
      }
    }
  }
})
