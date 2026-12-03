// *****************************************************************
// *** INCOLLA QUI IL LINK CSV DELLA NUOVA PAGINA "INDICE"       ***
// *****************************************************************
const MASTER_INDEX_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRV5gjdpcicLSJUMk--Q9WBphpBA78XR4d3DOmqTuOM0s3lol7A-wXDpn3GkKnW6VBvsiDF8Of761nn/pub?gid=680623916&single=true&output=csv';
let CURRENT_DATA_URL = '';
let CURRENT_CALENDAR_ID = '';

function renderMath() {
    if (window.MathJax) {
        MathJax.typesetPromise([document.getElementById('modal-content')]);
    }
}

function updateTimestamp() {
    const footer = document.getElementById('timestamp-footer');
    if (footer) {
        const now = new Date();
        const dateString = now.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const timeString = now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        footer.textContent = `Firma Sessione: ${dateString} ${timeString} (IT)`;
    }
}

updateTimestamp();
setInterval(updateTimestamp, 1000);

const selectorScreen = document.getElementById('calendar-selector-screen');
const calendarListDiv = document.getElementById('calendar-list');
const mainCalendarView = document.getElementById('main-calendar-view');
const calendarDiv = document.getElementById('advent-calendar');
const modalOverlay = document.getElementById('modal-overlay');
const quizContainer = document.getElementById('quiz-container');
const headerTitleEl = document.getElementById('calendar-header-title');
const summaryBtn = document.getElementById('summary-btn');
const summarySection = document.getElementById('summary-section');

const today = new Date();
const currentDayOfMonth = today.getDate();
const currentMonth = today.getMonth() + 1;

const IS_ADVENT_MONTH = true; 
const MAX_ATTEMPTS = 1; 

let adventData = []; 
let currentDayData = null; 

// ------------------------------------------------------------------
// FUNZIONI DI SUPPORTO (CSV PARSER & GOOGLE DRIVE LINK)
// ------------------------------------------------------------------

function parseCSVRow(row) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < row.length; i++) {
        const char = row[i];
        const nextChar = row[i + 1];

        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                current += '"';
                i++; 
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current.trim());
    return result;
}

function formatImageUrl(url) {
    if (!url) return '';
    const cleanUrl = url.trim();
    const driveMatch = cleanUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || cleanUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (cleanUrl.includes('drive.google.com') && driveMatch && driveMatch[1]) {
        return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
    }
    return cleanUrl;
}

// ------------------------------------------------------------------
// GESTIONE MENU INIZIALE, SELEZIONE E RESET SINGOLO CALENDARIO
// ------------------------------------------------------------------

function loadMasterIndex() {
    if (!MASTER_INDEX_URL || MASTER_INDEX_URL.includes('INCOLLA_QUI')) {
        calendarListDiv.innerHTML = '<p style="color: #fdd835;">Configura MASTER_INDEX_URL in script.js con il link CSV del foglio Indice.</p>';
        return;
    }

    fetch(MASTER_INDEX_URL)
        .then(r => r.text())
        .then(csvData => {
            const rows = csvData.trim().split(/\r?\n/);
            calendarListDiv.innerHTML = '';
            let count = 0;

            for (let i = 1; i < rows.length; i++) {
                if (!rows[i].trim()) continue;
                const cols = parseCSVRow(rows[i]);
                const calTitle = cols[0] ? cols[0].trim() : '';
                const calUrl = cols[1] ? cols[1].trim() : '';

                if (calTitle && calUrl) {
                    count++;
                    const btn = document.createElement('button');
                    btn.classList.add('calendar-choice-btn');
                    btn.textContent = calTitle;
                    const calId = `cal_${i}_${calTitle.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`;
                    btn.onclick = () => selectCalendar(calUrl, calId);
                    calendarListDiv.appendChild(btn);
                }
            }

            if (count === 0) {
                calendarListDiv.innerHTML = '<p>Nessun calendario trovato nel foglio Indice.</p>';
            }
        })
        .catch(err => {
            console.error("Errore caricamento indice:", err);
            calendarListDiv.innerHTML = '<p>Errore nel caricamento dell\'elenco calendari. Verifica la pubblicazione del foglio Indice.</p>';
        });
}

function selectCalendar(url, calId) {
    CURRENT_DATA_URL = url;
    CURRENT_CALENDAR_ID = calId;
    if (summarySection) summarySection.style.display = 'none';
    if (summaryBtn) summaryBtn.style.display = 'none';
    selectorScreen.style.display = 'none';
    mainCalendarView.style.display = 'block';
    loadCalendar();
}

function showMenu() {
    if (summarySection) summarySection.style.display = 'none';
    if (summaryBtn) summaryBtn.style.display = 'none';
    mainCalendarView.style.display = 'none';
    selectorScreen.style.display = 'block';
    adventData = [];
}

function resetCurrentCalendar() {
    if (!CURRENT_CALENDAR_ID) return;

    const conferma = confirm("Sei sicuro di voler azzerare tutte le risposte e i tentativi di QUESTO calendario? Potrai rifarlo da capo.");
    
    if (conferma) {
        const keysToRemove = [];
        
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith(`${CURRENT_CALENDAR_ID}_`)) {
                keysToRemove.push(key);
            }
        }
        
        keysToRemove.forEach(key => {
            localStorage.removeItem(key);
        });

        if (summarySection) summarySection.style.display = 'none';
        if (summaryBtn) summaryBtn.style.display = 'none';
        
        loadCalendar();
    }
}

// ------------------------------------------------------------------
// CONTROLLO COMPLETAMENTO CALENDARIO E RIEPILOGO PDF
// ------------------------------------------------------------------

function checkCalendarCompletion() {
    if (!summaryBtn || !adventData || adventData.length === 0) {
        if (summaryBtn) summaryBtn.style.display = 'none';
        return;
    }

    // Considera solo i giorni da 1 a 24 che hanno effettivamente una domanda
    const validDays = adventData.filter(item => item.day >= 1 && item.day <= 24 && item.question.trim() !== '');

    const allCompleted = validDays.length > 0 && validDays.every(item => {
        const isCorrect = localStorage.getItem(`${CURRENT_CALENDAR_ID}_day_${item.day}`) === 'correct';
        const isLocked = getAttempts(item.day) >= MAX_ATTEMPTS;
        return isCorrect || isLocked;
    });

    if (allCompleted) {
        summaryBtn.style.display = 'inline-block';
    } else {
        summaryBtn.style.display = 'none';
        if (summarySection) summarySection.style.display = 'none';
    }
}

function toggleSummary() {
    if (!summarySection) return;

    if (summarySection.style.display === 'block') {
        summarySection.style.display = 'none';
        return;
    }

    if (!adventData || adventData.length === 0) return;

    const sortedData = [...adventData].sort((a, b) => a.day - b.day);

    // Calcola punteggio totale
    let correctCount = 0;
    sortedData.forEach(item => {
        if (localStorage.getItem(`${CURRENT_CALENDAR_ID}_day_${item.day}`) === 'correct') {
            correctCount++;
        }
    });

    let html = `
        <div class="summary-header">
            <h2>📋 Riepilogo Soluzioni (${correctCount}/${sortedData.length} corrette)</h2>
            <div class="summary-actions">
                <button class="print-button" onclick="printSummaryPDF()">🖨️ Stampa / Salva PDF</button>
                <button class="modal-button" onclick="toggleSummary()">Chiudi</button>
            </div>
        </div>
    `;

    sortedData.forEach(item => {
        const savedState = localStorage.getItem(`${CURRENT_CALENDAR_ID}_day_${item.day}`);
        const statusBadge = savedState === 'correct' ? '✅ Risposta esatta' : '❌ Risposta errata';
        const statusClass = savedState === 'correct' ? 'status-correct' : 'status-wrong';

        // Ricava il testo esteso dell'opzione se è una domanda a scelta multipla (A-E)
        const ansUpper = item.correctAnswer.trim().toUpperCase();
        const optionsMap = {
            'A': item.optionA,
            'B': item.optionB,
            'C': item.optionC,
            'D': item.optionD,
            'E': item.optionE
        };

        let displayAnswer = '';
        if (optionsMap[ansUpper]) {
            displayAnswer = `${ansUpper}. ${optionsMap[ansUpper]}`;
        } else {
            displayAnswer = item.correctAnswer;
        }

        // Usa la colonna L (spiegazione) se presente, altrimenti usa la colonna K (rispostaOk) se diversa dalla semplice lettera
        let explanationText = item.spiegazione;
        if (!explanationText && item.rispostaOk && item.rispostaOk !== 'Risposta non specificata.' && item.rispostaOk.trim().toLowerCase() !== item.correctAnswer.trim().toLowerCase()) {
            explanationText = item.rispostaOk;
        }

        html += `
            <div class="summary-card ${statusClass}">
                <div class="summary-day-title">
                    <span>Giorno ${item.day}</span>
                    <span>${statusBadge}</span>
                </div>
                <div class="summary-question">${item.question}</div>
                <div class="summary-answer">✔️ Risposta corretta: ${displayAnswer}</div>
                ${explanationText ? `<div class="summary-explanation">💡 <strong>Spiegazione:</strong> ${explanationText}</div>` : ''}
            </div>
        `;
    });

    summarySection.innerHTML = html;
    summarySection.style.display = 'block';
    summarySection.scrollIntoView({ behavior: 'smooth' });

    if (window.MathJax) {
        MathJax.typesetPromise([summarySection]);
    }
}

function printSummaryPDF() {
    if (window.MathJax) {
        MathJax.typesetPromise([summarySection]).then(() => {
            window.print();
        });
    } else {
        window.print();
    }
}

// ------------------------------------------------------------------
// GESTIONE TENTATIVI E QUIZ (SEPARATI PER OGNI CALENDARIO)
// ------------------------------------------------------------------

function getAttempts(day) {
    const attempts = localStorage.getItem(`${CURRENT_CALENDAR_ID}_attempts_${day}`);
    return parseInt(attempts, 10) || 0;
}

function setAttempts(day, count) {
    localStorage.setItem(`${CURRENT_CALENDAR_ID}_attempts_${day}`, count);
}

function generateRadioOption(label, text) {
    if (!text) return '';
    return `
        <label style="display: block; margin: 10px 0; cursor: pointer; text-align: left;">
            <input type="radio" name="choice" value="${label.toLowerCase()}" style="margin-right: 10px;">
            <span style="font-weight: normal;">${label}. ${text}</span>
        </label>
    `;
}

function closeModal() {
    modalOverlay.style.display = 'none';
    loadCalendar(); 
}

function openQuizModal(day) {
    currentDayData = adventData.find(d => d.day === day);
    if (!currentDayData) return;

    document.getElementById('modal-title').textContent = `Giorno ${day}`;
    const savedState = localStorage.getItem(`${CURRENT_CALENDAR_ID}_day_${day}`);
    const attempts = getAttempts(day);
    
    if (savedState === 'correct') {
        quizContainer.innerHTML = `
            <div class="feedback-modal-correct">Hai già risposto correttamente!</div>
            <img class="feedback-modal-image" src="${currentDayData.imageUrl}" alt="Premio Giorno ${day}">
            <button class="modal-button" onclick="closeModal()" style="margin-top: 20px;">Chiudi</button>
        `;
    } else if (attempts >= MAX_ATTEMPTS) {
        const solutionText = currentDayData.rispostaOk || 'Risposta non fornita.';
        quizContainer.innerHTML = `
            <div class="feedback-modal-incorrect" style="background-color: var(--c-bloccato-sfondo); color: white; padding: 10px; border-radius: 5px;">
                Tentativi esauriti! 🛑
            </div>
            <p style="margin-top: 15px;">La risposta corretta era:</p>
            <p class="modal-question-text">${solutionText}</p>
            <button class="modal-button" onclick="closeModal()" style="margin-top: 20px;">Chiudi</button>
        `;
    } else {
        const isMultipleChoice = currentDayData.optionA && currentDayData.optionB;

        if (isMultipleChoice) {
            quizContainer.innerHTML = `
                <p class="modal-question-text">${currentDayData.question}</p>
                <div style="text-align: left; width: 85%; max-width: 480px; margin: 15px auto;">
                    ${generateRadioOption('A', currentDayData.optionA)}
                    ${generateRadioOption('B', currentDayData.optionB)}
                    ${generateRadioOption('C', currentDayData.optionC)}
                    ${generateRadioOption('D', currentDayData.optionD)}
                    ${generateRadioOption('E', currentDayData.optionE)}
                </div>
                <div id="modal-feedback-area"></div>
                <button class="modal-button" onclick="checkAnswerModal('MC')">Verifica Risposta</button>
            `;
        } else {
            quizContainer.innerHTML = `
                <p class="modal-question-text">${currentDayData.question}</p>
                <input type="text" id="modal-answer" class="modal-input" placeholder="La tua risposta">
                <div id="modal-feedback-area"></div>
                <button class="modal-button" onclick="checkAnswerModal('TEXT')">Verifica Risposta</button>
            `;
        }
    }

    modalOverlay.style.display = 'flex';
    renderMath(); 
    
    const inputField = document.getElementById('modal-answer');
    if (inputField && savedState !== 'correct' && attempts < MAX_ATTEMPTS) {
        inputField.focus(); 
    }
}

function checkAnswerModal(type) {
    if (!currentDayData) return;

    let userAnswer;
    const feedbackArea = document.getElementById('modal-feedback-area');
    const day = currentDayData.day;

    if (type === 'MC') {
        const selectedRadio = document.querySelector('input[name="choice"]:checked');
        if (!selectedRadio) {
             feedbackArea.innerHTML = `<div class="feedback-modal-incorrect">Seleziona un'opzione!</div>`;
             return;
        }
        userAnswer = selectedRadio.value; 
    } else { 
        userAnswer = document.getElementById('modal-answer').value;
    }
    
    const normalizedUserAnswer = userAnswer.trim().toLowerCase();
    const normalizedCorrectAnswer = currentDayData.correctAnswer.trim().toLowerCase();
    
    if (normalizedUserAnswer === normalizedCorrectAnswer) {
        feedbackArea.innerHTML = `<div class="feedback-modal-correct">Risposta Esatta! 🎉</div>`;
        localStorage.setItem(`${CURRENT_CALENDAR_ID}_day_${day}`, 'correct');
        
        quizContainer.innerHTML = `
            <div class="feedback-modal-correct">Risposta Esatta! Il tuo premio:</div>
            <img class="feedback-modal-image" src="${currentDayData.imageUrl}" alt="Premio Giorno ${day}">
            <button class="modal-button" onclick="closeModal()" style="margin-top: 20px;">Chiudi e Continua</button>
        `;
        
        const doorElement = document.getElementById(`day-${day}`);
        if (doorElement) {
            doorElement.classList.remove('locked', 'future');
            doorElement.classList.add('done', 'image-prize'); 
            const content = currentDayData.imageUrl ? `<img src="${currentDayData.imageUrl}" alt="Premio">` : '✔️'; 
            doorElement.innerHTML = content; 
            doorElement.addEventListener('click', () => openQuizModal(day));
        }

        checkCalendarCompletion();
    } else {
        let attempts = getAttempts(day);
        attempts++;
        setAttempts(day, attempts);
        
        if (attempts >= MAX_ATTEMPTS) {
            feedbackArea.innerHTML = `<div class="feedback-modal-incorrect">Tentativi esauriti! 🛑</div>`;
            const doorElement = document.getElementById(`day-${day}`);
            if (doorElement) {
                doorElement.classList.remove('done', 'future', 'image-prize'); 
                doorElement.classList.add('locked');
                const errorContent = currentDayData.errorUrl && currentDayData.errorUrl.startsWith('http') ? 
                                     `<img src="${currentDayData.errorUrl}" alt="Errore">` : 
                                     `<span class="error-text">${currentDayData.errorUrl || '❌'}</span>`;
                doorElement.innerHTML = errorContent; 
            }
            checkCalendarCompletion();
            closeModal(); 
            openQuizModal(day); 
        } else {
            feedbackArea.innerHTML = `<div class="feedback-modal-incorrect">Sbagliato! Riprova.</div>`;
        }
    }
}

// ------------------------------------------------------------------
// CARICAMENTO DATI E GENERAZIONE CASELLE
// ------------------------------------------------------------------

function loadCalendar() {
    if (!CURRENT_DATA_URL) {
        calendarDiv.innerHTML = '<p style="color: red;">ERRORE: Nessun calendario selezionato.</p>';
        return;
    }
    
    calendarDiv.innerHTML = 'Caricamento del calendario...';
    fetch(CURRENT_DATA_URL)
        .then(r => r.text())
        .then(csvData => {
            const rows = csvData.trim().split(/\r?\n/);
            adventData = []; 

            // Leggi titolo dalla cella B1
            if (rows.length > 0 && headerTitleEl) {
                const headerValues = parseCSVRow(rows[0]);
                const cellB1 = headerValues[1] ? headerValues[1].trim() : '';
                if (cellB1) {
                    headerTitleEl.textContent = cellB1;
                    headerTitleEl.style.display = 'block';
                } else {
                    headerTitleEl.style.display = 'none';
                }
            }
            
            for (let i = 1; i < rows.length; i++) {
                if (!rows[i].trim()) continue;
                const values = parseCSVRow(rows[i]);
                 const dayNum = parseInt(values[0], 10);
                if (values.length >= 9 && !isNaN(dayNum) && dayNum >= 1 && dayNum <= 24) {
                    adventData.push({
                        day: dayNum,
                        question: values[1] || '',
                        correctAnswer: values[2] || '',
                        optionA: values[3] || '',
                        optionB: values[4] || '',
                        optionC: values[5] || '',
                        optionD: values[6] || '',
                        optionE: values[7] || '',
                        imageUrl: formatImageUrl(values[8]),
                        errorUrl: formatImageUrl(values[9]) || '❌',
                        rispostaOk: values[10] || 'Risposta non specificata.',
                        teoria: values[11] || '',       // Colonna L (12ª colonna)
                        rispCorr: values[12] || ''      // Colonna M (13ª colonna)
                    });
                }
            }
            
            calendarDiv.innerHTML = '';
            
            for (let i = 1; i <= 24; i++) {
                const dayData = adventData.find(d => d.day === i);
                const door = document.createElement('div');
                door.classList.add('advent-door');
                door.setAttribute('id', `day-${i}`);
                door.textContent = i;
                
                // Per bloccare i giorni futuri in base alla data reale, decommenta la riga sotto e commenta "const isAvailable = true;"
                // const isAvailable = IS_ADVENT_MONTH && currentMonth === 12 && i <= currentDayOfMonth;
                const isAvailable = true;
                
                const isSavedCorrect = localStorage.getItem(`${CURRENT_CALENDAR_ID}_day_${i}`) === 'correct';
                const isLocked = getAttempts(i) >= MAX_ATTEMPTS; 
                
                if (!isAvailable) {
                    door.classList.add('future');
                } else if (isLocked) { 
                    const errorContent = dayData && dayData.errorUrl && dayData.errorUrl.startsWith('http') ? 
                                         `<img src="${dayData.errorUrl}" alt="Errore">` : 
                                         `<span class="error-text">${(dayData ? dayData.errorUrl : '❌') || '❌'}</span>`;
                    door.classList.add('locked');
                    door.innerHTML = errorContent;
                    door.addEventListener('click', () => openQuizModal(i)); 
                } else if (dayData) {
                    if (isSavedCorrect) { 
                         const content = dayData.imageUrl ? `<img src="${dayData.imageUrl}" alt="Premio">` : '✔️'; 
                         door.classList.add('done', 'image-prize');
                         door.innerHTML = content;
                         door.addEventListener('click', () => openQuizModal(i)); 
                    } else { 
                        door.addEventListener('click', () => openQuizModal(i));
                    }
                }
                
                calendarDiv.appendChild(door);
            }

            // Controlla se tutte le caselle sono state completate per mostrare il tasto Riepilogo
            checkCalendarCompletion();
        })
        .catch(error => {
            console.error("Errore nel caricamento del CSV:", error);
            calendarDiv.innerHTML = 'Impossibile caricare i dati dal foglio Google. Verifica che sia pubblicato sul web.';
        });
}

// Avvia caricando l'elenco dei calendari disponibili
loadMasterIndex();
