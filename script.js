document.addEventListener('DOMContentLoaded', () => {
    // UI Elements
    const btnStart = document.getElementById('btn-start');
    const btnNext = document.getElementById('btn-next');
    const btnAuto = document.getElementById('btn-auto');
    const btnReset = document.getElementById('btn-reset');
    
    const stepsContainer = document.getElementById('steps-container');
    const svgLayer = document.getElementById('svg-layer');
    const visArea = document.getElementById('vis-area');

    const inSyms = document.getElementById('in-syms');
    const inProbs = document.getElementById('in-probs');
    const inMsg = document.getElementById('in-msg');

    const progressText = document.getElementById('progress-text');
    const stepDetails = document.getElementById('step-details');
    const finalResultPanel = document.getElementById('final-result-panel');
    
    // State
    let symbols = [];
    let probs = [];
    let message = "";
    let ranges = []; 
    
    let stepsData = [];
    let currentStepIndex = 0;
    let autoPlayInterval = null;

    // Redrawing lines on resize
    window.addEventListener('resize', () => {
        updateLayout();
        drawSVGConnections();
    });

    function getColors() {
        return [
            'rgba(147, 197, 253, 0.4)', // chalkboard blue
            'rgba(134, 239, 172, 0.4)', // chalkboard green
            'rgba(252, 165, 165, 0.4)', // chalkboard red
            'rgba(253, 224, 71, 0.4)',  // chalkboard yellow
            'rgba(216, 180, 254, 0.4)'  // chalkboard purple
        ];
    }

    btnStart.addEventListener('click', () => {
        clearVis();
        
        let s = inSyms.value.split(',').map(x=>x.trim());
        let p = inProbs.value.split(',').map(x=>parseFloat(x.trim()));
        let m = inMsg.value.replace(/\s+/g, '');

        if(s.length !== p.length) return alert("Symbols and Probabilities mismatch.");
        let sum = p.reduce((a,b)=>a+b, 0);
        if(Math.abs(sum-1)>0.001) return alert("Probabilities must sum to 1.");
        for(let char of m) {
            if(!s.includes(char)) return alert(`Message contains invalid symbol: ${char}`);
        }

        symbols = s;
        probs = p;
        message = m;

        // Base relative ranges
        ranges = [];
        let currL = 0;
        for(let i=0; i<symbols.length; i++) {
            let currH = currL + probs[i];
            ranges.push({ sym: symbols[i], prob: probs[i], low: currL, high: currH });
            currL = currH;
        }

        stepsData = [];
        let low = 0.0, high = 1.0;
        
        stepsData.push({
            label: `Base [0, 1]`,
            low: low,
            high: high,
            rangeSize: 1,
            chosenSymbol: message[0] || null,
            chosenSymbolIndex: message.length > 0 ? symbols.indexOf(message[0]) : null
        });

        for(let i=0; i<message.length; i++) {
            let char = message[i];
            let rObj = ranges[symbols.indexOf(char)];
            
            let rSize = high - low;
            let nH = low + rSize * rObj.high;
            let nL = low + rSize * rObj.low;

            low = nL; high = nH;

            stepsData.push({
                label: `Step ${i+1}`,
                low: low, 
                high: high,
                rangeSize: nH - nL,
                chosenSymbol: i+1 < message.length ? message[i+1] : null,
                chosenSymbolIndex: i+1 < message.length ? symbols.indexOf(message[i+1]) : null
            });
        }

        progressText.textContent = `Encoding 0 / ${message.length} symbols`;
        
        btnStart.disabled = true;
        btnNext.disabled = false;
        btnAuto.disabled = false;
        btnReset.disabled = false;
        
        renderNextColumn();
    });

    btnNext.addEventListener('click', () => {
        if(currentStepIndex >= stepsData.length - 1) return;
        
        // Highlight logic
        let prevColTargetIndex = stepsData[currentStepIndex].chosenSymbolIndex;
        if(prevColTargetIndex !== null) {
            let segs = document.querySelectorAll(`#col-${currentStepIndex} .segment`);
            segs.forEach((seg, idx) => {
                if(idx === prevColTargetIndex) seg.classList.add('highlight');
                else seg.classList.add('dimmed');
            });
        }

        currentStepIndex++;
        renderNextColumn();
        
        // Removed smooth scroll right since we removed horizontal scroll

        if(currentStepIndex >= stepsData.length - 1) {
            handleComplete();
        } else {
            progressText.textContent = `Encoding ${currentStepIndex} / ${message.length} symbols`;
        }
    });

    btnReset.addEventListener('click', () => {
        clearVis();
        stopAutoPlay();
        btnStart.disabled = false;
        btnNext.disabled = true;
        btnAuto.disabled = true;
        btnReset.disabled = true;
        inMsg.value = message; 
        progressText.textContent = "Ready to start.";
    });

    btnAuto.addEventListener('click', () => {
        if(autoPlayInterval) {
            stopAutoPlay();
        } else {
            btnAuto.textContent = "Stop Auto";
            btnAuto.classList.add('btn-primary');
            btnNext.click();
            autoPlayInterval = setInterval(() => {
                if(currentStepIndex < stepsData.length - 1) {
                    btnNext.click();
                } else {
                    stopAutoPlay();
                }
            }, 1200); 
        }
    });

    function handleComplete() {
        btnNext.disabled = true;
        btnAuto.disabled = true;
        stopAutoPlay();
        progressText.textContent = "Encoding Complete!";
        
        // Render Final panel
        let finData = stepsData[stepsData.length - 1];
        document.getElementById('fin-low').textContent = formatNum(finData.low, 6);
        document.getElementById('fin-high').textContent = formatNum(finData.high, 6);
        document.getElementById('fin-val').textContent = formatNum((finData.low + finData.high) / 2, 8);
        finalResultPanel.classList.remove('hidden');
    }

    function stopAutoPlay() {
        if(autoPlayInterval) clearInterval(autoPlayInterval);
        autoPlayInterval = null;
        btnAuto.textContent = "Auto Play";
        btnAuto.classList.remove('btn-primary');
    }

    function clearVis() {
        stepsContainer.innerHTML = '';
        svgLayer.innerHTML = '';
        currentStepIndex = 0;
        stepDetails.classList.add('hidden');
        finalResultPanel.classList.add('hidden');
    }

    function renderNextColumn() {
        let i = currentStepIndex;
        let data = stepsData[i];
        let cols = getColors();

        let wrapper = document.createElement('div');
        wrapper.className = 'step-col-wrapper';
        
        let label = document.createElement('div');
        label.className = 'col-label';
        label.textContent = data.label;
        wrapper.appendChild(label);

        let topBound = document.createElement('div');
        topBound.className = 'master-bounds';
        topBound.textContent = `High: ${formatNum(data.high, 5)}`;
        wrapper.appendChild(topBound);

        let col = document.createElement('div');
        col.className = 'step-col';
        col.id = `col-${i}`;

        // Create internal proportional segments
        let currentProbAcc = 0;

        ranges.forEach((r, idx) => {
            let seg = document.createElement('div');
            seg.className = 'segment';
            seg.id = `seg-${i}-${idx}`;
            
            let p = r.prob;
            if (p < 0.12) {
                seg.classList.add('tiny-seg');
            }
            
            seg.style.bottom = `${currentProbAcc * 100}%`;
            seg.style.height = `${p * 100}%`;
            seg.style.background = cols[idx % cols.length];

            currentProbAcc += p;

            // Math scaling bounds for labels
            let bLow = data.low + data.rangeSize * r.low;
            let bHigh = data.low + data.rangeSize * r.high;

            seg.title = `Symbol: ${r.sym}\nProb: ${p}\nInternal Range: [${formatNum(bLow, 5)}, ${formatNum(bHigh, 5)}]`;

            // Adding exact textbook bounding decimal limits
            seg.innerHTML = `
                <div class="seg-upper">${formatNum(bHigh, 3)}</div>
                <div class="seg-name">${r.sym}</div>
                <div class="seg-lower">${formatNum(bLow, 3)}</div>
            `;
            col.appendChild(seg);
        });

        wrapper.appendChild(col);

        let botBound = document.createElement('div');
        botBound.className = 'master-bounds';
        botBound.textContent = `Low: ${formatNum(data.low, 5)}`;
        wrapper.appendChild(botBound);

        stepsContainer.appendChild(wrapper);

        updateInfoPanel(data, i);

        // Compute SVG alignments dynamically after structural reflows
        requestAnimationFrame(() => {
            updateLayout();
            setTimeout(() => {
                drawSVGConnections();
            }, 60);
        });
    }

    function updateInfoPanel(data, stepIdx) {
        stepDetails.classList.remove('hidden');
        document.getElementById('det-step').textContent = data.label;
        document.getElementById('det-sym').textContent = stepIdx > 0 ? message[stepIdx-1] : "Initializing...";
    }

    function updateLayout() {
        let numSteps = stepsData.length;
        if(numSteps === 0) return;
        
        let visRect = visArea.getBoundingClientRect();
        let paddingX = 40; 
        let availWidth = visRect.width - paddingX;
        
        // Ideal proportions prioritizing slim columns and wide gaps for triangles
        let gap = 55;
        let colWidth = 95;
        
        let totalNeeded = (colWidth * numSteps) + (gap * Math.max(0, numSteps - 1));
        
        if (totalNeeded > availWidth && availWidth > 0) {
            let shrinkRatio = availWidth / totalNeeded;
            colWidth *= shrinkRatio;
            gap *= shrinkRatio;
        }
        
        // Enforce hard maximums and minimums
        colWidth = Math.max(45, Math.min(colWidth, 100));
        gap = Math.max(15, Math.min(gap, 65));

        stepsContainer.style.gap = `${gap}px`;

        let colHeight = visRect.height * 0.75; 
        colHeight = Math.max(colHeight, 400); // tall height constraint
        
        let isSmall = colWidth < 65;
        let boundsFontSize = isSmall ? '10px' : '11px';
        let nameFontSize = isSmall ? '13px' : '16px';
        let labelFontSize = isSmall ? '0.8rem' : '0.95rem';

        let wrappers = document.querySelectorAll('.step-col-wrapper');
        let cols = document.querySelectorAll('.step-col');

        wrappers.forEach(w => w.style.width = `${colWidth}px`);
        cols.forEach(c => {
            c.style.width = '100%';
            c.style.height = `${colHeight}px`;
        });

        document.querySelectorAll('.master-bounds, .seg-upper, .seg-lower').forEach(el => {
            el.style.fontSize = boundsFontSize;
        });
        document.querySelectorAll('.seg-name').forEach(el => {
            el.style.fontSize = nameFontSize;
        });
        document.querySelectorAll('.col-label').forEach(el => {
            el.style.fontSize = labelFontSize;
            el.style.padding = isSmall ? '2px 5px' : '2px 10px';
        });
    }

    function drawSVGConnections() {
        svgLayer.innerHTML = '';
        let svgRect = visArea.getBoundingClientRect();

        for(let i=0; i<currentStepIndex; i++) {
            let targetIdx = stepsData[i].chosenSymbolIndex;
            let chosenSeg = document.getElementById(`seg-${i}-${targetIdx}`);
            let nextCol = document.getElementById(`col-${i+1}`);
            
            if(!chosenSeg || !nextCol) continue;

            let r1 = chosenSeg.getBoundingClientRect();
            let r2 = nextCol.getBoundingClientRect();

            // Intersections offsets globally referenced
            let p1x = r1.right - svgRect.left;
            let p1yTop = r1.top - svgRect.top;
            let p1yBot = r1.bottom - svgRect.top;

            let p2x = r2.left - svgRect.left;
            let p2yTop = r2.top - svgRect.top;
            let p2yBot = r2.bottom - svgRect.top;

            // Hand-drawn chalk lines
            let lineTop = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            lineTop.setAttribute('x1', p1x); lineTop.setAttribute('y1', p1yTop);
            lineTop.setAttribute('x2', p2x); lineTop.setAttribute('y2', p2yTop);
            lineTop.setAttribute('stroke', 'rgba(255, 255, 255, 0.7)');
            lineTop.setAttribute('stroke-width', '2.5');

            let lineBot = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            lineBot.setAttribute('x1', p1x); lineBot.setAttribute('y1', p1yBot);
            lineBot.setAttribute('x2', p2x); lineBot.setAttribute('y2', p2yBot);
            lineBot.setAttribute('stroke', 'rgba(255, 255, 255, 0.7)');
            lineBot.setAttribute('stroke-width', '2.5');

            let poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
            poly.setAttribute('points', `${p1x},${p1yTop} ${p2x},${p2yTop} ${p2x},${p2yBot} ${p1x},${p1yBot}`);
            poly.setAttribute('fill', 'rgba(255, 255, 255, 0.05)');
            poly.setAttribute('class', 'svg-polygon');

            svgLayer.appendChild(poly);
            svgLayer.appendChild(lineTop);
            svgLayer.appendChild(lineBot);
        }
    }

    function formatNum(num, precision = 3) {
        if(num === 0) return "0.000";
        if(num === 1) return "1.000";
        return Number(num).toFixed(precision); 
    }
});
