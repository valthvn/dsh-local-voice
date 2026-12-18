# dsh-local-voice

**Local and cloud multi-model voice input for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 0.3.** It adds local Whisper, Parakeet, Canary, Moonshine and Omnilingual models, plus cloud transcription through your own API key at OpenAI, Google Gemini, xAI Grok, Groq and Mistral.

> [!IMPORTANT]
> **This is an add-on to DeepSeek Harness's built-in voice input. It does not work on its own.**
> First enable the official **Voice input** bundle (`@deepseek-ai/dsh-experimental-voice-input-bundle`) on the **Plugins** page.
> That bundle provides the microphone button, the provider picker and the speech-to-text service; this plugin only adds more providers to it.
> If the official bundle is off, the plugin's settings page still works (API keys and model choices can be prepared), but no microphone or provider picker appears until you enable it.

## What changed in 0.2.x

- **Expanded local catalog** — 14 models (was 8): Parakeet TDT 0.6B Ultra and v2, Canary 180M Flash, Moonshine v2 Tiny/Base, Omnilingual ASR 300M (1,600+ languages), alongside Whisper Tiny → Large v3, Parakeet v3 and Moonshine v1.
- **Cloud providers** — OpenAI, Google Gemini, xAI Grok, Groq and Mistral, each configurable with a model choice and API key.
- **Settings page in DSH** — **Plugins → Local and cloud voice input**: enable or disable local models and cloud services, choose the cloud model, and add, replace or remove API keys. A shortcut also appears on the official Voice input bundle's page.
- **Current DSH APIs** — built for DSH `0.3.0-rc.4`: optional `speechToText` dependency, live provider reconciliation on settings changes, classified recognition errors, and credential-store key handling.
- **Fixes and hardening** — canonical WAV validation shared by local and cloud paths, download verification, translations and vocabulary hints, `engines.dsh` declaration, and offline unit tests plus real local end-to-end tests.

## Models

### Local models (offline, CPU)

Every file is pinned to a Hugging Face commit and checked for exact size and SHA-256 before use; [HF-Mirror](https://hf-mirror.com) is used as a fallback source. Nothing is downloaded until you prepare a model.

| Model id | Languages | Download | Best for |
|---|---|---|---|
| `parakeet-ultra` *(recommended)* | 25 European languages, auto-detected | ~672 MB | Best French/German/Spanish accuracy on CPU |
| `parakeet-v3` | 25 European languages, auto-detected | ~672 MB | Fast, accurate European languages (previous default) |
| `canary-180m-flash` | English, French, German, Spanish | ~209 MB | Small multilingual model with translation to English |
| `parakeet-v2` | English, auto-detected | ~663 MB | Best English accuracy |
| `whisper-small` | 99, auto-detected | ~377 MB | Balanced multilingual |
| `whisper-turbo` | 99, auto-detected | ~1038 MB | Accurate and faster than Large v3 |
| `whisper-medium` | 99, auto-detected | ~948 MB | Accuracy on a budget |
| `whisper-large-v3` | 99, auto-detected | ~1778 MB | Maximum accuracy, slow |
| `whisper-base` | 99, auto-detected | ~162 MB | Low-end machines |
| `whisper-tiny` | 99, auto-detected | ~105 MB | Smallest footprint |
| `moonshine-v2-base-en` | English, auto | ~143 MB | Fast English |
| `moonshine-v2-tiny-en` | English, auto | ~46 MB | Ultra-light English |
| `moonshine-base-en` | English, auto | ~289 MB | Fast English (v1) |
| `omnilingual-300m` | 1,600+ languages, no detection | ~367 MB | Long-tail languages; outputs lowercase without punctuation |

> **Canary** has no language detection: its `auto` hint falls back to English. Pick `fr`, `de`, `es` or `en` in Voice input settings when needed. **Omnilingual** also has no language detection and no punctuation/capitalization; it is intended for languages the other models do not cover.
>
> Whisper and Canary can translate speech into English when `translateToEnglish` is on. On Canary, `auto` is treated as English.

### Cloud providers (bring your own key)

| Service | Credential references | Default model | Other models | Limits |
|---|---|---|---|---|
| OpenAI | `OPENAI_API_KEY` | `gpt-transcribe` | `gpt-4o-mini-transcribe`, `gpt-4o-transcribe`, `whisper-1` (legacy, deprecated by OpenAI; `whisper-1` supports translation) | 25 MB |
| Google | `GEMINI_API_KEY` then `GOOGLE_API_KEY` | `gemini-transcribe-1` | `gemini-3.5-transcribe` | 100 MB (plugin cap; Gemini supports up to 8 h) |
| xAI | `XAI_API_KEY` | `grok-voice-transcribe-2.0` | — | 500 MB |
| Groq | `GROQ_API_KEY` | `whisper-large-v3-turbo` | `whisper-large-v3` (supports translation) | 25 MB (free tier; 100 MB dev tier) |
| Mistral | `MISTRAL_API_KEY` | `voxtral-mini-transcribe-3` | `voxtral-small-transcribe-3` | 100 MB (plugin cap) |

Cloud calls send the complete recording as WAV to the selected vendor, authenticated by your key. Audio is sent only when you use a cloud provider; local providers never upload audio. Cloud usage is billed by the vendor to your account. The plugin does not store or log API keys.

Endpoint, model and limit facts were checked against vendor documentation on 2026-12-18; see `lib/cloud/catalog.js` for the doc links used. Providers may change their catalogs — select a different model or override the endpoint in configuration if one is retired.

## Installation

1. **Prerequisite:** in DeepSeek Harness, open **Plugins** and enable the official **Voice input** bundle.
2. On the same page, install this bundle from GitHub:
   ```
   github:valthvn/dsh-local-voice
   ```
   Or use the CLI: `dsh plugin --profile desktop install github:valthvn/dsh-local-voice`.
3. Open **Plugins → Local and cloud voice input** to choose models and cloud providers (the page appears as a section on the bundle's page).
4. In a session, click the microphone and open the provider/language controls. Local models appear as **local recognition**; cloud services appear as **cloud recognition**. For a cloud provider, the first use may require choosing it explicitly (see *Automatic selection* below).

The plugin is compatible with DSH `^0.3.0-rc.4` (`engines.dsh`). Updating DSH may require a newer plugin release; the plugin declares its supported range so DSH can refuse it clearly instead of failing at runtime.

## Using the settings page

**Plugins → Local and cloud voice input** (also reachable from a shortcut card on the official Voice input bundle's page):

- **Cloud providers** — per service: an **Enabled** switch (whether the service is offered in the voice picker), a model selector, key status (configured/not, masked preview, source and credential reference), **Replace**, **Remove saved key**, and a password field with a reveal toggle for a new key. Links open the vendor's key page and documentation. A service needs both its switch on and an API key to transcribe.
- **Local models** — checkboxes for every catalog model (whether it is offered in the voice picker), with download size and language-detection notes. Each model is downloaded only when you prepare it in Voice input settings.
- The status pills at the top summarise how many models/services are offered and name the active voice provider. When the active provider is a cloud service without a key, a disabled service, or an unoffered local model, the pill turns amber and explains what to do.
- **Open Voice input settings** opens the official bundle's page, where you choose the active provider, language, input device, download source, and prepare/download local models.

API keys are saved through DSH's **credentials** service, not in the plugin's configuration:
- They appear in the same store as other DSH credentials (e.g. `~/.dsh/.credentials.yaml`) and can also come from the launch environment or `.env` files (stored value wins).
- The plugin UI never displays a full stored key; it shows only the provider's masked preview and whether the value is saved in DSH, inherited from the environment, or from a `.env` file.
- **Remove saved key** removes only a value stored in DSH. A key supplied by the environment or a `.env` file cannot be removed from this page: the UI explains that it is inherited, and after removing a saved override it reports that the inherited value still applies. Change or unset the variable where it is defined to remove it.
- Saving a key re-inspects readiness immediately. A service with no key (or whose key was removed and has no inherited fallback) reports a failure with a message pointing to this page; it does not pretend to be a DeepSeek sign-in.
- For Google, saving writes `GEMINI_API_KEY`; a key configured only as `GOOGLE_API_KEY` is also accepted and shown as inherited. Removing a saved key removes only the references that DSH stores.

### Automatic provider selection

The official **Voice input** bundle chooses its default provider with its own `speech-to-text` settings. Its shipped `autoOrder` is `[deepseek-asr, sensevoice-local]`, so the plugin's providers are not selected automatically until you either choose one explicitly in Voice input settings or add it to `autoOrder` in your profile patch:

```yaml
- id: speech-to-text
  name: '@deepseek-ai/dsh-experimental-speech-to-text'
  config:
    defaultProvider: auto
    autoOrder: [cloud-openai, cloud-google, cloud-xai, cloud-groq, cloud-mistral, local-parakeet-ultra, local-parakeet-v3, sensevoice-local, deepseek-asr]
```

Provider ids are `local-<model id>` and `cloud-<service id>`. The plugin does not edit the official bundle's configuration for you. Selecting a provider explicitly in the official settings page is the simplest way to try one.

When a cloud key is missing, the cloud provider is reported as failed with an actionable message (open the plugin settings to add the key); it does not masquerade as a DeepSeek sign-in. If a cloud request fails with a rate limit, timeout, unavailability, invalid audio or a generic service error, the official UI shows its localized message. Key and billing errors carry the provider's own wording so they are not confused with DeepSeek-specific messages. These host-side cloud diagnostics are in English regardless of the DSH UI language.

## Configuration

Most users only need the settings page. Advanced options live in your profile's `cordis.patch.yml` (`~/.dsh/profiles/<profile>/`); `models` and `cloudProviders` can also be changed live from the settings page.

```yaml
- id: speech-to-text-local-voice
  config:
    dataRoot: !!js dshHomePath('speech-to-text', 'local-voice')
    # Local models offered in the picker (volatile; defaults shown)
    models: [parakeet-v3, parakeet-ultra, whisper-small, whisper-turbo]
    # Cloud services offered in the picker (volatile; all enabled by default)
    cloudProviders:
      openai: { enabled: true, defaultModel: gpt-transcribe }
      google: { enabled: true, defaultModel: gemini-transcribe-1 }
      xai: { enabled: true, defaultModel: grok-voice-transcribe-2.0 }
      groq: { enabled: true, defaultModel: whisper-large-v3-turbo }
      mistral: { enabled: true, defaultModel: voxtral-mini-transcribe-3 }
    # Optional: point a service at a compatible proxy/gateway (http(s) URL)
    cloudBaseURLs:
      openai: https://my-gateway.example/v1
    cloudTimeoutMs: 60000
    cloudMaxAudioBytes: 16777216
    translateToEnglish: false        # Whisper, Canary, and cloud models that support translation
    removeFillerWords: true
    customWords: [DeepSeek, Kubernetes]
    replacements:
      "new line": "\n"
      "new paragraph": "\n\n"
    threads: 4
    idleTimeoutMs: 300000
    segmentSeconds: 28
    # Existing local files without downloading
    customModels:
      - id: my-whisper
        name: My fine-tuned Whisper
        family: whisper            # whisper | nemo-transducer | moonshine | moonshine-v2 | canary | omnilingual
        directory: /absolute/path/to/model
        files: { encoder: encoder.int8.onnx, decoder: decoder.int8.onnx, tokens: tokens.txt }
        languages: [auto, fr, en]
        translate: true
    # Prefixes for registered provider ids
    providerPrefix: local
    cloudProviderPrefix: cloud

# Default provider and language of the microphone (official speech-to-text service)
- id: speech-to-text
  config:
    defaultProvider: local-parakeet-ultra
    language: auto
```

### Credential references

The plugin reads keys through DSH's credential service using these references, in order:

- OpenAI: `OPENAI_API_KEY`
- Google: `GEMINI_API_KEY`, then `GOOGLE_API_KEY`
- xAI: `XAI_API_KEY`
- Groq: `GROQ_API_KEY`
- Mistral: `MISTRAL_API_KEY`

The settings page writes the first reference for each service. A key can also be exported before launching DSH, or placed in a `.env` file as supported by DSH's credential store.

### Cloud-specific notes

- **OpenAI** — `gpt-transcribe` uses the `languages[]` and `keywords[]` fields; legacy models use `language` and `prompt`. `whisper-1` is the only OpenAI model routed to `/audio/translations` when `translateToEnglish` is on.
- **Google** — uses the Gemini **Interactions API** with inline base64 WAV audio. DSH language codes are mapped to BCP-47 locales (for example `fr` → `fr-FR`, `zh` → `cmn-Hans-CN`, `yue` → `yue-Hant-HK`). `customWords` become `custom_vocabulary`. An API key from Google AI Studio is required; a Google Cloud Speech-to-Text service-account key is not accepted by this adapter.
- **xAI** — `POST /v1/stt`, multipart with the file last. `tl` and `no` map to `fil` and `nb`. `customWords` become `keyterm` entries (max 100, 50 characters each). Filler words are preserved only when `removeFillerWords` is off, matching the model's default behaviour.
- **Groq** — OpenAI-compatible `/audio/transcriptions`; `whisper-large-v3` can translate to English. Minimum billed length is 10 seconds on Groq's side.
- **Mistral** — `/v1/audio/transcriptions`; `customWords` become repeated `context_bias` entries. Language uses two-letter ISO 639-1 codes.
- **Translation** — cloud translation is attempted only when the selected model supports it (`translateToEnglish` on) and for providers with a translation path: OpenAI `whisper-1`, Groq `whisper-large-v3`. Other cloud models return the original language.
- **Response handling** — redirects are refused, responses are bounded by `cloudMaxResponseBytes`, and the request deadline `cloudTimeoutMs` includes reading the body. The plugin does not retry cloud requests (a retry could bill twice).
- **Errors** — HTTP 401/403 (and provider-specific invalid-key 400 responses) produce a message pointing to the key; 402/429 quota responses produce a billing message; 429 rate limits, 503, 504, 413 and other server errors map to localized DSH failure codes where the official UI's copy is provider-neutral.

## Local storage and data

- Models: `~/.dsh/speech-to-text/local-voice/models/<model-id>/` and the shared VAD at `~/.dsh/speech-to-text/local-voice/models/silero/`.
- The plugin stores no credentials in its configuration; keys live in DSH's credential store (`~/.dsh/.credentials.yaml` by default) or the environment.
- Local audio stays on the machine. Cloud audio is sent only to the selected provider, with your key, when you use a cloud provider.
- The plugin creates one worker process per loaded local model and unloads it after `idleTimeoutMs` of inactivity (5 minutes by default).

## Testing outside DeepSeek Harness

```bash
npm install                   # runtime dependencies of the plugin
npm test                      # installs test-only deps under test/ and runs the suite

# One real local model, real download/verification, real transcription:
node test/e2e.mjs parakeet-v3 test/fr-16k.wav fr /absolute/data/dir
node test/e2e.mjs canary-180m-flash test/fr-16k.wav fr /absolute/data/dir translate
```

`test/e2e.mjs` expects a canonical 16 kHz mono PCM16 WAV. The model tests use only local files; the cloud tests start loopback HTTP doubles and never call a real vendor API.

The plugin's test suite includes:
- `test/catalog.test.mjs` — catalog pin/URL/role validation, cloud catalog consistency, schema defaults/validation;
- `test/cloud.test.mjs` — per-adapter request shapes and response parsing, HTTP/transport error mapping, readiness, key resolution and reconciliation;
- `test/client.test.mjs` — the settings UI rendered in jsdom with fake credentials/settings Remotes (key save/replace/remove, model and provider switches, validation, conflict recovery, voice-bundle link);
- `test/local.test.mjs`, `test/postprocess.test.mjs`, `test/wave.test.mjs`.

## Limitations

- Local inference is CPU-only (no GPU/CUDA provider selection). Supported platforms are Windows x64, macOS (arm64/x64) and Linux glibc (arm64/x64).
- Transcription starts when recording stops; there is no streaming.
- Local model preparation (download) happens in the official Voice input settings; this plugin's page links there but does not download models itself.
- Canary and Omnilingual do not detect languages; `auto` falls back to English for Canary and is the only option for Omnilingual.
- The official Voice input UI's recovery messages for `sign-in-required`, `api-key-invalid` and `quota-exceeded` name DeepSeek. Third-party cloud providers avoid those codes and show their own key/billing messages instead.
- The plugin's settings page is localized in English and French; other DSH UI languages fall back to English. Host-side cloud error messages (shown by the official voice toolbar) are always in English.
- Revoking a key from the environment or a `.env` file is done outside DSH; the plugin page only removes values it stored in DSH's credential store.
- Cloud vendors can change model ids or limits. If a call fails with a "model not found" or "request rejected" message, check the vendor documentation and pick another model or override `cloudBaseURLs`.
- The plugin does not implement a custom microphone UI; it extends the official Voice input bundle's provider registry. The official bundle remains responsible for microphone capture, the provider picker and language selection.

## License

MIT. Parts of the local host/worker code are derived from `@deepseek-ai/dsh-experimental-speech-to-text-sensevoice` (MIT, © 2026 DeepSeek). The models keep their own licenses: Whisper is MIT, Parakeet and Canary are CC-BY-4.0, Moonshine is MIT, Omnilingual ASR is Apache-2.0. This project is not affiliated with DeepSeek, OpenAI, Google, xAI, Groq or Mistral; their names are used only to identify the services you can connect.
