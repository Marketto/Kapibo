# Installazione più visibile e occhi di Kapi

- **Contesto:** il riquadro di installazione era confinato alla sezione «Altro»; l'utente non riceveva un invito evidente all'apertura. Ha inoltre segnalato che gli occhi della mascotte risultavano troppo piccoli.
- **Decisione:** mostrare il riquadro di installazione nella schermata principale, aggiornandolo quando il browser comunica la disponibilità del prompt. Il prompt nativo resta subordinato alle condizioni e alle API del browser; in assenza si mostrano le istruzioni appropriate. Aumentare moderatamente la scala degli occhi da 0,62 a 0,72, mantenendoli nella stessa posizione e senza reintrodurre ciglia vistose.
- **Conseguenze:** rigenerare tutte le icone con `npm run icons`; aggiornare versione e cache busting.
- **Verifica:** test della mascotte completa e mini, test del repository e pipeline GitHub Pages.
