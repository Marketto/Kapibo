# Kapi: rendere più riconoscibile il muso da capibara

- **Contesto:** la variante C della proposta `2026-12-08-mascotte-icona` è stata approvata (Kapi con moneta), ma il proprietario ha segnalato che il personaggio non sembrava abbastanza una capibara.
- **Decisione:** mantenere palette, yuzu, moneta, proporzioni generali e kit App Forge. Correggere la morfologia nella fonte unica `js/mascot.js`: muso più largo e squadrato, naso largo con due narici leggibili, bocca più bassa; conservare le orecchie piccole e alte e gli occhi spostati verso la fronte.
- **Conseguenze:** le icone devono essere rigenerate con `npm run icons`; non modificare a mano SVG o PNG generati. La versione mini deve conservare naso, narici e yuzu leggibili.
- **Verifica:** test automatico dedicato alla presenza dei tratti distintivi nella mascotte completa e mini; test del repository e generazione delle icone prima della consegna.
