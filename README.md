# 🎄 Calendario dell'Avvento Interattivo

Calendario dell'Avvento web-based collegato a un **Foglio Google (CSV)** con supporto per quiz a risposta multipla (fino a 5 opzioni) o risposta aperta, formule matematiche (**MathJax**) e premi visivi.

## 📋 Struttura del Foglio Google

Il foglio deve essere pubblicato sul web in formato **CSV** (`File > Condividi > Pubblica sul web`).

* **Cella B1:** Titolo principale mostrato sopra il calendario.
* **Colonne dati (dalla riga 2 alla 25):**
  * `A`: Giorno (`1` - `24`)
  * `B`: Testo della domanda
  * `C`: Risposta corretta (`a`, `b`, `c`, `d`, `e` oppure testo esatto)
  * `D - H`: Opzioni dalla A alla E *(lasciare vuote per domanda a testo libero)*
  * `I`: URL Immagine Premio
  * `J`: URL Immagine Errore o simbolo alternativo
  * `K`: Spiegazione risposta corretta
