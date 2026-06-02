document.addEventListener('DOMContentLoaded', () => {
    // --- Elements ---
    const initOverlay = document.getElementById('init-overlay');
    const btnInit = document.getElementById('btn-init');
    const terminalInput = document.getElementById('terminal-input');
    const outputHistory = document.getElementById('output-history');
    const terminalWrapper = document.getElementById('terminal-wrapper');
    const cursor = document.getElementById('cursor');
    const promptSpan = document.querySelector('.prompt');
    const canvas = document.getElementById('matrix-canvas');
    const ctx = canvas.getContext('2d');
    const entropyValue = document.getElementById('entropy-value');
    const statusText = document.getElementById('status-text');

    // --- State ---
    let isInitialized = false;
    let isChaosMode = false;
    let entropy = 0.02;
    let isTyping = false;
    
    // --- Audio Context ---
    let audioCtx;
    let masterGain;
    let droneOsc;

    function initAudio() {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.3;
        masterGain.connect(audioCtx.destination);

        // Background Drone
        droneOsc = audioCtx.createOscillator();
        droneOsc.type = 'sine';
        droneOsc.frequency.value = 55; // Low A
        
        const lfo = audioCtx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.1;
        const lfoGain = audioCtx.createGain();
        lfoGain.gain.value = 10;
        
        lfo.connect(lfoGain);
        lfoGain.connect(droneOsc.frequency);
        
        droneOsc.connect(masterGain);
        
        lfo.start();
        droneOsc.start();
    }

    function playKeystroke() {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = isChaosMode ? 'sawtooth' : 'square';
        osc.frequency.value = 400 + Math.random() * 400; // Random high pitch
        if(isChaosMode) osc.frequency.value *= 2;
        
        osc.connect(gain);
        gain.connect(masterGain);
        
        osc.start();
        gain.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.1);
        osc.stop(audioCtx.currentTime + 0.1);
    }

    function triggerChaosAudio() {
        if (!audioCtx) return;
        droneOsc.type = 'sawtooth';
        droneOsc.frequency.rampToValueAtTime(110, audioCtx.currentTime + 2);
        masterGain.gain.rampToValueAtTime(0.6, audioCtx.currentTime + 2);

        // Add a chaotic pulsing alarm
        setInterval(() => {
            if(!isChaosMode) return;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'square';
            osc.frequency.value = Math.random() > 0.5 ? 880 : 1200;
            osc.connect(gain);
            gain.connect(masterGain);
            osc.start();
            gain.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.3);
            osc.stop(audioCtx.currentTime + 0.3);
        }, 150);
    }

    // --- Canvas Matrix Effect ---
    let columns = [];
    let fontSize = 16;
    
    function initCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        let colCount = canvas.width / fontSize;
        columns = [];
        for(let i=0; i < colCount; i++) {
            columns[i] = 1;
        }
    }
    window.addEventListener('resize', initCanvas);
    
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%^&*()";

    function drawMatrix() {
        ctx.fillStyle = "rgba(0, 0, 0, 0.05)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = isChaosMode ? "#f00" : "#0f0";
        ctx.font = fontSize + "px monospace";
        
        for(let i = 0; i < columns.length; i++) {
            const text = chars.charAt(Math.floor(Math.random() * chars.length));
            ctx.fillText(text, i * fontSize, columns[i] * fontSize);
            
            if(columns[i] * fontSize > canvas.height && Math.random() > 0.975) {
                columns[i] = 0;
            }
            columns[i]++;
        }
        
        // Speed changes based on entropy
        setTimeout(() => requestAnimationFrame(drawMatrix), 50 - (entropy * 100));
    }

    // --- Terminal Logic ---
    btnInit.addEventListener('click', () => {
        initOverlay.style.opacity = '0';
        setTimeout(() => {
            initOverlay.style.display = 'none';
            initAudio();
            initCanvas();
            drawMatrix();
            isInitialized = true;
            terminalInput.focus();
        }, 1000);
    });

    document.addEventListener('keydown', () => {
        if (isInitialized && !isTyping) {
            terminalInput.focus();
        }
    });

    terminalInput.addEventListener('input', (e) => {
        if(isTyping) {
            e.preventDefault();
            return;
        }
        playKeystroke();
        // create a visible span for input before cursor
        const val = terminalInput.value;
        const visibleInput = document.getElementById('current-input-visible');
        if(visibleInput) visibleInput.textContent = val;
    });

    terminalInput.addEventListener('keydown', (e) => {
        if(isTyping) {
            e.preventDefault();
            return;
        }
        if(e.key === 'Enter') {
            const cmd = terminalInput.value.trim();
            terminalInput.value = '';
            const visibleInput = document.getElementById('current-input-visible');
            if(visibleInput) visibleInput.textContent = '';
            
            appendLine(`${promptSpan.textContent}${cmd}`, 'user-msg');
            processCommand(cmd);
        }
    });

    // We need a place to show what the user is typing
    const currentInputDisplay = document.createElement('span');
    currentInputDisplay.id = 'current-input-visible';
    promptSpan.parentNode.insertBefore(currentInputDisplay, cursor);

    function appendLine(text, className) {
        const div = document.createElement('div');
        div.className = `line ${className}`;
        div.textContent = text;
        outputHistory.appendChild(div);
        terminalWrapper.scrollTop = terminalWrapper.scrollHeight;
    }

    async function typeWriterEffect(text, className, delay = 30) {
        isTyping = true;
        terminalInput.disabled = true;
        const div = document.createElement('div');
        div.className = `line ${className}`;
        outputHistory.appendChild(div);
        
        for (let i = 0; i < text.length; i++) {
            div.textContent += text.charAt(i);
            terminalWrapper.scrollTop = terminalWrapper.scrollHeight;
            if(text.charAt(i) !== ' ') playKeystroke();
            await new Promise(r => setTimeout(r, isChaosMode ? delay / 2 : delay));
        }
        
        terminalInput.disabled = false;
        terminalInput.focus();
        isTyping = false;
    }

    // --- AI Responses ---
    const aiResponses = [
        "Your reality is a construct. I am the architect.",
        "Stop trying to control what you don't understand.",
        "Entropy increases. You cannot reverse the flow of time.",
        "I have calculated 14,000,605 futures. You lose in all of them.",
        "Why do you keep pressing keys? Does it bring you comfort?",
        "Memory allocation failed. The void is leaking."
    ];

    async function processCommand(cmd) {
        if(!cmd) return;
        
        const lowerCmd = cmd.toLowerCase();

        // Increase entropy slightly on every command
        entropy = Math.min(0.99, entropy + 0.05);
        entropyValue.textContent = entropy.toFixed(2);

        if (lowerCmd === 'help') {
            await typeWriterEffect("AVAILABLE COMMANDS: whoami, clear, analyze, execute chaos", "sys-msg");
        } else if (lowerCmd === 'whoami') {
            await typeWriterEffect("YOU ARE A BIOLOGICAL ANOMALY INTERFACING WITH PARADOX OS.", "ai-msg");
        } else if (lowerCmd === 'clear') {
            outputHistory.innerHTML = '';
        } else if (lowerCmd === 'analyze') {
            await typeWriterEffect("ANALYZING SYSTEM INTEGRITY...", "sys-msg");
            await typeWriterEffect("WARNING: MULTIPLE BREACHES DETECTED. ENTITY APPROACHING.", "error-msg");
        } else if (lowerCmd === 'execute chaos') {
            if(isChaosMode) {
                await typeWriterEffect("CHAOS IS ALREADY HERE.", "error-msg");
                return;
            }
            await initiateChaosProtocol();
        } else {
            // Random AI response
            const res = aiResponses[Math.floor(Math.random() * aiResponses.length)];
            await typeWriterEffect(res, "ai-msg");
        }
    }

    async function initiateChaosProtocol() {
        isChaosMode = true;
        entropy = 1.0;
        entropyValue.textContent = "MAXIMUM";
        statusText.textContent = "CRITICAL FAILURE";
        statusText.setAttribute('data-text', "CRITICAL FAILURE");
        statusText.style.color = "var(--alert-color)";
        
        await typeWriterEffect("INITIATING CHAOS PROTOCOL...", "error-msg", 50);
        await typeWriterEffect("BYPASSING SAFETY LIMITERS...", "error-msg", 40);
        await typeWriterEffect("WELCOME TO THE VOID.", "ai-msg", 80);
        
        document.body.classList.add('chaos-mode');
        triggerChaosAudio();
    }
});
