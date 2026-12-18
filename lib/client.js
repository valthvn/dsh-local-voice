/**
 * dsh-local-voice browser half: settings page for the plugin (Plugins → Local and cloud voice input) and a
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
          "name": "Parakeet TDT 0.6B Ultra",
          "family": "nemo-transducer",
          "sizeMB": 672,
          "languages": 26,
          "translate": false,
          "detectsLanguage": true
        },
        {
          "id": "parakeet-v3",
          "name": "Parakeet TDT 0.6B v3",
          "family": "nemo-transducer",
          "sizeMB": 672,
          "languages": 26,
          "translate": false,
          "detectsLanguage": true
        },
        {
          "id": "canary-180m-flash",
          "name": "Canary 180M Flash",
          "family": "canary",
          "sizeMB": 209,
          "languages": 5,
          "translate": true,
          "detectsLanguage": false
        },
        {
          "id": "parakeet-v2",
          "name": "Parakeet TDT 0.6B v2",
          "family": "nemo-transducer",
          "sizeMB": 663,
          "languages": 2,
          "translate": false,
          "detectsLanguage": true
        },
        {
          "id": "whisper-small",
          "name": "Whisper Small",
          "family": "whisper",
          "sizeMB": 377,
          "languages": 101,
          "translate": true,
          "detectsLanguage": true
        },
        {
          "id": "whisper-turbo",
          "name": "Whisper Large v3 Turbo",
          "family": "whisper",
          "sizeMB": 1038,
          "languages": 101,
          "translate": false,
          "detectsLanguage": true
        },
        {
          "id": "whisper-medium",
          "name": "Whisper Medium",
          "family": "whisper",
          "sizeMB": 948,
          "languages": 101,
          "translate": true,
          "detectsLanguage": true
        },
        {
          "id": "whisper-large-v3",
          "name": "Whisper Large v3",
          "family": "whisper",
          "sizeMB": 1778,
          "languages": 101,
          "translate": true,
          "detectsLanguage": true
        },
        {
          "id": "whisper-base",
          "name": "Whisper Base",
          "family": "whisper",
          "sizeMB": 162,
          "languages": 101,
          "translate": true,
          "detectsLanguage": true
        },
        {
          "id": "whisper-tiny",
          "name": "Whisper Tiny",
          "family": "whisper",
          "sizeMB": 105,
          "languages": 101,
          "translate": true,
          "detectsLanguage": true
        },
        {
          "id": "moonshine-v2-base-en",
          "name": "Moonshine v2 Base",
          "family": "moonshine-v2",
          "sizeMB": 143,
          "languages": 2,
          "translate": false,
          "detectsLanguage": true
        },
        {
          "id": "moonshine-v2-tiny-en",
          "name": "Moonshine v2 Tiny",
          "family": "moonshine-v2",
          "sizeMB": 46,
          "languages": 2,
          "translate": false,
          "detectsLanguage": true
        },
        {
          "id": "moonshine-base-en",
          "name": "Moonshine Base",
          "family": "moonshine",
          "sizeMB": 289,
          "languages": 2,
          "translate": false,
          "detectsLanguage": true
        },
        {
          "id": "omnilingual-300m",
          "name": "Omnilingual ASR 300M",
          "family": "omnilingual",
          "sizeMB": 367,
          "languages": 1,
          "translate": false,
          "detectsLanguage": false
        }
      ]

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
        summary: '{local} local models offered · {cloud} cloud services offered',
        voiceSettings: 'Open Voice input settings',
        voiceBundleMissing: 'The Voice input service is not available. Enable the Voice input bundle (and its speech-to-text row) to get the microphone and provider picker.',
        voiceBundleOff: 'Voice input unavailable',
        activeProvider: 'Active voice provider: {provider}',
        providerAuto: 'Automatic provider selection',
        providerCloudNoKey: 'The selected cloud provider has no API key yet. Add it below, or choose another provider in Voice input settings.',
        providerCloudOff: 'The selected cloud service is turned off below. Turn it on, or choose another provider in Voice input settings.',
        providerLocalOff: 'The selected local model is not offered below. Turn it on, or choose another provider in Voice input settings.',
        cloudTitle: 'Cloud providers',
        cloudHint: 'Enabled services appear in the voice picker, and each needs an API key to transcribe. Audio is sent to the selected service when you use it. API keys are stored in DSH’s credential store, never in plugin settings.',
        localTitle: 'Local models',
        localHint: 'Checked models appear in the voice picker and run on the machine running DSH. Each model is downloaded and verified only when you prepare it in Voice input settings.',
        model: 'Model',
        key: 'API key',
        keyConfigured: 'Configured',
        keyUnknown: 'Key status unavailable',
        keyMissing: 'Not configured',
        keySourceFile: 'Saved in DSH',
        keySourceEnv: 'From the environment',
        keySourceProject: 'From the project .env',
        keySourceUser: 'From the DSH home .env',
        keySourceOther: 'Available',
        keyEnvHint: 'Provided by the environment or a .env file. Remove it where it is defined, or save a key here to override it.',
        keySave: 'Save key',
        keySaving: 'Saving…',
        keyRemove: 'Remove saved key',
        keyConfirmRemove: 'Confirm removal',
        keyCancel: 'Cancel',
        keyReplace: 'Replace',
        keyPlaceholder: 'Paste your {name} API key',
        keyPastedHint: 'Paste the key only — no quotes, spaces, or NAME=value.',
        keyShow: 'Show key',
        keyHide: 'Hide key',
        keySaved: '{name} API key saved.',
        keyRemoved: '{name} API key removed.',
        keyStillConfigured: 'Saved key removed. {refs} from the environment or a .env file still applies.',
        keyEmpty: 'Enter an API key first.',
        keyFormat: 'That does not look like a raw API key. Paste it without quotes, spaces, or NAME=value.',
        createKey: 'Get a key',
        docs: 'Documentation',
        recommended: 'Recommended',
        deprecated: 'Deprecated',
        translation: 'Translates to English',
        size: '{mb} MB download',
        saveFailed: 'Could not save: {message}',
        conflict: 'Settings changed elsewhere. Reloaded — try again.',
        loadFailed: 'Could not load settings: {message}',
        settingsUnavailable: 'Model settings are not available yet. Enable this bundle or reload the page.',
        noModels: 'All local models are off. Turn one on to use local recognition.',
        noCloud: 'All cloud providers are off. Turn one on to send recordings to the cloud.',
        advancedHint: 'Threads, VAD, custom models, and endpoint overrides are edited in the plugin’s YAML configuration.',
        linkTitle: 'Local and cloud voice input',
        linkHint: 'Adds local Whisper, Parakeet, Canary and Moonshine models plus cloud providers (OpenAI, Google, xAI, Groq and more) with your own API keys.',
        openLocalVoice: 'Configure local and cloud voice models',
        navUnavailable: 'Open Plugins → Installed plugins → Local and cloud voice input.',
        loading: 'Loading settings…',
        cloudNoneHint: 'No cloud provider is offered. Turn one on below to send recordings to the cloud.',
        modelList: 'Local models offered in the voice picker',
        autoLanguage: 'Detects language automatically',
        noAutoLanguage: 'Does not detect the language; choose one in Voice input settings.',
        omnilingualNote: 'No language hint is supported; output has no punctuation or capitalization.',
        'cloudSummary.openai': 'OpenAI audio transcription, with GPT-Transcribe and legacy Whisper models.',
        'cloudSummary.google': 'Gemini Transcribe models through the Gemini API (AI Studio key).',
        'cloudSummary.xai': 'Grok Voice Transcribe through the xAI API.',
        'cloudSummary.groq': 'Groq Cloud Whisper transcription, tuned for low latency.',
        'cloudSummary.mistral': 'Voxtral 3 file transcription through the Mistral API.',
        'cloudNote.openai.gpt-transcribe': 'Recommended current model; supports keywords and language hints.',
        'cloudNote.openai.gpt-4o-mini-transcribe': 'Legacy lower-cost model (deprecated; shuts down Feb 26, 2027).',
        'cloudNote.openai.gpt-4o-transcribe': 'Legacy model (deprecated; shuts down Feb 26, 2027).',
        'cloudNote.openai.whisper-1': 'Legacy Whisper model (deprecated; shuts down Feb 26, 2027); the only OpenAI model that translates to English.',
        'cloudNote.google.gemini-transcribe-1': 'Recommended; up to 8 hours, 93 languages, custom vocabulary.',
        'cloudNote.google.gemini-3.5-transcribe': 'Older transcription model; up to 1 hour, 85+ languages.',
        'cloudNote.xai.grok-voice-transcribe-2.0': '38+ languages, automatic detection, keyterm prompting.',
        'cloudNote.groq.whisper-large-v3-turbo': 'Fastest and cheapest; multilingual transcription.',
        'cloudNote.groq.whisper-large-v3': 'Most accurate; supports English translation.',
        'cloudNote.mistral.voxtral-mini-transcribe-3': 'Fast; supports context bias.',
        'cloudNote.mistral.voxtral-small-transcribe-3': 'Highest accuracy; supports context bias.'
      },
      fr: {
        summary: '{local} modèles locaux proposés · {cloud} services cloud proposés',
        voiceSettings: 'Ouvrir les réglages Saisie vocale',
        voiceBundleMissing: 'Le service de saisie vocale n’est pas disponible. Activez le bundle Saisie vocale (et sa ligne speech-to-text) pour obtenir le micro et le sélecteur de fournisseur.',
        voiceBundleOff: 'Saisie vocale indisponible',
        activeProvider: 'Fournisseur vocal actif : {provider}',
        providerAuto: 'Sélection automatique du fournisseur',
        providerCloudNoKey: 'Le fournisseur cloud sélectionné n’a pas encore de clé API. Ajoutez-la ci-dessous, ou choisissez un autre fournisseur dans les réglages Saisie vocale.',
        providerCloudOff: 'Le service cloud sélectionné est désactivé ci-dessous. Activez-le, ou choisissez un autre fournisseur dans les réglages Saisie vocale.',
        providerLocalOff: 'Le modèle local sélectionné n’est pas proposé ci-dessous. Activez-le, ou choisissez un autre fournisseur dans les réglages Saisie vocale.',
        cloudTitle: 'Fournisseurs cloud',
        cloudHint: 'Les services activés apparaissent dans le sélecteur vocal, et chacun a besoin d’une clé API pour transcrire. L’audio est envoyé au service choisi au moment de l’utilisation. Les clés API sont stockées dans le coffre d’identifiants de DSH, jamais dans la configuration du plugin.',
        localTitle: 'Modèles locaux',
        localHint: 'Les modèles cochés apparaissent dans le sélecteur vocal et s’exécutent sur la machine qui fait tourner DSH. Chacun n’est téléchargé et vérifié qu’au moment de sa préparation dans les réglages de la saisie vocale.',
        model: 'Modèle',
        key: 'Clé API',
        keyConfigured: 'Configurée',
        keyUnknown: 'État de la clé indisponible',
        keyMissing: 'Non configurée',
        keySourceFile: 'Enregistrée dans DSH',
        keySourceEnv: 'Depuis l’environnement',
        keySourceProject: 'Depuis le .env du projet',
        keySourceUser: 'Depuis le .env de DSH',
        keySourceOther: 'Disponible',
        keyEnvHint: 'Fournie par l’environnement ou un fichier .env. Supprimez-la là où elle est définie, ou enregistrez une clé ici pour la remplacer.',
        keySave: 'Enregistrer la clé',
        keySaving: 'Enregistrement…',
        keyRemove: 'Supprimer la clé enregistrée',
        keyConfirmRemove: 'Confirmer la suppression',
        keyCancel: 'Annuler',
        keyReplace: 'Remplacer',
        keyPlaceholder: 'Collez votre clé API {name}',
        keyPastedHint: 'Collez uniquement la clé — sans guillemets, espaces ni NAME=value.',
        keyShow: 'Afficher la clé',
        keyHide: 'Masquer la clé',
        keySaved: 'Clé API {name} enregistrée.',
        keyRemoved: 'Clé API {name} supprimée.',
        keyStillConfigured: 'Clé enregistrée supprimée. {refs} fournie par l’environnement ou un fichier .env reste active.',
        keyEmpty: 'Saisissez d’abord une clé API.',
        keyFormat: 'Cela ne ressemble pas à une clé API brute. Collez-la sans guillemets, espaces ni NAME=value.',
        createKey: 'Obtenir une clé',
        docs: 'Documentation',
        recommended: 'Recommandé',
        deprecated: 'Déprécié',
        translation: 'Traduit vers l’anglais',
        size: '{mb} Mo à télécharger',
        saveFailed: 'Échec de l’enregistrement : {message}',
        conflict: 'Les réglages ont changé ailleurs. Rechargé — réessayez.',
        loadFailed: 'Impossible de charger les réglages : {message}',
        settingsUnavailable: 'Les réglages de modèles ne sont pas encore disponibles. Activez ce bundle ou rechargez la page.',
        noModels: 'Tous les modèles locaux sont désactivés. Activez-en un pour utiliser la reconnaissance locale.',
        noCloud: 'Tous les fournisseurs cloud sont désactivés. Activez-en un pour envoyer les enregistrements au cloud.',
        advancedHint: 'Threads, VAD, modèles personnalisés et URL de remplacement se règlent dans la configuration YAML du plugin.',
        linkTitle: 'Saisie vocale locale et cloud',
        linkHint: 'Ajoute des modèles locaux Whisper, Parakeet, Canary et Moonshine, ainsi que des fournisseurs cloud (OpenAI, Google, xAI, Groq, entre autres) avec vos propres clés API.',
        openLocalVoice: 'Configurer les modèles vocaux locaux et cloud',
        navUnavailable: 'Ouvrez Plugins → Plugins installés → Saisie vocale locale et cloud.',
        loading: 'Chargement des réglages…',
        cloudNoneHint: 'Aucun fournisseur cloud n’est proposé. Activez-en un ci-dessous pour envoyer les enregistrements au cloud.',
        modelList: 'Modèles locaux proposés dans le sélecteur vocal',
        autoLanguage: 'Détecte la langue automatiquement',
        noAutoLanguage: 'Ne détecte pas la langue ; choisissez-la dans les réglages de la saisie vocale.',
        omnilingualNote: 'Aucune indication de langue n’est acceptée ; la sortie est sans ponctuation ni majuscules.',
        'cloudSummary.openai': 'Transcription audio OpenAI, avec GPT-Transcribe et les modèles Whisper hérités.',
        'cloudSummary.google': 'Modèles Gemini Transcribe via l’API Gemini (clé AI Studio).',
        'cloudSummary.xai': 'Grok Voice Transcribe via l’API xAI.',
        'cloudSummary.groq': 'Transcription Whisper sur Groq Cloud, optimisée pour la latence.',
        'cloudSummary.mistral': 'Transcription de fichiers Voxtral 3 via l’API Mistral.',
        'cloudNote.openai.gpt-transcribe': 'Modèle actuel recommandé ; prend en charge les mots-clés et les indications de langue.',
        'cloudNote.openai.gpt-4o-mini-transcribe': 'Ancien modèle économique (déprécié ; arrêt le 26 février 2027).',
        'cloudNote.openai.gpt-4o-transcribe': 'Ancien modèle (déprécié ; arrêt le 26 février 2027).',
        'cloudNote.openai.whisper-1': 'Ancien modèle Whisper (déprécié ; arrêt le 26 février 2027) ; seul modèle OpenAI à traduire vers l’anglais.',
        'cloudNote.google.gemini-transcribe-1': 'Recommandé ; jusqu’à 8 heures, 93 langues, vocabulaire personnalisé.',
        'cloudNote.google.gemini-3.5-transcribe': 'Ancien modèle de transcription ; jusqu’à 1 heure, 85+ langues.',
        'cloudNote.xai.grok-voice-transcribe-2.0': '38+ langues, détection automatique, amorçage par mots-clés.',
        'cloudNote.groq.whisper-large-v3-turbo': 'Le plus rapide et le moins cher ; transcription multilingue.',
        'cloudNote.groq.whisper-large-v3': 'Le plus précis ; prend en charge la traduction vers l’anglais.',
        'cloudNote.mistral.voxtral-mini-transcribe-3': 'Rapide ; prend en charge le biais contextuel.',
        'cloudNote.mistral.voxtral-small-transcribe-3': 'Précision maximale ; prend en charge le biais contextuel.'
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
.dsh-lv-cardHead { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.dsh-lv-cardTitle { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.dsh-lv-cardTitle strong { font-size: 13px; font-weight: 500; }
.dsh-lv-links { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; }
.dsh-lv-link { color: var(--dsw-alias-brand-primary); text-decoration: none; border-radius: var(--dsw-radius-xs); }
.dsh-lv-link:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); outline-offset: 2px; }
.dsh-lv-link:hover { text-decoration: underline; }
.dsh-lv-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.dsh-lv-row > label { flex: none; width: 64px; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dsh-lv-row > select { flex: 1; min-width: 160px; max-width: 100%; }
.dsh-lv select, .dsh-lv input[type='password'], .dsh-lv input[type='text'] { height: 32px; padding: 0 8px; font-size: 13px; line-height: 22px; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); border: 0.5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); outline: none; font-family: inherit; }
.dsh-lv select:focus-visible, .dsh-lv input:focus-visible, .dsh-lv-btn:focus-visible, .dsh-lv-switch:focus-visible, .dsh-lv-check:focus-visible, .dsh-lv-eye:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary)); outline-offset: 2px; }
.dsh-lv select:disabled, .dsh-lv input:disabled, .dsh-lv-btn:disabled { opacity: .45; cursor: not-allowed; }
.dsh-lv-keyState { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.dsh-lv-masked { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.dsh-lv-keyForm { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.dsh-lv-keyField { position: relative; flex: 1; min-width: 200px; display: flex; align-items: center; }
.dsh-lv-keyField input { width: 100%; padding-right: 38px; }
.dsh-lv-eye { position: absolute; right: 2px; top: 2px; width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.dsh-lv-eye:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.dsh-lv-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.dsh-lv-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; height: 32px; padding: 0 12px; font-size: 12px; font-weight: 500; font-family: inherit; border-radius: var(--dsw-radius-md); border: 0; cursor: pointer; background: transparent; color: var(--dsw-alias-label-primary); white-space: nowrap; }
.dsh-lv-btn[data-variant='primary'] { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
.dsh-lv-btn[data-variant='outline'] { box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l2); }
.dsh-lv-btn[data-variant='outline']:hover:not(:disabled), .dsh-lv-btn[data-variant='ghost']:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-1); }
.dsh-lv-btn[data-variant='danger'] { color: var(--dsw-alias-state-error-primary); box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent); }
.dsh-lv-btn[data-variant='danger']:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent); }
.dsh-lv-btn[data-size='sm'] { height: 30px; padding: 0 10px; font-size: 11px; }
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
            error: null,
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
            return undefined
          }
          setState((previous) => ({ ...previous, keys: response.value, keysError: null }))
          return response.value
        } catch (failure) {
          setState((previous) => ({ ...previous, keysError: failure instanceof Error ? failure.message : String(failure) }))
          return undefined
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
      const [localError, setLocalError] = useState(null)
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
      const keysKnown = state.keysError === null
      const text = useCallback((key, fallback, vars) => {
        const value = t(key, vars)
        return value === key ? fallback : value
      }, [t])

      const providerInfo = useMemo(() => {
        const selected = state.speech?.defaultProvider
        if (!selected) return { label: '', tone: 'neutral', hint: null }
        if (selected === 'auto') return { label: t('providerAuto'), tone: 'neutral', hint: null }
        if (selected.startsWith('cloud-')) {
          const id = selected.slice('cloud-'.length)
          const service = CLOUD_SERVICES.find((candidate) => candidate.id === id)
          if (service === undefined) return { label: selected, tone: 'neutral', hint: null }
          const enabled = cloudConfig[id]?.enabled !== false
          const hasKey = service.envRefs.some((ref) => state.keys[ref]?.configured)
          if (!enabled) return { label: service.name, tone: 'warn', hint: t('providerCloudOff') }
          if (!keysKnown) return { label: service.name, tone: 'neutral', hint: null }
          if (!hasKey) return { label: service.name, tone: 'warn', hint: t('providerCloudNoKey') }
          return { label: service.name, tone: 'success', hint: null }
        }
        if (selected.startsWith('local-')) {
          const id = selected.slice('local-'.length)
          const model = LOCAL_MODELS.find((candidate) => candidate.id === id)
          if (model === undefined) return { label: selected, tone: 'neutral', hint: null }
          if (!models.includes(id)) return { label: model.name, tone: 'warn', hint: t('providerLocalOff') }
          return { label: model.name, tone: 'success', hint: null }
        }
        return { label: selected, tone: 'neutral', hint: null }
      }, [cloudConfig, keysKnown, models, state.keys, state.speech, t])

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
            return { ok: true }
          }
          if (response.error.code === 'settings/conflict') {
            announce(t('conflict'))
            await refresh()
            return { ok: false, conflict: true }
          }
          return { ok: false, message: response.error.message }
        } catch (failure) {
          return { ok: false, message: failure instanceof Error ? failure.message : String(failure) }
        } finally {
          if (marker !== undefined) setBusy(null)
        }
      }, [announce, cloudConfig, models, refresh, setState, t])

      const setCloudEnabled = useCallback(async (service, enabled) => {
        setCardErrors((previous) => ({ ...previous, [service.id]: undefined }))
        const result = await mutate([{ op: 'set', path: ['cloudProviders', service.id, 'enabled'], value: enabled }], `cloud:${service.id}`)
        if (!result.ok && !result.conflict) setCardErrors((previous) => ({ ...previous, [service.id]: t('saveFailed', { message: result.message }) }))
      }, [mutate, t])

      const setCloudModel = useCallback(async (service, modelId) => {
        setCardErrors((previous) => ({ ...previous, [service.id]: undefined }))
        const result = await mutate([{ op: 'set', path: ['cloudProviders', service.id, 'defaultModel'], value: modelId }], `cloud:${service.id}`)
        if (!result.ok && !result.conflict) setCardErrors((previous) => ({ ...previous, [service.id]: t('saveFailed', { message: result.message }) }))
      }, [mutate, t])

      const toggleModel = useCallback(async (id, enabled) => {
        setLocalError(null)
        const next = enabled ? [...models.filter((entry) => entry !== id), id] : models.filter((entry) => entry !== id)
        const result = await mutate([{ op: 'set', path: ['models'], value: next }], 'models')
        if (!result.ok && !result.conflict) setLocalError(t('saveFailed', { message: result.message }))
      }, [models, mutate, t])

      const configuredRefs = useCallback((service) => service.envRefs.filter((ref) => state.keys[ref]?.configured), [state.keys])
      const savedRefs = useCallback((service) => service.envRefs.filter((ref) => state.keys[ref]?.source === 'file'), [state.keys])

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
        const fileRefs = savedRefs(service)
        if (fileRefs.length === 0) return
        setBusy(`key:${service.id}`)
        setCardErrors((previous) => ({ ...previous, [service.id]: undefined }))
        try {
          for (const ref of fileRefs) {
            const response = await ctx.remote.credentials.unset(ref)
            if (!response.ok) {
              setCardErrors((previous) => ({ ...previous, [service.id]: response.error.message }))
              return
            }
          }
          setConfirmRemove(null)
          setKeyEditing((previous) => ({ ...previous, [service.id]: false }))
          const fresh = await refreshKeys()
          const remaining = service.envRefs.filter((ref) => fresh?.[ref]?.configured)
          if (remaining.length > 0) announce(t('keyStillConfigured', { refs: remaining.join(', ') }))
          else announce(t('keyRemoved', { name: service.name }))
        } catch (failure) {
          setCardErrors((previous) => ({ ...previous, [service.id]: failure instanceof Error ? failure.message : String(failure) }))
        } finally {
          setBusy(null)
        }
      }, [announce, ctx, refreshKeys, savedRefs, t])

      if (state.status === 'loading') {
        return h('div', { className: 'dsh-lv' }, h('p', { className: 'dsh-lv-loading', role: 'status' }, t('loading')))
      }

      return h('div', { className: 'dsh-lv', 'data-local-voice-settings': true },
        h('div', { className: 'dsh-lv-head' },
          h('div', { className: 'dsh-lv-pills' },
            h('span', { className: 'dsh-lv-pill', 'data-tone': localEnabled > 0 ? 'success' : 'warn' }, t('summary', { local: String(localEnabled), cloud: String(cloudEnabled) })),
            voicePresent
              ? h('span', { className: 'dsh-lv-pill', 'data-tone': providerInfo.tone }, t('activeProvider', { provider: providerInfo.label }))
              : h('span', { className: 'dsh-lv-pill', 'data-tone': 'warn' }, t('voiceBundleOff'))),
          h('button', {
            type: 'button', className: 'dsh-lv-btn', 'data-variant': 'outline', disabled: !navigationAvailable,
            onClick: () => openVoiceSettings()
          }, t('voiceSettings'))),
        providerInfo.hint !== null && h('p', { className: 'dsh-lv-notice', role: 'status' }, providerInfo.hint),
        !voicePresent && state.error === null && h('p', { className: 'dsh-lv-notice', role: 'status' }, t('voiceBundleMissing')),
        state.notice !== null && h('p', { className: 'dsh-lv-status', role: 'status' }, state.notice),
        state.error !== null && h('p', { className: 'dsh-lv-alert', role: 'alert' }, t('loadFailed', { message: state.error })),
        state.keysError !== null && h('p', { className: 'dsh-lv-alert', role: 'alert' }, t('loadFailed', { message: state.keysError })),
        state.status === 'ready' && state.error === null && !state.nsAvailable && h('p', { className: 'dsh-lv-alert', role: 'alert' }, t('settingsUnavailable')),

        h('section', { className: 'dsh-lv-section' },
          h('div', null,
            h('h3', null, t('cloudTitle')),
            h('p', { className: 'dsh-lv-hint' }, t('cloudHint'))),
          cloudEnabled === 0 && h('p', { className: 'dsh-lv-notice', role: 'status' }, t('cloudNoneHint')),
          CLOUD_SERVICES.map((service) => {
            const entry = cloudConfig[service.id] ?? { enabled: true, defaultModel: service.defaultModel }
            const enabled = entry.enabled !== false
            const modelId = service.models.some((model) => model.id === entry.defaultModel) ? entry.defaultModel : service.defaultModel
            const refs = configuredRefs(service)
            const saved = savedRefs(service)
            const info = refs.length ? state.keys[refs[0]] : undefined
            const editing = keyEditing[service.id] ?? false
            const reveal = keyReveal[service.id] ?? false
            const draft = keyDrafts[service.id] ?? ''
            const error = cardErrors[service.id]
            const keyBusy = busy === `key:${service.id}`
            const switchId = `${uid}-${service.id}-switch`
            const modelIdAttr = `${uid}-${service.id}-model`
            const keyId = `${uid}-${service.id}-key`
            const sourceText = info === undefined ? '' : info.source === 'file' ? t('keySourceFile') : info.source === 'env' ? t('keySourceEnv') : info.source === 'project-env' ? t('keySourceProject') : info.source === 'user-env' ? t('keySourceUser') : t('keySourceOther')
            const selectedModel = service.models.find((model) => model.id === modelId)
            const summary = text(`cloudSummary.${service.id}`, service.summary)
            const note = selectedModel === undefined ? '' : text(`cloudNote.${service.id}.${selectedModel.id}`, selectedModel.note)
            const clearCardError = () => { setCardErrors((previous) => ({ ...previous, [service.id]: undefined })) }
            return h('div', { key: service.id, className: 'dsh-lv-card', 'data-cloud': service.id, 'data-disabled': !enabled },
              h('div', { className: 'dsh-lv-cardHead' },
                h('div', { className: 'dsh-lv-cardTitle' },
                  h('strong', null, service.name),
                  h('p', { className: 'dsh-lv-hint' }, summary),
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
                h('p', { className: 'dsh-lv-hint' }, note),
                h('div', { className: 'dsh-lv-keyState' },
                  !keysKnown
                    ? h('span', { className: 'dsh-lv-pill' }, t('keyUnknown'))
                    : h('span', { className: 'dsh-lv-pill', 'data-tone': info !== undefined ? 'success' : 'warn' }, info !== undefined ? t('keyConfigured') : t('keyMissing')),
                  keysKnown && info !== undefined && h('span', { className: 'dsh-lv-masked' }, info.masked ?? '••••••••'),
                  keysKnown && info !== undefined && h('span', null, `· ${sourceText} (${refs[0]})`),
                  h('span', { className: 'dsh-lv-hint' }, `(${service.envRefs.join(', ')})`)),
                (!info || editing)
                  ? h('form', { className: 'dsh-lv-keyForm', onSubmit: (event) => { void saveKey(service, event) } },
                      h('div', { className: 'dsh-lv-keyField' },
                        h('input', {
                          id: keyId, type: reveal ? 'text' : 'password', value: draft, autoComplete: 'new-password', spellCheck: false,
                          autoFocus: editing,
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
                        onClick: () => { clearCardError(); setKeyEditing((previous) => ({ ...previous, [service.id]: false })); setKeyDrafts((previous) => ({ ...previous, [service.id]: '' })); setKeyReveal((previous) => ({ ...previous, [service.id]: false })) }
                      }, t('keyCancel')))
                  : h('div', { className: 'dsh-lv-actions', onKeyDown: (event) => { if (event.key === 'Escape' && confirmRemove === service.id) { event.stopPropagation(); setConfirmRemove(null) } } },
                      h('button', {
                        type: 'button', className: 'dsh-lv-btn', 'data-variant': 'outline', 'data-size': 'sm', disabled: keyBusy || busy !== null,
                        onClick: () => { clearCardError(); setConfirmRemove(null); setKeyEditing((previous) => ({ ...previous, [service.id]: true })); setKeyDrafts((previous) => ({ ...previous, [service.id]: '' })) }
                      }, t('keyReplace')),
                      saved.length > 0 && (confirmRemove === service.id
                        ? h(React.Fragment, null,
                            h('button', { type: 'button', className: 'dsh-lv-btn', 'data-variant': 'danger', 'data-size': 'sm', disabled: keyBusy, onClick: () => { void removeKey(service) } }, t('keyConfirmRemove')),
                            h('button', { type: 'button', className: 'dsh-lv-btn', 'data-variant': 'ghost', 'data-size': 'sm', disabled: keyBusy, onClick: () => setConfirmRemove(null) }, t('keyCancel')))
                        : h('button', { type: 'button', className: 'dsh-lv-btn', 'data-variant': 'ghost', 'data-size': 'sm', disabled: keyBusy, onClick: () => setConfirmRemove(service.id) }, t('keyRemove')))),
                keysKnown && info !== undefined && saved.length === 0 && !editing && h('p', { className: 'dsh-lv-hint' }, t('keyEnvHint')),
                (!info || editing) && h('p', { className: 'dsh-lv-hint' }, t('keyPastedHint')),
                error !== undefined && error !== '' && h('p', { className: 'dsh-lv-alert', role: 'alert' }, error))
            )
          })),

        h('section', { className: 'dsh-lv-section' },
          h('div', null,
            h('h3', null, t('localTitle')),
            h('p', { className: 'dsh-lv-hint' }, t('localHint'))),
          localEnabled === 0 && h('p', { className: 'dsh-lv-notice', role: 'status' }, t('noModels')),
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
                    model.translate && h('span', { className: 'dsh-lv-tag' }, t('translation'))),
                  h('span', { className: 'dsh-lv-meta' },
                    h('span', null, t('size', { mb: String(model.sizeMB) })),
                    h('span', null, model.detectsLanguage ? t('autoLanguage') : model.languages <= 2 ? t('omnilingualNote') : t('noAutoLanguage')))))
            })),
          localError !== null && h('p', { className: 'dsh-lv-alert', role: 'alert' }, localError)),

        h('p', { className: 'dsh-lv-footnote' }, t('advancedHint')))
    }

    function VoiceBundleLink({ subject, t, openLocalVoice, useNavigation }) {
      const navigationAvailable = useNavigation((present) => present)
      if (subject === undefined || subject === null) return null
      if (subject.kind !== 'bundle' || subject.pkg?.name !== VOICE_BUNDLE) return null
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

    function VoiceBundleAction({ subject, t, openLocalVoice, useNavigation }) {
      const navigationAvailable = useNavigation((present) => present)
      if (subject === undefined || subject === null) return null
      if (subject.kind !== 'bundle' || subject.pkg?.name !== VOICE_BUNDLE) return null
      return h('button', {
        type: 'button', className: 'dsh-lv-btn', 'data-variant': 'outline', 'data-size': 'sm', disabled: !navigationAvailable,
        title: navigationAvailable ? undefined : t('navUnavailable'),
        onClick: () => openLocalVoice()
      }, t('openLocalVoice'))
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

        ctx.slots.inject('plugins.detail.actions', () => ctx.slots.register({
          name: 'plugins.detail.actions',
          id: 'dsh-local-voice-action',
          order: 10,
          locale: NS,
          inject: () => ({ openLocalVoice, hooks: { navigation } })
        }, VoiceBundleAction))
      }
    }
  }
})
