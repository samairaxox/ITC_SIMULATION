document.addEventListener('DOMContentLoaded', () => {
    const encodeBtn = document.getElementById('encode-btn');
    encodeBtn.addEventListener('click', handleEncodingProcess);
});

// Main process handler
function handleEncodingProcess() {
    clearErrors();
    const outputSection = document.getElementById('output-section');
    outputSection.classList.add('hidden');

    const symbolsInput = document.getElementById('symbols').value;
    const probsInput = document.getElementById('probabilities').value;
    const messageInput = document.getElementById('message').value;

    const validationResult = validateInput(symbolsInput, probsInput, messageInput);
    if (!validationResult.valid) {
        showError(validationResult.error);
        return;
    }

    const { symbols, probabilities, message } = validationResult.data;

    const ranges = calculateRanges(symbols, probabilities);
    
    // Check if message symbols exist in defined ranges
    for (let char of message) {
        if (!ranges[char]) {
            showError(`Character '${char}' in message is not defined in the symbols list.`);
            return;
        }
    }

    const encodingResult = encodeMessage(message, ranges);

    renderTables(ranges, encodingResult);
    
    outputSection.classList.remove('hidden');
}

function validateInput(symbolsStr, probsStr, message) {
    if (!symbolsStr || !probsStr || !message) {
        return { valid: false, error: "All fields are required." };
    }

    const symbols = symbolsStr.split(',').map(s => s.trim());
    const probabilities = probsStr.split(',').map(p => parseFloat(p.trim()));

    if (symbols.length !== probabilities.length) {
        return { valid: false, error: "Count of symbols and probabilities must match." };
    }

    let sum = 0;
    for (let p of probabilities) {
        if (isNaN(p) || p < 0 || p > 1) {
            return { valid: false, error: "Probabilities must be valid numbers between 0 and 1." };
        }
        sum += p;
    }

    if (Math.abs(sum - 1.0) > 0.0001) {
        return { valid: false, error: `Sum of probabilities must be equal to 1. (Current sum: ${sum})` };
    }

    return { 
        valid: true, 
        data: { 
            symbols: symbols, 
            probabilities: probabilities, 
            message: message.replace(/\s+/g, '') // remove spaces from message if any
        } 
    };
}

function calculateRanges(symbols, probabilities) {
    const ranges = {};
    let currentLow = 0.0;

    for (let i = 0; i < symbols.length; i++) {
        let prob = probabilities[i];
        let high = currentLow + prob;
        
        ranges[symbols[i]] = {
            low: currentLow,
            high: high,
            prob: prob
        };
        
        currentLow = high;
    }

    return ranges;
}

function encodeMessage(message, ranges) {
    let low = 0.0;
    let high = 1.0;
    const steps = [];

    for (let i = 0; i < message.length; i++) {
        const symbol = message[i];
        const rangeObj = ranges[symbol];
        
        const currentRangeSize = high - low;
        
        const newHigh = low + currentRangeSize * rangeObj.high;
        const newLow = low + currentRangeSize * rangeObj.low;

        low = newLow;
        high = newHigh;

        steps.push({
            step: i + 1,
            symbol: symbol,
            low: low,
            high: high,
            rangeSize: high - low
        });
    }

    return {
        steps: steps,
        finalLow: low,
        finalHigh: high,
        encodedValue: (low + high) / 2
    };
}

function renderTables(ranges, encodingResult) {
    // Render Ranges Table
    const rangesTbody = document.querySelector('#ranges-table tbody');
    rangesTbody.innerHTML = '';
    
    for (const [symbol, data] of Object.entries(ranges)) {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${symbol}</td>
            <td>${formatNumber(data.low)}</td>
            <td>${formatNumber(data.high)}</td>
        `;
        rangesTbody.appendChild(tr);
    }

    // Render Steps Table
    const stepsTbody = document.querySelector('#steps-table tbody');
    stepsTbody.innerHTML = '';

    encodingResult.steps.forEach(step => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${step.step}</td>
            <td>${step.symbol}</td>
            <td>${formatNumber(step.low)}</td>
            <td>${formatNumber(step.high)}</td>
            <td>${formatNumber(step.rangeSize)}</td>
        `;
        stepsTbody.appendChild(tr);
    });

    // Render Final Results
    document.getElementById('final-low').textContent = formatNumber(encodingResult.finalLow);
    document.getElementById('final-high').textContent = formatNumber(encodingResult.finalHigh);
    document.getElementById('encoded-value').textContent = formatNumber(encodingResult.encodedValue);
}

function formatNumber(num) {
    return Number(num).toFixed(8).replace(/\.?0+$/, "") || "0";
}

function showError(msg) {
    const errorEl = document.getElementById('error-message');
    errorEl.textContent = msg;
    errorEl.classList.remove('hidden');
}

function clearErrors() {
    const errorEl = document.getElementById('error-message');
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
}
