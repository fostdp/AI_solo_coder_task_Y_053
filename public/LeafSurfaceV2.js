class LeafSurface {
    constructor(canvas, options = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;
        
        this.veins = this.generateVeins();
        
        this.environment = new Environment({
            airTemperature: options.airTemperature || 25,
            relativeHumidity: options.relativeHumidity || 60,
            surfaceTemperature: options.surfaceTemperature || 20,
            updateInterval: options.envUpdateInterval || 100
        });
        
        this.dropletManager = new DropletManager(canvas, {
            maxDroplets: options.maxDroplets || 500,
            nucleationSiteCount: options.nucleationSiteCount || 200,
            hysteresisMargin: options.hysteresisMargin || 0.5,
            nucleationRateParam: options.nucleationRate || 50,
            growthRateParam: options.growthRate || 50,
            evaporationRateParam: options.evaporationRate || 50
        });
        
        this.backgroundTexture = this.generateBackgroundTexture();
        
        this.lastUpdateTime = Date.now();
        this.isRunning = false;
    }

    generateVeins() {
        const veins = [];
        
        veins.push({
            startX: this.width * 0.1,
            startY: this.height * 0.5,
            endX: this.width * 0.9,
            endY: this.height * 0.5,
            width: 8,
            type: 'main'
        });

        for (let i = 0; i < 6; i++) {
            const baseX = this.width * (0.2 + i * 0.12);
            veins.push({
                startX: baseX,
                startY: this.height * 0.5,
                endX: baseX - 50 + Math.random() * 100,
                endY: this.height * (0.1 + Math.random() * 0.1),
                width: 4,
                type: 'secondary'
            });
            veins.push({
                startX: baseX,
                startY: this.height * 0.5,
                endX: baseX - 50 + Math.random() * 100,
                endY: this.height * (0.8 + Math.random() * 0.1),
                width: 4,
                type: 'secondary'
            });
        }
        
        return veins;
    }

    generateBackgroundTexture() {
        const textureCanvas = document.createElement('canvas');
        textureCanvas.width = this.width;
        textureCanvas.height = this.height;
        const texCtx = textureCanvas.getContext('2d');
        
        const gradient = texCtx.createLinearGradient(0, 0, 0, this.height);
        gradient.addColorStop(0, '#4a9c5d');
        gradient.addColorStop(0.5, '#2d7a3e');
        gradient.addColorStop(1, '#1a5c2a');
        texCtx.fillStyle = gradient;
        texCtx.fillRect(0, 0, this.width, this.height);

        for (let i = 0; i < 500; i++) {
            const x = Math.random() * this.width;
            const y = Math.random() * this.height;
            const size = 1 + Math.random() * 3;
            
            texCtx.beginPath();
            texCtx.arc(x, y, size, 0, Math.PI * 2);
            texCtx.fillStyle = `rgba(${50 + Math.random() * 30}, ${120 + Math.random() * 40}, ${60 + Math.random() * 30}, ${0.3 + Math.random() * 0.3})`;
            texCtx.fill();
        }

        this.veins.forEach(vein => {
            const veinGradient = texCtx.createLinearGradient(
                vein.startX, vein.startY, vein.endX, vein.endY
            );
            veinGradient.addColorStop(0, '#1a4a25');
            veinGradient.addColorStop(0.5, '#0d3015');
            veinGradient.addColorStop(1, '#1a4a25');

            texCtx.beginPath();
            texCtx.moveTo(vein.startX, vein.startY);
            texCtx.lineTo(vein.endX, vein.endY);
            texCtx.strokeStyle = veinGradient;
            texCtx.lineWidth = vein.width;
            texCtx.lineCap = 'round';
            texCtx.stroke();
        });

        return textureCanvas;
    }

    drawNucleationSites() {
        this.dropletManager.nucleationSites.forEach(site => {
            const size = 1 + site.energy * 2;
            
            this.ctx.beginPath();
            this.ctx.arc(site.x, site.y, size, 0, Math.PI * 2);
            this.ctx.fillStyle = site.hasDroplet 
                ? 'rgba(150, 200, 150, 0.8)' 
                : `rgba(100, 150, 100, ${site.energy * 0.5})`;
            this.ctx.fill();
        });
    }

    draw() {
        this.ctx.drawImage(this.backgroundTexture, 0, 0);
        this.drawNucleationSites();
        this.dropletManager.draw();
    }

    update(deltaTime) {
        this.dropletManager.update(this.environment, deltaTime);
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.environment.startAutoUpdate();
    }

    stop() {
        this.isRunning = false;
        this.environment.stopAutoUpdate();
    }

    reset() {
        this.stop();
        this.dropletManager.reset();
    }

    setEnvironmentParameters(params) {
        this.environment.setParameters(params);
    }

    setSimulationParameters(params) {
        this.dropletManager.setSimulationParameters(params);
    }

    getEnvironmentState() {
        return this.environment.getState();
    }

    getSimulationStats() {
        return this.dropletManager.getStats();
    }

    getFullState() {
        return {
            environment: this.getEnvironmentState(),
            simulation: this.getSimulationStats(),
            droplets: this.dropletManager.getDropletStates(),
            isRunning: this.isRunning
        };
    }

    addEnvironmentListener(callback) {
        this.environment.addListener(callback);
    }

    removeEnvironmentListener(callback) {
        this.environment.removeListener(callback);
    }

    exportSnapshot() {
        return {
            timestamp: Date.now(),
            environment: this.getEnvironmentState(),
            dropletCount: this.dropletManager.droplets.length,
            totalVolume: this.dropletManager.droplets.reduce((sum, d) => sum + d.getVolume(), 0),
            totalArea: this.dropletManager.droplets.reduce((sum, d) => sum + d.getSurfaceArea(), 0)
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = LeafSurface;
}
