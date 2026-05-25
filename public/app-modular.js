document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 初始化模块化露水凝结模拟系统...');
    
    const canvas = document.getElementById('simulationCanvas');
    const simulation = DewSimulation.createSimulation(canvas);

    const tempSlider = document.getElementById('temperature');
    const humiditySlider = document.getElementById('humidity');
    const surfaceTempSlider = document.getElementById('surfaceTemp');
    const nucleationSlider = document.getElementById('nucleationRate');
    const growthSlider = document.getElementById('growthRate');
    const evaporationSlider = document.getElementById('evaporationRate');

    const tempValue = document.getElementById('tempValue');
    const humidityValue = document.getElementById('humidityValue');
    const surfaceTempValue = document.getElementById('surfaceTempValue');
    const nucleationValue = document.getElementById('nucleationValue');
    const growthValue = document.getElementById('growthRateValue');
    const evaporationValue = document.getElementById('evaporationRateValue');

    const dewPointDisplay = document.getElementById('dewPoint');
    const criticalDewPointDisplay = document.getElementById('criticalDewPoint');
    const vaporPressureDisplay = document.getElementById('vaporPressure');
    const surfaceTensionDisplay = document.getElementById('surfaceTension');

    const dropletCountDisplay = document.getElementById('dropletCount');
    const avgSizeDisplay = document.getElementById('avgSize');
    const statusText = document.getElementById('statusText');

    const startBtn = document.getElementById('startBtn');
    const pauseBtn = document.getElementById('pauseBtn');
    const resetBtn = document.getElementById('resetBtn');
    const saveBtn = document.getElementById('saveBtn');
    const screenshotBtn = document.getElementById('screenshotBtn');
    const historyBtn = document.getElementById('historyBtn');
    const autoScreenshotBtn = document.getElementById('autoScreenshotBtn');

    const modal = document.getElementById('historyModal');
    const closeBtn = document.querySelector('.close');
    const historyList = document.getElementById('historyList');

    let autoScreenshotEnabled = false;
    let lastScreenshotTime = 0;
    let lastDropletCount = 0;
    let lastAvgSize = 0;
    let changeRateHistory = [];

    function calculateChangeRate(currentCount, currentSize) {
        const countChange = Math.abs(currentCount - lastDropletCount);
        const sizeChange = Math.abs(currentSize - lastAvgSize);
        const changeRate = (countChange / Math.max(currentCount, 1)) + (sizeChange / Math.max(currentSize, 1));
        
        changeRateHistory.push(changeRate);
        if (changeRateHistory.length > 10) {
            changeRateHistory.shift();
        }
        
        const avgChangeRate = changeRateHistory.reduce((a, b) => a + b, 0) / changeRateHistory.length;
        
        lastDropletCount = currentCount;
        lastAvgSize = currentSize;
        
        return avgChangeRate;
    }

    function calculateScreenshotInterval(changeRate) {
        const baseInterval = 10000;
        const minInterval = 1000;
        
        const dynamicFactor = Math.max(1 - changeRate * 5, 0.1);
        return Math.max(baseInterval * dynamicFactor, minInterval);
    }

    async function autoScreenshot() {
        if (!autoScreenshotEnabled || !simulation.isRunning) return;

        const now = Date.now();
        const stats = simulation.getSimulationStats();
        const changeRate = calculateChangeRate(stats.count, stats.avgSize);
        const interval = calculateScreenshotInterval(changeRate);

        if (now - lastScreenshotTime >= interval) {
            const dataUrl = canvas.toDataURL('image/png');
            const envState = simulation.getEnvironmentState();

            try {
                await fetch('/api/screenshot', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        image: dataUrl, 
                        params: {
                            temperature: envState.airTemperature,
                            humidity: envState.relativeHumidity,
                            surfaceTemp: envState.surfaceTemperature
                        },
                        changeRate: changeRate,
                        autoCapture: true
                    })
                });
            } catch (error) {
                console.log('自动截图保存失败（服务器不可用）');
            }
            
            lastScreenshotTime = now;
        }

        requestAnimationFrame(autoScreenshot);
    }

    function updateSliderDisplay() {
        tempValue.textContent = tempSlider.value;
        humidityValue.textContent = humiditySlider.value;
        surfaceTempValue.textContent = surfaceTempSlider.value;
        nucleationValue.textContent = nucleationSlider.value;
        growthValue.textContent = growthSlider.value;
        evaporationValue.textContent = evaporationSlider.value;

        simulation.setEnvironmentParameters({
            airTemperature: parseFloat(tempSlider.value),
            relativeHumidity: parseFloat(humiditySlider.value),
            surfaceTemperature: parseFloat(surfaceTempSlider.value)
        });

        simulation.setSimulationParameters({
            nucleationRate: parseFloat(nucleationSlider.value),
            growthRate: parseFloat(growthSlider.value),
            evaporationRate: parseFloat(evaporationSlider.value)
        });
    }

    function updateThermodynamicDisplay() {
        const envState = simulation.getEnvironmentState();
        dewPointDisplay.textContent = envState.dewPoint.toFixed(2) + ' °C';
        criticalDewPointDisplay.textContent = envState.criticalDewPoint.toFixed(2) + ' °C';
        vaporPressureDisplay.textContent = envState.saturationVaporPressure.toFixed(2) + ' hPa';
        surfaceTensionDisplay.textContent = envState.surfaceTension.toFixed(2) + ' mN/m';
    }

    function updateStats() {
        const stats = simulation.getSimulationStats();
        dropletCountDisplay.textContent = `水滴数量: ${stats.count}`;
        avgSizeDisplay.textContent = `平均大小: ${stats.avgSize.toFixed(2)} μm`;
    }

    [tempSlider, humiditySlider, surfaceTempSlider, nucleationSlider, growthSlider, evaporationSlider].forEach(slider => {
        slider.addEventListener('input', () => {
            updateSliderDisplay();
            updateThermodynamicDisplay();
        });
    });

    startBtn.addEventListener('click', () => {
        simulation.start();
        statusText.textContent = '状态: 运行中';
    });

    pauseBtn.addEventListener('click', () => {
        simulation.stop();
        statusText.textContent = '状态: 已暂停';
    });

    resetBtn.addEventListener('click', () => {
        simulation.reset();
        statusText.textContent = '状态: 已重置';
        changeRateHistory = [];
        updateStats();
    });

    saveBtn.addEventListener('click', async () => {
        const envState = simulation.getEnvironmentState();
        const params = {
            temperature: envState.airTemperature,
            humidity: envState.relativeHumidity,
            surfaceTemp: envState.surfaceTemperature,
            nucleationRate: simulation.dropletManager.nucleationRateParam,
            growthRate: simulation.dropletManager.growthRateParam,
            evaporationRate: simulation.dropletManager.evaporationRateParam
        };

        try {
            const response = await fetch('/api/params', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(params)
            });
            const result = await response.json();
            if (result.success) {
                alert('参数保存成功！');
            }
        } catch (error) {
            console.error('保存失败:', error);
            alert('保存失败，请确保服务器正在运行');
        }
    });

    screenshotBtn.addEventListener('click', async () => {
        const dataUrl = canvas.toDataURL('image/png');
        const envState = simulation.getEnvironmentState();
        const params = {
            temperature: envState.airTemperature,
            humidity: envState.relativeHumidity,
            surfaceTemp: envState.surfaceTemperature
        };

        try {
            const response = await fetch('/api/screenshot', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    image: dataUrl, 
                    params,
                    autoCapture: false
                })
            });
            const result = await response.json();
            if (result.success) {
                const link = document.createElement('a');
                link.download = `dew-simulation-${Date.now()}.png`;
                link.href = dataUrl;
                link.click();
                alert('截图保存成功！');
            }
        } catch (error) {
            const link = document.createElement('a');
            link.download = `dew-simulation-${Date.now()}.png`;
            link.href = dataUrl;
            link.click();
            alert('截图已下载（服务器模式保存失败）');
        }
    });

    autoScreenshotBtn.addEventListener('click', () => {
        autoScreenshotEnabled = !autoScreenshotEnabled;
        autoScreenshotBtn.textContent = autoScreenshotEnabled ? '自动截图: 开' : '自动截图: 关';
        autoScreenshotBtn.className = autoScreenshotEnabled ? 'btn primary' : 'btn secondary';
        
        if (autoScreenshotEnabled) {
            autoScreenshot();
        }
    });

    historyBtn.addEventListener('click', async () => {
        try {
            const response = await fetch('/api/history');
            const result = await response.json();
            
            historyList.innerHTML = '';
            
            if (result.params && result.params.length === 0) {
                historyList.innerHTML = '<p style="text-align: center; color: #666;">暂无历史记录</p>';
            } else {
                result.params.forEach((item, index) => {
                    const div = document.createElement('div');
                    div.className = 'history-item';
                    div.innerHTML = `
                        <div class="timestamp">${new Date(item.timestamp).toLocaleString('zh-CN')}</div>
                        <div class="params">
                            <div class="param">温度: <span>${item.temperature}°C</span></div>
                            <div class="param">湿度: <span>${item.humidity}%</span></div>
                            <div class="param">表面温度: <span>${item.surface_temp}°C</span></div>
                            <div class="param">成核率: <span>${item.nucleation_rate}%</span></div>
                        </div>
                    `;
                    historyList.appendChild(div);
                });
            }
            
            modal.style.display = 'block';
        } catch (error) {
            alert('获取历史记录失败，请确保服务器正在运行');
        }
    });

    closeBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });

    window.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });

    function animate() {
        if (simulation.isRunning) {
            simulation.update(1);
        }
        simulation.draw();
        updateStats();
        requestAnimationFrame(animate);
    }

    simulation.addEnvironmentListener((env) => {
        updateThermodynamicDisplay();
    });

    updateSliderDisplay();
    updateThermodynamicDisplay();
    simulation.start();
    animate();

    console.log('✅ 模块化露水凝结模拟系统初始化完成');
    console.log('📦 模块信息:', DewSimulation.getModuleInfo());
});
