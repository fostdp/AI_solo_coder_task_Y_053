class Environment {
    constructor(options = {}) {
        this.airTemperature = options.airTemperature || 25;
        this.relativeHumidity = options.relativeHumidity || 60;
        this.surfaceTemperature = options.surfaceTemperature || 20;
        this.atmosphericPressure = options.atmosphericPressure || 1013.25;
        
        this.updateInterval = options.updateInterval || 100;
        this.lastUpdateTime = Date.now();
        this.updateTimer = null;
        
        this.hysteresisEnabled = options.hysteresisEnabled !== false;
        this.hysteresisMargin = options.hysteresisMargin || 0.5;
        
        this.nucleationTrigger = new SchmittTrigger({
            thresholdHigh: this.hysteresisMargin,
            thresholdLow: -this.hysteresisMargin,
            hysteresis: this.hysteresisMargin * 2
        });
        
        this.derivedValues = this.calculateDerivedValues();
        
        this.listeners = [];
    }

    calculateDerivedValues() {
        const T = this.airTemperature;
        const RH = this.relativeHumidity;
        
        const saturationVaporPressure = Thermodynamics.calculateSaturationVaporPressure(T);
        const actualVaporPressure = Thermodynamics.calculateActualVaporPressure(T, RH);
        const dewPoint = Thermodynamics.calculateDewPoint(T, RH);
        const surfaceTension = Thermodynamics.calculateSurfaceTension(this.surfaceTemperature);
        const criticalDewPoint = Thermodynamics.calculateCriticalDewPoint(this.surfaceTemperature);
        
        const tempDifference = dewPoint - this.surfaceTemperature;
        const rawNucleationPotential = Math.max(0, Math.min(1, tempDifference / 10));
        
        let nucleationPotential = rawNucleationPotential;
        let hysteresisActive = false;
        
        if (this.hysteresisEnabled && this.nucleationTrigger) {
            const triggerInput = tempDifference;
            const triggerOutput = this.nucleationTrigger.process(triggerInput);
            
            if (triggerOutput) {
                nucleationPotential = rawNucleationPotential;
            } else {
                nucleationPotential = 0;
            }
            hysteresisActive = true;
        }
        
        const evaporationPotential = Math.max(0, Math.min(1, (this.surfaceTemperature - dewPoint) / 15));
        
        return {
            saturationVaporPressure,
            actualVaporPressure,
            dewPoint,
            surfaceTension,
            criticalDewPoint,
            nucleationPotential,
            evaporationPotential,
            tempDifference,
            hysteresisActive,
            triggerState: this.nucleationTrigger ? this.nucleationTrigger.getState() : null,
            triggerStats: this.nucleationTrigger ? this.nucleationTrigger.getStats() : null
        };
    }

    setAirTemperature(temp) {
        this.airTemperature = temp;
        this.update();
    }

    setRelativeHumidity(rh) {
        this.relativeHumidity = Math.max(0, Math.min(100, rh));
        this.update();
    }

    setSurfaceTemperature(temp) {
        this.surfaceTemperature = temp;
        this.update();
    }

    setParameters(params) {
        if (params.airTemperature !== undefined) this.airTemperature = params.airTemperature;
        if (params.relativeHumidity !== undefined) this.relativeHumidity = Math.max(0, Math.min(100, params.relativeHumidity));
        if (params.surfaceTemperature !== undefined) this.surfaceTemperature = params.surfaceTemperature;
        this.update();
    }

    update() {
        this.derivedValues = this.calculateDerivedValues();
        this.lastUpdateTime = Date.now();
        this.notifyListeners();
    }

    startAutoUpdate() {
        if (this.updateTimer) return;
        this.updateTimer = setInterval(() => {
            this.update();
        }, this.updateInterval);
    }

    stopAutoUpdate() {
        if (this.updateTimer) {
            clearInterval(this.updateTimer);
            this.updateTimer = null;
        }
    }

    addListener(callback) {
        this.listeners.push(callback);
    }

    removeListener(callback) {
        const index = this.listeners.indexOf(callback);
        if (index > -1) this.listeners.splice(index, 1);
    }

    notifyListeners() {
        this.listeners.forEach(callback => callback(this));
    }

    getState() {
        return {
            airTemperature: this.airTemperature,
            relativeHumidity: this.relativeHumidity,
            surfaceTemperature: this.surfaceTemperature,
            atmosphericPressure: this.atmosphericPressure,
            ...this.derivedValues,
            lastUpdateTime: this.lastUpdateTime
        };
    }

    getNucleationProbability(nucleationRateParam = 50) {
        return this.derivedValues.nucleationPotential * (nucleationRateParam / 100);
    }

    enableHysteresis() {
        this.hysteresisEnabled = true;
    }

    disableHysteresis() {
        this.hysteresisEnabled = false;
    }

    setHysteresisMargin(margin) {
        this.hysteresisMargin = margin;
        if (this.nucleationTrigger) {
            this.nucleationTrigger.setThresholds(margin, -margin);
        }
    }

    getHysteresisStats() {
        return this.nucleationTrigger ? this.nucleationTrigger.getStats() : null;
    }

    resetHysteresis() {
        if (this.nucleationTrigger) {
            this.nucleationTrigger.reset();
        }
    }

    getEvaporationRate(dropletSize, evaporationRateParam = 50) {
        return Thermodynamics.calculateEvaporationRate(
            dropletSize,
            this.surfaceTemperature,
            this.derivedValues.dewPoint,
            evaporationRateParam,
            1000
        );
    }

    getGrowthRate(dropletSize, growthRateParam = 50) {
        return Thermodynamics.calculateGrowthRate(
            dropletSize,
            this.surfaceTemperature,
            this.derivedValues.dewPoint,
            growthRateParam
        );
    }

    applyGradient(centerX, centerY, radius, strength, type = 'temperature') {
        return (x, y) => {
            const distance = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
            const factor = Math.max(0, 1 - distance / radius);
            
            if (type === 'temperature') {
                return this.airTemperature + strength * factor;
            } else if (type === 'humidity') {
                return Math.max(0, Math.min(100, this.relativeHumidity + strength * factor));
            }
        };
    }

    static createFromState(state) {
        return new Environment({
            airTemperature: state.airTemperature,
            relativeHumidity: state.relativeHumidity,
            surfaceTemperature: state.surfaceTemperature,
            atmosphericPressure: state.atmosphericPressure
        });
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = Environment;
}
