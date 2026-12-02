// *****************************************************************
// *** MODIFICA QUI IL LINK DEL TUO FOGLIO GOOGLE (URL DATI CSV) ***
// *****************************************************************
const DATA_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRo9ZeS6loicyVFU04pA29n5GxEeg3q7teyh2-Tsd4DUPzwjNyQsPE4OBwG7WF14rSdxbPeTn594i1D/pub?gid=1407462373&single=true&output=csv';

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

const calendarDiv = document.getElementById('advent-calendar');
const modalOverlay = document.getElementById('modal-overlay');
const quizContainer = document.getElementById('quiz-container');
const headerTitleEl = document.getElementById('calendar-header-title');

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
// GESTIONE TENTATIVI E QUIZ
// ------------------------------------------------------------------

function getAttempts(day) {
    const attempts = localStorage.getItem(`advent_attempts_${day}`);
    return parseInt(attempts, 10) || 0;
}

function setAttempts(day, count) {
    localStorage.setItem(`advent_attempts_${day}`, count);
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
    const savedState = localStorage.getItem(`advent_day_${day}`);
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
                <div style="text-align: left; width: 80%; max-width: 400px; margin: 15px auto;">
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
        localStorage.setItem(`advent_day_${day}`, 'correct');
        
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
    if (!DATA_URL || DATA_URL === 'URL_NON_DEFINITO') {
        calendarDiv.innerHTML = '<p style="color: red;">ERRORE: Devi definire DATA_URL in script.js.</p>';
        return;
    }
    
    calendarDiv.innerHTML = 'Caricamento del calendario...';
    fetch(DATA_URL)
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
                
                if (values.length >= 9) {
                    adventData.push({
                        day: parseInt(values[0], 10),
                        question: values[1] || '',
                        correctAnswer: values[2] || '',
                        optionA: values[3] || '',
                        optionB: values[4] || '',
                        optionC: values[5] || '',
                        optionD: values[6] || '',
                        optionE: values[7] || '',
                        imageUrl: formatImageUrl(values[8]),
                        errorUrl: formatImageUrl(values[9]) || '❌',
                        rispostaOk: values[10] || 'Risposta non specificata.'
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
                
                const isSavedCorrect = localStorage.getItem(`advent_day_${i}`) === 'correct';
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
        })
        .catch(error => {
            console.error("Errore nel caricamento del CSV:", error);
            calendarDiv.innerHTML = 'Impossibile caricare i dati dal foglio Google. Verifica che sia pubblicato sul web.';
        });
}

loadCalendar();
